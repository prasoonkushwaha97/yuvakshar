"use client";

import React from "react";
import PdfUploader from "../PdfUploader";

interface PdfManagerPanelProps {
  pdfUrl?: string | null;
  pdfSize?: string | null;
  pageCount?: number | null;
  onChange: (data: { pdf_url: string | null; pdf_size?: string | null; page_count?: number | null }) => void;
}

export default function PdfManagerPanel({ pdfUrl, pdfSize, pageCount, onChange }: PdfManagerPanelProps) {
  return (
    <div className="space-y-4 text-xs select-none">
      <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
        PDF Edition Manager
      </h4>

      <PdfUploader
        pdfUrl={pdfUrl}
        pdfSize={pdfSize}
        pageCount={pageCount}
        onChange={onChange}
      />
    </div>
  );
}
