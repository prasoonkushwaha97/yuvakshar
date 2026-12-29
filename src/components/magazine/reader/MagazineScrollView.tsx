"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { BoundedPageRenderCache } from "@/lib/magazine/renderCache";
import PdfPageCanvas from "./PdfPageCanvas";
import { computeFitScale } from "./spreadUtils";

export interface MagazineScrollViewProps {
  pdfDoc: PDFDocumentProxy;
  numPages: number;
  currentPage: number;
  scrollTargetToken: number;
  scrollTargetPage: number;
  basePageWidth: number;
  basePageHeight: number;
  containerWidth: number;
  containerHeight: number;
  fitMode: "width" | "page";
  zoom: number;
  dpr: number;
  cache: BoundedPageRenderCache;
  searchQuery: string;
  onActivePageChange: (page: number) => void;
  onTextLayerAvailability?: (hasText: boolean) => void;
  onContainerTap?: () => void;
}

const VIRTUAL_BUFFER = 2;

export default function MagazineScrollView({
  pdfDoc,
  numPages,
  currentPage,
  scrollTargetToken,
  scrollTargetPage,
  basePageWidth,
  basePageHeight,
  containerWidth,
  containerHeight,
  fitMode,
  zoom,
  dpr,
  cache,
  searchQuery,
  onActivePageChange,
  onTextLayerAvailability,
  onContainerTap,
}: MagazineScrollViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const isProgrammaticScrollRef = useRef(false);
  const [visibleCenter, setVisibleCenter] = useState(currentPage);

  const fitScale = useMemo(
    () =>
      computeFitScale(
        basePageWidth,
        basePageHeight,
        containerWidth,
        containerHeight,
        fitMode,
        false
      ),
    [basePageWidth, basePageHeight, containerWidth, containerHeight, fitMode]
  );

  const renderScale = useMemo(
    () => Math.max(0.35, Math.min(3.5, fitScale * zoom)),
    [fitScale, zoom]
  );

  const pageDisplayW = Math.round(basePageWidth * renderScale);
  const pageDisplayH = Math.round(basePageHeight * renderScale);

  const pageNumbers = useMemo(
    () => Array.from({ length: Math.max(1, numPages) }, (_, i) => i + 1),
    [numPages]
  );

  // Jump cleanly to requested page (mode switch, deep link, TOC, page input)
  useEffect(() => {
    const target = Math.max(1, Math.min(numPages, scrollTargetPage));
    const el = pageRefs.current.get(target);
    if (!el || !scrollContainerRef.current) return;

    isProgrammaticScrollRef.current = true;
    setVisibleCenter(target);
    el.scrollIntoView({ behavior: scrollTargetToken === 0 ? "auto" : "smooth", block: "start" });

    const timer = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 550);
    return () => window.clearTimeout(timer);
  }, [scrollTargetToken, scrollTargetPage, numPages]);

  // Accurate IntersectionObserver tracking active visible page
  useEffect(() => {
    const root = scrollContainerRef.current;
    if (!root) return;

    const ratios = new Map<number, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const pAttr = entry.target.getAttribute("data-scroll-page");
          if (!pAttr) continue;
          const pNum = parseInt(pAttr, 10);
          if (!Number.isFinite(pNum)) continue;
          if (entry.isIntersecting) ratios.set(pNum, entry.intersectionRatio);
          else ratios.delete(pNum);
        }

        if (ratios.size === 0 || isProgrammaticScrollRef.current) return;
        let bestPage = 1;
        let bestRatio = -1;
        for (const [p, r] of ratios.entries()) {
          if (r > bestRatio || (r === bestRatio && p < bestPage)) {
            bestRatio = r;
            bestPage = p;
          }
        }
        setVisibleCenter(bestPage);
        onActivePageChange(bestPage);
      },
      {
        root,
        rootMargin: "-15% 0px -15% 0px",
        threshold: [0.1, 0.35, 0.6, 0.85],
      }
    );

    for (const el of pageRefs.current.values()) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [pageNumbers, pageDisplayH, onActivePageChange]);

  return (
    <div
      ref={scrollContainerRef}
      onClick={(e) => {
        if (e.target === scrollContainerRef.current) onContainerTap?.();
      }}
      role="region"
      aria-label="पत्रिका निरंतर स्क्रॉल व्यू"
      className="w-full h-full overflow-y-auto overflow-x-auto px-3 sm:px-6 py-6 sm:py-8 scroll-smooth"
    >
      <div className="flex flex-col items-center gap-6 sm:gap-8 min-w-max mx-auto pb-16">
        {pageNumbers.map((pageNum) => {
          const inWindow =
            Math.abs(pageNum - visibleCenter) <= VIRTUAL_BUFFER ||
            Math.abs(pageNum - currentPage) <= 1;

          return (
            <div
              key={pageNum}
              data-scroll-page={pageNum}
              ref={(el) => {
                if (el) pageRefs.current.set(pageNum, el);
                else pageRefs.current.delete(pageNum);
              }}
              className="relative flex flex-col items-center scroll-mt-4"
            >
              {inWindow ? (
                <PdfPageCanvas
                  pdfDoc={pdfDoc}
                  pageNumber={pageNum}
                  displayWidth={pageDisplayW}
                  displayHeight={pageDisplayH}
                  renderScale={renderScale}
                  dpr={dpr}
                  cache={cache}
                  searchQuery={searchQuery}
                  onTextLayerAvailability={onTextLayerAvailability}
                  className="rounded-[3px]"
                />
              ) : (
                <div
                  aria-label={`पृष्ठ ${pageNum} प्लेसहोल्डर`}
                  className="bg-white/95 rounded-[3px] shadow-[0_8px_24px_-12px_rgba(28,25,23,0.18)] flex items-center justify-center border border-[#E7E0D2]/70"
                  style={{ width: `${pageDisplayW}px`, height: `${pageDisplayH}px` }}
                >
                  <span className="text-xs font-medium text-[#A8A29E] tabular-nums">
                    पृष्ठ {pageNum}
                  </span>
                </div>
              )}
              <span className="mt-2 text-[11px] text-[#78716C] dark:text-[#A1A1AA] tabular-nums">
                {pageNum} / {numPages}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
