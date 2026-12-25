"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquare, Repeat2, ArrowRight, Loader2 } from "lucide-react";
import { getFeedPosts } from "@/lib/actions/chaupalFeedActions";
import type { ChaupalPostItem, EditorialSourceType } from "@/lib/chaupal/types";
import { formatRelativeTimeHi, stripHtmlToText } from "@/lib/chaupal/codec";
import { useCms } from "@/store/CmsContext";
import { useRouter } from "next/navigation";

interface RelatedChaupalDiscussionsProps {
  sourceType: EditorialSourceType;
  sourceId: string;
  sourceSlug?: string | null;
  title?: string;
}

/**
 * EXT-02 / EXT-03: Bidirectional integration shown on published News, Article, and Magazine pages.
 * Lazy-loaded on client so initial SSR article render stays fast.
 */
export default function RelatedChaupalDiscussions({
  sourceType,
  sourceId,
  sourceSlug,
}: RelatedChaupalDiscussionsProps) {
  const { currentUser } = useCms();
  const router = useRouter();
  const [discussions, setDiscussions] = useState<ChaupalPostItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getFeedPosts({ sourceType, sourceId, limit: 5, sort: "active" })
      .then((res) => {
        if (active) setDiscussions(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sourceType, sourceId]);

  const composeHref = `/community/compose?source_type=${encodeURIComponent(sourceType)}&source_id=${encodeURIComponent(sourceId)}${
    sourceSlug ? `&source_slug=${encodeURIComponent(sourceSlug)}` : ""
  }`;

  const handleRepostClick = () => {
    if (!currentUser) {
      router.push(`/login?redirect_to=${encodeURIComponent(composeHref)}`);
      return;
    }
    router.push(composeHref);
  };

  return (
    <section className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-800 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif font-bold text-xl text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#f97316]" />
            चौपाल पर संबद्ध चर्चाएँ
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            इस {sourceType === "magazine_issue" ? "पत्रिका अंक" : "लेख"} पर पाठकों के विचार और संवाद।
          </p>
        </div>

        <button
          type="button"
          onClick={handleRepostClick}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
        >
          <Repeat2 className="w-4 h-4" />
          <span>चौपाल में रीपोस्ट करें</span>
        </button>
      </div>

      {loading ? (
        <div className="py-6 flex justify-center text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : discussions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center text-sm text-slate-500">
          इस सामग्री पर अभी कोई चौपाल चर्चा नहीं है। अपनी टिप्पणी के साथ पहली चर्चा शुरू करें।
        </div>
      ) : (
        <div className="space-y-3">
          {discussions.map((post) => (
            <Link
              key={post.id}
              href={`/community/discussion/thread/${post.id}`}
              className="block rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] hover:border-orange-300 dark:hover:border-orange-700 p-4 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {post.author?.name || "सदस्य"}
                </span>
                <span>{formatRelativeTimeHi(post.createdAt)}</span>
              </div>
              {post.title && (
                <p className="font-serif font-bold text-base text-slate-900 dark:text-white mb-1">
                  {post.title}
                </p>
              )}
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                {stripHtmlToText(post.body, 180)}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs font-semibold text-[#f97316]">
                <span>{post.commentsCount} संवाद</span>
                <span className="inline-flex items-center gap-1">
                  चर्चा देखें <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
