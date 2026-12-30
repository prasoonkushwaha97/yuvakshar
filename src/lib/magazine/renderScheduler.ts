/**
 * Centralized, prioritized PDF render scheduler for Yuvakshar Digital Publication Reader V3.0.
 * Intentionally framework-free so unit tests can import it directly.
 *
 * Priorities (lower number runs first):
 * 1 = Current visible page / spread
 * 2 = User-requested jump destination
 * 3 = Next page / spread
 * 4 = Previous page / spread
 * 5 = Nearby preload window
 * 6 = Low-priority thumbnails & background work
 */

export const RenderPriority = {
  CURRENT: 1,
  TARGET: 2,
  NEXT: 3,
  PREV: 4,
  NEARBY: 5,
  THUMBNAIL: 6,
} as const;

export type RenderPriorityLevel = (typeof RenderPriority)[keyof typeof RenderPriority];

interface QueuedTask<T> {
  key: string;
  priority: RenderPriorityLevel;
  seq: number;
  run: () => Promise<T>;
  resolve: (value: T | null) => void;
  cancelled: boolean;
}

export class PrioritizedRenderScheduler {
  private readonly maxConcurrent: number;
  private activeCount = 0;
  private seq = 0;
  private readonly queue: Array<QueuedTask<unknown>> = [];
  private readonly inflight = new Map<string, Promise<unknown>>();
  private readonly queuedByKey = new Map<string, QueuedTask<unknown>>();

  constructor(maxConcurrent = 3) {
    this.maxConcurrent = Math.max(1, Math.min(6, Math.floor(maxConcurrent)));
  }

  /**
   * Enqueue a render task with deduplication & priority promotion.
   * If the exact key is already queued at a lower priority, promotes it immediately.
   * If already executing, returns the existing in-flight promise.
   */
  schedule<T>(
    key: string,
    priority: RenderPriorityLevel,
    run: () => Promise<T>
  ): Promise<T | null> {
    const existingInflight = this.inflight.get(key) as Promise<T | null> | undefined;
    if (existingInflight) return existingInflight;

    const existingQueued = this.queuedByKey.get(key) as QueuedTask<T> | undefined;
    if (existingQueued && !existingQueued.cancelled) {
      if (priority < existingQueued.priority) {
        existingQueued.priority = priority;
        this.sortQueue();
      }
      return new Promise<T | null>((resolve) => {
        const prevResolve = existingQueued.resolve;
        existingQueued.resolve = (val) => {
          prevResolve(val);
          resolve(val);
        };
      });
    }

    return new Promise<T | null>((resolve) => {
      const task: QueuedTask<T> = {
        key,
        priority,
        seq: ++this.seq,
        run,
        resolve,
        cancelled: false,
      };
      this.queue.push(task as QueuedTask<unknown>);
      this.queuedByKey.set(key, task as QueuedTask<unknown>);
      this.sortQueue();
      this.pump();
    });
  }

  /**
   * Cancel queued (not yet started) tasks with priority numerically greater than `maxKeepPriority`.
   * Useful during rapid page turns so obsolete background prefetches never delay the current spread.
   */
  cancelBelow(maxKeepPriority: RenderPriorityLevel): number {
    let removed = 0;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const t = this.queue[i];
      if (t.priority > maxKeepPriority) {
        t.cancelled = true;
        this.queuedByKey.delete(t.key);
        this.queue.splice(i, 1);
        t.resolve(null);
        removed++;
      }
    }
    return removed;
  }

  clear(): void {
    while (this.queue.length > 0) {
      const t = this.queue.pop()!;
      t.cancelled = true;
      this.queuedByKey.delete(t.key);
      t.resolve(null);
    }
  }

  getStats(): { active: number; queued: number; maxConcurrent: number } {
    return {
      active: this.activeCount,
      queued: this.queue.length,
      maxConcurrent: this.maxConcurrent,
    };
  }

  private sortQueue(): void {
    this.queue.sort((a, b) => a.priority - b.priority || a.seq - b.seq);
  }

  private pump(): void {
    while (this.activeCount < this.maxConcurrent && this.queue.length > 0) {
      const next = this.queue.shift()!;
      this.queuedByKey.delete(next.key);
      if (next.cancelled) continue;

      this.activeCount++;
      const promise = (async () => {
        try {
          const result = await next.run();
          next.resolve(result);
          return result;
        } catch {
          next.resolve(null);
          return null;
        } finally {
          this.activeCount--;
          this.inflight.delete(next.key);
          this.pump();
        }
      })();

      this.inflight.set(next.key, promise);
    }
  }
}

export function getAdaptiveConcurrency(isMobile: boolean): number {
  if (typeof navigator === "undefined") return isMobile ? 2 : 3;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    hardwareConcurrency?: number;
  };
  const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 3;
  const lowCpu = typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 2;
  if (lowMem || lowCpu || isMobile) return 2;
  return 3;
}
