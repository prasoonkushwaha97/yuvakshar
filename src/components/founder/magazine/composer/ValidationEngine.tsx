"use client";

import React from "react";
import { ComposerBlock, ValidationIssue, CoverBuilderConfig } from "@/types/magazineComposer";
import { CheckCircle2, AlertTriangle, Info, XCircle, ShieldCheck } from "lucide-react";

interface ValidationEngineProps {
  issue: any;
  blocks: ComposerBlock[];
  coverConfig: CoverBuilderConfig;
}

export default function ValidationEngine({ issue, blocks, coverConfig }: ValidationEngineProps) {
  const issues: ValidationIssue[] = [];

  // Check 1: Cover Image or Cover Builder
  if (!coverConfig.backgroundImageUrl && !issue.cover_image_url) {
    issues.push({
      id: "v-1",
      category: "publishing",
      severity: "error",
      title: "Missing Magazine Cover",
      description: "No cover image or background set in Smart Cover Builder.",
    });
  }

  // Check 2: Issue Title
  if (!issue.title || issue.title.trim().length < 3) {
    issues.push({
      id: "v-2",
      category: "content",
      severity: "error",
      title: "Invalid Issue Title",
      description: "Issue title must be at least 3 characters.",
    });
  }

  // Check 3: Slug
  if (!issue.slug) {
    issues.push({
      id: "v-3",
      category: "seo",
      severity: "error",
      title: "Missing Slug",
      description: "Issue slug is required for URL structure.",
    });
  }

  // Check 4: Articles Count
  const articleBlocks = blocks.filter((b) => b.type === "article" || b.type === "featured_article" || b.type === "cover_story");
  if (articleBlocks.length === 0) {
    issues.push({
      id: "v-4",
      category: "content",
      severity: "error",
      title: "No Articles in Issue",
      description: "Add at least 1 article block to the magazine canvas.",
    });
  }

  // Check 5: Cover Story Assignment
  const coverStory = blocks.find((b) => b.type === "cover_story");
  if (!coverStory) {
    issues.push({
      id: "v-5",
      category: "publishing",
      severity: "warning",
      title: "No Cover Story Designated",
      description: "Designating 1 article as the Cover Story boosts reader engagement.",
    });
  }

  // Check 6: Editorial Note
  const editorialNote = blocks.find((b) => b.type === "editorial_note");
  if (!editorialNote) {
    issues.push({
      id: "v-6",
      category: "content",
      severity: "suggestion",
      title: "Missing Editorial Note",
      description: "Consider adding an Editorial Note from the Chief Editor.",
    });
  }

  // Check 7: SEO Meta Title & Description
  if (!issue.meta_title || !issue.meta_description) {
    issues.push({
      id: "v-7",
      category: "seo",
      severity: "warning",
      title: "Incomplete SEO Meta Tags",
      description: "Meta title and description improve search engine rankings.",
    });
  }

  // Check 8: PDF Uploaded
  if (!issue.pdf_url) {
    issues.push({
      id: "v-8",
      category: "publishing",
      severity: "suggestion",
      title: "Optional PDF Not Uploaded",
      description: "Uploading a PDF edition enables offline download for readers.",
    });
  }

  // Check 9: Images Alt Text
  const imageBlocks = blocks.filter((b) => b.type === "image");
  const missingAlt = imageBlocks.filter((b) => !b.settings?.altText);
  if (missingAlt.length > 0) {
    issues.push({
      id: "v-9",
      category: "accessibility",
      severity: "warning",
      title: `${missingAlt.length} Image(s) Missing Alt Text`,
      description: "Alt text is required for screen readers and SEO.",
    });
  }

  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  const suggestions = issues.filter((i) => i.severity === "suggestion");

  return (
    <div className="space-y-4 text-xs select-none">
      {/* Audit Overview Header */}
      <div className="bg-slate-900 text-white dark:bg-slate-800 p-4 rounded-xl flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <div>
            <h4 className="font-bold text-xs">Live Validation Audit</h4>
            <p className="text-[11px] text-slate-300">
              {errors.length === 0 ? "Ready for Publication" : `${errors.length} Blocker Error(s)`}
            </p>
          </div>
        </div>
        <div className="flex gap-1.5 font-mono text-[10px] font-bold">
          <span className="px-2 py-0.5 rounded bg-rose-500 text-white">{errors.length} E</span>
          <span className="px-2 py-0.5 rounded bg-amber-500 text-white">{warnings.length} W</span>
          <span className="px-2 py-0.5 rounded bg-blue-500 text-white">{suggestions.length} S</span>
        </div>
      </div>

      {/* Issues List */}
      <div className="space-y-2">
        {issues.length === 0 ? (
          <div className="p-6 text-center border border-dashed rounded-xl space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
            <p className="font-bold text-slate-800 dark:text-slate-200">Zero Issues Found!</p>
            <p className="text-[11px] text-slate-500">Your magazine issue is 100% ready to publish.</p>
          </div>
        ) : (
          issues.map((issue) => (
            <div
              key={issue.id}
              className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                issue.severity === "error"
                  ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200"
                  : issue.severity === "warning"
                  ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                  : "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200"
              }`}
            >
              {issue.severity === "error" ? (
                <XCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              ) : issue.severity === "warning" ? (
                <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-bold text-xs">{issue.title}</div>
                <div className="text-[11px] opacity-90 mt-0.5">{issue.description}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
