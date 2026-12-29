"use client";

import React, { useState, useRef } from "react";
import Image from "next/image";
import { ImagePlus, X, RefreshCw, Loader2, FolderOpen } from "lucide-react";
import imageCompression from "browser-image-compression";
import { toast } from "sonner";
import { supabase } from "@/lib/supabaseClient";
import { getArticleImage, handleImageError } from "@/utils/imageHelper";
import MediaUploadModal from "@/components/media/MediaUploadModal";
import { STORAGE_CONFIG } from "@/config/storage.config";
import { WRITING_STUDIO_PLACEHOLDERS } from "@/lib/editorial/writingStudio";

interface ArticleFeaturedImageUploaderProps {
  value: string;
  onChange: (url: string, altText?: string) => void;
  articleId?: string;
  className?: string;
  compact?: boolean;
}

export default function ArticleFeaturedImageUploader({
  value,
  onChange,
  articleId,
  className = "",
  compact = false,
}: ArticleFeaturedImageUploaderProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const deletePreviousImage = async (oldUrl: string) => {
    try {
      if (!oldUrl.includes("/articles/")) return;
      const urlParts = oldUrl.split("/articles/");
      if (urlParts.length >= 2) {
        const filePath = urlParts.slice(1).join("/articles/");
        await supabase.storage.from("articles").remove([filePath]);
      }
    } catch (e) {
      console.error("Failed to delete previous image", e);
    }
  };

  const uploadFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("कृपया केवल छवि फ़ाइल (JPG, PNG, WebP, GIF) चुनें।");
      return;
    }
    setIsUploading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("छवि अपलोड करने के लिए लॉगिन आवश्यक है।");

      const options = { maxSizeMB: 1, maxWidthOrHeight: 1920, useWebWorker: true };
      const compressedFile = await imageCompression(file, options);

      const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const sanitizedName = compressedFile.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const fileName = `${uniqueId}_${sanitizedName}`;
      const path = articleId ? `${articleId}/${fileName}` : `temp_${Date.now()}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("articles")
        .upload(path, compressedFile, {
          cacheControl: "31536000",
          upsert: false,
          contentType: compressedFile.type,
        });

      if (uploadError) {
        throw new Error("छवि अपलोड नहीं हो सकी: " + uploadError.message);
      }

      const { data } = supabase.storage.from("articles").getPublicUrl(path);
      if (value) {
        await deletePreviousImage(value);
      }

      onChange(data.publicUrl);
      toast.success("मुख्य तस्वीर अपलोड हो गई");
    } catch (err: any) {
      toast.error(err?.message || "छवि अपलोड विफल रहा");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await uploadFile(e.target.files[0]);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await uploadFile(file);
    }
  };

  const handleRemove = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (value) {
      await deletePreviousImage(value);
      onChange("");
    }
  };

  return (
    <div className={`w-full ${className}`}>
      <MediaUploadModal
        isOpen={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        onSelect={(url, alt) => {
          onChange(url, alt);
          setIsLibraryOpen(false);
        }}
        folder={STORAGE_CONFIG.FOLDERS.ARTICLES}
        requireAltText={false}
      />

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`group relative w-full overflow-hidden rounded-xl border transition-colors ${
          compact ? "h-14" : "aspect-video"
        } ${
          value
            ? "aspect-video h-auto border-zinc-200 dark:border-[#303238]"
            : isDragging
              ? "border-dashed border-[#F97316] bg-[#F97316]/8"
              : "border-dashed border-zinc-300 bg-zinc-50/60 hover:border-[#F97316]/60 dark:border-[#303238] dark:bg-[#1C1E22]/60"
        }`}
      >
        {isUploading ? (
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-zinc-50/90 dark:bg-[#1C1E22]/90">
            <Loader2 className="h-5 w-5 animate-spin text-[#F97316]" />
            <span className="text-xs font-medium text-zinc-600 dark:text-[#A1A1AA]">
              अपलोड हो रहा है...
            </span>
          </div>
        ) : value ? (
          <>
            <Image
              src={getArticleImage(value)}
              alt="मुख्य तस्वीर"
              fill
              onError={handleImageError}
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 820px"
              unoptimized
            />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-2 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-3 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-xs font-medium text-zinc-900 shadow hover:bg-zinc-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                बदलें
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsLibraryOpen(true);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/90 px-2.5 text-xs font-medium text-zinc-900 shadow hover:bg-white"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                लाइब्रेरी
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white shadow hover:bg-red-700"
              >
                <X className="h-3.5 w-3.5" />
                हटाएँ
              </button>
            </div>
          </>
        ) : compact ? (
          <div className="flex h-full items-center justify-between gap-2 px-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600 hover:text-[#EA580C] dark:text-[#A1A1AA] dark:hover:text-[#F97316]"
            >
              <ImagePlus className="h-4 w-4" />
              <span>{WRITING_STUDIO_PLACEHOLDERS.coverAdd}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsLibraryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600 hover:border-[#F97316]/50 hover:text-[#EA580C] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#A1A1AA] dark:hover:text-[#F97316]"
            >
              <FolderOpen className="h-3 w-3" />
              मीडिया लाइब्रेरी
            </button>
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex flex-col items-center gap-1.5 text-zinc-500 hover:text-[#EA580C] dark:text-[#A1A1AA] dark:hover:text-[#F97316]"
            >
              <ImagePlus className="h-6 w-6" />
              <span className="text-xs font-semibold font-hindi">
                {WRITING_STUDIO_PLACEHOLDERS.coverAdd}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setIsLibraryOpen(true)}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600 hover:border-[#F97316]/50 hover:text-[#EA580C] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#A1A1AA]"
            >
              <FolderOpen className="h-3 w-3" />
              लाइब्रेरी से चुनें
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
