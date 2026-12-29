"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import {
  Bookmark,
  BookMarked,
  Edit3,
  ExternalLink,
  EyeOff,
  Flag,
  History,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Pin,
  Repeat2,
  Scale,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import {
  CHAUPAL_POST_TYPE_MAP,
  CHAUPAL_TOPIC_MAP,
  type ChaupalPostItem,
  type EditorialSourceRef,
} from "@/lib/chaupal/types";
import { formatRelativeTimeHi, sanitizeChaupalHtml, stripHtmlToText, toSafeVideoEmbedUrl } from "@/lib/chaupal/codec";
import {
  deletePost,
  hidePost,
  lockPost,
  pinPost,
  reportPost,
  toggleBookmarkPost,
} from "@/lib/actions/chaupalFeedActions";
import Avatar from "@/components/shared/Avatar";
import AuthorLink from "@/components/shared/AuthorLink";
import { useCms } from "@/store/CmsContext";
import { toast } from "sonner";
import ChaupalEditorialCard from "./ChaupalEditorialCard";
import ChaupalPollWidget from "./ChaupalPollWidget";

const ChaupalQuickComposer = dynamic(() => import("./ChaupalQuickComposer"), {
  ssr: false,
});

interface ChaupalPostCardProps {
  post: ChaupalPostItem;
  isDetail?: boolean;
  onDeleted?: (id: string) => void;
}

const MEANINGFUL_ROLES = new Set(["founder", "admin", "editor", "moderator"]);

/**
 * Lightweight, content-first intellectual discussion item (Medium × Reddit × Threads inspired).
 * Preserves minimal interaction policy: comments, replies, bookmarks, sharing, reporting, moderation.
 * No heavy card boxes, no overlapping badges, no decorative clutter.
 */
const ChaupalPostCard = React.memo(function ChaupalPostCard({ post, isDetail = false, onDeleted }: ChaupalPostCardProps) {
  const { currentUser, openAuthModal } = useCms();
  const [isSaved, setIsSaved] = useState(post.isSaved);
  const [isPinned, setIsPinned] = useState(post.isPinned);
  const [isLocked, setIsLocked] = useState(post.isLocked);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [repostOpen, setRepostOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [hiddenLocally, setHiddenLocally] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  if (hiddenLocally) return null;

  const typeMeta = CHAUPAL_POST_TYPE_MAP[post.postType] || CHAUPAL_POST_TYPE_MAP.discussion;
  const topicMeta = post.topic ? CHAUPAL_TOPIC_MAP[post.topic] : null;
  const roleLower = String(currentUser?.role || "").toLowerCase();
  const isAdmin = roleLower === "founder" || roleLower === "admin";
  const isStaff = isAdmin || roleLower === "editor";
  const isOwner = currentUser?.id && post.author?.id === currentUser.id;
  const showAuthorRole =
    post.author?.role && MEANINGFUL_ROLES.has(post.author.role.toLowerCase());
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
    <article className={`${isDetail ? "py-4 sm:py-5" : "py-4 sm:py-5"} bg-transparent`}>
      {/* Compact Meta Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <Avatar
            url={post.author?.avatar_url || undefined}
            name={post.author?.name || "सदस्य"}
            className="w-8 h-8 shrink-0 mt-0.5"
          />
          <div className="min-w-0 leading-tight">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              {post.author?.username ? (
                <AuthorLink
                  author={{ username: post.author.username, name: post.author.name }}
                  className="font-semibold text-[13px] text-slate-900 dark:text-white hover:text-[#f97316] transition-colors break-words"
                >
                  {post.author.name}
                </AuthorLink>
              ) : (
                <span className="font-semibold text-[13px] text-slate-900 dark:text-white break-words">
                  {post.author?.name || "सदस्य"}
                </span>
              )}
              {showAuthorRole && (
                <span className="text-[11px] font-medium text-[#ea580c] dark:text-orange-400">
                  · {post.author?.role}
                </span>
              )}
              <span className="text-[12px] text-slate-500 dark:text-slate-400">
                · <time dateTime={post.createdAt}>{formatRelativeTimeHi(post.createdAt)}</time>
              </span>
              {post.editedAt && (
                <span className="text-[11px] text-slate-400">· संपादित</span>
              )}
              {isPinned && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#ea580c]">
                  · <Pin className="w-3 h-3" /> पिन
                </span>
              )}
              {isLocked && (
                <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500">
                  · <Lock className="w-3 h-3" /> बंद
                </span>
              )}
              {post.isDraft && (
                <span className="text-[11px] font-medium text-amber-600">· ड्राफ्ट</span>
              )}
            </div>

            {/* Subtle Single-Line Taxonomy (Content type · Room/Topic · Repost) */}
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {typeMeta.labelHi}
              </span>
              {post.roomTitle && post.roomId && (
                <Link
                  href={`/community/discussion/${post.roomId}`}
                  className="hover:text-[#f97316] transition-colors"
                >
                  · {post.roomTitle}
                </Link>
              )}
              {!post.roomTitle && topicMeta && (
                <Link
                  href={`/community?topic=${encodeURIComponent(topicMeta.key)}`}
                  className="hover:text-[#f97316] transition-colors"
                >
                  · {topicMeta.labelHi}
                </Link>
              )}
              {post.editorialSource && (
                <span className="text-[#ea580c] dark:text-orange-400">· रीपोस्ट</span>
              )}
            </div>
          </div>
        </div>

        {/* Context Menu */}
        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label="अधिक विकल्प"
            className="p-1.5 -mr-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors min-h-[34px] min-w-[34px] flex items-center justify-center cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" strokeWidth={1.8} />
          </button>
          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-1 w-48 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg py-1 z-30 text-xs font-medium"
            >
              {post.revisions.length > 0 && (
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setHistoryOpen(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-slate-400" /> संपादन इतिहास ({post.revisions.length})
                </button>
              )}
              {isOwner && (
                <Link
                  role="menuitem"
                  href={`/community/compose?edit=${post.id}`}
                  onClick={() => setMenuOpen(false)}
                  className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Edit3 className="w-3.5 h-3.5 text-slate-400" /> संपादित करें
                </Link>
              )}
              {isStaff && (
                <button
                  role="menuitem"
                  type="button"
                  onClick={handlePin}
                  className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Pin className="w-3.5 h-3.5 text-slate-400" /> {isPinned ? "अनपिन करें" : "पिन करें"}
                </button>
              )}
              {isAdmin && (
                <>
                  <button
                    role="menuitem"
                    type="button"
                    onClick={handleLock}
                    className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5 text-slate-400" /> {isLocked ? "अनलॉक करें" : "चर्चा लॉक करें"}
                  </button>
                  <button
                    role="menuitem"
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
                  role="menuitem"
                  type="button"
                  onClick={handleDelete}
                  className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> हटाएँ
                </button>
              )}
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setReportOpen(true);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5 text-slate-400" /> रिपोर्ट करें
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Content Block (Aligned cleanly with natural Devanagari wrap) */}
      <div className="space-y-2.5">
        {post.title &&
          (isDetail ? (
            <h1 className="font-serif font-bold text-xl sm:text-[26px] text-slate-900 dark:text-white leading-[1.35] break-words">
              {post.title}
            </h1>
          ) : (
            <Link href={threadUrl} className="block group">
              <h2
                className={`font-serif font-bold text-slate-900 dark:text-white group-hover:text-[#f97316] transition-colors leading-[1.38] break-words ${
                  post.postType === "question" ? "text-[18px] sm:text-[20px]" : "text-[17px] sm:text-[19px]"
                }`}
              >
                {post.title}
              </h2>
            </Link>
          ))}

        {/* Structured Debate (minimal left-border treatment) */}
        {post.postType === "debate" && post.debate && (
          <div className="space-y-2 border-l-2 border-[#f97316]/70 pl-3.5 py-0.5 text-sm">
            <p className="flex items-start gap-1.5 font-serif font-semibold text-slate-900 dark:text-slate-100">
              <Scale className="w-4 h-4 shrink-0 mt-0.5 text-[#f97316]" strokeWidth={1.8} />
              <span>{post.debate.proposition || post.title}</span>
            </p>
            {(post.debate.supportPoints || post.debate.againstPoints || post.debate.neutralPoints) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                {post.debate.supportPoints && (
                  <div className="border-l-2 border-emerald-500/70 pl-2.5">
                    <p className="font-semibold text-emerald-700 dark:text-emerald-400 mb-0.5">पक्ष</p>
                    <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                      {post.debate.supportPoints}
                    </p>
                  </div>
                )}
                {post.debate.againstPoints && (
                  <div className="border-l-2 border-rose-500/70 pl-2.5">
                    <p className="font-semibold text-rose-700 dark:text-rose-400 mb-0.5">विपक्ष</p>
                    <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                      {post.debate.againstPoints}
                    </p>
                  </div>
                )}
                {post.debate.neutralPoints && (
                  <div className="sm:col-span-2 border-l-2 border-slate-300 dark:border-slate-600 pl-2.5">
                    <p className="font-semibold text-slate-600 dark:text-slate-400 mb-0.5">तटस्थ दृष्टिकोण</p>
                    <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                      {post.debate.neutralPoints}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Analysis Key Finding (minimal left-border editorial quote) */}
        {post.postType === "analysis" && post.analysis?.conclusion && (
          <div className="border-l-2 border-slate-300 dark:border-slate-700 pl-3.5 py-0.5 text-[13px] text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-white mr-1.5">मुख्य निष्कर्ष:</span>
            <span className="leading-relaxed whitespace-pre-line">{post.analysis.conclusion}</span>
          </div>
        )}

        {/* Experience Key Learning (minimal left-border) */}
        {post.postType === "experience" && post.experience?.learnings && (
          <div className="border-l-2 border-[#f97316]/60 pl-3.5 py-0.5 text-[13px] text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-white mr-1.5">मुख्य सीख:</span>
            <span className="leading-relaxed whitespace-pre-line">{post.experience.learnings}</span>
          </div>
        )}

        {/* Sanitized Rich Body Text */}
        {safeBodyHtml && post.postType !== "poll" && (
          <div>
            <div
              className={`prose prose-sm sm:prose-base dark:prose-invert max-w-none font-sans leading-[1.65] text-slate-700 dark:text-slate-300 prose-p:my-1.5 prose-table:overflow-x-auto prose-table:block md:prose-table:table prose-a:text-[#ea580c] break-words ${
                !isDetail ? "line-clamp-[5]" : ""
              }`}
              dangerouslySetInnerHTML={{ __html: safeBodyHtml }}
            />
            {!isDetail && safeBodyHtml.replace(/<[^>]+>/g, "").trim().length > 220 && (
              <Link
                href={threadUrl}
                className="inline-block mt-1 text-xs font-medium text-[#ea580c] hover:underline"
              >
                और पढ़ें
              </Link>
            )}
          </div>
        )}

        {/* Poll Widget */}
        {post.poll && (
          <div className="pt-1">
            <ChaupalPollWidget postId={post.id} initialPoll={post.poll} />
          </div>
        )}

        {/* Media Image */}
        {post.mediaUrl && (
          <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800/80">
            <Image
              src={post.mediaUrl}
              alt={post.title || "चर्चा चित्र"}
              fill
              unoptimized
              sizes="(max-width: 680px) 100vw, 640px"
              className="object-cover"
            />
          </div>
        )}

        {/* Compact Resource Source */}
        {post.postType === "resource" && post.resource?.sourceUrl && (
          <a
            href={post.resource.sourceUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#f97316] hover:text-[#ea580c] transition-colors"
          >
            <span className="truncate">स्रोत: {post.resource.sourceName || post.resource.sourceUrl}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          </a>
        )}

        {/* Video Embeds */}
        {post.videoUrls.length > 0 && (
          <div className="space-y-2">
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
                  className="w-full aspect-video rounded-xl border border-slate-200 dark:border-slate-800"
                />
              );
            })}
          </div>
        )}

        {/* Attachments */}
        {post.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {post.attachments.map((att, idx) => (
              <a
                key={idx}
                href={att.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800/70 hover:text-[#ea580c] text-xs text-slate-600 dark:text-slate-300 transition-colors"
              >
                <Paperclip className="w-3 h-3" />
                <span className="max-w-[200px] truncate">{att.name}</span>
              </a>
            ))}
          </div>
        )}

        {/* Editorial Repost Reference */}
        {post.editorialSource && <ChaupalEditorialCard source={post.editorialSource} />}

        {/* Citations (detail shows full list, feed shows compact count/first line) */}
        {post.references.length > 0 && (
          <div className="pt-1 text-xs text-slate-500 dark:text-slate-400">
            <p className="font-medium inline-flex items-center gap-1 mr-2">
              <BookMarked className="w-3.5 h-3.5" /> संदर्भ ({post.references.length})
            </p>
            {isDetail ? (
              <ul className="mt-1 space-y-1">
                {post.references.map((ref, idx) => (
                  <li key={idx} className="break-words">
                    {ref.url ? (
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="text-[#ea580c] hover:underline"
                      >
                        [{idx + 1}] {ref.title}
                      </a>
                    ) : (
                      <span>
                        [{idx + 1}] {ref.title}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}

        {/* Hashtags (subtle muted inline links) */}
        {post.hashtags.length > 0 && (
          <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            {post.hashtags.slice(0, 5).map((tag) => (
              <Link
                key={tag}
                href={`/community?hashtag=${encodeURIComponent(tag)}`}
                className="hover:text-[#f97316] transition-colors"
              >
                #{tag}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Minimal Outline Engagement Toolbar */}
      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-5">
          <Link
            href={threadUrl}
            aria-label={`${post.commentsCount} उत्तर / संवाद`}
            className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors min-h-[34px]"
          >
            <MessageSquare className="w-[17px] h-[17px]" strokeWidth={1.7} />
            <span className="tabular-nums font-medium">
              {post.commentsCount > 0 ? post.commentsCount : ""}
              {post.postType === "question" ? (post.commentsCount > 0 ? " उत्तर" : "उत्तर दें") : post.commentsCount > 0 ? "" : " संवाद"}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                openAuthModal();
                return;
              }
              setRepostOpen(true);
            }}
            aria-label="चौपाल पर रीपोस्ट करें"
            className="inline-flex items-center gap-1 hover:text-[#f97316] transition-colors cursor-pointer min-h-[34px]"
          >
            <Repeat2 className="w-[17px] h-[17px]" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={handleBookmark}
            aria-label={isSaved ? "बुकमार्क हटाएँ" : "बुकमार्क करें"}
            className={`inline-flex items-center gap-1 transition-colors cursor-pointer min-h-[34px] ${
              isSaved ? "text-[#f97316]" : "hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Bookmark
              className="w-[17px] h-[17px]"
              strokeWidth={1.7}
              fill={isSaved ? "currentColor" : "none"}
            />
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label="साझा करें"
            className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer min-h-[34px]"
          >
            <Share2 className="w-[17px] h-[17px]" strokeWidth={1.7} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setReportOpen(true)}
          aria-label="रिपोर्ट करें"
          className="inline-flex items-center gap-1 hover:text-red-600 transition-colors cursor-pointer min-h-[34px]"
        >
          <Flag className="w-[15px] h-[15px]" strokeWidth={1.7} />
        </button>
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif font-bold text-base text-slate-900 dark:text-white">
                सामग्री रिपोर्ट करें
              </h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="बंद करें"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                स्वस्थ असहमति की अनुमति है। केवल उत्पीड़न, स्पैम, भ्रामक जानकारी, धमकी या निजी डेटा उजागर करने पर रिपोर्ट करें।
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
                  className="px-4 py-2 rounded-full text-xs font-medium text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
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
        <div
          className="fixed inset-0 z-[100] bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full max-h-[80vh] flex flex-col p-5 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif font-bold text-base text-slate-900 dark:text-white">
                संपादन इतिहास
              </h3>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="बंद करें"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {post.revisions
                .slice()
                .reverse()
                .map((rev, i) => (
                  <div key={i} className="py-3 first:pt-0 text-xs">
                    <div className="flex justify-between text-slate-500 mb-1">
                      <span className="font-semibold">{rev.summary || "संपादन"}</span>
                      <span>{formatRelativeTimeHi(rev.editedAt)}</span>
                    </div>
                    {rev.previousTitle && (
                      <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1">
                        {rev.previousTitle}
                      </p>
                    )}
                    <p className="text-slate-600 dark:text-slate-400 whitespace-pre-line">
                      {rev.previousContentSnippet}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {repostOpen && (
        <ChaupalQuickComposer
          mode="repost"
          asModal={true}
          source={
            {
              sourceType: "chaupal_post",
              sourceId: post.id,
              sourceSlug: post.id,
              status: "available",
              title: post.title || stripHtmlToText(post.body, 140) || "चौपाल चर्चा",
              categoryName: post.topic ? CHAUPAL_TOPIC_MAP[post.topic]?.labelHi || "चौपाल" : "चौपाल",
              coverImage: post.mediaUrl || null,
              canonicalUrl: threadUrl,
            } satisfies EditorialSourceRef
          }
          onClose={() => setRepostOpen(false)}
          onSuccess={() => setRepostOpen(false)}
        />
      )}
    </article>
  );
});

export default ChaupalPostCard;

