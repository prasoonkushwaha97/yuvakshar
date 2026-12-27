"use client";

import React, { useState } from "react";
import { CheckCircle2, AlertTriangle, Send, X, ArrowRight, ShieldCheck, Globe, Eye } from "lucide-react";
import { ComposerBlock, CoverBuilderConfig } from "@/types/magazineComposer";

interface PublishingWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  issue: any;
  blocks: ComposerBlock[];
  coverConfig: CoverBuilderConfig;
  onConfirmPublish: () => Promise<void>;
}

export default function PublishingWizardModal({
  isOpen,
  onClose,
  issue,
  blocks,
  coverConfig,
  onConfirmPublish,
}: PublishingWizardModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isPublishing, setIsPublishing] = useState(false);

  if (!isOpen) return null;

  // Validation Checks
  const hasCover = Boolean(coverConfig.backgroundImageUrl || issue.cover_image_url);
  const hasTitle = Boolean(issue.title && issue.title.length > 2);
  const hasSlug = Boolean(issue.slug);
  const hasArticles = blocks.filter((b) => b.type === "article" || b.type === "featured_article" || b.type === "cover_story").length > 0;

  const isStep1Valid = hasCover && hasTitle && hasSlug && hasArticles;

  const handlePublish = async () => {
    setIsPublishing(true);
    try {
      await onConfirmPublish();
      onClose();
    } catch (e: any) {
      alert("Failed to publish issue: " + e.message);
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Send className="w-5 h-5 text-rose-600" />
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              Publishing Wizard (Step {step} of 4)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Wizard Steps Progress Indicator */}
        <div className="flex border-b border-slate-100 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/40 px-4 py-2 text-xs font-bold gap-2">
          <div className={`flex-1 text-center py-1 rounded ${step === 1 ? "bg-rose-500 text-white" : "text-slate-400"}`}>
            1. Validation
          </div>
          <div className={`flex-1 text-center py-1 rounded ${step === 2 ? "bg-rose-500 text-white" : "text-slate-400"}`}>
            2. SEO Check
          </div>
          <div className={`flex-1 text-center py-1 rounded ${step === 3 ? "bg-rose-500 text-white" : "text-slate-400"}`}>
            3. Preview
          </div>
          <div className={`flex-1 text-center py-1 rounded ${step === 4 ? "bg-rose-500 text-white" : "text-slate-400"}`}>
            4. Release
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
          {/* STEP 1: VALIDATION CHECKLIST */}
          {step === 1 && (
            <div className="space-y-4">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" /> Pre-Flight Automated Checklist
              </h4>
              <div className="space-y-2">
                <div className="p-3 rounded-xl border flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
                  <span>Cover Image Attached</span>
                  {hasCover ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertTriangle className="w-4 h-4 text-rose-500" />}
                </div>
                <div className="p-3 rounded-xl border flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
                  <span>Valid Issue Title</span>
                  {hasTitle ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertTriangle className="w-4 h-4 text-rose-500" />}
                </div>
                <div className="p-3 rounded-xl border flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
                  <span>Slug Configured</span>
                  {hasSlug ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertTriangle className="w-4 h-4 text-rose-500" />}
                </div>
                <div className="p-3 rounded-xl border flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
                  <span>Articles Added to Issue</span>
                  {hasArticles ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertTriangle className="w-4 h-4 text-rose-500" />}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: SEO REVIEW */}
          {step === 2 && (
            <div className="space-y-4">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-500" /> SEO & Meta Data Verification
              </h4>
              <div className="p-4 border rounded-xl bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <div>
                  <span className="font-bold text-slate-400 uppercase text-[10px]">Meta Title</span>
                  <p className="font-bold text-slate-900 dark:text-white">{issue.meta_title || issue.title}</p>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase text-[10px]">Meta Description</span>
                  <p className="text-slate-700 dark:text-slate-300">{issue.meta_description || "No description specified."}</p>
                </div>
                <div>
                  <span className="font-bold text-slate-400 uppercase text-[10px]">URL Path</span>
                  <p className="font-mono text-emerald-600 dark:text-emerald-400">yuvakshar.org/magazine/{issue.slug}</p>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: PREVIEW */}
          {step === 3 && (
            <div className="space-y-4">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Eye className="w-4 h-4 text-amber-500" /> Final Issue Reader Summary
              </h4>
              <div className="p-4 border rounded-xl bg-slate-900 text-white space-y-3">
                <h3 className="text-lg font-black">{issue.title}</h3>
                <div className="flex gap-4 text-slate-300 font-mono text-[11px]">
                  <span>{blocks.length} Total Blocks</span>
                  <span>&bull;</span>
                  <span>PDF: {issue.pdf_url ? "Attached" : "None"}</span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: CONFIRMATION */}
          {step === 4 && (
            <div className="space-y-4 text-center py-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 mx-auto flex items-center justify-center">
                <Send className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                Ready to Publish {issue.title}?
              </h4>
              <p className="text-slate-500 max-w-sm mx-auto">
                Publishing will make this digital magazine edition live to all readers across Yuvakshar.
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((step - 1) as any) : onClose())}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl transition"
          >
            {step === 1 ? "Cancel" : "Previous"}
          </button>

          {step < 4 ? (
            <button
              type="button"
              disabled={step === 1 && !isStep1Valid}
              onClick={() => setStep((step + 1) as any)}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 font-bold rounded-xl disabled:opacity-50 transition flex items-center gap-1.5"
            >
              Next Step <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePublish}
              disabled={isPublishing}
              className="px-6 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-lg disabled:opacity-50 transition flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              {isPublishing ? "Publishing Issue..." : "Confirm & Publish"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
