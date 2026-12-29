"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Copy,
  Eye,
  ImagePlus,
  Loader2,
  RotateCcw,
  RotateCw,
  Save,
  Undo2,
  Redo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  CREATIVE_SIZE_REGISTRY,
  DEFAULT_CREATIVE_EDIT_STATE,
  formatDimensionKey,
  getCompatibleSlotsForDimensions,
  type AdCreativeAsset,
  type CreativeDevice,
  type CreativeEditState,
  type CreativeFitMode,
} from "@/lib/ads/creativeRegistry";
import { formatFileSize } from "@/lib/ads/creativeOptimizer";
import {
  getCreativeSignedSourceUrl,
  saveAdCreativeAsset,
  uploadAdCreativeOriginal,
} from "@/lib/actions/adCreativeActions";
import type { AdPrivateAdvertiser } from "@/lib/ads/adEngine";

interface AdCreativeEditorModalProps {
  open: boolean;
  hi: boolean;
  advertisers: AdPrivateAdvertiser[];
  /** When opening for a specific slot/device, lock exact required target dimensions. */
  lockedWidth?: number | null;
  lockedHeight?: number | null;
  defaultDeviceHint?: CreativeDevice | "both";
  defaultAdvertiserId?: string | null;
  /** Existing creative to edit non-destructively. */
  editingCreative?: AdCreativeAsset | null;
  activeUsageCount?: number;
  onClose: () => void;
  onSaved: (creative: AdCreativeAsset) => void;
}

export default function AdCreativeEditorModal({
  open,
  hi,
  advertisers,
  lockedWidth,
  lockedHeight,
  defaultDeviceHint = "desktop",
  defaultAdvertiserId = null,
  editingCreative = null,
  activeUsageCount = 0,
  onClose,
  onSaved,
}: AdCreativeEditorModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const isLocked = Boolean(lockedWidth && lockedHeight);
  const [targetWidth, setTargetWidth] = useState<number>(lockedWidth || editingCreative?.width || 970);
  const [targetHeight, setTargetHeight] = useState<number>(lockedHeight || editingCreative?.height || 90);
  const [name, setName] = useState<string>(editingCreative?.name || "");
  const [advertiserId, setAdvertiserId] = useState<string>(editingCreative?.advertiserId || defaultAdvertiserId || "");
  const [deviceHint, setDeviceHint] = useState<CreativeDevice | "both">(
    editingCreative?.deviceHint || defaultDeviceHint
  );

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>("");
  const [sourceStoragePath, setSourceStoragePath] = useState<string | null>(
    editingCreative?.sourceStoragePath || null
  );
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(
    editingCreative?.sourceWidth && editingCreative?.sourceHeight
      ? { w: editingCreative.sourceWidth, h: editingCreative.sourceHeight }
      : null
  );
  const [loadingSource, setLoadingSource] = useState(false);

  const [editState, setEditState] = useState<CreativeEditState>(
    editingCreative?.editState || DEFAULT_CREATIVE_EDIT_STATE
  );
  const [history, setHistory] = useState<CreativeEditState[]>([
    editingCreative?.editState || DEFAULT_CREATIVE_EDIT_STATE,
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const [previewOriginal, setPreviewOriginal] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setPreviewOriginal(false);
    setUploadProgress(0);
    setSourceFile(null);

    if (editingCreative) {
      const nextState = editingCreative.editState || DEFAULT_CREATIVE_EDIT_STATE;
      setTargetWidth(lockedWidth || editingCreative.width);
      setTargetHeight(lockedHeight || editingCreative.height);
      setName(editingCreative.name);
      setAdvertiserId(editingCreative.advertiserId || "");
      setDeviceHint(editingCreative.deviceHint || defaultDeviceHint);
      setSourceStoragePath(editingCreative.sourceStoragePath || null);
      setEditState(nextState);
      setHistory([nextState]);
      setHistoryIdx(0);

      // Reopen private original when available; otherwise fall back to published asset URL
      setLoadingSource(true);
      const loadSrc = async () => {
        try {
          if (editingCreative.sourceStoragePath) {
            const signed = await getCreativeSignedSourceUrl(editingCreative.sourceStoragePath);
            if (signed.success && signed.url) {
              setSourceUrl(signed.url);
              return;
            }
          }
          setSourceUrl(editingCreative.publicUrl);
        } finally {
          setLoadingSource(false);
        }
      };
      loadSrc();
    } else {
      setTargetWidth(lockedWidth || 970);
      setTargetHeight(lockedHeight || 90);
      setName("");
      setAdvertiserId(defaultAdvertiserId || "");
      setDeviceHint(defaultDeviceHint);
      setSourceStoragePath(null);
      setSourceUrl("");
      setSourceDims(null);
      setEditState(DEFAULT_CREATIVE_EDIT_STATE);
      setHistory([DEFAULT_CREATIVE_EDIT_STATE]);
      setHistoryIdx(0);
    }
  }, [open, editingCreative, lockedWidth, lockedHeight, defaultAdvertiserId, defaultDeviceHint]);

  const pushEditState = useCallback(
    (next: CreativeEditState) => {
      setEditState(next);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        return [...sliced, next].slice(-30);
      });
      setHistoryIdx((prev) => Math.min(29, prev + 1));
    },
    [historyIdx]
  );

  const handleUndo = () => {
    if (historyIdx <= 0) return;
    const nextIdx = historyIdx - 1;
    setHistoryIdx(nextIdx);
    setEditState(history[nextIdx]);
  };

  const handleRedo = () => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    setEditState(history[nextIdx]);
  };

  const handleReset = () => {
    pushEditState(DEFAULT_CREATIVE_EDIT_STATE);
  };

  const handleFile = (file: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
      setErrorMsg(hi ? "केवल JPG, JPEG, PNG या WebP चित्र अनुमत हैं।" : "Only JPG, JPEG, PNG, or WebP images are allowed.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg(hi ? "फ़ाइल का आकार 10 MB से कम होना चाहिए।" : "File size must be under 10 MB.");
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      setSourceFile(file);
      setSourceUrl(url);
      setSourceStoragePath(null);
      setSourceDims({ w: img.naturalWidth, h: img.naturalHeight });
      if (!name.trim()) {
        const cleanBase = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ").trim();
        setName(`${cleanBase} (${targetWidth}×${targetHeight})`.slice(0, 140));
      }
      setEditState(DEFAULT_CREATIVE_EDIT_STATE);
      setHistory([DEFAULT_CREATIVE_EDIT_STATE]);
      setHistoryIdx(0);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setErrorMsg(hi ? "चित्र पढ़ा नहीं जा सका। कृपया मान्य छवि फ़ाइल चुनें।" : "Unable to decode image file.");
    };
    img.src = url;
  };

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas) return;
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, targetWidth, targetHeight);
    if (!editState.transparentBg) {
      ctx.fillStyle = editState.bgColor || "#FFFFFF";
      ctx.fillRect(0, 0, targetWidth, targetHeight);
    }

    if (!img) return;

    const pad = Math.max(0, Math.min(Math.min(targetWidth, targetHeight) / 3, editState.padding));
    const innerW = Math.max(1, targetWidth - pad * 2);
    const innerH = Math.max(1, targetHeight - pad * 2);

    const baseScale =
      editState.fitMode === "cover"
        ? Math.max(innerW / img.naturalWidth, innerH / img.naturalHeight)
        : Math.min(innerW / img.naturalWidth, innerH / img.naturalHeight);

    const scale = baseScale * Math.max(0.2, Math.min(5, editState.zoom));

    ctx.save();
    ctx.translate(targetWidth / 2 + editState.offsetX, targetHeight / 2 + editState.offsetY);
    ctx.rotate((editState.rotation * Math.PI) / 180);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }, [targetWidth, targetHeight, editState]);

  // Load current sourceUrl into imgRef for canvas drawing
  useEffect(() => {
    if (!sourceUrl) {
      imgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgRef.current = img;
      setSourceDims({ w: img.naturalWidth, h: img.naturalHeight });
      renderCanvas();
    };
    img.onerror = () => {
      imgRef.current = null;
    };
    img.src = sourceUrl;
  }, [sourceUrl, renderCanvas]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const handleSave = async (saveAsCopy: boolean) => {
    if (!canvasRef.current || !imgRef.current) {
      setErrorMsg(hi ? "कृपया पहले कोई चित्र अपलोड करें।" : "Please upload an image first.");
      return;
    }

    abortRef.current = false;
    setBusy(true);
    setErrorMsg(null);
    setUploadProgress(15);

    try {
      // 1. Preserve original untouched source file privately if newly uploaded
      let finalSourcePath = sourceStoragePath;
      if (sourceFile && !finalSourcePath) {
        const origFd = new FormData();
        origFd.append("file", sourceFile);
        const origRes = await uploadAdCreativeOriginal(origFd);
        if (abortRef.current) return;
        if (!origRes.success || !origRes.sourceStoragePath) {
          setErrorMsg(origRes.error || (hi ? "मूल चित्र अपलोड विफल।" : "Original upload failed."));
          return;
        }
        finalSourcePath = origRes.sourceStoragePath;
        setSourceStoragePath(finalSourcePath);
      }

      setUploadProgress(50);

      // 2. Export exact pixel dimensions from canvas as optimized WebP
      renderCanvas();
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvasRef.current!.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("WebP export failed"))),
          "image/webp",
          0.9
        );
      });

      if (abortRef.current) return;
      setUploadProgress(75);

      const safeName = (name.trim() || `Creative ${targetWidth}×${targetHeight}`).slice(0, 140);
      const outFile = new File(
        [blob],
        `creative-${targetWidth}x${targetHeight}.webp`,
        { type: "image/webp" }
      );

      const fd = new FormData();
      fd.append("file", outFile);
      fd.append("expectedWidth", String(targetWidth));
      fd.append("expectedHeight", String(targetHeight));
      fd.append("name", safeName);
      fd.append("advertiserId", advertiserId);
      fd.append("deviceHint", deviceHint);
      fd.append("fitMode", editState.fitMode);
      fd.append("editState", JSON.stringify(editState));
      fd.append("saveAsCopy", String(saveAsCopy));
      if (editingCreative && !saveAsCopy) {
        fd.append("id", editingCreative.id);
      }
      if (editingCreative?.sourceAssetId) {
        fd.append("sourceAssetId", editingCreative.sourceAssetId);
      }
      if (finalSourcePath) {
        fd.append("sourceStoragePath", finalSourcePath);
      }
      if (sourceDims) {
        fd.append("sourceWidth", String(sourceDims.w));
        fd.append("sourceHeight", String(sourceDims.h));
      }

      const res = await saveAdCreativeAsset(fd);
      if (abortRef.current) return;

      if (!res.success || !res.creative) {
        setErrorMsg(res.error || (hi ? "क्रिएटिव सहेजा नहीं जा सका।" : "Failed to save creative."));
        return;
      }

      setUploadProgress(100);
      toast.success(
        hi
          ? `क्रिएटिव सफलतापूर्वक सहेजा गया (${res.creative.width} × ${res.creative.height} px)`
          : `Creative saved (${res.creative.width} × ${res.creative.height} px)`
      );
      onSaved(res.creative);
      onClose();
    } catch (err) {
      if (!abortRef.current) {
        setErrorMsg(err instanceof Error ? err.message : (hi ? "अपलोड विफल रहा।" : "Upload failed."));
      }
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  const compatSlots = getCompatibleSlotsForDimensions(targetWidth, targetHeight);
  const selectedKey = formatDimensionKey(targetWidth, targetHeight);
  const isSizeChangedOnActive =
    Boolean(editingCreative) &&
    activeUsageCount > 0 &&
    (editingCreative!.width !== targetWidth || editingCreative!.height !== targetHeight);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={hi ? "क्रिएटिव इमेज एडिटर" : "Creative Image Editor"}
    >
      <div className="w-full max-w-5xl rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#101114] shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
              {editingCreative
                ? hi ? "क्रिएटिव संपादित करें" : "Edit Creative"
                : hi ? "नया क्रिएटिव अपलोड एवं संपादन" : "Upload & Edit Creative"}
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {hi
                ? `सटीक निर्यात आकार: ${targetWidth} × ${targetHeight} px · मूल चित्र निजी बकेट में सुरक्षित रहता है।`
                : `Exact export size: ${targetWidth} × ${targetHeight} px · Original source preserved privately.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (busy) abortRef.current = true;
              onClose();
            }}
            aria-label={hi ? "बंद करें" : "Close"}
            className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          {/* LEFT: Canvas Preview & Dropzone */}
          <div className="lg:col-span-7 space-y-3">
            {editingCreative && activeUsageCount > 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-3 py-2.5 text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {hi
                    ? `चेतावनी: यह क्रिएटिव ${activeUsageCount} सक्रिय प्लेसमेंट में उपयोग हो रहा है। सीधे सहेजने पर वे सभी अपडेट होंगे — या 'नई कॉपी सहेजें' चुनें।`
                    : `Warning: This creative is used in ${activeUsageCount} active placement(s). Saving directly updates them all, or choose 'Save as Copy'.`}
                </span>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-3 py-2.5 text-rose-700 dark:text-rose-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Dropzone when empty */}
            {!sourceUrl && !loadingSource ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleFile(e.dataTransfer.files?.[0] || null);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${
                  dragOver
                    ? "border-[#c2410c] bg-orange-50/40 dark:bg-orange-950/20"
                    : "border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-[#17191C] hover:border-[#c2410c]"
                }`}
              >
                <ImagePlus className="w-8 h-8 mx-auto mb-2 text-zinc-400" />
                <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {hi ? "चित्र यहाँ ड्रैग-एंड-ड्रॉप करें या चुनें" : "Drag & drop an image or click to browse"}
                </p>
                <p className="text-[11px] text-zinc-500 mt-1">
                  JPG, JPEG, PNG, WebP · {hi ? "अधिकतम 10 MB" : "Max 10 MB"}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-700 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setPreviewOriginal(false)}
                      className={`px-3 py-1 text-[11px] font-semibold ${
                        !previewOriginal ? "bg-[#c2410c] text-white" : "text-zinc-600 dark:text-zinc-300"
                      }`}
                    >
                      {hi ? `अंतिम कैनवास (${targetWidth}×${targetHeight})` : `Final (${targetWidth}×${targetHeight})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewOriginal(true)}
                      className={`px-3 py-1 text-[11px] font-semibold inline-flex items-center gap-1 ${
                        previewOriginal ? "bg-[#c2410c] text-white" : "text-zinc-600 dark:text-zinc-300"
                      }`}
                    >
                      <Eye className="w-3 h-3" />
                      {hi ? "मूल चित्र" : "Original"}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-[#c2410c] text-[11px] font-semibold"
                  >
                    {hi ? "चित्र बदलें" : "Replace Source"}
                  </button>
                </div>

                {/* Canvas surface */}
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[repeating-conic-gradient(#e5e7eb_0%_25%,#f9fafb_0%_50%)] dark:bg-[repeating-conic-gradient(#26292e_0%_25%,#1b1d21_0%_50%)] bg-[length:16px_16px] p-4 flex items-center justify-center min-h-[240px] max-h-[380px] overflow-hidden">
                  {loadingSource ? (
                    <div className="flex items-center gap-2 text-zinc-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{hi ? "मूल चित्र लोड हो रहा है..." : "Loading original..."}</span>
                    </div>
                  ) : previewOriginal ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={sourceUrl}
                      alt="Original source"
                      className="max-h-[340px] max-w-full object-contain rounded shadow"
                    />
                  ) : (
                    <canvas
                      ref={canvasRef}
                      onMouseDown={(e) => {
                        dragRef.current = {
                          active: true,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: editState.offsetX,
                          origY: editState.offsetY,
                        };
                      }}
                      onMouseMove={(e) => {
                        if (!dragRef.current.active) return;
                        const dx = e.clientX - dragRef.current.startX;
                        const dy = e.clientY - dragRef.current.startY;
                        setEditState((prev) => ({
                          ...prev,
                          offsetX: Math.round(dragRef.current.origX + dx),
                          offsetY: Math.round(dragRef.current.origY + dy),
                        }));
                      }}
                      onMouseUp={() => {
                        if (dragRef.current.active) {
                          dragRef.current.active = false;
                          pushEditState({ ...editState });
                        }
                      }}
                      onMouseLeave={() => {
                        dragRef.current.active = false;
                      }}
                      className="max-w-full max-h-[340px] h-auto w-auto shadow-md border border-zinc-300 dark:border-zinc-600 cursor-grab active:cursor-grabbing"
                    />
                  )}
                </div>

                {sourceDims && (
                  <p className="text-[11px] text-zinc-500">
                    {hi ? "मूल:" : "Source:"} {sourceDims.w}×{sourceDims.h} px
                    {sourceFile ? ` · ${formatFileSize(sourceFile.size)}` : ""}
                    {" · "}
                    {hi ? "अनुकूल स्लॉट:" : "Compatible slots:"}{" "}
                    <span className="font-mono font-semibold text-[#c2410c]">
                      {compatSlots.length > 0
                        ? compatSlots.map((s) => `${s.slotId}(${s.device === "mobile" ? "M" : "D"})`).join(", ")
                        : hi ? "कोई स्लॉट मेल नहीं" : "None"}
                    </span>
                  </p>
                )}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0] || null);
                e.currentTarget.value = "";
              }}
            />

            {busy && (
              <div className="space-y-1">
                <div className="h-2 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-[#c2410c] transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>{hi ? `अपलोड एवं सत्यापन जारी (${uploadProgress}%)...` : `Uploading & verifying (${uploadProgress}%)...`}</span>
                  <button
                    type="button"
                    onClick={() => {
                      abortRef.current = true;
                      setBusy(false);
                      toast.info(hi ? "अपलोड रद्द किया गया।" : "Upload cancelled.");
                    }}
                    className="text-rose-600 font-semibold hover:underline"
                  >
                    {hi ? "रद्द करें" : "Cancel"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Controls */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className="grid grid-cols-1 gap-2.5">
              <div>
                <label className="block font-semibold mb-1 text-zinc-700 dark:text-zinc-300">
                  {hi ? "क्रिएटिव नाम" : "Creative Name"}
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={hi ? "उदा. GeoDoctrine 970×90" : "e.g. GeoDoctrine 970×90"}
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1 text-zinc-700 dark:text-zinc-300">
                    {hi ? "लक्ष्य आयाम (W×H)" : "Target Size (W×H)"}
                  </label>
                  <select
                    disabled={isLocked}
                    value={selectedKey}
                    onChange={(e) => {
                      const preset = CREATIVE_SIZE_REGISTRY.find((p) => p.key === e.target.value);
                      if (preset) {
                        setTargetWidth(preset.width);
                        setTargetHeight(preset.height);
                        if (preset.devices.length === 1) setDeviceHint(preset.devices[0]);
                      }
                    }}
                    className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#101114] px-2.5 py-2 disabled:opacity-60"
                  >
                    {CREATIVE_SIZE_REGISTRY.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label} ({p.compatibleSlotIds.join("/")})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-zinc-700 dark:text-zinc-300">
                    {hi ? "विज्ञापनदाता" : "Advertiser"}
                  </label>
                  <select
                    value={advertiserId}
                    onChange={(e) => setAdvertiserId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#101114] px-2.5 py-2"
                  >
                    <option value="">{hi ? "कोई नहीं" : "None"}</option>
                    {advertisers.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Fit Mode */}
            <div className="space-y-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                {hi ? "फ़िट मोड (बिना खिंचाव)" : "Fit Mode (Zero Distortion)"}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(["contain", "cover"] as CreativeFitMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => pushEditState({ ...editState, fitMode: mode })}
                    className={`px-3 py-1.5 rounded-lg border font-semibold ${
                      editState.fitMode === mode
                        ? "bg-[#c2410c] text-white border-[#c2410c]"
                        : "border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    {mode === "contain"
                      ? hi ? "Contain (सुरक्षित)" : "Contain (No-Crop)"
                      : hi ? "Cover (क्रॉप)" : "Cover (Crop)"}
                  </button>
                ))}
              </div>
            </div>

            {/* Sliders */}
            <div className="space-y-2.5">
              <label className="block">
                <span className="flex justify-between mb-0.5 text-zinc-600 dark:text-zinc-400">
                  <span>{hi ? "ज़ूम" : "Zoom"}</span>
                  <span className="tabular-nums">{editState.zoom.toFixed(2)}×</span>
                </span>
                <input
                  type="range"
                  min={0.3}
                  max={3}
                  step={0.05}
                  value={editState.zoom}
                  onChange={(e) => setEditState({ ...editState, zoom: Number(e.target.value) })}
                  onMouseUp={() => pushEditState(editState)}
                  className="w-full accent-[#c2410c]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="flex justify-between mb-0.5 text-zinc-600 dark:text-zinc-400">
                    <span>{hi ? "क्षैतिज (X)" : "Offset X"}</span>
                    <span className="tabular-nums">{editState.offsetX}px</span>
                  </span>
                  <input
                    type="range"
                    min={-400}
                    max={400}
                    value={editState.offsetX}
                    onChange={(e) => setEditState({ ...editState, offsetX: Number(e.target.value) })}
                    onMouseUp={() => pushEditState(editState)}
                    className="w-full accent-[#c2410c]"
                  />
                </label>

                <label className="block">
                  <span className="flex justify-between mb-0.5 text-zinc-600 dark:text-zinc-400">
                    <span>{hi ? "लंबवत (Y)" : "Offset Y"}</span>
                    <span className="tabular-nums">{editState.offsetY}px</span>
                  </span>
                  <input
                    type="range"
                    min={-300}
                    max={300}
                    value={editState.offsetY}
                    onChange={(e) => setEditState({ ...editState, offsetY: Number(e.target.value) })}
                    onMouseUp={() => pushEditState(editState)}
                    className="w-full accent-[#c2410c]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="flex justify-between mb-0.5 text-zinc-600 dark:text-zinc-400">
                    <span>{hi ? "पैडिंग" : "Padding"}</span>
                    <span className="tabular-nums">{editState.padding}px</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={48}
                    value={editState.padding}
                    onChange={(e) => setEditState({ ...editState, padding: Number(e.target.value) })}
                    onMouseUp={() => pushEditState(editState)}
                    className="w-full accent-[#c2410c]"
                  />
                </label>

                <div>
                  <span className="block mb-1 text-zinc-600 dark:text-zinc-400">
                    {hi ? "घुमाव" : "Rotation"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => pushEditState({ ...editState, rotation: (editState.rotation - 90 + 360) % 360 })}
                      className="flex-1 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 flex items-center justify-center"
                      aria-label="Rotate left"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-10 text-center tabular-nums">{editState.rotation}°</span>
                    <button
                      type="button"
                      onClick={() => pushEditState({ ...editState, rotation: (editState.rotation + 90) % 360 })}
                      className="flex-1 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 flex items-center justify-center"
                      aria-label="Rotate right"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editState.transparentBg}
                    onChange={(e) => pushEditState({ ...editState, transparentBg: e.target.checked })}
                    className="accent-[#c2410c]"
                  />
                  <span>{hi ? "पारदर्शी पृष्ठभूमि" : "Transparent bg"}</span>
                </label>
                {!editState.transparentBg && (
                  <label className="inline-flex items-center gap-1.5">
                    <span>{hi ? "रंग:" : "Color:"}</span>
                    <input
                      type="color"
                      value={editState.bgColor}
                      onChange={(e) => pushEditState({ ...editState, bgColor: e.target.value })}
                      className="h-6 w-8 rounded border border-zinc-300"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Undo/Redo/Reset */}
            <div className="flex items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                disabled={historyIdx <= 0}
                onClick={handleUndo}
                className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 disabled:opacity-40 inline-flex items-center gap-1"
              >
                <Undo2 className="w-3.5 h-3.5" />
                {hi ? "पूर्ववत" : "Undo"}
              </button>
              <button
                type="button"
                disabled={historyIdx >= history.length - 1}
                onClick={handleRedo}
                className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 disabled:opacity-40 inline-flex items-center gap-1"
              >
                <Redo2 className="w-3.5 h-3.5" />
                {hi ? "पुनः" : "Redo"}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="ml-auto px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300"
              >
                {hi ? "रीसेट" : "Reset"}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#17191C]">
          <button
            type="button"
            onClick={() => {
              if (busy) abortRef.current = true;
              onClose();
            }}
            className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold"
          >
            {hi ? "रद्द करें" : "Cancel"}
          </button>

          {editingCreative && (
            <button
              type="button"
              disabled={busy || !sourceUrl}
              onClick={() => handleSave(true)}
              className="px-4 py-2 rounded-xl border border-[#c2410c] text-[#c2410c] text-xs font-bold hover:bg-orange-50 dark:hover:bg-orange-950/30 disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              {hi ? "नई कॉपी सहेजें" : "Save as Copy"}
            </button>
          )}

          <button
            type="button"
            disabled={busy || !sourceUrl || isSizeChangedOnActive}
            onClick={() => handleSave(false)}
            className="px-4 py-2 rounded-xl bg-[#c2410c] text-white text-xs font-bold hover:bg-[#9a3412] disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {editingCreative
              ? hi ? "बदलाव सहेजें" : "Save Changes"
              : hi ? "सहेजें एवं अपलोड करें" : "Save & Upload"}
          </button>
        </div>
      </div>
    </div>
  );
}
