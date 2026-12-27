"use client";

import React, { useState, useRef } from "react";
import { supabase } from "@/lib/supabaseClient";
import { STORAGE_CONFIG } from "@/config/storage.config";
import { uploadPdf } from "@/utils/storageHelper";

interface PdfUploaderProps {
  pdfUrl?: string | null;
  pdfSize?: string | null;
  pageCount?: number | null;
  onChange: (pdfData: { pdf_url: string | null; pdf_size?: string | null; page_count?: number | null }) => void;
}

export default function PdfUploader({ pdfUrl, pdfSize, pageCount, onChange }: PdfUploaderProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const handleFile = async (file: File) => {
    setError(null);
    if (!file) return;

    const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
    if (!isPdf) {
      setError("Only PDF (.pdf) files are allowed.");
      return;
    }

    const maxBytes = STORAGE_CONFIG.MAX_PDF_SIZE_BYTES; // 100MB
    if (file.size > maxBytes) {
      setError(`File size exceeds the maximum allowed limit of ${STORAGE_CONFIG.MAX_PDF_SIZE_MB} MB.`);
      return;
    }

    setIsUploading(true);
    setUploadProgress(20);

    try {
      setUploadProgress(40);
      const publicUrl = await uploadPdf(file, STORAGE_CONFIG.FOLDERS.MAGAZINE);
      setUploadProgress(80);

      // Attempt page count parsing from PDF header structure
      let detectedPages = 0;
      try {
        const textSample = await file.slice(0, Math.min(file.size, 500000)).text();
        const matches = textSample.match(/\/Count\s+(\d+)/g);
        if (matches && matches.length > 0) {
          const counts = matches.map((m) => parseInt(m.replace(/\/Count\s+/, ""), 10));
          const validCounts = counts.filter((c) => !isNaN(c) && c > 0 && c < 5000);
          if (validCounts.length > 0) {
            detectedPages = Math.max(...validCounts);
          }
        }
      } catch (e) {
        // Ignore fallback if text parsing fails
      }

      setUploadProgress(100);

      onChange({
        pdf_url: publicUrl,
        pdf_size: formatBytes(file.size),
        page_count: detectedPages || pageCount || 0,
      });
    } catch (err: any) {
      setError(err.message || "Failed to upload PDF file");
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const getFileNameFromUrl = (url: string) => {
    try {
      const parts = url.split("/");
      const fullName = parts[parts.length - 1];
      // strip unique prefix if exists
      return fullName.replace(/^\d+-[a-z0-9]+_/, "") || "Magazine.pdf";
    } catch {
      return "Magazine.pdf";
    }
  };

  return (
    <div className="space-y-4">
      {/* Informational Banner clarifying OPTIONAL nature of PDF */}
      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded-xl p-3.5 flex items-start gap-3">
        <svg className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <div className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
          <span className="font-semibold">Magazine PDF is OPTIONAL.</span> The primary digital magazine issue is constructed using the <strong>Issue Builder</strong> for interactive web reading. Uploading a PDF is optional and intended for print, archive, and download editions.
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={handleInputChange}
      />

      {pdfUrl ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center flex-shrink-0 font-bold text-xs">
                PDF
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {getFileNameFromUrl(pdfUrl)}
                </h4>
                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  <span>{pdfSize || "PDF Document"}</span>
                  <span>&bull;</span>
                  <div className="flex items-center gap-1">
                    <span>Page Count:</span>
                    <input
                      type="number"
                      min={0}
                      value={pageCount ?? 0}
                      onChange={(e) =>
                        onChange({
                          pdf_url: pdfUrl,
                          pdf_size: pdfSize,
                          page_count: parseInt(e.target.value, 10) || 0,
                        })
                      }
                      className="w-16 px-1.5 py-0.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition"
              >
                Preview PDF
              </a>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => onChange({ pdf_url: null, pdf_size: null, page_count: 0 })}
                disabled={isUploading}
                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold rounded-lg transition"
              >
                Remove
              </button>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-lg flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="font-medium">{getFileNameFromUrl(pdfUrl)}</span>
            <span className="font-mono text-slate-500">{pdfSize || "Ready"}</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">{pageCount ? `${pageCount} Pages` : "PDF Attached"}</span>
          </div>
        </div>
      ) : (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition ${
            dragActive
              ? "border-rose-500 bg-rose-50/20 dark:bg-rose-950/20"
              : "border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-slate-50/50 dark:bg-slate-900/30"
          }`}
        >
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-500 dark:text-rose-400 flex items-center justify-center">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Drag & Drop PDF file here, or <span className="text-rose-600 dark:text-rose-400 hover:underline">browse</span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Allowed format: <code className="bg-slate-200 dark:bg-slate-800 px-1 py-0.5 rounded text-[11px]">.pdf</code> (Max 100 MB)
              </p>
            </div>
          </div>
        </div>
      )}

      {isUploading && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Uploading PDF...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
            <div
              className="bg-rose-500 h-full transition-all duration-300"
              style={{ width: `${uploadProgress}%` }}
            ></div>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>
      )}
    </div>
  );
}
