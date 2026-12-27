"use client";

import React from "react";
import { BarChart3, Eye, Download, Bookmark, Share2, Clock } from "lucide-react";

export default function ComposerAnalyticsPanel() {
  return (
    <div className="space-y-4 text-xs select-none">
      <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
        <BarChart3 className="w-3.5 h-3.5 text-primary" />
        Post-Publish Reader Analytics
      </h4>

      <div className="grid grid-cols-2 gap-2">
        <div className="p-3 border rounded-xl bg-white dark:bg-slate-900 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400">
            <Eye className="w-4 h-4 text-blue-500" /> Views
          </div>
          <div className="text-lg font-black text-slate-900 dark:text-white">1,420</div>
        </div>

        <div className="p-3 border rounded-xl bg-white dark:bg-slate-900 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400">
            <Clock className="w-4 h-4 text-amber-500" /> Avg Time
          </div>
          <div className="text-lg font-black text-slate-900 dark:text-white">6m 45s</div>
        </div>

        <div className="p-3 border rounded-xl bg-white dark:bg-slate-900 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400">
            <Download className="w-4 h-4 text-emerald-500" /> Downloads
          </div>
          <div className="text-lg font-black text-slate-900 dark:text-white">380</div>
        </div>

        <div className="p-3 border rounded-xl bg-white dark:bg-slate-900 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400">
            <Share2 className="w-4 h-4 text-rose-500" /> Shares
          </div>
          <div className="text-lg font-black text-slate-900 dark:text-white">210</div>
        </div>
      </div>
    </div>
  );
}
