"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  FileEdit,
  FileText,
  Loader2,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { Profile } from "@/store/types";
import { useCms } from "@/store/CmsContext";
import { useLanguage } from "@/store/LanguageContext";
import {
  deleteUserDraft,
  getUserSubmissions,
  submitExistingDraft,
} from "@/lib/actions/userSubmissionActions";
import { ArticleStatus } from "@/types/content";

interface ProfileDraftsTabProps {
  user: Profile;
}

interface DraftRecord {
  id: string;
  title: string;
  status: string;
  updated_at: string;
  created_at: string;
  summary?: string | null;
  cover_image?: string | null;
}

function getStatusMeta(status: string, isHi: boolean) {
  switch (status) {
    case ArticleStatus.Draft:
      return {
        label: isHi ? "प्रारूप" : "Draft",
        icon: FileEdit,
        className:
          "bg-zinc-100 text-zinc-700 dark:bg-[#23252A] dark:text-[#F5F5F5]",
      };
    case ArticleStatus.Submitted:
      return {
        label: isHi ? "समीक्षा हेतु भेजा गया" : "Submitted",
        icon: FileText,
        className:
          "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
      };
    case ArticleStatus.UnderReview:
      return {
        label: isHi ? "समीक्षाधीन" : "Under Review",
        icon: Clock,
        className:
          "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300",
      };
    case ArticleStatus.RevisionRequested:
      return {
        label: isHi ? "संशोधन आवश्यक" : "Revision Required",
        icon: AlertCircle,
        className:
          "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
      };
    case ArticleStatus.Approved:
      return {
        label: isHi ? "स्वीकृत" : "Approved",
        icon: CheckCircle2,
        className:
          "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
      };
    case ArticleStatus.Scheduled:
      return {
        label: isHi ? "निर्धारित" : "Scheduled",
        icon: Clock,
        className:
          "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300",
      };
    case ArticleStatus.Rejected:
      return {
        label: isHi ? "अस्वीकृत" : "Rejected",
        icon: XCircle,
        className:
          "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
      };
    default:
      return {
        label: isHi ? "संग्रहीत" : status,
        icon: FileText,
        className:
          "bg-zinc-100 text-zinc-600 dark:bg-[#23252A] dark:text-[#A1A1AA]",
      };
  }
}

function formatLastModified(iso: string, isHi: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(isHi ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

export default function ProfileDraftsTab({ user }: ProfileDraftsTabProps) {
  const { currentUser } = useCms();
  const { locale } = useLanguage();
  const isHi = locale !== "en";

  // Strict client guard alongside server-side auth + RLS
  const isAuthorizedOwner = Boolean(currentUser?.id && user?.id && currentUser.id === user.id);

  const [drafts, setDrafts] = useState<DraftRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadDrafts = useCallback(async () => {
    if (!isAuthorizedOwner) {
      setDrafts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await getUserSubmissions();
      if (res.error) {
        setDrafts([]);
        setErrorMsg(
          isHi
            ? "प्रारूप लोड नहीं किए जा सके। कृपया पुनः प्रयास करें।"
            : "Could not load drafts. Please try again."
        );
        return;
      }

      // Exclude Published articles (they belong in the published Articles tab)
      const nonPublished = ((res.submissions || []) as DraftRecord[]).filter(
        (item) => item.status !== ArticleStatus.Published
      );
      setDrafts(nonPublished);
    } catch {
      setDrafts([]);
      setErrorMsg(
        isHi
          ? "प्रारूप लोड नहीं किए जा सके। कृपया पुनः प्रयास करें।"
          : "Could not load drafts. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthorizedOwner, isHi]);

  // Clear stale drafts immediately on account switch & refetch real DB rows
  useEffect(() => {
    setDrafts([]);
    setConfirmDeleteId(null);
    loadDrafts();
  }, [user?.id, currentUser?.id, loadDrafts]);

  const handleSubmitDraft = async (id: string) => {
    setBusyId(id);
    try {
      const res = await submitExistingDraft(id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(isHi ? "लेख समीक्षा हेतु भेजा गया।" : "Article submitted for review.");
      await loadDrafts();
    } catch {
      toast.error(isHi ? "समीक्षा हेतु भेजना विफल रहा।" : "Failed to submit article.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteDraft = async (id: string) => {
    setBusyId(id);
    try {
      const res = await deleteUserDraft(id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setDrafts((prev) => prev.filter((d) => d.id !== id));
      setConfirmDeleteId(null);
      toast.success(isHi ? "प्रारूप हटा दिया गया।" : "Draft deleted.");
    } catch {
      toast.error(isHi ? "प्रारूप हटाया नहीं जा सका।" : "Failed to delete draft.");
    } finally {
      setBusyId(null);
    }
  };

  if (!isAuthorizedOwner) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-zinc-900 dark:text-[#F5F5F5]">
            {isHi ? "आपके प्रारूप" : "Your Drafts"}
          </h3>
          <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
            {isHi
              ? "यह सूची केवल आपको दिखाई देती है।"
              : "This list is visible only to you."}
          </p>
        </div>

        <Link
          href="/workspace/articles/new"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F97316] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#EA580C]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{isHi ? "नया लेख लिखें" : "Write New Article"}</span>
        </Link>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white py-14 text-sm text-zinc-500 dark:border-[#303238] dark:bg-[#1C1E22] dark:text-[#A1A1AA]">
          <Loader2 className="h-5 w-5 animate-spin text-[#F97316]" />
          <span>{isHi ? "प्रारूप लोड हो रहे हैं..." : "Loading drafts..."}</span>
        </div>
      )}

      {/* Error State (never falls back to dummy records) */}
      {!loading && errorMsg && (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-10 text-center dark:border-red-900/50 dark:bg-red-950/30"
        >
          <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
          <p className="text-sm font-medium text-red-700 dark:text-red-300">{errorMsg}</p>
          <button
            type="button"
            onClick={loadDrafts}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-[#1C1E22] dark:text-red-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isHi ? "दोबारा प्रयास करें" : "Try again"}
          </button>
        </div>
      )}

      {/* Genuine Empty State */}
      {!loading && !errorMsg && drafts.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center dark:border-[#303238] dark:bg-[#1C1E22]">
          <FileEdit className="h-9 w-9 text-zinc-400 dark:text-[#A1A1AA]" aria-hidden="true" />
          <p className="font-serif text-base font-semibold text-zinc-800 dark:text-[#F5F5F5]">
            {isHi ? "अभी आपका कोई प्रारूप नहीं है।" : "You have no drafts yet."}
          </p>
          <Link
            href="/workspace/articles/new"
            className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F97316] px-4 text-xs font-semibold text-white hover:bg-[#EA580C]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{isHi ? "नया लेख लिखें" : "Write New Article"}</span>
          </Link>
        </div>
      )}

      {/* Real Database Drafts List */}
      {!loading && !errorMsg && drafts.length > 0 && (
        <div className="grid grid-cols-1 gap-3">
          {drafts.map((draft) => {
            const meta = getStatusMeta(draft.status, isHi);
            const StatusIcon = meta.icon;
            const isEditable =
              draft.status === ArticleStatus.Draft ||
              draft.status === ArticleStatus.RevisionRequested;
            const isDeletable = draft.status === ArticleStatus.Draft;
            const isBusy = busyId === draft.id;
            const editHref = `/workspace/articles/submission/${draft.id}`;

            return (
              <div
                key={draft.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300 sm:flex-row sm:items-center dark:border-[#303238] dark:bg-[#1C1E22] dark:hover:border-[#40434B]"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
                    >
                      <StatusIcon className="h-3 w-3" aria-hidden="true" />
                      {meta.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-zinc-500 tabular-nums dark:text-[#A1A1AA]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatLastModified(draft.updated_at || draft.created_at, isHi)}
                    </span>
                  </div>

                  <h4 className="truncate font-serif text-base font-bold text-zinc-900 dark:text-[#F5F5F5]">
                    {draft.title?.trim() || (isHi ? "बिना शीर्षक का प्रारूप" : "Untitled Draft")}
                  </h4>
                  {draft.summary && (
                    <p className="line-clamp-1 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                      {draft.summary}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isEditable ? (
                    <Link
                      href={editHref}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5] dark:hover:bg-[#2A2D33]"
                    >
                      <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                      {draft.status === ArticleStatus.RevisionRequested
                        ? isHi
                          ? "संशोधित करें"
                          : "Revise"
                        : isHi
                        ? "लिखना जारी रखें"
                        : "Continue Writing"}
                    </Link>
                  ) : (
                    <Link
                      href={editHref}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5] dark:hover:bg-[#2A2D33]"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      {isHi ? "स्थिति व फ़ीडबैक देखें" : "View Status"}
                    </Link>
                  )}

                  {isEditable && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSubmitDraft(draft.id)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F97316] px-3 text-xs font-semibold text-white hover:bg-[#EA580C] disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {isHi ? "समीक्षा हेतु भेजें" : "Submit"}
                    </button>
                  )}

                  {isDeletable && confirmDeleteId !== draft.id && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(draft.id)}
                      aria-label={isHi ? "प्रारूप हटाएँ" : "Delete draft"}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-[#303238] dark:text-[#A1A1AA] dark:hover:border-red-900/50 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}

                  {isDeletable && confirmDeleteId === draft.id && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteDraft(draft.id)}
                        className="inline-flex h-8 items-center rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {isHi ? "पुष्टि करें" : "Confirm"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                        className="inline-flex h-8 items-center rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-600 dark:border-[#303238] dark:text-[#A1A1AA]"
                      >
                        {isHi ? "रद्द करें" : "Cancel"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
