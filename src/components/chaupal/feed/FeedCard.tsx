"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bookmark, Globe, MessageCircle, MoreHorizontal, Pin, Share2 } from "lucide-react";
import AuthorLink from "@/components/shared/AuthorLink";
import Avatar from "@/components/shared/Avatar";
import { useCms } from "@/store/CmsContext";
import { deletePost, pinPost, reportPost, toggleBookmarkPost } from "@/lib/actions/chaupalFeedActions";
import { CH_ANIMATIONS, CH_RADIUS } from "../shared/design";
import { toast } from "sonner";

interface FeedCardProps {
  post: {
    id: string;
    content: string;
    author: {
      id: string;
      name: string;
      username: string;
      avatarUrl?: string;
      isVerified?: boolean;
      publicIdentity?: string;
      role?: string;
    };
    timestamp: string;
    mediaUrl?: string;
    commentsCount: number;
    isSaved?: boolean;
    isPinned?: boolean;
    isLocked?: boolean;
  };
  onDelete?: (id: string) => void;
}

/**
 * Legacy compatibility FeedCard stripped of likes/followers/group controls (D-05/D-08/D-12).
 * Primary Chaupal 2.0 surfaces use `ChaupalPostCard`.
 */
export default function FeedCard({ post, onDelete }: FeedCardProps) {
  const [isSaved, setIsSaved] = useState(Boolean(post.isSaved));
  const [isPinned, setIsPinned] = useState(Boolean(post.isPinned));
  const [menuOpen, setMenuOpen] = useState(false);
  const { currentUser } = useCms();

  const isOwner = currentUser?.id === post.author.id;
  const roleLower = String(currentUser?.role || "").toLowerCase();
  const isAdmin = roleLower === "founder" || roleLower === "admin";
  const threadUrl = `/community/discussion/thread/${post.id}`;

  const handleBookmark = async () => {
    const prev = isSaved;
    setIsSaved(!prev);
    try {
      await toggleBookmarkPost(post.id);
    } catch {
      setIsSaved(prev);
    }
  };

  const handleDelete = async () => {
    setMenuOpen(false);
    if (!confirm("क्या आप वाकई इस चर्चा को हटाना चाहते हैं?")) return;
    try {
      await deletePost(post.id);
      onDelete?.(post.id);
    } catch {
      toast.error("हटाने में त्रुटि हुई।");
    }
  };

  const handleReport = async () => {
    setMenuOpen(false);
    try {
      await reportPost(post.id, "Inappropriate content");
      toast.success("रिपोर्ट दर्ज कर ली गई है।");
    } catch {
      toast.error("रिपोर्ट दर्ज नहीं हो सकी।");
    }
  };

  const handlePin = async () => {
    setMenuOpen(false);
    try {
      await pinPost(post.id, !isPinned);
      setIsPinned(!isPinned);
    } catch {
      toast.error("पिन कार्रवाई विफल रही।");
    }
  };

  const handleShare = async () => {
    const url = `${typeof window !== "undefined" ? window.location.origin : "https://www.yuvakshar.tech"}${threadUrl}`;
    try {
      if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("लिंक कॉपी किया गया।");
      }
    } catch {
      // Canceled
    }
  };

  return (
    <article className="bg-white dark:bg-[#0F172A] p-4 sm:p-5 flex flex-col gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 w-full">
      {isPinned && (
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#f97316]">
          <Pin className="w-3 h-3" /> पिन की गई चर्चा
        </div>
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar url={post.author.avatarUrl} name={post.author.name} className="w-10 h-10 shrink-0" />
          <div className="min-w-0">
            <AuthorLink author={post.author as any} className="font-bold text-sm text-slate-900 dark:text-white hover:text-[#f97316] truncate block">
              {post.author.name}
            </AuthorLink>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Globe className="w-3 h-3" />
              <span>सार्वजनिक</span>
            </div>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="विकल्प"
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg py-1 z-20 text-xs font-semibold">
              {isAdmin && (
                <button type="button" onClick={handlePin} className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {isPinned ? "पिन हटाएँ" : "पिन करें"}
                </button>
              )}
              {(isOwner || isAdmin) && (
                <button type="button" onClick={handleDelete} className="w-full text-left px-3 py-2 text-red-600 hover:bg-red-50 cursor-pointer">
                  हटाएँ
                </button>
              )}
              {!isOwner && (
                <button type="button" onClick={handleReport} className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  रिपोर्ट करें
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <Link href={threadUrl} className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
        {post.content}
      </Link>

      {post.mediaUrl && (
        <div className={`relative w-full aspect-video ${CH_RADIUS.card} overflow-hidden border border-slate-200 dark:border-slate-800`}>
          <Image src={post.mediaUrl} alt="Post media" fill unoptimized className="object-cover" />
        </div>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500">
        <Link href={threadUrl} className={`inline-flex items-center gap-1.5 ${CH_ANIMATIONS.transition} hover:text-[#f97316]`}>
          <MessageCircle className="w-4 h-4" />
          <span>{post.commentsCount} संवाद</span>
        </Link>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleBookmark} aria-label="बुकमार्क" className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <Bookmark className={`w-4 h-4 ${isSaved ? "fill-current text-[#f97316]" : ""}`} />
          </button>
          <button type="button" onClick={handleShare} aria-label="साझा करें" className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
