"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Profile } from "@/store/types";
import {
  ALLOWED_COVER_MIMES,
  COVER_ASPECT_RATIO,
  DEFAULT_PROFILE_COVER_URL,
  isDefaultCoverUrl,
  resolveSafeCoverUrl,
} from "@/lib/profile/coverPhoto";
import {
  removeProfileCoverAction,
  uploadProfileCoverAction,
} from "@/lib/actions/profileCoverActions";
import CoverCropModal from "./CoverCropModal";

interface ProfileCoverProps {
  user?: Profile | any;
  coverUrl?: string | null;
  isOwner?: boolean;
  onCoverChange?: (nextCoverUrl: string | null) => void;
}

export default function ProfileCover({
  user,
  coverUrl,
  isOwner = false,
  onCoverChange,
}: ProfileCoverProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const rawIncoming = coverUrl !== undefined ? coverUrl : user?.cover_url;
  const [localOverride, setLocalOverride] = useState<string | null | undefined>(undefined);
  const [imgFailed, setImgFailed] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [cropOpen, setCropOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Sync cleanly when navigating between different profiles
  useEffect(() => {
    setLocalOverride(undefined);
    setImgFailed(false);
    setMenuOpen(false);
  }, [user?.id, rawIncoming]);

  // Close contextual menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const effectiveRaw = localOverride !== undefined ? localOverride : rawIncoming;
  const safeResolved = resolveSafeCoverUrl(effectiveRaw);
  const displayUrl = imgFailed ? DEFAULT_PROFILE_COVER_URL : safeResolved;
  const hasCustomCover = !imgFailed && !isDefaultCoverUrl(safeResolved);

  const openFilePicker = () => {
    setMenuOpen(false);
    setUploadError(null);
    fileInputRef.current?.click();
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    e.target.value = "";
    if (!file) return;
    setUploadError(null);
    setSelectedFile(file);
    setCropOpen(true);
  };

  const handleSaveCroppedCover = async (croppedFile: File) => {
    setSaving(true);
    setUploadError(null);
    setUploadProgress(30);

    try {
      const fd = new FormData();
      fd.append("file", croppedFile);
      setUploadProgress(65);
      const res = await uploadProfileCoverAction(fd);
      if (!res.ok || !res.coverUrl) {
        setUploadError(res.error || "कवर फ़ोटो अपलोड नहीं हो सकी।");
        return;
      }
      setUploadProgress(100);
      setImgFailed(false);
      setLocalOverride(res.coverUrl);
      onCoverChange?.(res.coverUrl);
      setCropOpen(false);
      setSelectedFile(null);
      toast.success("कवर फ़ोटो अपडेट हो गई।");
    } catch {
      setUploadError("कवर फ़ोटो सहेजने में समस्या आई। कृपया पुनः प्रयास करें।");
    } finally {
      setSaving(false);
      setUploadProgress(0);
    }
  };

  const handleRestoreDefault = async () => {
    setMenuOpen(false);
    setSaving(true);
    try {
      const res = await removeProfileCoverAction();
      if (!res.ok) {
        toast.error(res.error || "डिफ़ॉल्ट कवर पुनर्स्थापित नहीं हो सका।");
        return;
      }
      setImgFailed(false);
      setLocalOverride(null);
      onCoverChange?.(null);
      toast.success("डिफ़ॉल्ट कवर बैनर पुनर्स्थापित हो गया।");
    } catch {
      toast.error("कवर हटाते समय त्रुटि हुई।");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="relative w-full overflow-hidden bg-[#EAE4D9] dark:bg-stone-900"
      style={{ aspectRatio: `${COVER_ASPECT_RATIO} / 1`, maxHeight: "420px", minHeight: "120px" }}
    >
      {/* Pure, unaltered panoramic cover banner — zero text, logos, slogans, gradients, or overlays */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={displayUrl}
        alt={user?.name ? `${user.name} का कवर बैनर` : "युवाक्षर प्रोफ़ाइल कवर बैनर"}
        onError={() => {
          if (!imgFailed) setImgFailed(true);
        }}
        loading="eager"
        decoding="async"
        fetchPriority="high"
        className="block w-full h-full object-cover object-center transition-opacity duration-300"
      />

      {/* Single subtle camera icon (visible strictly to the profile owner) */}
      {isOwner && (
        <div ref={menuRef} className="absolute bottom-3 right-3 sm:bottom-4 sm:right-5 z-30">
          <button
            type="button"
            disabled={saving}
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="कवर फ़ोटो प्रबंधित करें"
            title="कवर फ़ोटो प्रबंधित करें"
            className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 text-white backdrop-blur-sm border border-white/25 flex items-center justify-center transition-colors shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.8} />
            ) : (
              <Camera className="w-4 h-4" strokeWidth={1.8} />
            )}
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="कवर फ़ोटो विकल्प"
              className="absolute right-0 bottom-11 w-52 rounded-xl bg-[#FDFCF7] dark:bg-[#111827] text-stone-800 dark:text-stone-100 border border-stone-200 dark:border-stone-800 shadow-xl py-1.5 z-40 text-xs"
            >
              <button
                type="button"
                role="menuitem"
                onClick={openFilePicker}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left hover:bg-stone-100 dark:hover:bg-stone-800/80 transition-colors cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0" strokeWidth={1.7} />
                <span>{hasCustomCover ? "कवर फ़ोटो बदलें" : "कवर फ़ोटो अपलोड करें"}</span>
              </button>

              {hasCustomCover && (
                <>
                  <div className="my-1 border-t border-stone-200/75 dark:border-stone-800" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleRestoreDefault}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-red-600 dark:text-red-400 hover:bg-red-50/80 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" strokeWidth={1.7} />
                    <span>कवर हटाएं (डिफ़ॉल्ट)</span>
                  </button>
                </>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_COVER_MIMES.join(",")}
            className="sr-only"
            onChange={handleFilePicked}
          />
        </div>
      )}

      {/* Interactive Crop, Reposition & Preview Modal */}
      {isOwner && (
        <CoverCropModal
          open={cropOpen}
          initialFile={selectedFile}
          saving={saving}
          uploadProgress={uploadProgress}
          error={uploadError}
          onClose={() => {
            if (!saving) {
              setCropOpen(false);
              setSelectedFile(null);
              setUploadError(null);
            }
          }}
          onSave={handleSaveCroppedCover}
        />
      )}
    </div>
  );
}
