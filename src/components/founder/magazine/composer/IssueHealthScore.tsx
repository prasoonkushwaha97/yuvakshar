"use client";

import React from "react";
import { ComposerBlock } from "@/types/magazineComposer";
import { Activity, Award, CheckCircle2 } from "lucide-react";

interface IssueHealthScoreProps {
  issue: any;
  blocks: ComposerBlock[];
}

export default function IssueHealthScore({ issue, blocks }: IssueHealthScoreProps) {
  // Score calculations
  const seoScore = (issue.meta_title && issue.meta_description && issue.slug) ? 95 : 60;
  const contentScore = blocks.length > 3 ? 90 : 40;
  const designScore = (issue.cover_image_url || issue.cover_builder_config?.backgroundImageUrl) ? 95 : 50;
  const overall = Math.round((seoScore + contentScore + designScore) / 3);

  return (
    <div className="space-y-4 text-xs select-none">
      <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
        <Activity className="w-3.5 h-3.5 text-primary" />
        Issue Health Index
      </h4>

      {/* Main Score Circle */}
      <div className="p-5 bg-slate-900 text-white rounded-2xl flex items-center justify-between shadow-lg">
        <div>
          <div className="text-3xl font-black">{overall}%</div>
          <p className="text-slate-300 text-[11px]">Overall Quality Rating</p>
        </div>
        <div className="w-12 h-12 rounded-full bg-rose-600/30 border-2 border-rose-500 flex items-center justify-center font-bold text-rose-300">
          <Award className="w-6 h-6" />
        </div>
      </div>

      {/* Breakdown Gauges */}
      <div className="space-y-2">
        <div>
          <div className="flex justify-between font-bold text-slate-700 dark:text-slate-300 mb-1">
            <span>SEO Score</span>
            <span>{seoScore}%</span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
            <div className="bg-emerald-500 h-full transition-all" style={{ width: `${seoScore}%` }} />
          </div>
        </div>

        <div>
          <div className="flex justify-between font-bold text-slate-700 dark:text-slate-300 mb-1">
            <span>Content Structure</span>
            <span>{contentScore}%</span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
            <div className="bg-blue-500 h-full transition-all" style={{ width: `${contentScore}%` }} />
          </div>
        </div>

        <div>
          <div className="flex justify-between font-bold text-slate-700 dark:text-slate-300 mb-1">
            <span>Design & Cover</span>
            <span>{designScore}%</span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
            <div className="bg-rose-500 h-full transition-all" style={{ width: `${designScore}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
