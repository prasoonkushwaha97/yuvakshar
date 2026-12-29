"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageSquare, Repeat2 } from "lucide-react";
import { getFeedPosts } from "@/lib/actions/chaupalFeedActions";
import type { EditorialSourceType } from "@/lib/chaupal/types";
import { useCms } from "@/store/CmsContext";
import { useRouter } from "next/navigation";

interface RelatedChaupalDiscussionsProps {
  sourceType: EditorialSourceType;
  sourceId: string;
  sourceSlug?: string | null;
  title?: string;
}

/**
 * Compact, high-speed Chaupal integration bar shown on published News, Article,
 * and Publication pages. Articles are for reading; Chaupal is for discussion.
 * - Never recreates a full comment feed under the article.
 * - Hides discussion count when zero related discussions exist.
 * - Preserves article reference across /login when authentication is required.
 */
export default function RelatedChaupalDiscussions({
  sourceType,
  sourceId,
  sourceSlug,
}: RelatedChaupalDiscussionsProps) {
  const { currentUser } = useCms();
  const router = useRouter();
  const [discussionCount, setDiscussionCount] = useState<number>(0);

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

  const composeHref = `/community/compose?source_type=${encodeURIComponent(sourceType)}&source_id=${encodeURIComponent(sourceId)}${
    sourceSlug ? `&source_slug=${encodeURIComponent(sourceSlug)}` : ""
  }`;
  const filteredChaupalHref = `/community?source_type=${encodeURIComponent(sourceType)}&source_id=${encodeURIComponent(sourceId)}`;

  const handleDiscussClick = () => {
    if (!currentUser) {
      router.push(`/login?redirect_to=${encodeURIComponent(composeHref)}`);
      return;
    }
    router.push(composeHref);
  };

  return (
    <section
      aria-label="चौपाल चर्चा"
      className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquare className="h-5 w-5 shrink-0 text-[#f97316]" aria-hidden="true" />
            <span>इस {sourceType === "magazine_issue" ? "अंक" : "लेख"} पर अपने विचार साझा करें</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            सार्वजनिक चर्चा, सुझाव और संवाद अब केवल युवाक्षर चौपाल पर होते हैं।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {discussionCount > 0 && (
            <Link
              href={filteredChaupalHref}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#f97316] hover:text-[#f97316] transition-colors"
            >
              <span>चौपाल पर चर्चाएँ देखें ({discussionCount})</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
          <button
            type="button"
            onClick={handleDiscussClick}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] px-5 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer"
          >
            <Repeat2 className="h-4 w-4" aria-hidden="true" />
            <span>चौपाल पर चर्चा करें</span>
          </button>
        </div>
      </div>
    </section>
  );
}
