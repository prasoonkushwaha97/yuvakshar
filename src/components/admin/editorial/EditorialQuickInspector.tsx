"use client";

import React from "react";
import Link from "next/link";
import {
  CalendarDays,
  Columns2,
  Edit2,
  Eye,
  Image as ImageIcon,
  Star,
  User,
  X,
} from "lucide-react";
import { type ArticleStatus } from "@/types/content";
import { type EditorialDeskArticle } from "@/lib/actions/workflowActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { AdminStatusText } from "@/components/admin/ui/primitives";
import { formatAdminDateTime, formatAdminNumber, type AdminTranslationKey } from "@/lib/admin/i18n";

export function EditorialQuickInspector({
  article,
  allowedMoves,
  onClose,
  onMove,
  onOpenSchedule,
}: {
  article: EditorialDeskArticle | null;
  allowedMoves: ArticleStatus[];
  onClose: () => void;
  onMove: (article: EditorialDeskArticle, target: ArticleStatus) => void;
  onOpenSchedule: (article: EditorialDeskArticle) => void;
}) {
  const { locale, t, setSplitUrl } = useAdmin();
  const hi = locale === "hi";

  if (!article) return null;

  return (
    <div
      className="fixed inset-0 z-[115] flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label={hi ? "लेख निरीक्षक" : "Article Inspector"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="os-overlay-opaque flex h-full w-full max-w-sm flex-col border-l border-[var(--admin-border)] shadow-2xl">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--admin-border)] px-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 rounded-full bg-[var(--admin-accent)]" />
            <h2 className="truncate text-sm font-semibold text-[var(--admin-text)]">
              {hi ? "संदर्भात्मक लेख निरीक्षक" : "Contextual Article Inspector"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={hi ? "बंद करें" : "Close"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Cover preview or warning */}
          <div className="overflow-hidden rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]">
            {article.cover_image ? (
              <img
                src={article.cover_image}
                alt={article.title}
                className="h-40 w-full object-cover"
              />
            ) : (
              <div className="flex h-28 flex-col items-center justify-center gap-1 text-xs text-[var(--admin-text-muted)]">
                <ImageIcon className="h-5 w-5 opacity-60" aria-hidden="true" />
                <span>{hi ? "कोई मुख्य छवि नहीं" : "No cover image"}</span>
              </div>
            )}
          </div>

          {/* Title & status */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <AdminStatusText status={article.status} />
              {article.featured && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                  <Star className="h-2.5 w-2.5" /> {hi ? "प्रमुख" : "Featured"}
                </span>
              )}
              {article.is_editor_pick && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--admin-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--admin-accent)]">
                  {hi ? "संपादकीय चयन" : "Editor Pick"}
                </span>
              )}
            </div>
            <h3 className="font-serif text-lg font-semibold leading-snug text-[var(--admin-text)]">
              {article.title}
            </h3>
            {article.english_title && (
              <p className="text-xs text-[var(--admin-text-muted)]">{article.english_title}</p>
            )}
          </div>

          {/* Metadata rows */}
          <div className="divide-y divide-[var(--admin-border)] rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/40 text-xs">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="flex items-center gap-1.5 text-[var(--admin-text-muted)]">
                <User className="h-3.5 w-3.5" /> {t("common.author")}
              </span>
              <span className="font-medium text-[var(--admin-text)] truncate max-w-[180px]">
                {article.author_name}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-[var(--admin-text-muted)]">{hi ? "श्रेणी" : "Category"}</span>
              <span className="font-medium text-[var(--admin-text)]">{article.category_name}</span>
            </div>
            <div className="flex items-center justify-between px-3 py-2">
              <span className="flex items-center gap-1.5 text-[var(--admin-text-muted)]">
                <Eye className="h-3.5 w-3.5" /> {hi ? "दृश्य" : "Views"}
              </span>
              <span className="font-semibold text-[var(--admin-accent)] tabular-nums">
                {formatAdminNumber(article.views, locale)}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-[var(--admin-text-muted)]">{hi ? "अद्यतन" : "Updated"}</span>
              <span className="tabular-nums text-[var(--admin-text)]">
                {formatAdminDateTime(article.updated_at, locale)}
              </span>
            </div>
            {article.scheduled_for && (
              <div className="flex items-center justify-between px-3 py-2">
                <span className="flex items-center gap-1.5 text-[var(--admin-text-muted)]">
                  <CalendarDays className="h-3.5 w-3.5" /> {hi ? "निर्धारित" : "Scheduled"}
                </span>
                <span className="tabular-nums text-[var(--admin-accent)] font-medium">
                  {formatAdminDateTime(article.scheduled_for, locale)}
                </span>
              </div>
            )}
          </div>

          {/* Workflow transitions (permission-aware) */}
          {allowedMoves.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
                {hi ? "अगली कार्यप्रवाह अवस्था" : "Move Workflow Status"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {allowedMoves.map((target) => (
                  <button
                    key={target}
                    type="button"
                    onClick={() => {
                      onMove(article, target);
                      onClose();
                    }}
                    className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--admin-text)] hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] cursor-pointer transition-colors"
                  >
                    {t(`status.${target}` as AdminTranslationKey)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky action footer */}
        <div className="shrink-0 border-t border-[var(--admin-border)] p-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Link
              href={`/admin/articles/${article.id}`}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-3 text-xs font-semibold text-white hover:opacity-95"
            >
              <Edit2 className="h-3.5 w-3.5" />
              {hi ? "लेखन स्टूडियो" : "Writing Studio"}
            </Link>
            <button
              type="button"
              onClick={() => {
                setSplitUrl(`/admin/articles/${article.id}`);
                onClose();
              }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-xs font-medium text-[var(--admin-text)] hover:border-[var(--admin-accent)] cursor-pointer"
            >
              <Columns2 className="h-3.5 w-3.5" />
              {hi ? "स्प्लिट व्यू" : "Split View"}
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onOpenSchedule(article);
              onClose();
            }}
            className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/60 text-xs font-medium text-[var(--admin-text)] hover:border-[var(--admin-accent)] cursor-pointer"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            {hi ? "प्रकाशन समय बदलें" : "Reschedule"}
          </button>
        </div>
      </aside>
    </div>
  );
}
