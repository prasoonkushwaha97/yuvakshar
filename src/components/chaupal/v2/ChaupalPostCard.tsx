"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Bookmark,
  ExternalLink,
  Flag,
  History,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Pin,
  Share2,
  Trash2,
  Edit3,
  EyeOff,
  X,
  BookMarked,
  Scale,
  Lightbulb,
} from "lucide-react";
import {
  CHAUPAL_POST_TYPE_MAP,
  CHAUPAL_TOPIC_MAP,
  type ChaupalPostItem,
} from "@/lib/chaupal/types";
import { formatRelativeTimeHi, sanitizeChaupalHtml, toSafeVideoEmbedUrl } from "@/lib/chaupal/codec";
import { deletePost, hidePost, lockPost, pinPost, reportPost, toggleBookmarkPost } from "@/lib/actions/chaupalFeedActions";
import Avatar from "@/components/shared/Avatar";
import AuthorLink from "@/components/shared/AuthorLink";
import { useCms } from "@/store/CmsContext";
import { toast } from "sonner";
import ChaupalEditorialCard from "./ChaupalEditorialCard";
import ChaupalPollWidget from "./ChaupalPollWidget";

interface ChaupalPostCardProps {
  post: ChaupalPostItem;
  isDetail?: boolean;
  onDeleted?: (id: string) => void;
}

/**
 * D-05 / D-10 / D-15: Content-first minimal intellectual discussion card.
 * NO likes, NO dislikes, NO upvotes, NO downvotes, NO emoji reactions, NO follow buttons, NO popularity scores!
 */
export default function ChaupalPostCard({ post, isDetail = false, onDeleted }: ChaupalPostCardProps) {
  const { currentUser, openAuthModal } = useCms();
  const [isSaved, setIsSaved] = useState(post.isSaved);
  const [isPinned, setIsPinned] = useState(post.isPinned);
  const [isLocked, setIsLocked] = useState(post.isLocked);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [hiddenLocally, setHiddenLocally] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);

  if (hiddenLocally) return null;

  const typeMeta = CHAUPAL_POST_TYPE_MAP[post.postType] || CHAUPAL_POST_TYPE_MAP.discussion;
  const topicMeta = post.topic ? CHAUPAL_TOPIC_MAP[post.topic] : null;
  const roleLower = String(currentUser?.role || "").toLowerCase();
  const isAdmin = roleLower === "founder" || roleLower === "admin";
  const isStaff = isAdmin || roleLower === "editor";
  const isOwner = currentUser?.id && post.author?.id === currentUser.id;
  const threadUrl = `/community/discussion/thread/${post.id}`;

  const handleBookmark = async () => {
    if (!currentUser) {
      openAuthModal(undefined, "बुकमार्क करने के लिए कृपया लॉगिन करें।");
      return;
    }
    const prev = isSaved;
    setIsSaved(!prev);
    try {
      await toggleBookmarkPost(post.id);
      toast.success(!prev ? "चर्चा बुकमार्क में सहेजी गई।" : "बुकमार्क हटाया गया।");
    } catch {
      setIsSaved(prev);
      toast.error("बुकमार्क अपडेट नहीं हो सका।");
    }
  };

  const handleShare = async () => {
    const shareUrl = `${typeof window !== "undefined" ? window.location.origin : "https://www.yuvakshar.tech"}${threadUrl}`;
    const shareTitle = post.title || `${post.author?.name || "युवाक्षर"} की चर्चा`;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("चर्चा का लिंक कॉपी हो गया।");
      }
    } catch {
      // User canceled
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      openAuthModal(undefined, "रिपोर्ट दर्ज करने के लिए कृपया लॉगिन करें।");
      return;
    }
    setSubmittingReport(true);
    try {
      await reportPost(post.id, reportReason, "chaupal_post");
      toast.success("आपकी रिपोर्ट समीक्षा हेतु दर्ज कर ली गई है।");
      setReportOpen(false);
      setReportReason("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "रिपोर्ट दर्ज नहीं हो सकी।");
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleDelete = async () => {
    setMenuOpen(false);
    if (!confirm("क्या आप वाकई इस प्रस्तुति को हटाना चाहते हैं?")) return;
    try {
      await deletePost(post.id);
      toast.success("प्रस्तुति हटा दी गई।");
      if (onDeleted) onDeleted(post.id);
      else setHiddenLocally(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "हटाने में त्रुटि हुई।");
    }
  };

  const handlePin = async () => {
    setMenuOpen(false);
    try {
      await pinPost(post.id, !isPinned);
      setIsPinned(!isPinned);
      toast.success(!isPinned ? "पोस्ट पिन की गई।" : "पोस्ट अनपिन की गई।");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "कार्रवाई विफल।");
    }
  };

  const handleLock = async () => {
    setMenuOpen(false);
    try {
      await lockPost(post.id, !isLocked);
      setIsLocked(!isLocked);
      toast.success(!isLocked ? "चर्चा लॉक की गई।" : "चर्चा अनलॉक की गई।");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "कार्रवाई विफल।");
    }
  };

  const handleHide = async () => {
    setMenuOpen(false);
    try {
      await hidePost(post.id, true);
      setHiddenLocally(true);
      toast.success("पोस्ट छुपाई गई।");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "कार्रवाई विफल।");
    }
  };

  const safeBodyHtml = sanitizeChaupalHtml(post.body);

  return (
    <article className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 transition-colors hover:border-slate-300 dark:hover:border-slate-700">
      {/* Meta Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar
            url={post.author?.avatar_url || undefined}
            name={post.author?.name || "सदस्य"}
            className="w-10 h-10 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {post.author?.username ? (
                <AuthorLink
                  author={{ username: post.author.username, name: post.author.name }}
                  className="font-bold text-sm text-slate-900 dark:text-white hover:text-[#f97316] truncate"
                >
                  {post.author.name}
                </AuthorLink>
              ) : (
                <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                  {post.author?.name || "सदस्य"}
                </span>
              )}
              {post.author?.role && post.author.role.toLowerCase() !== "user" && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {post.author.role}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              <time dateTime={post.createdAt}>{formatRelativeTimeHi(post.createdAt)}</time>
              {post.editedAt && <span>· संपादित</span>}
              {post.isDraft && (
                <span className="text-amber-600 font-bold">· ड्राफ्ट</span>
              )}
              {isPinned && (
                <span className="inline-flex items-center gap-0.5 text-[#f97316] font-bold">
                  · <Pin className="w-3 h-3" /> पिन
                </span>
              )}
              {isLocked && (
                <span className="inline-flex items-center gap-0.5 text-slate-500 font-semibold">
                  · <Lock className="w-3 h-3" /> बंद
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Context Menu */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="अधिक विकल्प"
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1.5 z-30 text-xs font-semibold">
              {post.revisions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setHistoryOpen(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" /> संपादन इतिहास ({post.revisions.length})
                </button>
              )}
              {isOwner && (
                <Link
                  href={`/community/compose?edit=${post.id}`}
                  onClick={() => setMenuOpen(false)}
                  className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Edit3 className="w-3.5 h-3.5" /> संपादित करें
                </Link>
              )}
              {isStaff && (
                <button
                  type="button"
                  onClick={handlePin}
                  className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Pin className="w-3.5 h-3.5" /> {isPinned ? "अनपिन करें" : "पिन करें"}
                </button>
              )}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={handleLock}
                    className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" /> {isLocked ? "अनलॉक करें" : "चर्चा लॉक करें"}
                  </button>
                  <button
                    type="button"
                    onClick={handleHide}
                    className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-amber-600 cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" /> छुपाएँ
                  </button>
                </>
              )}
              {(isOwner || isAdmin) && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> हटाएँ
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setReportOpen(true);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" /> रिपोर्ट करें
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Content Type & Topic / Room Badges */}
      <div className="flex flex-wrap items-center gap-2 mb-2.5">
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${typeMeta.colorClass}`}>
          {typeMeta.labelHi}
        </span>
        {post.editorialSource && (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            रीपोस्ट · सन्दर्भित संवाद
          </span>
        )}
        {post.roomTitle && post.roomId && (
          <Link
            href={`/community/discussion/${post.roomId}`}
            className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:text-[#f97316]"
          >
            कक्ष: {post.roomTitle}
          </Link>
        )}
        {!post.roomTitle && topicMeta && (
          <Link
            href={`/community?topic=${encodeURIComponent(topicMeta.key)}`}
            className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:text-[#f97316]"
          >
            #{topicMeta.labelHi}
          </Link>
        )}
      </div>

      {/* Title */}
      {post.title && (
        isDetail ? (
          <h1 className="font-serif font-extrabold text-xl sm:text-2xl text-slate-900 dark:text-white leading-snug mb-2.5">
            {post.title}
          </h1>
        ) : (
          <Link href={threadUrl} className="block group mb-2">
            <h2 className="font-serif font-extrabold text-lg sm:text-xl text-slate-900 dark:text-white group-hover:text-[#f97316] transition-colors leading-snug">
              {post.title}
            </h2>
          </Link>
        )
      )}

      {/* Structured Debate Block */}
      {post.postType === "debate" && post.debate && (
        <div className="mb-3 rounded-xl border border-rose-200/70 dark:border-rose-900/60 bg-rose-50/30 dark:bg-rose-950/15 p-3.5 space-y-2.5 text-sm">
          <div className="flex items-start gap-2 font-serif font-bold text-rose-800 dark:text-rose-200">
            <Scale className="w-4 h-4 shrink-0 mt-0.5" />
            <span>प्रस्ताव: {post.debate.proposition || post.title}</span>
          </div>
          {(post.debate.supportPoints || post.debate.againstPoints || post.debate.neutralPoints) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {post.debate.supportPoints && (
                <div className="bg-white dark:bg-slate-900/80 border border-emerald-200/70 dark:border-emerald-900/50 rounded-lg p-2.5">
                  <p className="font-bold text-emerald-700 dark:text-emerald-300 mb-1">पक्ष में तर्क</p>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">{post.debate.supportPoints}</p>
                </div>
              )}
              {post.debate.againstPoints && (
                <div className="bg-white dark:bg-slate-900/80 border border-rose-200/70 dark:border-rose-900/50 rounded-lg p-2.5">
                  <p className="font-bold text-rose-700 dark:text-rose-300 mb-1">विपक्ष में तर्क</p>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">{post.debate.againstPoints}</p>
                </div>
              )}
              {post.debate.neutralPoints && (
                <div className="sm:col-span-2 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5">
                  <p className="font-bold text-slate-700 dark:text-slate-300 mb-1">तटस्थ / स्वतंत्र दृष्टिकोण</p>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">{post.debate.neutralPoints}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Structured Analysis / Experience Highlights */}
      {post.postType === "analysis" && post.analysis?.conclusion && (
        <div className="mb-3 rounded-xl border border-emerald-200/70 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/15 p-3 text-xs text-slate-700 dark:text-slate-300">
          <p className="font-bold text-emerald-800 dark:text-emerald-300 mb-1">मुख्य निष्कर्ष</p>
          <p className="leading-relaxed whitespace-pre-line">{post.analysis.conclusion}</p>
        </div>
      )}

      {post.postType === "experience" && post.experience?.learnings && (
        <div className="mb-3 rounded-xl border border-teal-200/70 dark:border-teal-900/60 bg-teal-50/30 dark:bg-teal-950/15 p-3 text-xs text-slate-700 dark:text-slate-300 flex gap-2">
          <Lightbulb className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-teal-800 dark:text-teal-300 mb-0.5">मुख्य सीख</p>
            <p className="leading-relaxed whitespace-pre-line">{post.experience.learnings}</p>
          </div>
        </div>
      )}

      {/* Main Rich Content Body (Sanitized!) */}
      {safeBodyHtml && post.postType !== "poll" && (
        <div
          className={`prose prose-sm sm:prose-base dark:prose-invert max-w-none font-sans leading-relaxed text-slate-800 dark:text-slate-200 prose-table:overflow-x-auto prose-table:block md:prose-table:table prose-a:text-[#f97316] break-words ${
            !isDetail ? "line-clamp-[8]" : ""
          }`}
          dangerouslySetInnerHTML={{ __html: safeBodyHtml }}
        />
      )}

      {/* Poll Widget */}
      {post.poll && (
        <div className="mt-3">
          <ChaupalPollWidget postId={post.id} initialPoll={post.poll} />
        </div>
      )}

      {/* Primary Image */}
      {post.mediaUrl && (
        <div className="mt-3 relative w-full aspect-[16/9] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <Image
            src={post.mediaUrl}
            alt={post.title || "चर्चा चित्र"}
            fill
            unoptimized
            sizes="(max-width: 760px) 100vw, 720px"
            className="object-cover"
          />
        </div>
      )}

      {/* Resource Source Link */}
      {post.postType === "resource" && post.resource?.sourceUrl && (
        <a
          href={post.resource.sourceUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="mt-3 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100/70 transition-colors"
        >
          <span className="truncate">स्रोत: {post.resource.sourceName || post.resource.sourceUrl}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      )}

      {/* Video Embeds (Strict Allowlisted HTTPS YouTube/Vimeo) */}
      {post.videoUrls.length > 0 && (
        <div className="mt-3 space-y-2">
          {post.videoUrls.slice(0, isDetail ? 5 : 1).map((raw, idx) => {
            const safeEmbed = toSafeVideoEmbedUrl(raw);
            if (!safeEmbed) return null;
            return (
              <iframe
                key={idx}
                src={safeEmbed}
                title={`संलग्न वीडियो ${idx + 1}`}
                loading="lazy"
                referrerPolicy="no-referrer"
                sandbox="allow-scripts allow-same-origin allow-presentation"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full aspect-video rounded-xl border border-slate-200 dark:border-slate-700"
              />
            );
          })}
        </div>
      )}

      {/* Document / PDF Attachments */}
      {post.attachments.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {post.attachments.map((att, idx) => (
            <a
              key={idx}
              href={att.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Paperclip className="w-3.5 h-3.5" />
              <span className="max-w-[200px] truncate">{att.name}</span>
            </a>
          ))}
        </div>
      )}

      {/* EXT-02 / EXT-03: Reference-Based Editorial Repost Card */}
      {post.editorialSource && (
        <div className="mt-3">
          <ChaupalEditorialCard source={post.editorialSource} />
        </div>
      )}

      {/* Citations & References */}
      {post.references.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
            <BookMarked className="w-3.5 h-3.5" /> संदर्भ एवं उद्धरण ({post.references.length})
          </p>
          <ul className="space-y-1 text-xs">
            {(isDetail ? post.references : post.references.slice(0, 2)).map((ref, idx) => (
              <li key={idx} className="truncate">
                {ref.url ? (
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    [{idx + 1}] {ref.title}
                  </a>
                ) : (
                  <span className="text-slate-600 dark:text-slate-400">[{idx + 1}] {ref.title}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Hashtags */}
      {post.hashtags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {post.hashtags.slice(0, 6).map((tag) => (
            <Link
              key={tag}
              href={`/community?hashtag=${encodeURIComponent(tag)}`}
              className="text-xs font-semibold text-[#f97316] hover:underline"
            >
              #{tag}
            </Link>
          ))}
        </div>
      )}

      {/* D-05: Minimal Interaction Bar (Comment count, Bookmark, Share, Report ONLY!) */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <Link
            href={threadUrl}
            className="inline-flex items-center gap-1.5 hover:text-[#f97316] transition-colors min-h-[36px]"
          >
            <MessageSquare className="w-4 h-4" />
            <span>{post.commentsCount} संवाद</span>
          </Link>

          <button
            type="button"
            onClick={handleBookmark}
            aria-label={isSaved ? "बुकमार्क हटाएँ" : "बुकमार्क करें"}
            className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer min-h-[36px] ${
              isSaved ? "text-[#f97316]" : "hover:text-[#f97316]"
            }`}
          >
            <Bookmark className="w-4 h-4" fill={isSaved ? "currentColor" : "none"} />
            <span className="hidden sm:inline">{isSaved ? "सहेजा गया" : "बुकमार्क"}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label="साझा करें"
            className="inline-flex items-center gap-1.5 hover:text-[#f97316] transition-colors cursor-pointer min-h-[36px]"
          >
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">साझा करें</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setReportOpen(true)}
          aria-label="रिपोर्ट करें"
          className="inline-flex items-center gap-1 hover:text-red-600 transition-colors cursor-pointer min-h-[36px]"
        >
          <Flag className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">रिपोर्ट</span>
        </button>
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-2xl max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif font-bold text-lg text-slate-900 dark:text-white">सामग्री रिपोर्ट करें</h3>
              <button type="button" onClick={() => setReportOpen(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                स्वस्थ असहमति की अनुमति है। केवल उत्पीड़न, स्पैम, भ्रामक जानकारी, धमकी या निजी डेटा उजागर करने की स्थिति में रिपोर्ट करें।
              </p>
              <textarea
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                required
                minLength={5}
                rows={4}
                placeholder="कृपया कारण स्पष्ट लिखें..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {submittingReport ? "भेज रहे हैं..." : "रिपोर्ट भेजें"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit History Modal */}
      {historyOpen && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-2xl max-w-lg w-full max-h-[80vh] flex flex-col p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif font-bold text-lg text-slate-900 dark:text-white">संपादन इतिहास</h3>
              <button type="button" onClick={() => setHistoryOpen(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-3 divide-y divide-slate-100 dark:divide-slate-800">
              {post.revisions.slice().reverse().map((rev, i) => (
                <div key={i} className="pt-3 first:pt-0 text-xs">
                  <div className="flex justify-between text-slate-500 mb-1">
                    <span className="font-bold">{rev.summary || "संपादन"}</span>
                    <span>{formatRelativeTimeHi(rev.editedAt)}</span>
                  </div>
                  {rev.previousTitle && <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1">{rev.previousTitle}</p>}
                  <p className="text-slate-600 dark:text-slate-400 whitespace-pre-line">{rev.previousContentSnippet}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
