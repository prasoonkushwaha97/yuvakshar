"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, MessageSquare, Repeat2 } from "lucide-react";
import { getFeedPosts } from "@/lib/actions/chaupalFeedActions";
import { resolveEditorialSource } from "@/lib/actions/editorialSourceActions";
import type { EditorialSourceRef, EditorialSourceType } from "@/lib/chaupal/types";
import type { QuickComposerMode } from "./ChaupalQuickComposer";
import { useCms } from "@/store/CmsContext";
import { toast } from "sonner";

const ChaupalQuickComposer = dynamic(() => import("./ChaupalQuickComposer"), {
  ssr: false,
});

interface RelatedChaupalDiscussionsProps {
  sourceType: EditorialSourceType;
  sourceId: string;
  sourceSlug?: string | null;
  title?: string;
}

/**
 * Compact, high-speed Chaupal integration bar shown on published News, Article,
 * and Publication pages. Opens the lightweight context-aware modal directly without
 * loading the full TipTap composer or redirecting away from the article.
 */
export default function RelatedChaupalDiscussions({
  sourceType,
  sourceId,
  sourceSlug,
  title,
}: RelatedChaupalDiscussionsProps) {
  const { currentUser } = useCms();
  const router = useRouter();
  const [discussionCount, setDiscussionCount] = useState<number>(0);
  const [modalMode, setModalMode] = useState<QuickComposerMode | null>(null);
  const [resolvedSource, setResolvedSource] = useState<EditorialSourceRef | null>(null);
  const [loadingSource, setLoadingSource] = useState<QuickComposerMode | null>(null);

  useEffect(() => {
    let active = true;
    getFeedPosts({ sourceType, sourceId, limit: 20, sort: "active" })
      .then((res) => {
        if (active) setDiscussionCount(Array.isArray(res) ? res.length : 0);
      })
      .catch(() => {
        // Keep count hidden on error without disrupting article reading
      });
    return () => {
      active = false;
    };
  }, [sourceType, sourceId]);

  const buildComposeHref = (mode: QuickComposerMode) =>
    `/community/compose?mode=${mode}&source_type=${encodeURIComponent(sourceType)}&source_id=${encodeURIComponent(sourceId)}${
      sourceSlug ? `&source_slug=${encodeURIComponent(sourceSlug)}` : ""
    }`;

  const filteredChaupalHref = `/community?source_type=${encodeURIComponent(sourceType)}&source_id=${encodeURIComponent(sourceId)}`;

  const openContextualComposer = async (mode: QuickComposerMode) => {
    if (!currentUser) {
      router.push(`/login?redirect_to=${encodeURIComponent(buildComposeHref(mode))}`);
      return;
    }

    // Immediate open if metadata was already fetched and cached in state
    if (resolvedSource) {
      setModalMode(mode);
      return;
    }

    setLoadingSource(mode);
    try {
      const src = await resolveEditorialSource(sourceType, sourceSlug || sourceId);
      if (!src || src.status === "unavailable") {
        toast.error("यह मूल सामग्री सार्वजनिक रूप से उपलब्ध नहीं है।");
        return;
      }
      setResolvedSource(src);
      setModalMode(mode);
    } catch {
      // Fallback to direct compose route if client metadata fetch fails
      router.push(buildComposeHref(mode));
    } finally {
      setLoadingSource(null);
    }
  };

  return (
    <>
      <section
        aria-label="चौपाल चर्चा"
        className="mt-10 rounded-2xl border border-slate-200 dark:border-[#303238] bg-slate-50/80 dark:bg-[#1C1E22]/50 p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="h-5 w-5 shrink-0 text-[#f97316]" aria-hidden="true" />
              <span>इस {sourceType === "magazine_issue" ? "अंक" : "लेख"} पर अपने विचार साझा करें</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A1A1AA]">
              सार्वजनिक चर्चा, सुझाव और संवाद अब केवल युवाक्षर चौपाल पर होते हैं।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {discussionCount > 0 && (
              <Link
                href={filteredChaupalHref}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101114] px-4 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#f97316] hover:text-[#f97316] transition-colors"
              >
                <span>चौपाल पर चर्चाएँ देखें ({discussionCount})</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
            <button
              type="button"
              onClick={() => openContextualComposer("repost")}
              disabled={loadingSource !== null}
              aria-label={title ? `${title} को चौपाल पर रीपोस्ट करें` : "चौपाल पर रीपोस्ट करें"}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101114] px-4 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#f97316] hover:text-[#f97316] transition-colors cursor-pointer disabled:opacity-60"
            >
              {loadingSource === "repost" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Repeat2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>रीपोस्ट करें</span>
            </button>
            <button
              type="button"
              onClick={() => openContextualComposer("discussion")}
              disabled={loadingSource !== null}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] px-5 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {loadingSource === "discussion" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              )}
              <span>चौपाल पर चर्चा करें</span>
            </button>
          </div>
        </div>
      </section>

      {modalMode && resolvedSource && (
        <ChaupalQuickComposer
          mode={modalMode}
          source={resolvedSource}
          asModal={true}
          onClose={() => setModalMode(null)}
          onSuccess={() => {
            setDiscussionCount((c) => c + 1);
            setModalMode(null);
          }}
        />
      )}
    </>
  );
}
