"use client";

import React, { useEffect, useState } from "react";
import { Bookmark, Loader2 } from "lucide-react";
import { getMyBookmarkedChaupalPosts } from "@/lib/actions/chaupalFeedActions";
import type { ChaupalPostItem } from "@/lib/chaupal/types";
import ChaupalPostCard from "@/components/chaupal/v2/ChaupalPostCard";
import { useCms } from "@/store/CmsContext";

export default function ChaupalBookmarksPage() {
  const { currentUser, openAuthModal } = useCms();
  const [posts, setPosts] = useState<ChaupalPostItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    getMyBookmarkedChaupalPosts()
      .then(setPosts)
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-4">
        <Bookmark className="w-9 h-9 mx-auto text-slate-300" />
        <p className="text-sm text-slate-600 dark:text-slate-400">अपने चौपाल बुकमार्क देखने के लिए कृपया लॉगिन करें।</p>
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
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
        <h2 className="font-serif font-bold text-xl text-slate-900 dark:text-white flex items-center gap-2">
          <Bookmark className="w-5 h-5 text-[#f97316]" />
          सहेजी गई चौपाल चर्चाएँ
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">केवल आपके लिए दृश्यमान निजी बुकमार्क सूची।</p>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
          अभी कोई चर्चा बुकमार्क नहीं की गई है।
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <ChaupalPostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
