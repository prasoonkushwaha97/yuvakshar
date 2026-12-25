"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FileText, Loader2 } from "lucide-react";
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
    setTab(sp?.get("tab") === "drafts" ? "drafts" : "published");
  }, [sp]);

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
      <div className="py-14 text-center space-y-3">
        <FileText className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" strokeWidth={1.6} />
        <p className="text-sm text-slate-600 dark:text-slate-400">
          अपनी पोस्ट और ड्राफ्ट देखने के लिए कृपया लॉगिन करें।
        </p>
        <button
          type="button"
          onClick={() => openAuthModal(undefined, "कृपया लॉगिन करें।")}
          className="px-5 py-2 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-semibold cursor-pointer"
        >
          लॉगिन करें
        </button>
      </div>
    );
  }

  return (
    <div className="pt-2">
      <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800/80 text-xs">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setTab("published")}
            className={`py-1.5 font-semibold cursor-pointer transition-colors ${
              tab === "published"
                ? "text-slate-900 dark:text-white underline decoration-[#f97316] decoration-2 underline-offset-4"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            प्रकाशित पोस्ट
          </button>
          <button
            type="button"
            onClick={() => setTab("drafts")}
            className={`py-1.5 font-semibold cursor-pointer transition-colors ${
              tab === "drafts"
                ? "text-slate-900 dark:text-white underline decoration-[#f97316] decoration-2 underline-offset-4"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            ड्राफ्ट
          </button>
        </div>

        <Link
          href="/community/compose"
          className="text-[#ea580c] font-semibold hover:underline"
        >
          + नई प्रस्तुति
        </Link>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="py-14 text-center text-sm text-slate-500">
          {tab === "drafts" ? "अभी कोई ड्राफ्ट सहेजा नहीं गया है।" : "आपने अभी कोई प्रस्तुति प्रकाशित नहीं की है।"}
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
        </div>
      )}
    </div>
  );
}
