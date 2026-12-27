"use client";

import React, { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { loadPdfJs } from "@/lib/magazine/pdfHelpers";
import {
  BoundedPageRenderCache,
  getScaleBucket,
  type CachedPageRender,
} from "@/lib/magazine/renderCache";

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
  onTextLayerAvailability?: (hasText: boolean) => void;
  className?: string;
  spineSide?: "left" | "right" | "none";
  elevated?: boolean;
}

// Track active prefetch promises so duplicate requests coalesce cleanly
const inflightRenders = new WeakMap<PDFDocumentProxy, Map<string, Promise<CachedPageRender | null>>>();

function getInflightMap(pdfDoc: PDFDocumentProxy) {
  let map = inflightRenders.get(pdfDoc);
  if (!map) {
    map = new Map();
    inflightRenders.set(pdfDoc, map);
  }
  return map;
}

export async function renderPageToCache(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  renderScale: number,
  dpr: number,
  cache: BoundedPageRenderCache
): Promise<CachedPageRender | null> {
  if (pageNumber < 1 || pageNumber > pdfDoc.numPages) return null;
  const scaleBucket = getScaleBucket(renderScale);
  const key = cache.getKey(pageNumber, scaleBucket, dpr);
  const cached = cache.get(key);
  if (cached) return cached;

  const inflight = getInflightMap(pdfDoc);
  const existing = inflight.get(key);
  if (existing) return existing;

  const promise = (async () => {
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
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
}

export async function prefetchPdfPage(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  renderScale: number,
  dpr: number,
  cache: BoundedPageRenderCache
): Promise<void> {
  const scaleBucket = getScaleBucket(renderScale);
  const key = cache.getKey(pageNumber, scaleBucket, dpr);
  if (cache.get(key)) return;
  await renderPageToCache(pdfDoc, pageNumber, renderScale, dpr, cache);
}

/**
 * Renders a single PDF page onto a high-DPI canvas backed by BoundedPageRenderCache,
 * with authentic white paper color (never inverted in dark theme) and selectable TextLayer.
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
  onTextLayerAvailability,
  className = "",
  spineSide = "none",
  elevated = true,
}: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  // Paint bitmap from cache or render cleanly
  useEffect(() => {
    let cancelled = false;
    const scaleBucket = getScaleBucket(renderScale);
    const key = cache.getKey(pageNumber, scaleBucket, dpr);

    function paintToCanvas(entry: CachedPageRender) {
      const target = canvasRef.current;
      if (!target || cancelled) return;
      if (target.width !== entry.canvas.width || target.height !== entry.canvas.height) {
        target.width = entry.canvas.width;
        target.height = entry.canvas.height;
      }
      const ctx = target.getContext("2d", { alpha: false });
      if (!ctx) return;
      ctx.drawImage(entry.canvas, 0, 0);
      setStatus("ready");
    }

    const hit = cache.get(key);
    if (hit) {
      paintToCanvas(hit);
      return;
    }

    setStatus("loading");
    renderPageToCache(pdfDoc, pageNumber, renderScale, dpr, cache).then((entry) => {
      if (cancelled) return;
      if (entry) paintToCanvas(entry);
      else setStatus("error");
    });

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber, renderScale, dpr, cache]);

  // Selectable PDF.js TextLayer (optional so turning leaf clones skip heavy DOM work)
  useEffect(() => {
    const container = textLayerRef.current;
    if (!enableTextLayer || !container) return;

    let cancelled = false;
    let activeLayer: { cancel?: () => void } | null = null;
    container.innerHTML = "";

    async function mountTextLayer() {
      if (!container) return;
      try {
        const [pdfjs, page] = await Promise.all([loadPdfJs(), pdfDoc.getPage(pageNumber)]);
        if (cancelled) return;
        const baseVp = page.getViewport({ scale: 1 });
        const exactScale = displayWidth / Math.max(1, baseVp.width);
        const vp = page.getViewport({ scale: exactScale });

        container.style.setProperty("--scale-factor", String(exactScale));
        container.style.setProperty("--total-scale-factor", String(exactScale));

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

          // Highlight matching search terms if present
          const q = searchQuery.trim().toLowerCase();
          if (q && container) {
            const spans = container.querySelectorAll("span");
            spans.forEach((sp) => {
              if ((sp.textContent || "").toLowerCase().includes(q)) {
                sp.classList.add("mag-search-hit");
              } else {
                sp.classList.remove("mag-search-hit");
              }
            });
          }
        }
      } catch {
        // TextLayer is progressive enhancement; never block visual page rendering
      }
    }

    mountTextLayer();
    return () => {
      cancelled = true;
      try {
        activeLayer?.cancel?.();
      } catch {
        // ignore cancel error
      }
      if (container) container.innerHTML = "";
    };
  }, [pdfDoc, pageNumber, displayWidth, enableTextLayer, searchQuery, onTextLayerAvailability]);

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
        // Light friction against accidental context-menu save prompts without breaking text selection
        const sel = typeof window !== "undefined" ? window.getSelection()?.toString() : "";
        if (!sel) e.preventDefault();
      }}
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
        aria-label={`पृष्ठ ${pageNumber}`}
      />

      {enableTextLayer && (
        <div
          ref={textLayerRef}
          className="pdf-text-layer pointer-events-auto"
          aria-hidden="false"
        />
      )}

      {/* Subtle realistic center spine crease on double-page spreads */}
      {spineSide === "left" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-black/[0.11] via-black/[0.03] to-transparent"
        />
      )}
      {spineSide === "right" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-black/[0.12] via-black/[0.03] to-transparent"
        />
      )}

      {status === "loading" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#FAF7F2]/90 flex flex-col items-center justify-center gap-2"
        >
          <div className="w-5 h-5 rounded-full border-2 border-[#D6CFC2] border-t-[#C2410C] animate-spin" />
          <span className="text-[11px] font-medium text-[#78716C] tabular-nums">
            पृष्ठ {pageNumber}
          </span>
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 bg-[#FAF7F2] flex flex-col items-center justify-center gap-2 p-4 text-center">
          <span className="text-xs font-medium text-stone-700">
            पृष्ठ {pageNumber} लोड नहीं हो सका।
          </span>
        </div>
      )}
    </div>
  );
}
