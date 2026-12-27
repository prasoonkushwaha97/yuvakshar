"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Move, RotateCcw, Upload, X, ZoomIn, ZoomOut } from "lucide-react";
import {
  ALLOWED_COVER_MIMES,
  COVER_ASPECT_RATIO,
  MAX_COVER_UPLOAD_BYTES,
  MIN_COVER_HEIGHT,
  MIN_COVER_WIDTH,
  RECOMMENDED_COVER_HEIGHT,
  RECOMMENDED_COVER_WIDTH,
  computeCoverCropGeometry,
  isAllowedCoverMime,
} from "@/lib/profile/coverPhoto";

interface CoverCropModalProps {
  open: boolean;
  initialFile: File | null;
  saving: boolean;
  uploadProgress: number;
  error: string | null;
  onClose: () => void;
  onSave: (croppedFile: File) => Promise<void>;
}

export default function CoverCropModal({
  open,
  initialFile,
  saving,
  uploadProgress,
  error: serverError,
  onClose,
  onSave,
}: CoverCropModalProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 600, h: 200 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const dragStartRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const loadSelectedFile = useCallback((file: File | null) => {
    setLocalError(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setNaturalSize({ w: 0, h: 0 });

    if (!file) {
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }

    if (!isAllowedCoverMime(file.type)) {
      setLocalError("केवल JPEG, PNG या WebP छवियाँ स्वीकार्य हैं।");
      return;
    }

    if (file.size > MAX_COVER_UPLOAD_BYTES) {
      setLocalError("फ़ाइल का आकार 5 MB से कम होना चाहिए।");
      return;
    }

    const objUrl = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objUrl;
    });
  }, []);

  useEffect(() => {
    if (open) {
      loadSelectedFile(initialFile);
    } else {
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setLocalError(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    }
  }, [open, initialFile, loadSelectedFile]);

  // Measure interactive 3:1 crop viewport
  useEffect(() => {
    if (!open || !frameRef.current) return;
    const el = frameRef.current;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setFrameSize({ w: rect.width, h: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, previewUrl]);

  // Escape dismissal & scroll lock
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, saving, onClose]);

  if (!open) return null;

  const geometry =
    naturalSize.w > 0 && naturalSize.h > 0
      ? computeCoverCropGeometry(
          naturalSize.w,
          naturalSize.h,
          frameSize.w,
          frameSize.h,
          zoom,
          offset.x,
          offset.y
        )
      : null;

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    imgRef.current = img;
    if (img.naturalWidth < MIN_COVER_WIDTH || img.naturalHeight < MIN_COVER_HEIGHT) {
      setLocalError(
        `छवि का रिज़ॉल्यूशन कम से कम ${MIN_COVER_WIDTH} × ${MIN_COVER_HEIGHT} px होना चाहिए।`
      );
      setNaturalSize({ w: 0, h: 0 });
      return;
    }
    setLocalError(null);
    setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!geometry || saving) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: geometry.clampedX,
      origY: geometry.clampedY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || !geometry) return;
    const dx = e.clientX - dragStartRef.current.startX;
    const dy = e.clientY - dragStartRef.current.startY;
    const next = computeCoverCropGeometry(
      naturalSize.w,
      naturalSize.h,
      frameSize.w,
      frameSize.h,
      zoom,
      dragStartRef.current.origX + dx,
      dragStartRef.current.origY + dy
    );
    setOffset({ x: next.clampedX, y: next.clampedY });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleZoomChange = (nextZoom: number) => {
    const clampedZoom = Math.max(1, Math.min(2.5, nextZoom));
    setZoom(clampedZoom);
    if (naturalSize.w > 0 && naturalSize.h > 0) {
      const next = computeCoverCropGeometry(
        naturalSize.w,
        naturalSize.h,
        frameSize.w,
        frameSize.h,
        clampedZoom,
        offset.x,
        offset.y
      );
      setOffset({ x: next.clampedX, y: next.clampedY });
    }
  };

  const handleExportAndSave = async () => {
    const img = imgRef.current;
    if (!img || !geometry || saving || localError) return;

    const canvas = document.createElement("canvas");
    canvas.width = RECOMMENDED_COVER_WIDTH;
    canvas.height = RECOMMENDED_COVER_HEIGHT;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) {
      setLocalError("कवर फ़ोटो तैयार नहीं हो सकी।");
      return;
    }

    // Export using exact same normalized geometry scaled up to 1500x500 (strips all EXIF/metadata)
    const scaleX = RECOMMENDED_COVER_WIDTH / Math.max(1, frameSize.w);
    const scaleY = RECOMMENDED_COVER_HEIGHT / Math.max(1, frameSize.h);
    const drawW = geometry.drawWidth * scaleX;
    const drawH = geometry.drawHeight * scaleY;
    const drawX = (RECOMMENDED_COVER_WIDTH - drawW) / 2 + geometry.clampedX * scaleX;
    const drawY = (RECOMMENDED_COVER_HEIGHT - drawH) / 2 + geometry.clampedY * scaleY;

    ctx.fillStyle = "#EAE4D9";
    ctx.fillRect(0, 0, RECOMMENDED_COVER_WIDTH, RECOMMENDED_COVER_HEIGHT);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", 0.86)
    );
    if (!blob) {
      setLocalError("छवि को ऑप्टिमाइज़ करने में समस्या आई।");
      return;
    }

    const croppedFile = new File([blob], "cover.webp", { type: "image/webp" });
    await onSave(croppedFile);
  };

  const displayError = localError || serverError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="कवर फ़ोटो समायोजित करें"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-[#FDFCF7] dark:bg-[#0D111A] text-stone-900 dark:text-stone-100 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-200/80 dark:border-stone-800">
          <h2 className="font-serif font-semibold text-base">
            कवर फ़ोटो समायोजित करें
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="बंद करें"
            className="w-8 h-8 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-200/60 dark:hover:bg-stone-800 disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Interactive 3:1 Crop Preview Frame */}
          <div
            ref={frameRef}
            onPointerDown={previewUrl && geometry ? handlePointerDown : undefined}
            onPointerMove={previewUrl && geometry ? handlePointerMove : undefined}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) loadSelectedFile(dropped);
            }}
            className={`relative w-full overflow-hidden rounded-xl border border-stone-200 dark:border-stone-800 bg-[#EFE9DD] dark:bg-stone-900 select-none touch-none ${
              previewUrl && geometry
                ? isDragging
                  ? "cursor-grabbing"
                  : "cursor-grab"
                : "cursor-pointer"
            }`}
            style={{ aspectRatio: `${COVER_ASPECT_RATIO} / 1` }}
            onClick={() => {
              if (!previewUrl && !saving) fileInputRef.current?.click();
            }}
          >
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="कवर पूर्वावलोकन"
                onLoad={handleImageLoad}
                draggable={false}
                className="absolute top-1/2 left-1/2 max-w-none pointer-events-none"
                style={
                  geometry
                    ? {
                        width: `${geometry.drawWidth}px`,
                        height: `${geometry.drawHeight}px`,
                        transform: `translate(calc(-50% + ${geometry.clampedX}px), calc(-50% + ${geometry.clampedY}px))`,
                      }
                    : { width: "100%", height: "100%", objectFit: "cover", transform: "translate(-50%, -50%)" }
                }
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-center px-4">
                <Upload className="w-6 h-6 text-stone-400" strokeWidth={1.6} />
                <p className="text-sm font-medium text-stone-600 dark:text-stone-300">
                  कवर फ़ोटो चुनें या यहाँ ड्रैग करें
                </p>
                <p className="text-[11px] text-stone-400">
                  अनुशंसित: {RECOMMENDED_COVER_WIDTH} × {RECOMMENDED_COVER_HEIGHT} px · JPEG, PNG, WebP (अधिकतम 5 MB)
                </p>
              </div>
            )}

            {previewUrl && geometry && !saving && (
              <div className="pointer-events-none absolute bottom-2 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 text-white text-[11px] backdrop-blur-sm">
                <Move className="w-3 h-3" />
                <span>खींचकर स्थिति बदलें</span>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_COVER_MIMES.join(",")}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;
              if (file) loadSelectedFile(file);
              e.target.value = "";
            }}
          />

          {/* Compact Controls Row */}
          {previewUrl && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[180px] max-w-xs">
                <button
                  type="button"
                  disabled={saving || zoom <= 1}
                  onClick={() => handleZoomChange(zoom - 0.15)}
                  aria-label="ज़ूम घटाएं"
                  className="p-1.5 rounded-full hover:bg-stone-200/70 dark:hover:bg-stone-800 disabled:opacity-35 cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <input
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.05}
                  value={zoom}
                  disabled={saving}
                  onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                  aria-label="ज़ूम स्तर"
                  className="flex-1 accent-[#C2410C] cursor-pointer"
                />
                <button
                  type="button"
                  disabled={saving || zoom >= 2.5}
                  onClick={() => handleZoomChange(zoom + 0.15)}
                  aria-label="ज़ूम बढ़ाएं"
                  className="p-1.5 rounded-full hover:bg-stone-200/70 dark:hover:bg-stone-800 disabled:opacity-35 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-800 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  रीसेट
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-800 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  दूसरी छवि
                </button>
              </div>
            </div>
          )}

          {displayError && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {displayError}
            </p>
          )}

          {saving && (
            <div className="space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
                <div
                  className="h-full bg-[#C2410C] rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(15, uploadProgress)}%` }}
                />
              </div>
              <p className="text-[11px] text-stone-500">
                कवर फ़ोटो ऑप्टिमाइज़ और सहेजी जा रही है…
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-stone-200/80 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40">
          <span className="text-[11px] text-stone-400 hidden sm:inline">
            अनुशंसित: {RECOMMENDED_COVER_WIDTH} × {RECOMMENDED_COVER_HEIGHT} px · JPEG, PNG, WebP
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-800 cursor-pointer"
            >
              रद्द करें
            </button>
            <button
              type="button"
              disabled={saving || !previewUrl || !geometry || Boolean(localError)}
              onClick={handleExportAndSave}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#1C1917] hover:bg-[#C2410C] dark:bg-stone-100 dark:text-[#0B0F17] dark:hover:bg-[#EA580C] dark:hover:text-white text-[#FDFCF7] text-xs font-medium transition-colors disabled:opacity-40 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{saving ? "सहेजा जा रहा है…" : "कवर सहेजें"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
