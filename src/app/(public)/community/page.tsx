"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Loader2,
  PenSquare,
  RefreshCw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { getFeedPosts } from "@/lib/actions/chaupalFeedActions";
import {
  CHAUPAL_POST_TYPES,
  CHAUPAL_TOPIC_MAP,
  CHAUPAL_TOPICS,
  type ChaupalPostItem,
  type ChaupalPostType,
} from "@/lib/chaupal/types";
import ChaupalPostCard from "@/components/chaupal/v2/ChaupalPostCard";
import SkeletonLoader from "@/components/chaupal/shared/SkeletonLoader";

const PAGE_SIZE = 15;

export default function ChaupalFeedPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialType = (searchParams?.get("type") as ChaupalPostType | "all") || "all";
  const initialTopic = searchParams?.get("topic") || "all";
  const initialSort = searchParams?.get("sort") === "latest" ? "latest" : "active";
  const hashtagParam = searchParams?.get("hashtag") || "";

  const [postType, setPostType] = useState<ChaupalPostType | "all">(
    initialType === "all" || CHAUPAL_POST_TYPES.some((t) => t.id === initialType)
      ? initialType
      : "all"
  );
  const [topic, setTopic] = useState<string>(initialTopic);
  const [sort, setSort] = useState<"active" | "latest">(initialSort);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const [posts, setPosts] = useState<ChaupalPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync URL query params for preserving filter state across navigation
  const updateQuery = useCallback(
    (next: { type?: ChaupalPostType | "all"; topic?: string; sort?: "active" | "latest" }) => {
      const params = new URLSearchParams();
      const tVal = next.type ?? postType;
      const topVal = next.topic ?? topic;
      const sVal = next.sort ?? sort;
      if (tVal !== "all") params.set("type", tVal);
      if (topVal !== "all") params.set("topic", topVal);
      if (sVal !== "active") params.set("sort", sVal);
      if (hashtagParam) params.set("hashtag", hashtagParam);
      const qs = params.toString();
      router.replace(qs ? `/community?${qs}` : "/community", { scroll: false });
    },
    [postType, topic, sort, hashtagParam, router]
  );

  useEffect(() => {
    setTopic(initialTopic);
  }, [initialTopic]);

  // Close filter bottom sheet on Escape & lock scroll
  useEffect(() => {
    if (!filterSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFilterSheetOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [filterSheetOpen]);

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

  const activeTopicLabel = topic !== "all" ? CHAUPAL_TOPIC_MAP[topic]?.labelHi || topic : null;
  const hasAdvancedFilter = topic !== "all" || Boolean(hashtagParam);

  return (
    <div>
      {/* Compact borderless filter system */}
      <div className="pt-2.5 pb-2 border-b border-slate-100 dark:border-slate-800/80 space-y-2">
        {/* Horizontal scrollable content-type pills (no bulky card, no wrapping) */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0"
          role="tablist"
          aria-label="प्रस्तुति प्रकार फ़िल्टर"
        >
          <button
            type="button"
            role="tab"
            aria-selected={postType === "all"}
            onClick={() => {
              setPostType("all");
              updateQuery({ type: "all" });
            }}
            className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[30px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] ${
              postType === "all"
                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70"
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
                onClick={() => {
                  setPostType(t.id);
                  updateQuery({ type: t.id });
                }}
                className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[30px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] ${
                  active
                    ? "bg-[#f97316] text-white"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                }`}
              >
                {t.labelHi}
              </button>
            );
          })}
        </div>

        {/* Compact secondary row: sort links + active filter chip + filter sheet trigger + subtle refresh */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 min-w-0 overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => {
                setSort("active");
                updateQuery({ sort: "active" });
              }}
              className={`shrink-0 py-1 font-medium transition-colors cursor-pointer ${
                sort === "active"
                  ? "text-slate-900 dark:text-white underline decoration-[#f97316] decoration-2 underline-offset-4"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              सक्रिय चर्चा
            </button>
            <button
              type="button"
              onClick={() => {
                setSort("latest");
                updateQuery({ sort: "latest" });
              }}
              className={`shrink-0 py-1 font-medium transition-colors cursor-pointer ${
                sort === "latest"
                  ? "text-slate-900 dark:text-white underline decoration-[#f97316] decoration-2 underline-offset-4"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              नवीनतम
            </button>

            {activeTopicLabel && (
              <button
                type="button"
                onClick={() => {
                  setTopic("all");
                  updateQuery({ topic: "all" });
                }}
                aria-label={`${activeTopicLabel} फ़िल्टर हटाएँ`}
                className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/40 text-[#ea580c] dark:text-orange-300 font-medium cursor-pointer"
              >
                <span className="truncate max-w-[120px]">{activeTopicLabel}</span>
                <X className="w-3 h-3 shrink-0" />
              </button>
            )}

            {hashtagParam && (
              <Link
                href="/community"
                className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/40 text-[#ea580c] dark:text-orange-300 font-medium"
              >
                <span>#{hashtagParam}</span>
                <X className="w-3 h-3 shrink-0" />
              </Link>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setFilterSheetOpen(true)}
              aria-label="उन्नत फ़िल्टर खोलें"
              className={`relative p-2 rounded-full transition-colors cursor-pointer min-h-[34px] min-w-[34px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] ${
                hasAdvancedFilter
                  ? "text-[#f97316] bg-orange-50 dark:bg-orange-950/30"
                  : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" strokeWidth={1.8} />
              {hasAdvancedFilter && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#f97316]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => loadFeed(0, false)}
              aria-label="चर्चा सूची ताज़ा करें"
              title="ताज़ा करें"
              className="p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer min-h-[34px] min-w-[34px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#f97316]" : ""}`}
                strokeWidth={1.8}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Lightweight Editorial Feed with Subtle Dividers */}
      {loading ? (
        <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
          <SkeletonLoader type="feed-card" count={4} />
        </div>
      ) : error ? (
        <div className="py-12 text-center space-y-3">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          <button
            type="button"
            onClick={() => loadFeed(0, false)}
            className="px-4 py-2 rounded-full bg-[#f97316] text-white text-xs font-semibold cursor-pointer hover:bg-[#ea580c] transition-colors"
          >
            पुनः प्रयास करें
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div className="py-14 text-center space-y-3">
          <h2 className="font-serif font-bold text-lg text-slate-900 dark:text-white">
            अभी कोई सार्वजनिक चर्चा उपलब्ध नहीं है
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
            इस श्रेणी में पहले विचार, प्रश्न, विश्लेषण या समाचार-आधारित संवाद की शुरुआत करें।
          </p>
          <div className="pt-1 flex items-center justify-center gap-2">
            {(postType !== "all" || topic !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setPostType("all");
                  setTopic("all");
                  updateQuery({ type: "all", topic: "all" });
                }}
                className="px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                सभी चर्चाएँ देखें
              </button>
            )}
            <Link
              href="/community/compose"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-semibold transition-colors"
            >
              <PenSquare className="w-3.5 h-3.5" />
              <span>नई प्रस्तुति लिखें</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
          {posts.map((post) => (
            <ChaupalPostCard
              key={post.id}
              post={post}
              onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
            />
          ))}

          {hasMore && (
            <div className="py-6 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => loadFeed(posts.length, true)}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#f97316] hover:text-[#f97316] disabled:opacity-50 cursor-pointer transition-colors"
              >
                {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>और चर्चाएँ लोड करें</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Accessible Advanced Filter Bottom Sheet */}
      {filterSheetOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center"
          onClick={() => setFilterSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="chaupal-filter-title"
        >
          <div
            className="w-full sm:max-w-md bg-white dark:bg-[#0F172A] rounded-t-2xl sm:rounded-2xl border-t sm:border border-slate-200 dark:border-slate-800 max-h-[82vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
              <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <h2
                id="chaupal-filter-title"
                className="font-serif font-bold text-base text-slate-900 dark:text-white"
              >
                फ़िल्टर और क्रम
              </h2>
              <button
                type="button"
                onClick={() => setFilterSheetOpen(false)}
                aria-label="बंद करें"
                className="p-1.5 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-4 space-y-5">
              {/* Sort */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  क्रमबद्ध करें
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "active" as const, label: "सक्रिय चर्चा" },
                    { id: "latest" as const, label: "नवीनतम पोस्ट" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSort(opt.id);
                        updateQuery({ sort: opt.id });
                      }}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        sort === opt.id
                          ? "border-[#f97316] bg-orange-50/70 dark:bg-orange-950/30 text-[#ea580c] dark:text-orange-300"
                          : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Topic List */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  विषय चुनें
                </p>
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setTopic("all");
                      updateQuery({ topic: "all" });
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                  >
                    <span>सभी विषय</span>
                    {topic === "all" && <Check className="w-4 h-4 text-[#f97316]" />}
                  </button>
                  {CHAUPAL_TOPICS.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setTopic(t.key);
                        updateQuery({ topic: t.key });
                      }}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                    >
                      <span>{t.labelHi}</span>
                      {topic === t.key && <Check className="w-4 h-4 text-[#f97316]" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setPostType("all");
                  setTopic("all");
                  setSort("active");
                  updateQuery({ type: "all", topic: "all", sort: "active" });
                }}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                सभी रीसेट करें
              </button>
              <button
                type="button"
                onClick={() => setFilterSheetOpen(false)}
                className="px-5 py-2 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-semibold cursor-pointer"
              >
                लागू करें
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
