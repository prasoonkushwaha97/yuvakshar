"use client";

import React, { useState } from "react";
import { MagazineComment } from "@/types/magazineComposer";
import { MessageSquare, Check, Plus, User } from "lucide-react";
import { addComposerComment, resolveComposerComment } from "@/lib/actions/magazineComposerActions";

interface ReviewModePanelProps {
  issueId: string;
  comments: MagazineComment[];
  onRefreshComments: () => void;
}

export default function ReviewModePanel({ issueId, comments, onRefreshComments }: ReviewModePanelProps) {
  const [newCommentText, setNewCommentText] = useState("");
  const [role, setRole] = useState<"editor" | "proofreader" | "reviewer">("editor");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;
    setIsSubmitting(true);
    try {
      await addComposerComment(issueId, newCommentText.trim(), null, role);
      setNewCommentText("");
      onRefreshComments();
    } catch (e: any) {
      alert("Failed to post comment: " + e.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleResolve = async (commentId: string, currentResolved: boolean) => {
    try {
      await resolveComposerComment(commentId, !currentResolved);
      onRefreshComments();
    } catch (e: any) {
      alert("Failed to update status: " + e.message);
    }
  };

  return (
    <div className="space-y-4 text-xs select-none">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5 text-primary" />
          Editorial Comments ({comments.length})
        </h4>
      </div>

      {/* Add Comment Form */}
      <form onSubmit={handleSubmit} className="space-y-2">
        <div className="flex gap-2">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as any)}
            className="px-2 py-1 text-[11px] bg-slate-50 dark:bg-slate-800 border rounded font-bold"
          >
            <option value="editor">Editor</option>
            <option value="proofreader">Proofreader</option>
            <option value="reviewer">Reviewer</option>
          </select>
        </div>

        <textarea
          value={newCommentText}
          onChange={(e) => setNewCommentText(e.target.value)}
          placeholder="Add proofreading or editorial note..."
          className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg h-20"
        />

        <button
          type="submit"
          disabled={!newCommentText.trim() || isSubmitting}
          className="w-full py-1.5 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-bold rounded-lg disabled:opacity-50 transition flex items-center justify-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" /> Post Review Comment
        </button>
      </form>

      {/* Comments List */}
      <div className="space-y-2">
        {comments.length === 0 ? (
          <p className="text-center text-slate-400 italic text-[11px] py-4 border border-dashed rounded-xl">
            No review comments yet.
          </p>
        ) : (
          comments.map((c) => (
            <div
              key={c.id}
              className={`p-3 rounded-xl border space-y-1.5 ${
                c.is_resolved
                  ? "bg-slate-50/50 dark:bg-slate-900/40 opacity-60 border-slate-200 dark:border-slate-800"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>{c.user_name || "Editor"}</span>
                  <span className="px-1.5 py-0.2 rounded text-[10px] uppercase font-bold bg-slate-100 dark:bg-slate-800 text-slate-500">
                    {c.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleResolve(c.id, c.is_resolved)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 ${
                    c.is_resolved ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600 hover:bg-emerald-50"
                  }`}
                >
                  <Check className="w-3 h-3" />
                  {c.is_resolved ? "Resolved" : "Resolve"}
                </button>
              </div>

              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{c.comment_text}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
