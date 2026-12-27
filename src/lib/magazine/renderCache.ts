/**
 * Bounded LRU render caches and adaptive DPR scaling for Yuvakshar Digital Magazine.
 * Guarantees capped memory consumption and deterministic canvas cleanup.
 */

export interface CachedPageRender {
  canvas: HTMLCanvasElement;
  cssWidth: number;
  cssHeight: number;
  dpr: number;
  scaleBucket: number;
  byteSize: number;
}

export function getAdaptiveDpr(isMobile: boolean): number {
  if (typeof window === "undefined") return 1;
  const rawDpr = window.devicePixelRatio || 1;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 3;
  const cap = lowMem ? 1.5 : 2;
  const floor = isMobile && rawDpr === 1 ? 1.5 : 1;
  return Math.max(floor, Math.min(cap, rawDpr));
}

export function getScaleBucket(scale: number): number {
  // Quantize scale to 0.05 increments so tiny resize jitter reuses cached bitmap
  return Math.max(25, Math.round(scale * 20) * 5);
}

export class BoundedPageRenderCache {
  private map = new Map<string, CachedPageRender>();
  private totalBytes = 0;

  constructor(
    private readonly maxEntries = 10,
    private readonly maxBytes = 48 * 1024 * 1024
  ) {}

  getKey(pageNumber: number, scaleBucket: number, dpr: number): string {
    return `${pageNumber}@${scaleBucket}@${Math.round(dpr * 10)}`;
  }

  get(key: string): CachedPageRender | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    // Refresh recency
    this.map.delete(key);
    this.map.set(key, entry);
    return entry;
  }

  set(key: string, entry: CachedPageRender): void {
    const prev = this.map.get(key);
    if (prev) {
      this.releaseEntry(prev);
      this.map.delete(key);
    }

    this.map.set(key, entry);
    this.totalBytes += entry.byteSize;
    this.evictIfNeeded();
  }

  getStats(): { entries: number; bytes: number } {
    return { entries: this.map.size, bytes: this.totalBytes };
  }

  clear(): void {
    for (const entry of this.map.values()) {
      this.releaseEntry(entry);
    }
    this.map.clear();
    this.totalBytes = 0;
  }

  private evictIfNeeded(): void {
    while (this.map.size > this.maxEntries || (this.totalBytes > this.maxBytes && this.map.size > 1)) {
      const oldestKey = this.map.keys().next().value;
      if (!oldestKey) break;
      const oldest = this.map.get(oldestKey);
      this.map.delete(oldestKey);
      if (oldest) this.releaseEntry(oldest);
    }
  }

  private releaseEntry(entry: CachedPageRender): void {
    this.totalBytes = Math.max(0, this.totalBytes - entry.byteSize);
    try {
      entry.canvas.width = 0;
      entry.canvas.height = 0;
    } catch {
      // ignore detached canvas cleanup error
    }
  }
}

export class BoundedThumbnailCache {
  private map = new Map<number, string>();

  constructor(private readonly maxEntries = 28) {}

  get(pageNumber: number): string | undefined {
    const val = this.map.get(pageNumber);
    if (!val) return undefined;
    this.map.delete(pageNumber);
    this.map.set(pageNumber, val);
    return val;
  }

  set(pageNumber: number, dataUrl: string): void {
    if (this.map.has(pageNumber)) {
      this.map.delete(pageNumber);
    }
    this.map.set(pageNumber, dataUrl);
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }

  clear(): void {
    this.map.clear();
  }
}
