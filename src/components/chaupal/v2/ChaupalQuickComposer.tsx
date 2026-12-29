"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { createPost } from "@/lib/actions/chaupalFeedActions";
import type { ChaupalPostItem, EditorialSourceRef } from "@/lib/chaupal/types";
import Avatar from "@/components/shared/Avatar";
import { useCms } from "@/store/CmsContext";
import { toast } from "sonner";
import ChaupalMinimalSourceCard from "./ChaupalMinimalSourceCard";

export type QuickComposerMode = "repost" | "discussion";

interface ChaupalQuickComposerProps {
  mode: QuickComposerMode;
  source: EditorialSourceRef;
  /** True when rendered as a contextual modal / bottom sheet; false for /community/compose fallback page. */
  asModal?: boolean;
  onClose?: () => void;
  onSuccess?: (post: ChaupalPostItem) => void;
}

/**
 * Lightweight, context-aware composer for reposting and discussing existing content.
 * Intentionally excludes TipTap, toolbars, dropdowns, titles, and redundant metadata.
 */
export default function ChaupalQuickComposer({
  mode,
  source,
  asModal = false,
  onClose,
  onSuccess,
}: ChaupalQuickComposerProps) {
  const router = useRouter();
  const { currentUser } = useCms();
  const isDiscussion = mode === "discussion";
  const draftKey = `yuvakshar_quick_${mode}_${source.sourceType}_${source.sourceId || source.sourceSlug || "src"}`;

  const [commentary, setCommentary] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitLockRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isSourceUnavailable = source.status === "unavailable" || !source.sourceId;

  // Restore saved draft commentary if returning from reading the original article
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.sessionStorage.getItem(draftKey);
      if (saved) setCommentary(saved);
    } catch {
      // Ignore storage access errors
    }
  }, [draftKey]);

  // Persist draft commentary synchronously on change
  const persistDraft = useCallback(
    (value: string) => {
      if (typeof window === "undefined") return;
      try {
        if (value.trim()) {
          window.sessionStorage.setItem(draftKey, value);
        } else {
          window.sessionStorage.removeItem(draftKey);
        }
      } catch {
        // Ignore storage quota errors
      }
    },
    [draftKey]
  );

  const clearDraft = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.removeItem(draftKey);
    } catch {
      // Ignore storage errors
    }
  }, [draftKey]);

  const handleClose = useCallback(() => {
    if (onClose) {
      onClose();
    } else if (source.canonicalUrl) {
      router.push(source.canonicalUrl);
    } else {
      router.push("/community");
    }
  }, [onClose, router, source.canonicalUrl]);

  // Escape-key dismissal & body scroll lock when used as a modal/bottom sheet
  useEffect(() => {
    if (!asModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitLockRef.current) {
        handleClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [asModal, handleClose]);

  // Auto-focus commentary input smoothly
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      textareaRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting || isSourceUnavailable) return;

    if (!currentUser) {
      persistDraft(commentary);
      const returnHref = `/community/compose?mode=${mode}&source_type=${encodeURIComponent(
        source.sourceType
      )}&source_id=${encodeURIComponent(source.sourceId)}${
        source.sourceSlug ? `&source_slug=${encodeURIComponent(source.sourceSlug)}` : ""
      }`;
      router.push(`/login?redirect_to=${encodeURIComponent(returnHref)}`);
      return;
    }

    const trimmed = commentary.trim();
    if (isDiscussion && !trimmed) {
      setError("कृपया इस लेख पर अपने विचार लिखें।");
      textareaRef.current?.focus();
      return;
    }

    setError(null);
    setSubmitting(true);
    submitLockRef.current = true;

    try {
      const safeHtml = trimmed
        ? `<p>${trimmed
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\n/g, "<br />")}</p>`
        : "";

      const createdPost = await createPost({
        composerMode: mode,
        postType: "discussion",
        content: safeHtml,
        editorialSource: {
          sourceType: source.sourceType,
          sourceId: source.sourceId,
          sourceSlug: source.sourceSlug ?? null,
        },
      });

      clearDraft();
      setCommentary("");

      if (onSuccess) {
        toast.success(isDiscussion ? "चर्चा प्रकाशित हुई।" : "चौपाल पर साझा किया गया।");
        onSuccess(createdPost);
        if (onClose) onClose();
      } else {
        toast.success(isDiscussion ? "चर्चा प्रकाशित हुई।" : "चौपाल पर साझा किया गया।");
        router.push(`/community/discussion/thread/${createdPost.id}`);
        router.refresh();
      }
    } catch (err) {
      persistDraft(commentary);
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "प्रकाशन विफल रहा। कृपया पुनः प्रयास करें।";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const headerTitle = isDiscussion ? "चौपाल पर चर्चा करें" : "चौपाल पर साझा करें";
  const placeholderText = isDiscussion ? "इस लेख पर अपने विचार लिखें..." : "अपने विचार लिखें...";
  const submitLabel = isDiscussion ? "चर्चा प्रकाशित करें" : "रीपोस्ट करें";

  const surfaceContent = (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col w-full bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90dvh] pb-[env(safe-area-inset-bottom)]"
      role="dialog"
      aria-modal={asModal ? "true" : undefined}
      aria-labelledby="chaupal-quick-composer-title"
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <h2
          id="chaupal-quick-composer-title"
          className="font-serif text-base font-bold text-slate-900 dark:text-white"
        >
          {headerTitle}
        </h2>
        <button
          type="button"
          onClick={handleClose}
          disabled={submitting}
          aria-label="बंद करें"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="px-4 py-3.5 space-y-3 overflow-y-auto flex-1">
        {/* Current User Identity */}
        {currentUser && (
          <div className="flex items-center gap-2.5">
            <Avatar
              url={currentUser.avatar_url}
              name={currentUser.name || "सदस्य"}
              className="w-8 h-8 rounded-full shrink-0"
            />
            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {currentUser.name || "सदस्य"}
            </span>
          </div>
        )}

        {/* Lightweight Commentary Input */}
        <textarea
          ref={textareaRef}
          value={commentary}
          onChange={(e) => {
            const val = e.target.value;
            setCommentary(val);
            persistDraft(val);
            if (error) setError(null);
          }}
          rows={isDiscussion ? 4 : 3}
          maxLength={2000}
          disabled={submitting || isSourceUnavailable}
          placeholder={placeholderText}
          aria-label={placeholderText}
          className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none disabled:opacity-60"
        />

        {/* Minimal Clickable Original Source Card */}
        <ChaupalMinimalSourceCard
          source={source}
          onBeforeNavigate={() => persistDraft(commentary)}
        />

        {error && (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>

      {/* Single Primary Action */}
      <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800/80 flex justify-end shrink-0 bg-white dark:bg-[#0F172A]">
        <button
          type="submit"
          disabled={
            submitting ||
            isSourceUnavailable ||
            (isDiscussion && commentary.trim().length === 0)
          }
          className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#f97316] hover:bg-[#ea580c] px-5 text-sm font-bold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] focus-visible:ring-offset-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>{submitLabel}</span>
        </button>
      </div>
    </form>
  );

  if (asModal) {
    return (
      <div
        className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center bg-black/55 sm:p-4"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && !submitLockRef.current) {
            handleClose();
          }
        }}
      >
        <div className="w-full sm:max-w-[520px]">{surfaceContent}</div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[520px] px-3 py-6 sm:py-10">
      {surfaceContent}
    </div>
  );
}
