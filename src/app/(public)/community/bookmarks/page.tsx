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
      <div className="py-14 text-center space-y-3">
        <Bookmark className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" strokeWidth={1.6} />
        <p className="text-sm text-slate-600 dark:text-slate-400">
          अपने चौपाल बुकमार्क देखने के लिए कृपया लॉगिन करें।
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
    <div className="pt-3">
      <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800/80">
        <h2 className="font-serif font-semibold text-base text-slate-900 dark:text-white">
          सहेजी गई चर्चाएँ
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          केवल आपके लिए दृश्यमान निजी बुकमार्क।
        </p>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="py-14 text-center text-sm text-slate-500">
          अभी कोई चर्चा बुकमार्क नहीं की गई है।
        </div>
      ) : (
        <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
          {posts.map((post) => (
            <ChaupalPostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
