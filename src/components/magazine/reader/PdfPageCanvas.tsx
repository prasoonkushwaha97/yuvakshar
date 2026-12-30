"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { loadPdfJs } from "@/lib/magazine/pdfHelpers";
import {
  BoundedPageRenderCache,
  getScaleBucket,
  type CachedPageRender,
} from "@/lib/magazine/renderCache";
import {
  PrioritizedRenderScheduler,
  RenderPriority,
  getAdaptiveConcurrency,
  type RenderPriorityLevel,
} from "@/lib/magazine/renderScheduler";

export interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  displayWidth: number;
  displayHeight: number;
  renderScale: number;
  dpr: number;
  cache: BoundedPageRenderCache;
  searchQuery?: string;
  enableTextLayer?: boolean;
  renderPriority?: RenderPriorityLevel;
  onTextLayerAvailability?: (hasText: boolean) => void;
  className?: string;
  elevated?: boolean;
}

// Per-document prioritized scheduler so visible pages always beat background prefetches
const docSchedulers = new WeakMap<PDFDocumentProxy, PrioritizedRenderScheduler>();

export function getDocRenderScheduler(
  pdfDoc: PDFDocumentProxy,
  isMobile = false
): PrioritizedRenderScheduler {
  let scheduler = docSchedulers.get(pdfDoc);
  if (!scheduler) {
    scheduler = new PrioritizedRenderScheduler(getAdaptiveConcurrency(isMobile));
    docSchedulers.set(pdfDoc, scheduler);
  }
  return scheduler;
}

export function cancelStalePrefetches(pdfDoc: PDFDocumentProxy): void {
  const scheduler = docSchedulers.get(pdfDoc);
  if (scheduler) {
    scheduler.cancelBelow(RenderPriority.NEXT);
  }
}

export async function renderPageToCache(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  renderScale: number,
  dpr: number,
  cache: BoundedPageRenderCache,
  priority: RenderPriorityLevel = RenderPriority.CURRENT
): Promise<CachedPageRender | null> {
  if (pageNumber < 1 || pageNumber > pdfDoc.numPages) return null;
  const scaleBucket = getScaleBucket(renderScale);
  const key = cache.getKey(pageNumber, scaleBucket, dpr);
  const cached = cache.get(key);
  if (cached) return cached;

  const scheduler = getDocRenderScheduler(pdfDoc);

  return scheduler.schedule<CachedPageRender | null>(key, priority, async () => {
    const doubleCheck = cache.get(key);
    if (doubleCheck) return doubleCheck;

    let task: RenderTask | null = null;
    try {
      const page = await pdfDoc.getPage(pageNumber);
      const bucketScale = scaleBucket / 100;
      const cssVp = page.getViewport({ scale: bucketScale });
      const pixelVp = page.getViewport({ scale: bucketScale * dpr });

      const offscreen = document.createElement("canvas");
      offscreen.width = Math.max(1, Math.floor(pixelVp.width));
      offscreen.height = Math.max(1, Math.floor(pixelVp.height));

      const ctx = offscreen.getContext("2d", { alpha: false });
      if (!ctx) return null;

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, offscreen.width, offscreen.height);

      task = page.render({ canvasContext: ctx, viewport: pixelVp, canvas: offscreen });
      await task.promise;

      const entry: CachedPageRender = {
        canvas: offscreen,
        cssWidth: Math.floor(cssVp.width),
        cssHeight: Math.floor(cssVp.height),
        dpr,
        scaleBucket,
        byteSize: offscreen.width * offscreen.height * 4,
      };
      cache.set(key, entry);
      return entry;
    } catch {
      try {
        task?.cancel?.();
      } catch {
        // ignore cancellation error
      }
      return null;
    }
  });
}

export async function prefetchPdfPage(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  renderScale: number,
  dpr: number,
  cache: BoundedPageRenderCache,
  priority: RenderPriorityLevel = RenderPriority.NEARBY
): Promise<void> {
  const scaleBucket = getScaleBucket(renderScale);
  const key = cache.getKey(pageNumber, scaleBucket, dpr);
  if (cache.get(key)) return;
  await renderPageToCache(pdfDoc, pageNumber, renderScale, dpr, cache, priority);
}

/**
 * Renders a single PDF page onto a high-DPI canvas backed by BoundedPageRenderCache
 * and PrioritizedRenderScheduler. Keeps the previously painted bitmap visible during
 * zoom/scale upgrades to eliminate white flashes, with selectable TextLayer overlay.
 */
export default function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  displayWidth,
  displayHeight,
  renderScale,
  dpr,
  cache,
  searchQuery = "",
  enableTextLayer = true,
  renderPriority = RenderPriority.CURRENT,
  onTextLayerAvailability,
  className = "",
  elevated = true,
}: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const paintedPageRef = useRef<number | null>(null);
  const [paintedPage, setPaintedPage] = useState<number | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [retryCount, setRetryCount] = useState(0);

  const paintEntry = useCallback((entry: CachedPageRender) => {
    const target = canvasRef.current;
    if (!target) return;
    if (target.width !== entry.canvas.width || target.height !== entry.canvas.height) {
      target.width = entry.canvas.width;
      target.height = entry.canvas.height;
    }
    const ctx = target.getContext("2d", { alpha: false });
    if (!ctx) return;
    ctx.drawImage(entry.canvas, 0, 0);
    paintedPageRef.current = pageNumber;
    setPaintedPage(pageNumber);
    setStatus("ready");
  }, [pageNumber]);

  // Paint bitmap from cache or render via prioritized scheduler (zero flash on zoom)
  useEffect(() => {
    let cancelled = false;
    const scaleBucket = getScaleBucket(renderScale);
    const key = cache.getKey(pageNumber, scaleBucket, dpr);

    const hit = cache.get(key);
    if (hit) {
      paintEntry(hit);
      return;
    }

    // Keep previous bitmap visible while upgrading resolution for the SAME page
    if (paintedPageRef.current !== pageNumber) {
      setStatus("loading");
    }

    renderPageToCache(pdfDoc, pageNumber, renderScale, dpr, cache, renderPriority).then(
      (entry) => {
        if (cancelled) return;
        if (entry) paintEntry(entry);
        else if (paintedPageRef.current !== pageNumber) setStatus("error");
      }
    );

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber, renderScale, dpr, cache, renderPriority, paintEntry, retryCount]);

  const searchQueryRef = useRef(searchQuery);
  useEffect(() => {
    searchQueryRef.current = searchQuery;
  }, [searchQuery]);

  // Selectable PDF.js TextLayer (optional so turning leaf clones skip heavy DOM work)
  useEffect(() => {
    const container = textLayerRef.current;
    if (!enableTextLayer || !container) return;

    let cancelled = false;
    let activeLayer: { cancel?: () => void } | null = null;
    container.innerHTML = "";

    const handlePointerDown = () => container.classList.add("selecting");
    const handlePointerUp = () => container.classList.remove("selecting");
    container.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointerup", handlePointerUp);

    async function mountTextLayer() {
      if (!container) return;
      try {
        const [pdfjs, page] = await Promise.all([loadPdfJs(), pdfDoc.getPage(pageNumber)]);
        if (cancelled) return;
        const boxWidth = Math.max(1, Math.round(displayWidth));
        const baseVp = page.getViewport({ scale: 1 });
        const exactScale = boxWidth / Math.max(1, baseVp.width);
        const vp = page.getViewport({ scale: exactScale });

        container.style.setProperty("--scale-factor", String(exactScale));
        container.style.setProperty("--total-scale-factor", String(exactScale));
        container.style.setProperty("--scale-round-x", "1px");
        container.style.setProperty("--scale-round-y", "1px");

        const textContent = await page.getTextContent();
        if (cancelled) return;

        const hasUseful = (textContent.items || []).some(
          (item) => "str" in item && typeof item.str === "string" && item.str.trim().length > 0
        );
        onTextLayerAvailability?.(hasUseful);

        if (typeof pdfjs.TextLayer === "function") {
          const textLayer = new pdfjs.TextLayer({
            textContentSource: textContent,
            container,
            viewport: vp,
          });
          activeLayer = textLayer;
          await textLayer.render();
          if (cancelled) return;

          const q = searchQueryRef.current.trim().toLowerCase();
          const spans = container.querySelectorAll("span");
          spans.forEach((sp) => {
            if (q && (sp.textContent || "").toLowerCase().includes(q)) {
              sp.classList.add("mag-search-hit");
            } else {
              sp.classList.remove("mag-search-hit");
            }
          });
        }
      } catch {
        // TextLayer is progressive enhancement; never block visual page rendering
      }
    }

    mountTextLayer();
    return () => {
      cancelled = true;
      container.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      container.classList.remove("selecting");
      try {
        activeLayer?.cancel?.();
      } catch {
        // ignore cancel error
      }
      if (container) container.innerHTML = "";
    };
  }, [pdfDoc, pageNumber, displayWidth, enableTextLayer, onTextLayerAvailability]);

  // Re-apply search highlight cheaply when query changes without re-rendering full TextLayer
  useEffect(() => {
    const container = textLayerRef.current;
    if (!enableTextLayer || !container) return;
    const q = searchQuery.trim().toLowerCase();
    const spans = container.querySelectorAll("span");
    spans.forEach((sp) => {
      if (q && (sp.textContent || "").toLowerCase().includes(q)) {
        sp.classList.add("mag-search-hit");
      } else {
        sp.classList.remove("mag-search-hit");
      }
    });
  }, [searchQuery, enableTextLayer]);

  return (
    <div
      data-page-number={pageNumber}
      className={`relative bg-white overflow-hidden shrink-0 select-text ${
        elevated ? "shadow-[0_12px_36px_-12px_rgba(28,25,23,0.28)]" : ""
      } ${className}`}
      style={{
        width: `${Math.max(1, Math.round(displayWidth))}px`,
        height: `${Math.max(1, Math.round(displayHeight))}px`,
      }}
      onContextMenu={(e) => {
        const sel = typeof window !== "undefined" ? window.getSelection()?.toString() : "";
        if (!sel) e.preventDefault();
      }}
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full transition-opacity duration-150"
        style={{ opacity: status === "ready" || paintedPage === pageNumber ? 1 : 0 }}
        aria-label={`पृष्ठ ${pageNumber}`}
      />

      {enableTextLayer && (
        <div
          ref={textLayerRef}
          className="pdf-text-layer pointer-events-auto"
          aria-hidden="false"
        />
      )}

      {status === "loading" && paintedPage !== pageNumber && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#FAF7F2]/92 flex flex-col items-center justify-center gap-2"
        >
          <div className="w-5 h-5 rounded-full border-2 border-[#D6CFC2] border-t-[#C2410C] animate-spin" />
          <span className="text-[11px] font-medium text-[#78716C] tabular-nums">
            पृष्ठ {pageNumber}
          </span>
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 bg-[#FAF7F2] flex flex-col items-center justify-center gap-2.5 p-4 text-center">
          <span className="text-xs font-medium text-stone-700">
            पृष्ठ {pageNumber} लोड नहीं हो सका।
          </span>
          <button
            type="button"
            onClick={() => setRetryCount((n) => n + 1)}
            className="px-3 py-1 rounded-full border border-[#D6CFC2] text-[11px] font-medium text-[#C2410C] hover:bg-[#C2410C] hover:text-white transition-colors cursor-pointer"
          >
            पुनः प्रयास करें
          </button>
        </div>
      )}
    </div>
  );
}
