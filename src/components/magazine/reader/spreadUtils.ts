/**
 * Pure layout, spread pairing, zoom clamping, and deep-link utilities for
 * Yuvakshar Digital Magazine 2.0. Kept framework-free for fast unit testing.
 */

export const MIN_MAGAZINE_ZOOM = 0.75;
export const MAX_MAGAZINE_ZOOM = 3.0;
export const MOBILE_BREAKPOINT_PX = 768;

/**
 * Pair PDF pages into book spreads.
 * - "single": [[1], [2], [3], ...]
 * - "double": cover solo [[1]], inner pairs [[2,3], [4,5], ...], trailing solo if even total.
 *   Example (5 pages): [[1], [2,3], [4,5]]
 *   Example (6 pages): [[1], [2,3], [4,5], [6]]
 *   Example (1 page):  [[1]]
 *   Example (2 pages): [[1], [2]]
 */
export function buildBookSpreads(totalPages: number, mode: "single" | "double"): number[][] {
  const safeTotal = Math.max(1, Math.floor(Number.isFinite(totalPages) ? totalPages : 1));
  if (mode === "single" || safeTotal === 1) {
    return Array.from({ length: safeTotal }, (_, i) => [i + 1]);
  }

  const spreads: number[][] = [[1]];
  let page = 2;
  while (page <= safeTotal) {
    if (page + 1 <= safeTotal) {
      spreads.push([page, page + 1]);
      page += 2;
    } else {
      spreads.push([page]);
      page += 1;
    }
  }
  return spreads;
}

export function findSpreadIndexForPage(spreads: number[][], page: number): number {
  if (!spreads.length) return 0;
  const target = Math.max(1, Math.floor(Number.isFinite(page) ? page : 1));
  const found = spreads.findIndex((s) => s.includes(target));
  if (found >= 0) return found;
  return target > (spreads[spreads.length - 1]?.[spreads[spreads.length - 1].length - 1] ?? 1)
    ? spreads.length - 1
    : 0;
}

/**
 * Effective spread layout: mobile viewports (< 768px) always force single-page mode.
 */
export function getEffectiveSpreadMode(
  preference: "auto" | "single" | "double",
  viewportWidth: number
): "single" | "double" {
  if (viewportWidth < MOBILE_BREAKPOINT_PX) return "single";
  if (preference === "single") return "single";
  if (preference === "double") return "double";
  return viewportWidth >= 960 ? "double" : "single";
}

export function clampZoom(raw: number): number {
  if (!Number.isFinite(raw)) return 1;
  return Math.round(Math.max(MIN_MAGAZINE_ZOOM, Math.min(MAX_MAGAZINE_ZOOM, raw)) * 100) / 100;
}

/**
 * Collect nearby pages surrounding `spreadIndex` for background prefetching.
 */
export function getSpreadNeighborPages(
  spreads: number[][],
  spreadIndex: number,
  radius = 1
): number[] {
  const result = new Set<number>();
  const r = Math.max(1, Math.min(3, Math.floor(radius)));
  for (let offset = -r; offset <= r; offset += 1) {
    if (offset === 0) continue;
    const target = spreads[spreadIndex + offset];
    if (target) {
      target.forEach((p) => result.add(p));
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

/**
 * Calculate crisp display scale for fitting a PDF page (or double-page spread)
 * cleanly inside the available viewport container without cropping or distortion.
 */
export function computeFitScale(
  pageWidth: number,
  pageHeight: number,
  containerWidth: number,
  containerHeight: number,
  fitMode: "width" | "page",
  isDoubleSpread: boolean
): number {
  const pw = Math.max(1, pageWidth);
  const ph = Math.max(1, pageHeight);
  const spreadFactor = isDoubleSpread ? 2 : 1;
  const padX = isDoubleSpread ? 56 : 24;
  const padY = 24;
  const availW = Math.max(220, containerWidth - padX);
  const availH = Math.max(240, containerHeight - padY);

  const widthScale = availW / (pw * spreadFactor);
  const heightScale = availH / ph;

  const base = fitMode === "width" ? widthScale : Math.min(widthScale, heightScale);
  return Math.max(0.3, Math.min(2.6, base));
}

export function buildReaderDeepLink(slugOrId: string, page: number, totalPages?: number): string {
  const clamped =
    totalPages && totalPages >= 1
      ? Math.max(1, Math.min(Math.floor(totalPages), Math.floor(page || 1)))
      : Math.max(1, Math.floor(page || 1));
  const base = `/magazine/read/${encodeURIComponent(slugOrId)}`;
  return clamped > 1 ? `${base}?page=${clamped}` : base;
}

export function formatSpreadLabel(spread: number[]): string {
  if (!spread.length) return "1";
  if (spread.length === 1) return `${spread[0]}`;
  return `${spread[0]}–${spread[spread.length - 1]}`;
}
