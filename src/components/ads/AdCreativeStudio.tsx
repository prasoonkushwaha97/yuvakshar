"use client";

import React, { useState, useRef } from "react";
import { AlertTriangle, CheckCircle2, ImagePlus, Layers, Upload } from "lucide-react";
import { toast } from "sonner";
import { AD_SLOT_SPECS, ALL_AD_SLOT_IDS, type AdSlotId } from "@/lib/ads/adEngine";
import {
  getCompatibleSlotsForDimensions,
  type AdCreativeAsset,
  type CreativeDevice,
} from "@/lib/ads/creativeRegistry";
import {
  computeCompressionSavingsPercent,
  computeContainLayout,
  formatFileSize,
  type ContainLayout,
} from "@/lib/ads/creativeOptimizer";
import { saveAdCreativeAsset } from "@/lib/actions/adCreativeActions";

interface OptimizedVariant {
  slotId: AdSlotId;
  device: CreativeDevice;
  width: number;
  height: number;
  blob: Blob;
  previewUrl: string;
  sizeBytes: number;
  layout: ContainLayout;
  uploadedUrl?: string;
  uploadedCreative?: AdCreativeAsset;
}

export default function AdCreativeStudio({
  hi,
  onCreativeUploaded,
  onAssignToSlots,
}: {
  hi: boolean;
  onCreativeUploaded?: (
    slotId: AdSlotId,
    device: CreativeDevice,
    url: string,
    creative?: AdCreativeAsset
  ) => void;
  onAssignToSlots?: (
    creative: AdCreativeAsset,
    slotId: AdSlotId,
    device: CreativeDevice
  ) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string>("");
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(null);
  const [selectedSlots, setSelectedSlots] = useState<AdSlotId[]>(["AD01"]);
  const [includeMobile, setIncludeMobile] = useState(true);
  const [bgColor, setBgColor] = useState<string>("#FFFFFF");
  const [transparentBg, setTransparentBg] = useState(false);
  const [variants, setVariants] = useState<OptimizedVariant[]>([]);
  const [busy, setBusy] = useState(false);

  const toggleSlot = (id: AdSlotId) => {
    setSelectedSlots((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    if (!["image/webp", "image/jpeg", "image/png"].includes(file.type)) {
      toast.error(hi ? "केवल WebP, JPEG, या PNG चित्र अनुमत हैं।" : "Only WebP, JPEG, or PNG images allowed.");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setSourceFile(file);
      setSourceUrl(url);
      setSourceDims({ w: img.naturalWidth, h: img.naturalHeight });
      setVariants([]);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast.error(hi ? "चित्र लोड नहीं हो सका।" : "Could not decode image.");
    };
    img.src = url;
  };

  const renderContainVariant = async (
    img: HTMLImageElement,
    slotId: AdSlotId,
    device: "desktop" | "mobile",
    canvasW: number,
    canvasH: number
  ): Promise<OptimizedVariant> => {
    const canvas = document.createElement("canvas");
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    if (!transparentBg) {
      ctx.fillStyle = bgColor || "#FFFFFF";
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    const layout = computeContainLayout(img.naturalWidth, img.naturalHeight, canvasW, canvasH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, layout.offsetX, layout.offsetY, layout.drawWidth, layout.drawHeight);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("WebP export failed"))),
        "image/webp",
        0.9
      );
    });

    return {
      slotId,
      device,
      width: canvasW,
      height: canvasH,
      blob,
      previewUrl: URL.createObjectURL(blob),
      sizeBytes: blob.size,
      layout,
    };
  };

  const handleGenerate = async () => {
    if (!sourceUrl || !sourceFile || selectedSlots.length === 0) return;
    setBusy(true);
    try {
      const img = new Image();
      img.src = sourceUrl;
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
      });
      const out: OptimizedVariant[] = [];
      for (const slotId of selectedSlots) {
        const spec = AD_SLOT_SPECS[slotId];
        out.push(await renderContainVariant(img, slotId, "desktop", spec.desktopWidth, spec.desktopHeight));
        if (includeMobile && spec.mobileSupported && spec.mobileWidth && spec.mobileHeight) {
          out.push(await renderContainVariant(img, slotId, "mobile", spec.mobileWidth, spec.mobileHeight));
        }
      }
      setVariants(out);
      toast.success(
        hi
          ? `${out.length} बिना-क्रॉप (NO-CROP) वेरिएंट तैयार हो गए।`
          : `Generated ${out.length} NO-CROP variants.`
      );
    } catch {
      toast.error(hi ? "ऑप्टिमाइज़ेशन विफल रहा — मूल सक्रिय विज्ञापन सुरक्षित है।" : "Optimization failed; active ad preserved.");
    } finally {
      setBusy(false);
    }
  };

  const handleUploadVariant = async (idx: number) => {
    const v = variants[idx];
    if (!v) return;
    setBusy(true);
    try {
      const fd = new FormData();
      const baseName = sourceFile?.name?.replace(/\.[^.]+$/, "") || "Studio Creative";
      const file = new File([v.blob], `${v.slotId.toLowerCase()}-${v.device}-${v.width}x${v.height}.webp`, {
        type: "image/webp",
      });
      fd.append("file", file);
      fd.append("name", `${baseName} (${v.slotId} ${v.device})`.slice(0, 140));
      fd.append("expectedWidth", String(v.width));
      fd.append("expectedHeight", String(v.height));
      fd.append("deviceHint", v.device);
      const res = await saveAdCreativeAsset(fd);
      if (!res.success || !res.creative) {
        toast.error(res.error || (hi ? "अपलोड विफल।" : "Upload failed."));
        return;
      }
      const saved = res.creative;
      setVariants((prev) =>
        prev.map((item, i) =>
          i === idx ? { ...item, uploadedUrl: saved.publicUrl, uploadedCreative: saved } : item
        )
      );
      onCreativeUploaded?.(v.slotId, v.device, saved.publicUrl, saved);
      toast.success(
        hi
          ? `${v.slotId} (${v.device}) क्रिएटिव लाइब्रेरी में सहेजा गया!`
          : `${v.slotId} (${v.device}) saved to Creative Library!`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-base text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#c2410c]" />
              {hi ? "क्रिएटिव स्टूडियो — बिना क्रॉप / बिना खिंचाव (NO-CROP)" : "Creative Studio — NO-CROP Optimizer"}
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              {hi
                ? "मूल चित्र का अनुपात और संपूर्ण सामग्री सुरक्षित रखते हुए चयनित स्लॉट के सटीक WebP कैनवास तैयार करें।"
                : "Generates exact-size WebP canvases using proportional contain-fit resizing with zero cropping or distortion."}
            </p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/webp,image/jpeg,image/png"
            className="hidden"
            onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#c2410c] text-white hover:bg-[#9a3412] transition-colors"
          >
            <ImagePlus className="w-4 h-4" />
            {hi ? "मूल रचना चुनें" : "Choose Source Image"}
          </button>
        </div>

        {sourceFile && sourceDims && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-zinc-100 dark:border-[#303238]">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                {hi ? "मूल चित्र प्रीव्यू" : "Original Preview"} · {sourceDims.w}×{sourceDims.h}px ·{" "}
                {formatFileSize(sourceFile.size)}
              </p>
              <div className="rounded-xl border border-zinc-200 dark:border-[#303238] bg-zinc-50 dark:bg-[#1C1E22] p-2 flex items-center justify-center max-h-56 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sourceUrl} alt="Source creative" className="max-h-48 w-auto object-contain rounded" />
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <p className="font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {hi ? "लक्ष्य स्लॉट चुनें" : "Target Slots"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_AD_SLOT_IDS.map((id) => {
                    const active = selectedSlots.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleSlot(id)}
                        className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold border transition-colors ${
                          active
                            ? "bg-[#c2410c] text-white border-[#c2410c]"
                            : "bg-zinc-50 dark:bg-[#1C1E22] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-[#c2410c]"
                        }`}
                      >
                        {id}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeMobile}
                    onChange={(e) => setIncludeMobile(e.target.checked)}
                    className="accent-[#c2410c]"
                  />
                  <span>{hi ? "मोबाइल वेरिएंट भी बनाएँ" : "Include mobile variants"}</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={transparentBg}
                    onChange={(e) => setTransparentBg(e.target.checked)}
                    className="accent-[#c2410c]"
                  />
                  <span>{hi ? "पारदर्शी पैडिंग" : "Transparent padding"}</span>
                </label>

                {!transparentBg && (
                  <label className="inline-flex items-center gap-1.5">
                    <span>{hi ? "पृष्ठभूमि:" : "BG:"}</span>
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="w-7 h-7 rounded border border-zinc-300 cursor-pointer"
                    />
                  </label>
                )}
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={busy || selectedSlots.length === 0}
                className="px-4 py-2 rounded-xl font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-50"
              >
                {busy ? (hi ? "तैयार हो रहा है..." : "Generating...") : hi ? "WebP वेरिएंट तैयार करें" : "Generate WebP Variants"}
              </button>
            </div>
          </div>
        )}
      </div>

      {variants.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {variants.map((v, i) => {
            const savings = sourceFile ? computeCompressionSavingsPercent(sourceFile.size, v.sizeBytes) : 0;
            const warnings = hi ? v.layout.warningsHi : v.layout.warningsEn;
            return (
              <div
                key={`${v.slotId}-${v.device}`}
                className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono font-bold text-[#c2410c]">{v.slotId}</span>{" "}
                    <span className="text-zinc-500 uppercase">· {v.device} · {v.width}×{v.height}px</span>
                  </div>
                  <span className="text-zinc-600 dark:text-zinc-400">
                    {formatFileSize(v.sizeBytes)} ({savings >= 0 ? `-${savings}%` : `+${Math.abs(savings)}%`})
                  </span>
                </div>

                <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-[#1C1E22] p-2 flex items-center justify-center overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={v.previewUrl}
                    alt={`${v.slotId} ${v.device}`}
                    className="max-h-40 w-auto object-contain"
                  />
                </div>

                {warnings.map((w, wi) => (
                  <p key={wi} className="text-[11px] text-amber-700 dark:text-amber-400 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </p>
                ))}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {v.uploadedUrl ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {hi ? "लाइब्रेरी में सहेजा गया" : "Saved to Library"}
                      </span>
                      {v.uploadedCreative && onAssignToSlots && (
                        <button
                          type="button"
                          onClick={() => onAssignToSlots(v.uploadedCreative!, v.slotId, v.device)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#c2410c]/10 text-[#c2410c] hover:bg-[#c2410c] hover:text-white transition-colors cursor-pointer"
                        >
                          <Layers className="w-3 h-3" />
                          <span>{hi ? "स्लॉट असाइन" : "Assign Slots"}</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleUploadVariant(i)}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#c2410c] text-white hover:bg-[#9a3412] disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {hi ? "लाइब्रेरी में सहेजें" : "Save to Library"}
                    </button>
                  )}
                  <span className="text-[11px] text-zinc-400 font-mono">
                    draw: {v.layout.drawWidth}×{v.layout.drawHeight}
                  </span>
                </div>
                {(() => {
                  const compat = getCompatibleSlotsForDimensions(v.width, v.height, v.device);
                  if (compat.length === 0) return null;
                  return (
                    <p className="text-[11px] text-zinc-500 dark:text-[#A1A1AA] font-mono">
                      {hi ? "अनुकूल स्लॉट:" : "Compatible slots:"}{" "}
                      <span className="text-[#c2410c] font-semibold">
                        {compat.map((c) => c.slotId).join(", ")}
                      </span>
                    </p>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
