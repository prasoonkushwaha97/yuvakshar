"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2, PenSquare, RefreshCw, X } from "lucide-react";
import { getFeedPosts } from "@/lib/actions/chaupalFeedActions";
import {
  CHAUPAL_POST_TYPES,
  CHAUPAL_TOPICS,
  type ChaupalPostItem,
  type ChaupalPostType,
} from "@/lib/chaupal/types";
import ChaupalPostCard from "@/components/chaupal/v2/ChaupalPostCard";
import SkeletonLoader from "@/components/chaupal/shared/SkeletonLoader";

const PAGE_SIZE = 15;

export default function ChaupalFeedPage() {
  const searchParams = useSearchParams();
  const initialTopic = searchParams?.get("topic") || "all";
  const hashtagParam = searchParams?.get("hashtag") || "";

  const [postType, setPostType] = useState<ChaupalPostType | "all">("all");
  const [topic, setTopic] = useState<string>(initialTopic);
  const [sort, setSort] = useState<"active" | "latest">("active");
  const [posts, setPosts] = useState<ChaupalPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTopic(initialTopic);
  }, [initialTopic]);

  const loadFeed = useCallback(
    async (offset: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await getFeedPosts({
          offset,
          limit: PAGE_SIZE,
          sort,
          postType,
          topic,
          hashtag: hashtagParam || undefined,
        });
        setPosts((prev) => (append ? [...prev, ...res] : res));
        setHasMore(res.length >= PAGE_SIZE);
      } catch {
        setError("चर्चाएँ लोड करने में त्रुटि हुई। कृपया पुनः प्रयास करें।");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [sort, postType, topic, hashtagParam]
  );

  useEffect(() => {
    loadFeed(0, false);
  }, [loadFeed]);

  return (
    <div className="space-y-4">
      {/* Filters Bar: 7 Content Types + Topic + Sort (Active Discussion vs Latest) */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 space-y-3">
        {/* Content Type Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none" role="tablist" aria-label="प्रस्तुति प्रकार फ़िल्टर">
          <button
            type="button"
            role="tab"
            aria-selected={postType === "all"}
            onClick={() => setPostType("all")}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              postType === "all"
                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            सभी
          </button>
          {CHAUPAL_POST_TYPES.map((t) => {
            const active = postType === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPostType(t.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#f97316] text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {t.labelHi}
              </button>
            );
          })}
        </div>

        {/* Topic & Sort Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            aria-label="विषय फ़िल्टर"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#f97316]"
          >
            <option value="all">सभी विषय</option>
            {CHAUPAL_TOPICS.map((t) => (
              <option key={t.key} value={t.key}>
                {t.labelHi}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setSort("active")}
                className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${
                  sort === "active"
                    ? "bg-white dark:bg-slate-900 text-[#f97316] shadow-sm"
                    : "text-slate-500"
                }`}
              >
                सक्रिय चर्चा
              </button>
              <button
                type="button"
                onClick={() => setSort("latest")}
                className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${
                  sort === "latest"
                    ? "bg-white dark:bg-slate-900 text-[#f97316] shadow-sm"
                    : "text-slate-500"
                }`}
              >
                नवीनतम
              </button>
            </div>

            <button
              type="button"
              onClick={() => loadFeed(0, false)}
              aria-label="ताज़ा करें"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#f97316] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {hashtagParam && (
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 font-bold">
              #{hashtagParam}
            </span>
            <Link href="/community" className="text-slate-500 hover:text-slate-900 inline-flex items-center gap-0.5">
              <X className="w-3.5 h-3.5" /> फ़िल्टर हटाएँ
            </Link>
          </div>
        )}
      </div>

      {/* Feed Content */}
      {loading ? (
        <SkeletonLoader type="feed-card" count={3} />
      ) : error ? (
        <div className="bg-white dark:bg-[#0F172A] border border-red-200 dark:border-red-900 rounded-2xl p-8 text-center">
          <p className="text-sm text-red-600 dark:text-red-400 mb-3">{error}</p>
          <button
            type="button"
            onClick={() => loadFeed(0, false)}
            className="px-5 py-2 rounded-full bg-[#f97316] text-white text-xs font-bold cursor-pointer"
          >
            पुनः प्रयास करें
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <h2 className="font-serif font-bold text-xl text-slate-900 dark:text-white">
            अभी कोई सार्वजनिक चर्चा उपलब्ध नहीं है
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            इस श्रेणी में पहले विचार, प्रश्न, विश्लेषण, मतदान या समाचार-आधारित संवाद की शुरुआत करें।
          </p>
          <Link
            href="/community/compose"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-sm font-bold"
          >
            <PenSquare className="w-4 h-4" />
            नई प्रस्तुति लिखें
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <ChaupalPostCard
              key={post.id}
              post={post}
              onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
            />
          ))}

          {hasMore && (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => loadFeed(posts.length, true)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#f97316] disabled:opacity-50 cursor-pointer"
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                और चर्चाएँ लोड करें
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
