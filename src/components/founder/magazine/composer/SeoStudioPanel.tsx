"use client";

import React from "react";

interface SeoStudioPanelProps {
  issue: any;
  onChange: (fields: Partial<any>) => void;
}

export default function SeoStudioPanel({ issue, onChange }: SeoStudioPanelProps) {
  return (
    <div className="space-y-4 text-xs select-none">
      <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
        SEO & Social Sharing Metadata
      </h4>

      <div className="space-y-3">
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Meta Title
          </label>
          <input
            type="text"
            value={issue.meta_title || issue.title || ""}
            onChange={(e) => onChange({ meta_title: e.target.value })}
            placeholder="Search engine title..."
            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Meta Description
          </label>
          <textarea
            value={issue.meta_description || ""}
            onChange={(e) => onChange({ meta_description: e.target.value })}
            placeholder="Search engine summary..."
            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg h-20"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Meta Keywords
          </label>
          <input
            type="text"
            value={issue.meta_keywords || ""}
            onChange={(e) => onChange({ meta_keywords: e.target.value })}
            placeholder="magazine, yuvakshar, issue, hindi literature..."
            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Slug / Permalink
          </label>
          <input
            type="text"
            value={issue.slug || ""}
            onChange={(e) => onChange({ slug: e.target.value })}
            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg font-mono text-[11px]"
          />
        </div>
      </div>

      {/* Social Card Preview */}
      <div className="space-y-2 pt-2 border-t">
        <h5 className="font-bold text-slate-700 dark:text-slate-300 text-[11px]">Social Card Preview (OpenGraph)</h5>
        <div className="border rounded-xl bg-slate-50 dark:bg-slate-900 overflow-hidden">
          <div className="w-full h-32 bg-slate-200 dark:bg-slate-800 relative overflow-hidden">
            {(issue.cover_image_url || issue.cover_builder_config?.backgroundImageUrl) ? (
              <img
                src={issue.cover_image_url || issue.cover_builder_config?.backgroundImageUrl}
                alt="Social Cover"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400 font-bold">
                YUVAKSHAR MAGAZINE
              </div>
            )}
          </div>
          <div className="p-3 space-y-1">
            <span className="text-[10px] font-mono text-slate-400 uppercase">yuvakshar.org</span>
            <div className="font-bold text-slate-900 dark:text-white truncate">
              {issue.meta_title || issue.title}
            </div>
            <p className="text-[11px] text-slate-500 line-clamp-2">
              {issue.meta_description || "Read the latest digital magazine issue on Yuvakshar."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
