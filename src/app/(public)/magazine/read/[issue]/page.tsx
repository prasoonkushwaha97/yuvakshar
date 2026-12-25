"use client";

import React, { useState, useEffect, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { motion, AnimatePresence, type PanInfo } from "framer-motion";
import { useCms } from "@/store/CmsContext";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  ZoomIn,
  ZoomOut,
  Maximize,
  Minimize,
  Grid,
  X,
} from "lucide-react";
import type { MagazineIssue } from "@/store/types";

export default function MagazineReaderPage() {
  const { issue } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { magazines } = useCms();

  const issueKey = Array.isArray(issue) ? issue[0] : issue;
  const mag = magazines.find(
    (m) => m.id === issueKey || (m as MagazineIssue & { slug?: string }).slug === issueKey
  ) as MagazineIssue | undefined;

  const initialPage = parseInt(searchParams.get("page") || "1", 10) - 1;
  const [currentPage, setCurrentPage] = useState(Math.max(0, Number.isFinite(initialPage) ? initialPage : 0));
  const [viewMode, setViewMode] = useState<"single" | "double">("single");
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [showControls, setShowControls] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const totalPages = mag?.pages?.length || 0;
  const step = viewMode === "double" ? 2 : 1;

  // Restore reading progress on load
  useEffect(() => {
    if (mag && mag.pages?.length) {
      const saved = localStorage.getItem(`yuvakshar_mag_${mag.id}`);
      if (saved && !searchParams.get("page")) {
        try {
          const progress = JSON.parse(saved) as { page?: number };
          if (typeof progress.page === "number" && progress.page >= 0 && progress.page < mag.pages.length) {
            setCurrentPage(progress.page);
          }
        } catch {
          // ignore corrupted storage entry
        }
      }
    }
  }, [mag, searchParams]);

  // Persist reading progress
  useEffect(() => {
    if (mag) {
      localStorage.setItem(
        `yuvakshar_mag_${mag.id}`,
        JSON.stringify({ page: currentPage, date: new Date().toISOString() })
      );
    }
  }, [currentPage, mag]);

  // Fullscreen sync
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch((err) => {
        console.error(`Fullscreen error: ${err instanceof Error ? err.message : "unknown"}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  const handleNextPage = () => {
    if (totalPages === 0) return;
    setCurrentPage((p) => {
      const next = p + step;
      return next < totalPages ? next : p;
    });
    setZoomLevel(1);
  };

  const handlePrevPage = () => {
    setCurrentPage((p) => Math.max(0, p - step));
    setZoomLevel(1);
  };

  const [[page, direction], setPage] = useState([currentPage, 0]);
  useEffect(() => {
    setPage((prev) => [currentPage, currentPage >= prev[0] ? 1 : -1]);
  }, [currentPage]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        setCurrentPage((p) => (totalPages > 0 && p + step < totalPages ? p + step : p));
        setZoomLevel(1);
      }
      if (e.key === "ArrowLeft") {
        setCurrentPage((p) => Math.max(0, p - step));
        setZoomLevel(1);
      }
      if (e.key === "Escape") {
        if (showThumbnails) setShowThumbnails(false);
        else if (zoomLevel > 1) setZoomLevel(1);
        else router.back();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [totalPages, step, showThumbnails, zoomLevel, router]);

  if (!mag || !mag.pages || mag.pages.length === 0) {
    return (
      <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#050505] text-white px-4 text-center">
        <h2 className="text-xl sm:text-2xl font-bold font-serif mb-4">अंक पढ़ने के लिए उपलब्ध नहीं है</h2>
        <button
          type="button"
          onClick={() => router.back()}
          className="text-[#f97316] hover:underline flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> वापस जाएँ
        </button>
      </div>
    );
  }

  const zoomIn = () => setZoomLevel((z) => Math.min(z + 0.5, 3));
  const zoomOut = () => setZoomLevel((z) => Math.max(z - 0.5, 1));

  const handleDragEnd = (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const swipe = Math.abs(info.offset.x) * info.velocity.x;
    if (swipe < -100) handleNextPage();
    else if (swipe > 100) handlePrevPage();
  };

  const variants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 600 : -600,
      opacity: 0,
      scale: 0.97,
    }),
    center: { zIndex: 1, x: 0, opacity: 1, scale: 1 },
    exit: (dir: number) => ({
      zIndex: 0,
      x: dir < 0 ? 600 : -600,
      opacity: 0,
      scale: 0.97,
    }),
  };

  const toggleControls = () => setShowControls((s) => !s);
  const secondPageIdx = viewMode === "double" && currentPage + 1 < totalPages ? currentPage + 1 : null;
  const displayRange = secondPageIdx !== null ? `${currentPage + 1}–${secondPageIdx + 1}` : `${currentPage + 1}`;
  const progressPercentage = (((secondPageIdx ?? currentPage) + 1) / totalPages) * 100;

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed inset-0 z-[100] bg-[#050505] text-slate-200 overflow-hidden font-sans select-none touch-none"
    >
      {/* READER CONTENT */}
      <div className="absolute inset-0 flex items-center justify-center cursor-pointer" onClick={toggleControls}>
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={`${page}-${viewMode}`}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ x: { type: "spring", stiffness: 300, damping: 30 }, opacity: { duration: 0.25 } }}
            drag={zoomLevel === 1 ? "x" : true}
            dragConstraints={zoomLevel === 1 ? { left: 0, right: 0 } : undefined}
            dragElastic={0.8}
            onDragEnd={zoomLevel === 1 ? handleDragEnd : undefined}
            className="absolute inset-0 flex items-center justify-center gap-3 p-2 md:p-10"
          >
            <motion.img
              src={mag.pages[currentPage]}
              alt={`पृष्ठ ${currentPage + 1}`}
              animate={{ scale: zoomLevel }}
              transition={{ type: "tween", duration: 0.2 }}
              className={`${
                secondPageIdx !== null ? "max-w-[48%]" : "max-w-full"
              } max-h-full object-contain shadow-2xl pointer-events-auto origin-center cursor-grab active:cursor-grabbing bg-white rounded-sm`}
              draggable={false}
              onClick={(e) => {
                e.stopPropagation();
                if (zoomLevel === 1) toggleControls();
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (zoomLevel === 1) zoomIn();
                else setZoomLevel(1);
              }}
            />
            {secondPageIdx !== null && (
              <motion.img
                src={mag.pages[secondPageIdx]}
                alt={`पृष्ठ ${secondPageIdx + 1}`}
                animate={{ scale: zoomLevel }}
                transition={{ type: "tween", duration: 0.2 }}
                className="hidden lg:block max-w-[48%] max-h-full object-contain shadow-2xl pointer-events-auto origin-center cursor-grab active:cursor-grabbing bg-white rounded-sm"
                draggable={false}
                onClick={(e) => {
                  e.stopPropagation();
                  if (zoomLevel === 1) toggleControls();
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* OVERLAY CONTROLS */}
      <AnimatePresence>
        {showControls && (
          <>
            {/* TOP BAR */}
            <motion.div
              initial={{ y: -80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -80, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="absolute top-0 inset-x-0 h-16 bg-gradient-to-b from-black/85 to-transparent flex items-center justify-between px-4 sm:px-6 z-40"
            >
              <div className="flex items-center gap-4 min-w-0">
                <button
                  type="button"
                  onClick={() => router.back()}
                  aria-label="वापस जाएँ"
                  className="p-2.5 hover:bg-white/20 rounded-full transition-colors bg-black/40 text-white cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="hidden md:block text-white font-serif truncate">
                  <h1 className="font-bold text-lg leading-tight truncate max-w-[300px] lg:max-w-[460px]">
                    {mag.issue}
                  </h1>
                  {mag.edition && <p className="text-xs text-white/60 font-sans">{mag.edition}</p>}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Single / Double Page Spread Toggle (Desktop) */}
                <button
                  type="button"
                  onClick={() => {
                    setViewMode((m) => (m === "single" ? "double" : "single"));
                    setZoomLevel(1);
                  }}
                  aria-label={viewMode === "single" ? "दोहरा पृष्ठ दृश्य" : "एकल पृष्ठ दृश्य"}
                  title={viewMode === "single" ? "दोहरा पृष्ठ" : "एकल पृष्ठ"}
                  className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 hover:bg-white/20 rounded-full transition-colors bg-black/40 text-white text-xs font-semibold cursor-pointer"
                >
                  {viewMode === "single" ? <BookOpen className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                  <span>{viewMode === "single" ? "दोहरा पृष्ठ" : "एकल पृष्ठ"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowThumbnails(true)}
                  aria-label="सभी पृष्ठ देखें"
                  className="px-3 py-2 hover:bg-white/20 rounded-full transition-colors bg-black/40 text-white flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Grid className="w-4 h-4" />
                  <span className="hidden sm:inline">अनुक्रमणिका</span>
                </button>

                <button
                  type="button"
                  onClick={zoomOut}
                  disabled={zoomLevel <= 1}
                  aria-label="ज़ूम आउट"
                  className="p-2.5 hover:bg-white/20 rounded-full transition-colors bg-black/40 disabled:opacity-30 text-white hidden md:block cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={zoomIn}
                  disabled={zoomLevel >= 3}
                  aria-label="ज़ूम इन"
                  className="p-2.5 hover:bg-white/20 rounded-full transition-colors bg-black/40 disabled:opacity-30 text-white hidden md:block cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label="पूर्ण स्क्रीन"
                  className="p-2.5 hover:bg-white/20 rounded-full transition-colors bg-black/40 hidden md:block text-white cursor-pointer"
                >
                  {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                </button>
              </div>
            </motion.div>

            {/* BOTTOM BAR */}
            <motion.div
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/85 to-transparent pt-14 pb-6 px-4 sm:px-6 z-40"
            >
              <div className="max-w-3xl mx-auto flex flex-col items-center">
                <div className="flex items-center justify-between w-full mb-4">
                  <button
                    type="button"
                    onClick={handlePrevPage}
                    disabled={currentPage === 0}
                    aria-label="पिछला पृष्ठ"
                    className="p-3 hover:bg-white/20 rounded-full transition-all disabled:opacity-25 bg-black/50 text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  <div className="text-center">
                    <span className="text-lg sm:text-xl font-bold font-serif text-white tabular-nums">
                      {displayRange} <span className="text-white/40 text-sm font-normal">/ {totalPages}</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleNextPage}
                    disabled={currentPage + step >= totalPages}
                    aria-label="अगला पृष्ठ"
                    className="p-3 hover:bg-white/20 rounded-full transition-all disabled:opacity-25 bg-black/50 text-white cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                <div
                  role="progressbar"
                  aria-valuenow={Math.round(progressPercentage)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden relative cursor-pointer"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const percentage = (e.clientX - rect.left) / rect.width;
                    const newPage = Math.min(Math.max(0, Math.floor(percentage * totalPages)), totalPages - 1);
                    setCurrentPage(newPage);
                    setZoomLevel(1);
                  }}
                >
                  <div
                    className="absolute left-0 top-0 bottom-0 bg-[#f97316] transition-all duration-300 ease-out"
                    style={{ width: `${progressPercentage}%` }}
                  />
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* THUMBNAILS DRAWER */}
      <AnimatePresence>
        {showThumbnails && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowThumbnails(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="absolute top-0 right-0 bottom-0 w-full max-w-sm bg-[#0A0A0A] border-l border-white/10 z-50 flex flex-col shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-label="सभी पृष्ठ"
            >
              <div className="p-5 border-b border-white/10 flex items-center justify-between">
                <h3 className="text-lg font-bold font-serif text-white flex items-center gap-2">
                  <Grid className="w-4 h-4 text-[#f97316]" /> सभी पृष्ठ ({totalPages})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowThumbnails(false)}
                  aria-label="बंद करें"
                  className="p-2 hover:bg-white/10 rounded-full transition-colors text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 grid grid-cols-2 gap-3.5">
                {mag.pages.map((pageImg, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => {
                      setCurrentPage(idx);
                      setZoomLevel(1);
                      setShowThumbnails(false);
                    }}
                    className={`cursor-pointer group rounded-sm overflow-hidden border-2 transition-all relative aspect-[1/1.4] ${
                      currentPage === idx || secondPageIdx === idx
                        ? "border-[#f97316]"
                        : "border-transparent hover:border-white/30"
                    }`}
                  >
                    <Image
                      src={pageImg}
                      alt={`पृष्ठ ${idx + 1}`}
                      fill
                      unoptimized
                      className={`object-cover ${currentPage === idx ? "opacity-100" : "opacity-65 group-hover:opacity-100"}`}
                      sizes="180px"
                    />
                    <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 to-transparent p-1.5 text-center text-[11px] font-semibold text-white">
                      पृष्ठ {idx + 1}
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
