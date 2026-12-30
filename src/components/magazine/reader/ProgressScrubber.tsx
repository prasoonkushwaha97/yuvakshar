"use client";

import React, { useCallback, useRef, useState } from "react";

export interface ProgressScrubberProps {
  currentPage: number;
  numPages: number;
  onSeek: (page: number) => void;
  isDarkChrome?: boolean;
}

/**
 * Interactive, ultra-slim draggable reading progress scrubber.
 * Shows a crisp target page preview while dragging and commits the actual
 * page render only when released (zero wasted intermediate canvas renders).
 */
export default function ProgressScrubber({
  currentPage,
  numPages,
  onSeek,
  isDarkChrome = false,
}: ProgressScrubberProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [previewPage, setPreviewPage] = useState<number | null>(null);
  const [hoverPage, setHoverPage] = useState<number | null>(null);

  const safeTotal = Math.max(1, numPages);
  const displayPage = previewPage ?? currentPage;
  const pct =
    safeTotal <= 1 ? 100 : Math.max(0, Math.min(100, ((displayPage - 1) / (safeTotal - 1)) * 100));

  const pageFromClientX = useCallback(
    (clientX: number): number => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return currentPage;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return Math.max(1, Math.min(safeTotal, Math.round(ratio * (safeTotal - 1)) + 1));
    },
    [currentPage, safeTotal]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (safeTotal <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    setPreviewPage(pageFromClientX(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pageFromClientX(e.clientX);
    if (dragging) {
      setPreviewPage(p);
    } else {
      setHoverPage(p);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const target = pageFromClientX(e.clientX);
    setDragging(false);
    setPreviewPage(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (target !== currentPage) {
      onSeek(target);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onSeek(Math.min(safeTotal, currentPage + 1));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onSeek(Math.max(1, currentPage - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      onSeek(1);
    } else if (e.key === "End") {
      e.preventDefault();
      onSeek(safeTotal);
    }
  };

  const tooltipPage = previewPage ?? hoverPage;
  const tooltipPct =
    tooltipPage && safeTotal > 1
      ? Math.max(4, Math.min(96, ((tooltipPage - 1) / (safeTotal - 1)) * 100))
      : 50;

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label="पठन प्रगति"
      aria-valuemin={1}
      aria-valuemax={safeTotal}
      aria-valuenow={displayPage}
      aria-valuetext={`पृष्ठ ${displayPage} / ${safeTotal}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        setDragging(false);
        setPreviewPage(null);
      }}
      onPointerLeave={() => {
        if (!dragging) setHoverPage(null);
      }}
      onKeyDown={handleKeyDown}
      className="group relative h-3 w-full cursor-pointer touch-none select-none flex items-center -mt-1.5 z-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]/50"
    >
      {/* Floating Page Preview Pill */}
      {tooltipPage !== null && (
        <div
          aria-hidden="true"
          style={{ left: `${tooltipPct}%` }}
          className={`pointer-events-none absolute -top-8 -translate-x-1/2 rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums shadow-md whitespace-nowrap transition-opacity duration-100 ${
            isDarkChrome
              ? "bg-stone-100 text-stone-900"
              : "bg-[#1C1917] text-[#FAF7F2]"
          }`}
        >
          पृष्ठ {tooltipPage} / {safeTotal}
        </div>
      )}

      {/* Track */}
      <div
        className={`relative w-full h-[2px] group-hover:h-[4px] transition-all duration-150 ${
          isDarkChrome ? "bg-white/15" : "bg-black/10"
        }`}
      >
        <div
          className="h-full bg-[#C2410C] transition-[width] duration-75"
          style={{ width: `${pct}%` }}
        />
        <div
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-[#C2410C] shadow-sm transition-transform duration-150 ${
            dragging ? "scale-125" : "scale-0 group-hover:scale-100"
          }`}
          style={{ left: `${pct}%` }}
        />
      </div>
    </div>
  );
}
