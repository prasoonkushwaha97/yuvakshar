"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BoundedPageRenderCache } from "@/lib/magazine/renderCache";
import { RenderPriority } from "@/lib/magazine/renderScheduler";
import {
  READER_MOTION_EASINGS,
  detectMotionTier,
  getFlipDurationMs,
} from "@/lib/magazine/readerMotion";
import PdfPageCanvas, { cancelStalePrefetches, prefetchPdfPage } from "./PdfPageCanvas";
import {
  clampZoom,
  computeFitScale,
  findSpreadIndexForPage,
  getSpreadNeighborPages,
} from "./spreadUtils";

export interface MagazineFlipbookProps {
  pdfDoc: PDFDocumentProxy;
  spreads: number[][];
  currentPage: number;
  basePageWidth: number;
  basePageHeight: number;
  containerWidth: number;
  containerHeight: number;
  fitMode: "width" | "page";
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  dpr: number;
  isMobile: boolean;
  cache: BoundedPageRenderCache;
  searchQuery: string;
  onSelectPage: (pageNumber: number) => void;
  onTextLayerAvailability?: (hasText: boolean) => void;
  onStageTap?: () => void;
  turnControllerRef?: React.MutableRefObject<{ next: () => void; prev: () => void } | null>;
}

interface FlipAnimation {
  direction: "next" | "prev";
  fromSpread: number[];
  toSpread: number[];
  targetSpreadIndex: number;
  progress: number; // 0 (flat start) -> 1 (fully turned)
  settled: boolean; // true once pointer released or button pressed
  snapTarget: 0 | 1;
}

export default function MagazineFlipbook({
  pdfDoc,
  spreads,
  currentPage,
  basePageWidth,
  basePageHeight,
  containerWidth,
  containerHeight,
  fitMode,
  zoom,
  onZoomChange,
  dpr,
  isMobile,
  cache,
  searchQuery,
  onSelectPage,
  onTextLayerAvailability,
  onStageTap,
  turnControllerRef,
}: MagazineFlipbookProps) {
  const spreadIdx = useMemo(
    () => findSpreadIndexForPage(spreads, currentPage),
    [spreads, currentPage]
  );
  const currentSpread = spreads[spreadIdx] || [1];
  const isDoubleCurrent = currentSpread.length === 2;
  const hasDoubleAnywhere = useMemo(() => spreads.some((s) => s.length === 2), [spreads]);

  // Respect prefers-reduced-motion & compute adaptive animation tier
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const motionTier = useMemo(() => {
    if (typeof navigator === "undefined") {
      return detectMotionTier({ reducedMotion, isMobile });
    }
    const nav = navigator as Navigator & { deviceMemory?: number; hardwareConcurrency?: number };
    return detectMotionTier({
      reducedMotion,
      deviceMemory: nav.deviceMemory ?? null,
      hardwareConcurrency: nav.hardwareConcurrency ?? null,
      isMobile,
    });
  }, [reducedMotion, isMobile]);

  const flipDurationMs = useMemo(() => getFlipDurationMs(motionTier), [motionTier]);

  // Compute crisp fitted page dimensions based on spread topology
  const baseFitScale = useMemo(
    () =>
      computeFitScale(
        basePageWidth,
        basePageHeight,
        containerWidth,
        containerHeight,
        fitMode,
        hasDoubleAnywhere && !isMobile
      ),
    [basePageWidth, basePageHeight, containerWidth, containerHeight, fitMode, hasDoubleAnywhere, isMobile]
  );

  // When solo cover sits inside a double-spread book, keep exact same single-page scale as inner pages
  const renderScale = useMemo(
    () => Math.max(0.35, Math.min(3.5, baseFitScale * zoom)),
    [baseFitScale, zoom]
  );

  const pageDisplayW = Math.round(basePageWidth * renderScale);
  const pageDisplayH = Math.round(basePageHeight * renderScale);

  // Pan offset when zoomed > 1.02
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  useEffect(() => {
    if (zoom <= 1.02) setPan({ x: 0, y: 0 });
  }, [zoom, spreadIdx]);

  // Flip transition state & lock preventing overlapping rapid flips
  const [flip, setFlip] = useState<FlipAnimation | null>(null);
  const [fadeTransition, setFadeTransition] = useState(false);
  const isAnimatingRef = useRef(false);
  const animTimerRef = useRef<number | null>(null);

  // Drag / pinch / double-tap tracking
  const dragRef = useRef<{
    active: boolean;
    mode: "flip" | "pan" | null;
    startX: number;
    startY: number;
    startTime: number;
    startPanX: number;
    startPanY: number;
    direction: "next" | "prev" | null;
    moved: boolean;
  }>({
    active: false,
    mode: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    startPanX: 0,
    startPanY: 0,
    direction: null,
    moved: false,
  });

  const pinchRef = useRef<{ active: boolean; initialDist: number; initialZoom: number }>({
    active: false,
    initialDist: 0,
    initialZoom: 1,
  });

  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  // Prioritized background prefetch of adjacent spreads (cancels stale lower-priority work)
  useEffect(() => {
    cancelStalePrefetches(pdfDoc);
    const nextSpreadPages = spreads[spreadIdx + 1] || [];
    const prevSpreadPages = spreads[spreadIdx - 1] || [];
    const neighbors = getSpreadNeighborPages(spreads, spreadIdx, isMobile ? 1 : 2);
    if (!neighbors.length) return;
    let cancelled = false;

    const run = async () => {
      for (const p of nextSpreadPages) {
        if (cancelled) return;
        void prefetchPdfPage(pdfDoc, p, renderScale, dpr, cache, RenderPriority.NEXT);
      }
      for (const p of prevSpreadPages) {
        if (cancelled) return;
        void prefetchPdfPage(pdfDoc, p, renderScale, dpr, cache, RenderPriority.PREV);
      }
      for (const p of neighbors) {
        if (cancelled) return;
        if (nextSpreadPages.includes(p) || prevSpreadPages.includes(p)) continue;
        void prefetchPdfPage(pdfDoc, p, renderScale, dpr, cache, RenderPriority.NEARBY);
      }
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    let idleId: number | undefined;
    let timerId: number | undefined;
    if (win.requestIdleCallback) {
      idleId = win.requestIdleCallback(() => void run(), { timeout: 280 });
    } else {
      timerId = window.setTimeout(() => void run(), 90);
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined && win.cancelIdleCallback) win.cancelIdleCallback(idleId);
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [pdfDoc, spreads, spreadIdx, renderScale, dpr, cache, isMobile]);

  const finishFlip = useCallback(
    (targetIdx: number, commit: boolean) => {
      if (commit && spreads[targetIdx]) {
        onSelectPage(spreads[targetIdx][0]);
      }
      setFlip(null);
      setFadeTransition(false);
      isAnimatingRef.current = false;
    },
    [spreads, onSelectPage]
  );

  const triggerTurn = useCallback(
    (direction: "next" | "prev") => {
      // If a turn is already in flight, commit it immediately instead of dropping rapid clicks
      let baseIdx = spreadIdx;
      if (isAnimatingRef.current && flip) {
        if (animTimerRef.current !== null) {
          window.clearTimeout(animTimerRef.current);
          animTimerRef.current = null;
        }
        baseIdx = flip.snapTarget === 1 ? flip.targetSpreadIndex : spreadIdx;
        if (spreads[baseIdx]) onSelectPage(spreads[baseIdx][0]);
        isAnimatingRef.current = false;
      } else if (isAnimatingRef.current) {
        return;
      }

      const targetIdx = direction === "next" ? baseIdx + 1 : baseIdx - 1;
      if (targetIdx < 0 || targetIdx >= spreads.length) {
        setFlip(null);
        setFadeTransition(false);
        return;
      }

      const fromSpread = spreads[baseIdx] || currentSpread;
      const toSpread = spreads[targetIdx];
      isAnimatingRef.current = true;

      if (motionTier === "reduced") {
        setFadeTransition(true);
        animTimerRef.current = window.setTimeout(() => {
          finishFlip(targetIdx, true);
        }, flipDurationMs);
        return;
      }

      // Ensure target faces render immediately before CSS transition starts
      setFlip({
        direction,
        fromSpread,
        toSpread,
        targetSpreadIndex: targetIdx,
        progress: 0,
        settled: false,
        snapTarget: 1,
      });

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFlip((prev) =>
            prev ? { ...prev, progress: 1, settled: true, snapTarget: 1 } : null
          );
        });
      });

      animTimerRef.current = window.setTimeout(() => {
        finishFlip(targetIdx, true);
      }, flipDurationMs + 25);
    },
    [spreadIdx, spreads, currentSpread, motionTier, flipDurationMs, flip, finishFlip, onSelectPage]
  );

  // Expose animated turn methods to parent bottom-bar controls
  useEffect(() => {
    if (!turnControllerRef) return;
    turnControllerRef.current = {
      next: () => triggerTurn("next"),
      prev: () => triggerTurn("prev"),
    };
    return () => {
      turnControllerRef.current = null;
    };
  }, [turnControllerRef, triggerTurn]);

  // Keyboard navigation when flipbook is mounted
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        triggerTurn("next");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        triggerTurn("prev");
      } else if (e.key === "Home") {
        e.preventDefault();
        if (spreadIdx !== 0 && !isAnimatingRef.current) onSelectPage(1);
      } else if (e.key === "End") {
        e.preventDefault();
        const lastSpread = spreads[spreads.length - 1];
        if (lastSpread && !isAnimatingRef.current) onSelectPage(lastSpread[0]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [triggerTurn, spreadIdx, spreads, onSelectPage]);

  // Pointer drag handling (flip when unzoomed, pan when zoomed)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pinchRef.current.active || isAnimatingRef.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    // Don't hijack desktop text selection (existing selection or dragging directly on text)
    if (e.pointerType === "mouse") {
      const sel = window.getSelection()?.toString();
      if (sel) return;
      const target = e.target as HTMLElement | null;
      if (zoom <= 1.02 && target?.closest?.(".pdf-text-layer span")) return;
    }

    const mode = zoom > 1.02 ? "pan" : "flip";
    if (mode === "pan") setIsDragging(true);
    dragRef.current = {
      active: true,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      startPanX: pan.x,
      startPanY: pan.y,
      direction: null,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || pinchRef.current.active) return;

    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 8) d.moved = true;

    if (d.mode === "pan") {
      const maxX = Math.max(80, (pageDisplayW * (isDoubleCurrent ? 2 : 1) - containerWidth) / 2 + 80);
      const maxY = Math.max(80, (pageDisplayH - containerHeight) / 2 + 80);
      setPan({
        x: Math.max(-maxX, Math.min(maxX, d.startPanX + dx)),
        y: Math.max(-maxY, Math.min(maxY, d.startPanY + dy)),
      });
      return;
    }

    // Only initiate horizontal flip when clearly horizontal gesture
    if (Math.abs(dx) < 16 || Math.abs(dy) > Math.abs(dx) * 1.15) return;
    if (reducedMotion) return;

    const desiredDir: "next" | "prev" = dx < 0 ? "next" : "prev";
    const targetIdx = desiredDir === "next" ? spreadIdx + 1 : spreadIdx - 1;
    if (targetIdx < 0 || targetIdx >= spreads.length) return;

    d.direction = desiredDir;
    const dragSpan = Math.max(180, Math.min(pageDisplayW * 1.15, 380));
    const progress = Math.max(0, Math.min(1, Math.abs(dx) / dragSpan));

    setFlip({
      direction: desiredDir,
      fromSpread: currentSpread,
      toSpread: spreads[targetIdx],
      targetSpreadIndex: targetIdx,
      progress,
      settled: false,
      snapTarget: progress > 0.24 ? 1 : 0,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    setIsDragging(false);

    const dx = e.clientX - d.startX;
    const dt = Math.max(1, performance.now() - d.startTime);
    const velocity = Math.abs(dx) / dt; // px/ms

    if (d.mode === "flip" && d.direction && !reducedMotion) {
      const dragSpan = Math.max(180, Math.min(pageDisplayW * 1.15, 380));
      const progress = Math.max(0, Math.min(1, Math.abs(dx) / dragSpan));
      const shouldCommit = progress > 0.24 || velocity > 0.38;
      const targetIdx = d.direction === "next" ? spreadIdx + 1 : spreadIdx - 1;

      isAnimatingRef.current = true;
      setFlip((prev) =>
        prev
          ? { ...prev, progress: shouldCommit ? 1 : 0, settled: true, snapTarget: shouldCommit ? 1 : 0 }
          : null
      );
      animTimerRef.current = window.setTimeout(() => {
        finishFlip(targetIdx, shouldCommit);
      }, Math.round(flipDurationMs * 0.85));
      return;
    }

    // Handle quick tap (double-tap zoom on touch OR reduced-motion swipe)
    if (!d.moved) {
      const now = performance.now();
      if (e.pointerType === "touch" && now - lastTapRef.current < 280) {
        onZoomChange(zoom > 1.25 ? 1 : 1.8);
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;
      onStageTap?.();
    } else if (d.mode === "flip" && reducedMotion && Math.abs(dx) > 48) {
      triggerTurn(dx < 0 ? "next" : "prev");
    }
  };

  // Pinch-to-zoom on touch screens
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      dragRef.current.active = false;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = {
        active: true,
        initialDist: Math.max(20, Math.hypot(dx, dy)),
        initialZoom: zoom,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (pinchRef.current.active && e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchRef.current.initialDist;
      onZoomChange(clampZoom(pinchRef.current.initialZoom * ratio));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) pinchRef.current.active = false;
  };

  const canPrev = spreadIdx > 0;
  const canNext = spreadIdx < spreads.length - 1;

  // Determine spread layout widths & turning leaf composition
  const spreadIsDoubleForRender =
    isDoubleCurrent || (flip !== null && flip.toSpread.length === 2);

  // Compute rotation angle & dynamic fold shadow intensity from progress (0..1)
  const turnAngleDeg = useMemo(() => {
    if (!flip) return 0;
    if (flip.direction === "next") return -180 * flip.progress;
    return -180 + 180 * flip.progress;
  }, [flip]);

  const foldShadowOpacity = flip ? Math.sin(flip.progress * Math.PI) * 0.42 : 0;

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden select-none touch-pan-y"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragRef.current.active = false;
        setIsDragging(false);
        if (flip && !flip.settled) finishFlip(spreadIdx, false);
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      role="region"
      aria-label="पत्रिका फ़्लिपबुक व्यू"
    >
      {/* Subtle Desktop Edge Navigation Arrows */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          triggerTurn("prev");
        }}
        disabled={!canPrev}
        aria-label="पिछला पृष्ठ"
        className="hidden sm:flex items-center justify-center absolute left-3 md:left-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/85 dark:bg-[#1C1E22]/85 border border-[#DDD4C4] dark:border-stone-700 text-[#1C1917] dark:text-stone-100 shadow-sm hover:border-[#C2410C] hover:text-[#C2410C] disabled:opacity-20 disabled:pointer-events-none transition-all cursor-pointer"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          triggerTurn("next");
        }}
        disabled={!canNext}
        aria-label="अगला पृष्ठ"
        className="hidden sm:flex items-center justify-center absolute right-3 md:right-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/85 dark:bg-[#1C1E22]/85 border border-[#DDD4C4] dark:border-stone-700 text-[#1C1917] dark:text-stone-100 shadow-sm hover:border-[#C2410C] hover:text-[#C2410C] disabled:opacity-20 disabled:pointer-events-none transition-all cursor-pointer"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Book Stage */}
      <div
        className="mag-flipbook-stage flex items-center justify-center"
        style={{
          transform: zoom > 1.02 ? `translate3d(${pan.x}px, ${pan.y}px, 0)` : undefined,
          transition: isDragging ? "none" : "transform 180ms ease-out",
          cursor: zoom > 1.02 ? (isDragging ? "grabbing" : "grab") : "default",
        }}
      >
        <div
          className={`relative flex gap-0 items-center justify-center transition-opacity duration-150 ${
            fadeTransition ? "opacity-40" : "opacity-100"
          } ${
            spreadIsDoubleForRender && !flip && currentSpread.length === 2
              ? "shadow-[0_12px_36px_-12px_rgba(28,25,23,0.28)]"
              : ""
          }`}
          style={{
            width: spreadIsDoubleForRender ? `${pageDisplayW * 2}px` : `${pageDisplayW}px`,
            height: `${pageDisplayH}px`,
            gap: "0px",
            transformStyle: "preserve-3d",
          }}
        >
          {/* DOUBLE-PAGE SPREAD & TRANSITION */}
          {spreadIsDoubleForRender ? (
            <>
              {/* LEFT BASE PAGE */}
              <div
                className="relative shrink-0 m-0 p-0 border-0"
                style={{ width: `${pageDisplayW}px`, height: `${pageDisplayH}px` }}
              >
                {flip?.direction === "prev" && flip.toSpread.length === 2 ? (
                  <PdfPageCanvas
                    pdfDoc={pdfDoc}
                    pageNumber={flip.toSpread[0]}
                    displayWidth={pageDisplayW}
                    displayHeight={pageDisplayH}
                    renderScale={renderScale}
                    dpr={dpr}
                    cache={cache}
                    searchQuery={searchQuery}
                    enableTextLayer={false}
                    elevated={false}
                    className="rounded-none border-0 m-0 p-0"
                  />
                ) : flip?.direction === "prev" && flip.toSpread.length === 1 ? (
                  <div className="w-full h-full" aria-hidden="true" />
                ) : currentSpread.length === 2 ? (
                  <PdfPageCanvas
                    pdfDoc={pdfDoc}
                    pageNumber={currentSpread[0]}
                    displayWidth={pageDisplayW}
                    displayHeight={pageDisplayH}
                    renderScale={renderScale}
                    dpr={dpr}
                    cache={cache}
                    searchQuery={searchQuery}
                    onTextLayerAvailability={onTextLayerAvailability}
                    elevated={false}
                    className="rounded-none border-0 m-0 p-0"
                  />
                ) : (
                  <div className="w-full h-full" aria-hidden="true" />
                )}

                {/* Temporary transition shadow (unmounted completely when flip ends) */}
                {flip && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/45 to-transparent"
                    style={{ opacity: foldShadowOpacity }}
                  />
                )}
              </div>

              {/* RIGHT BASE PAGE */}
              <div
                className="relative shrink-0 m-0 p-0 border-0"
                style={{ width: `${pageDisplayW}px`, height: `${pageDisplayH}px` }}
              >
                {flip?.direction === "next" && flip.toSpread.length > 0 ? (
                  <PdfPageCanvas
                    pdfDoc={pdfDoc}
                    pageNumber={flip.toSpread.length === 2 ? flip.toSpread[1] : flip.toSpread[0]}
                    displayWidth={pageDisplayW}
                    displayHeight={pageDisplayH}
                    renderScale={renderScale}
                    dpr={dpr}
                    cache={cache}
                    searchQuery={searchQuery}
                    enableTextLayer={false}
                    elevated={false}
                    className="rounded-none border-0 m-0 p-0"
                  />
                ) : currentSpread.length === 2 ? (
                  <PdfPageCanvas
                    pdfDoc={pdfDoc}
                    pageNumber={currentSpread[1]}
                    displayWidth={pageDisplayW}
                    displayHeight={pageDisplayH}
                    renderScale={renderScale}
                    dpr={dpr}
                    cache={cache}
                    searchQuery={searchQuery}
                    onTextLayerAvailability={onTextLayerAvailability}
                    elevated={false}
                    className="rounded-none border-0 m-0 p-0"
                  />
                ) : (
                  <PdfPageCanvas
                    pdfDoc={pdfDoc}
                    pageNumber={currentSpread[0]}
                    displayWidth={pageDisplayW}
                    displayHeight={pageDisplayH}
                    renderScale={renderScale}
                    dpr={dpr}
                    cache={cache}
                    searchQuery={searchQuery}
                    onTextLayerAvailability={onTextLayerAvailability}
                    className="rounded-[3px]"
                  />
                )}

                {/* Temporary transition shadow (unmounted completely when flip ends) */}
                {flip && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/45 to-transparent"
                    style={{ opacity: foldShadowOpacity }}
                  />
                )}
              </div>

              {/* 3D TURNING LEAF (Anchored on Center Seam — active ONLY during transitions) */}
              {flip && (
                <div
                  className="mag-flip-leaf pointer-events-none absolute top-0 z-20"
                  style={{
                    left: `${pageDisplayW}px`,
                    width: `${pageDisplayW}px`,
                    height: `${pageDisplayH}px`,
                    transformOrigin: "left center",
                    transform: `rotateY(${turnAngleDeg}deg)`,
                    transition: flip.settled
                      ? `transform ${flipDurationMs}ms ${READER_MOTION_EASINGS.pageTurn}`
                      : "none",
                  }}
                >
                  {/* FRONT FACE (Right side facing viewer before turn) */}
                  <div className="mag-flip-face rounded-none shadow-[0_14px_38px_-10px_rgba(0,0,0,0.38)]">
                    <PdfPageCanvas
                      pdfDoc={pdfDoc}
                      pageNumber={
                        flip.direction === "next"
                          ? flip.fromSpread[flip.fromSpread.length - 1]
                          : flip.toSpread[flip.toSpread.length - 1]
                      }
                      displayWidth={pageDisplayW}
                      displayHeight={pageDisplayH}
                      renderScale={renderScale}
                      dpr={dpr}
                      cache={cache}
                      enableTextLayer={false}
                      elevated={false}
                      className="rounded-none border-0 m-0 p-0"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/30 via-transparent to-black/15"
                      style={{ opacity: foldShadowOpacity }}
                    />
                  </div>

                  {/* BACK FACE (Left side revealed after rotating past 90deg) */}
                  <div className="mag-flip-face mag-flip-face-back rounded-none shadow-[0_14px_38px_-10px_rgba(0,0,0,0.38)]">
                    <PdfPageCanvas
                      pdfDoc={pdfDoc}
                      pageNumber={
                        flip.direction === "next" ? flip.toSpread[0] : flip.fromSpread[0]
                      }
                      displayWidth={pageDisplayW}
                      displayHeight={pageDisplayH}
                      renderScale={renderScale}
                      dpr={dpr}
                      cache={cache}
                      enableTextLayer={false}
                      elevated={false}
                      className="rounded-none border-0 m-0 p-0"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/30 via-transparent to-black/15"
                      style={{ opacity: foldShadowOpacity }}
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            /* SINGLE-PAGE FLIPBOOK (Mobile & Single-Page Desktop & Solo Cover) */
            <>
              {/* Underlying Next/Prev Page */}
              <div className="relative w-full h-full">
                <PdfPageCanvas
                  pdfDoc={pdfDoc}
                  pageNumber={
                    flip
                      ? flip.direction === "next"
                        ? flip.toSpread[0]
                        : flip.fromSpread[0]
                      : currentSpread[0]
                  }
                  displayWidth={pageDisplayW}
                  displayHeight={pageDisplayH}
                  renderScale={renderScale}
                  dpr={dpr}
                  cache={cache}
                  searchQuery={searchQuery}
                  enableTextLayer={!flip}
                  onTextLayerAvailability={onTextLayerAvailability}
                  className="rounded-[3px]"
                />
                {flip && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/40 to-transparent"
                    style={{ opacity: foldShadowOpacity }}
                  />
                )}
              </div>

              {/* 3D Turning Sheet for Single-Page Flip */}
              {flip && (
                <div
                  className="mag-flip-leaf pointer-events-none absolute inset-0 z-20"
                  style={{
                    transformOrigin: "left center",
                    transform: `rotateY(${turnAngleDeg * 0.92}deg)`,
                    transition: flip.settled
                      ? `transform ${flipDurationMs}ms ${READER_MOTION_EASINGS.pageTurn}`
                      : "none",
                  }}
                >
                  <div className="mag-flip-face rounded-[3px] shadow-[0_18px_42px_-12px_rgba(0,0,0,0.45)]">
                    <PdfPageCanvas
                      pdfDoc={pdfDoc}
                      pageNumber={
                        flip.direction === "next" ? flip.fromSpread[0] : flip.toSpread[0]
                      }
                      displayWidth={pageDisplayW}
                      displayHeight={pageDisplayH}
                      renderScale={renderScale}
                      dpr={dpr}
                      cache={cache}
                      enableTextLayer={false}
                      elevated={false}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-black/28"
                      style={{ opacity: foldShadowOpacity }}
                    />
                  </div>
                  <div className="mag-flip-face mag-flip-face-back rounded-[3px] bg-[#F5F1E8] shadow-[0_18px_42px_-12px_rgba(0,0,0,0.35)]">
                    <div className="w-full h-full bg-gradient-to-l from-black/[0.08] via-white/40 to-[#EFE9DD]" />
                  </div>
                </div>
              )}
            </>
          )}

          {/* Soft Edge Tap Zones (only active when unzoomed and unobtrusive) */}
          {zoom <= 1.02 && !flip && (
            <>
              {canPrev && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const sel = window.getSelection()?.toString();
                    if (!sel) triggerTurn("prev");
                  }}
                  aria-label="पिछले पृष्ठ पर जाएं"
                  className="absolute inset-y-0 left-0 w-[14%] z-10 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]/50 bg-transparent"
                  tabIndex={-1}
                />
              )}
              {canNext && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const sel = window.getSelection()?.toString();
                    if (!sel) triggerTurn("next");
                  }}
                  aria-label="अगले पृष्ठ पर जाएं"
                  className="absolute inset-y-0 right-0 w-[14%] z-10 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]/50 bg-transparent"
                  tabIndex={-1}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
