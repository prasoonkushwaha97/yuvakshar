"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, CornerDownRight, Edit3, Flag, Loader2, Send, Trash2 } from "lucide-react";
import type { ChaupalCommentNode } from "@/lib/chaupal/types";
import { DELETED_COMMENT_PLACEHOLDER, formatRelativeTimeHi } from "@/lib/chaupal/codec";
import { addComment, deleteComment, editComment, reportPost } from "@/lib/actions/chaupalFeedActions";
import Avatar from "@/components/shared/Avatar";
import AuthorLink from "@/components/shared/AuthorLink";
import { useCms } from "@/store/CmsContext";
import { toast } from "sonner";

interface ChaupalThreadedCommentsProps {
  postId: string;
  isLocked: boolean;
  initialComments: ChaupalCommentNode[];
}

/**
 * D-06: Cycle-safe nested threaded discussion UI.
 * - Root comments & nested replies with expand/collapse.
 * - Edit & delete own comment (soft-deleted parent preserves valid child replies!).
 * - Zero likes/upvotes/downvotes/emoji reactions!
 */
export default function ChaupalThreadedComments({
  postId,
  isLocked,
  initialComments,
}: ChaupalThreadedCommentsProps) {
  const { currentUser, openAuthModal } = useCms();
  const [comments, setComments] = useState<ChaupalCommentNode[]>(initialComments);
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleRootSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      openAuthModal(undefined, "चर्चा में भाग लेने के लिए कृपया लॉगिन करें।");
      return;
    }
    if (!newComment.trim() || submitting) return;
    setSubmitting(true);
    try {
      const created = await addComment(postId, newComment.trim(), null);
      setComments((prev) => [...prev, created]);
      setNewComment("");
      toast.success("आपकी टिप्पणी जुड़ गई।");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "टिप्पणी जोड़ने में त्रुटि हुई।");
    } finally {
      setSubmitting(false);
    }
  };

  const insertReply = (nodes: ChaupalCommentNode[], parentId: string, reply: ChaupalCommentNode): ChaupalCommentNode[] =>
    nodes.map((n) => {
      if (n.id === parentId) return { ...n, replies: [...n.replies, reply] };
      if (n.replies.length > 0) return { ...n, replies: insertReply(n.replies, parentId, reply) };
      return n;
    });

  const updateNodeText = (nodes: ChaupalCommentNode[], targetId: string, content: string): ChaupalCommentNode[] =>
    nodes.map((n) => {
      if (n.id === targetId) return { ...n, content, isEdited: true };
      if (n.replies.length > 0) return { ...n, replies: updateNodeText(n.replies, targetId, content) };
      return n;
    });

  const removeOrSoftDelete = (nodes: ChaupalCommentNode[], targetId: string, softDeleted: boolean): ChaupalCommentNode[] =>
    nodes
      .filter((n) => softDeleted || n.id !== targetId)
      .map((n) => {
        if (softDeleted && n.id === targetId) {
          return { ...n, content: DELETED_COMMENT_PLACEHOLDER, isDeleted: true, author: null };
        }
        if (n.replies.length > 0) {
          return { ...n, replies: removeOrSoftDelete(n.replies, targetId, softDeleted) };
        }
        return n;
      });

  return (
    <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-5">
      <h2 className="font-serif font-bold text-base sm:text-lg text-slate-900 dark:text-white">
        संवाद एवं उत्तर
      </h2>

      {isLocked ? (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 font-medium">
          यह चर्चा बंद (लॉक) की जा चुकी है। नई टिप्पणियाँ नहीं जोड़ी जा सकतीं।
        </div>
      ) : (
        <form onSubmit={handleRootSubmit} className="space-y-2.5">
          <textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            rows={3}
            maxLength={3000}
            placeholder="तथ्य और तर्क के साथ अपनी टिप्पणी लिखें... (@username से उल्लेख करें)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !newComment.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>टिप्पणी जोड़ें</span>
            </button>
          </div>
        </form>
      )}

      {comments.length === 0 ? (
        <p className="text-center py-8 text-sm text-slate-500">
          अभी कोई टिप्पणी नहीं है। सार्थक संवाद की शुरुआत करें।
        </p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {comments.map((node) => (
            <CommentNodeView
              key={node.id}
              node={node}
              depth={0}
              postId={postId}
              isLocked={isLocked}
              onReplied={(parentId, reply) => setComments((prev) => insertReply(prev, parentId, reply))}
              onEdited={(id, text) => setComments((prev) => updateNodeText(prev, id, text))}
              onDeleted={(id, soft) => setComments((prev) => removeOrSoftDelete(prev, id, soft))}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function CommentNodeView({
  node,
  depth,
  postId,
  isLocked,
  onReplied,
  onEdited,
  onDeleted,
}: {
  node: ChaupalCommentNode;
  depth: number;
  postId: string;
  isLocked: boolean;
  onReplied: (parentId: string, reply: ChaupalCommentNode) => void;
  onEdited: (id: string, content: string) => void;
  onDeleted: (id: string, softDeleted: boolean) => void;
}) {
  const { currentUser, openAuthModal } = useCms();
  const [collapsed, setCollapsed] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(node.content);
  const [busy, setBusy] = useState(false);

  const isOwner = currentUser?.id && node.author?.id === currentUser.id;
  const roleLower = String(currentUser?.role || "").toLowerCase();
  const isAdmin = roleLower === "founder" || roleLower === "admin";
  // Mobile-friendly bounded indentation
  const indentClass = depth > 0 ? "pl-3 sm:pl-5 ml-1.5 sm:ml-3 border-l-2 border-slate-200 dark:border-slate-800" : "";

  const submitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      openAuthModal(undefined, "उत्तर देने के लिए कृपया लॉगिन करें।");
      return;
    }
    if (!replyText.trim() || busy) return;
    setBusy(true);
    try {
      const created = await addComment(postId, replyText.trim(), node.id);
      onReplied(node.id, created);
      setReplyText("");
      setReplyOpen(false);
      setCollapsed(false);
      toast.success("आपका उत्तर जुड़ गया।");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "उत्तर देने में त्रुटि।");
    } finally {
      setBusy(false);
    }
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editText.trim() || busy) return;
    setBusy(true);
    try {
      await editComment(node.id, editText.trim());
      onEdited(node.id, editText.trim());
      setEditing(false);
      toast.success("टिप्पणी अपडेट की गई।");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "संपादन विफल।");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("क्या आप इस टिप्पणी को हटाना चाहते हैं?")) return;
    try {
      const res = await deleteComment(node.id);
      onDeleted(node.id, res.softDeleted);
      toast.success("टिप्पणी हटाई गई।");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "हटाने में त्रुटि।");
    }
  };

  const handleReport = async () => {
    if (!currentUser) {
      openAuthModal(undefined, "रिपोर्ट करने के लिए लॉगिन करें।");
      return;
    }
    const reason = window.prompt("रिपोर्ट का कारण लिखें:");
    if (!reason || reason.trim().length < 5) return;
    try {
      await reportPost(node.id, reason.trim(), "chaupal_comment");
      toast.success("रिपोर्ट दर्ज की गई।");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "रिपोर्ट विफल।");
    }
  };

  return (
    <div className={indentClass}>
      <div className="py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {node.isDeleted ? (
              <span className="italic text-slate-400">सदस्य</span>
            ) : (
              <>
                <Avatar url={node.author?.avatar_url || undefined} name={node.author?.name || "सदस्य"} className="w-6 h-6 shrink-0" />
                {node.author?.username ? (
                  <AuthorLink author={{ username: node.author.username, name: node.author.name }} className="font-bold text-slate-900 dark:text-white hover:text-[#f97316] truncate">
                    {node.author.name}
                  </AuthorLink>
                ) : (
                  <span className="font-bold text-slate-900 dark:text-white truncate">{node.author?.name || "सदस्य"}</span>
                )}
              </>
            )}
            <span className="text-slate-400">· {formatRelativeTimeHi(node.createdAt)}</span>
            {node.isEdited && <span className="text-slate-400">· संपादित</span>}
          </div>

          {node.replies.length > 0 && (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 hover:text-[#f97316] cursor-pointer"
            >
              {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {node.replies.length}
            </button>
          )}
        </div>

        {editing ? (
          <form onSubmit={submitEdit} className="space-y-2">
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2 text-sm focus:outline-none"
            />
            <div className="flex gap-2 justify-end text-xs">
              <button type="button" onClick={() => setEditing(false)} className="px-3 py-1 rounded-full text-slate-500 cursor-pointer">रद्द करें</button>
              <button type="submit" disabled={busy} className="px-4 py-1 rounded-full bg-[#f97316] text-white font-bold cursor-pointer">सहेजें</button>
            </div>
          </form>
        ) : (
          <p className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${node.isDeleted ? "italic text-slate-400" : "text-slate-800 dark:text-slate-200"}`}>
            {node.content}
          </p>
        )}

        {!node.isDeleted && (
          <div className="flex items-center gap-4 text-[11px] font-semibold text-slate-500">
            {!isLocked && depth < 4 && (
              <button
                type="button"
                onClick={() => setReplyOpen((r) => !r)}
                className="inline-flex items-center gap-1 hover:text-[#f97316] cursor-pointer"
              >
                <CornerDownRight className="w-3.5 h-3.5" /> उत्तर दें
              </button>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1 hover:text-[#f97316] cursor-pointer"
              >
                <Edit3 className="w-3 h-3" /> संपादित
              </button>
            )}
            {(isOwner || isAdmin) && (
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> हटाएँ
              </button>
            )}
            <button
              type="button"
              onClick={handleReport}
              className="inline-flex items-center gap-1 hover:text-red-600 cursor-pointer"
            >
              <Flag className="w-3 h-3" /> रिपोर्ट
            </button>
          </div>
        )}

        {replyOpen && (
          <form onSubmit={submitReply} className="mt-2 flex gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`@${node.author?.username || "सदस्य"} को उत्तर लिखें...`}
              className="flex-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#f97316]"
            />
            <button
              type="submit"
              disabled={busy || !replyText.trim()}
              className="px-4 py-2 rounded-full bg-[#f97316] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              भेजें
            </button>
          </form>
        )}
      </div>

      {!collapsed && node.replies.length > 0 && (
        <div className="space-y-1">
          {node.replies.map((child) => (
            <CommentNodeView
              key={child.id}
              node={child}
              depth={depth + 1}
              postId={postId}
              isLocked={isLocked}
              onReplied={onReplied}
              onEdited={onEdited}
              onDeleted={onDeleted}
            />
          ))}
        </div>
      )}
    </div>
  );
}
