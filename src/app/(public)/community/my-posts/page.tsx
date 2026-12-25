"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FileText, Loader2, PenSquare } from "lucide-react";
import { getMyChaupalPosts } from "@/lib/actions/chaupalFeedActions";
import type { ChaupalPostItem } from "@/lib/chaupal/types";
import ChaupalPostCard from "@/components/chaupal/v2/ChaupalPostCard";
import { useCms } from "@/store/CmsContext";

export default function MyChaupalPostsPage() {
  const { currentUser, openAuthModal } = useCms();
  const sp = useSearchParams();
  const [tab, setTab] = useState<"published" | "drafts">(sp?.get("tab") === "drafts" ? "drafts" : "published");
  const [posts, setPosts] = useState<ChaupalPostItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getMyChaupalPosts(tab)
      .then(setPosts)
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, [currentUser, tab]);

  if (!currentUser) {
    return (
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-4">
        <FileText className="w-9 h-9 mx-auto text-slate-300" />
        <p className="text-sm text-slate-600 dark:text-slate-400">अपनी पोस्ट और ड्राफ्ट देखने के लिए कृपया लॉगिन करें।</p>
        <button
          type="button"
          onClick={() => openAuthModal(undefined, "कृपया लॉगिन करें।")}
          className="px-6 py-2.5 rounded-full bg-[#f97316] text-white text-sm font-bold cursor-pointer"
        >
          लॉगिन करें
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("published")}
            className={`px-4 py-1.5 rounded-lg cursor-pointer ${
              tab === "published" ? "bg-white dark:bg-slate-900 text-[#f97316] shadow-sm" : "text-slate-500"
            }`}
          >
            प्रकाशित पोस्ट
          </button>
          <button
            type="button"
            onClick={() => setTab("drafts")}
            className={`px-4 py-1.5 rounded-lg cursor-pointer ${
              tab === "drafts" ? "bg-white dark:bg-slate-900 text-[#f97316] shadow-sm" : "text-slate-500"
            }`}
          >
            ड्राफ्ट
          </button>
        </div>

        <Link
          href="/community/compose"
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#f97316] text-white text-xs font-bold"
        >
          <PenSquare className="w-3.5 h-3.5" /> नई प्रस्तुति
        </Link>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
          {tab === "drafts" ? "अभी कोई ड्राफ्ट सहेजा नहीं गया है।" : "आपने अभी कोई प्रस्तुति प्रकाशित नहीं की है।"}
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
        </div>
      )}
    </div>
  );
}
