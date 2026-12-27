"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  Info,
  KanbanSquare,
  List,
  PenTool,
  RefreshCw,
  Search,
} from "lucide-react";
import { ArticleStatus } from "@/types/content";
import {
  getEditorialDeskData,
  moveArticleStatus,
  rescheduleArticle,
  type EditorialDeskArticle,
  type EditorialDeskAuthor,
  type EditorialDeskCategory,
} from "@/lib/actions/workflowActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminButton,
  AdminCard,
  AdminEmptyState,
  AdminErrorState,
  AdminInput,
  AdminModal,
  AdminPageHeader,
  AdminSelect,
  AdminStatusText,
  AdminTabs,
} from "@/components/admin/ui/primitives";
import {
  ADMIN_IST_TIMEZONE,
  formatAdminDate,
  formatAdminDateTime,
  formatAdminNumber,
  type AdminTranslationKey,
} from "@/lib/admin/i18n";
import { supabase } from "@/lib/supabaseClient";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type DeskView = "list" | "kanban" | "calendar";

const PRIMARY_COLUMNS: ArticleStatus[] = [
  ArticleStatus.Draft,
  ArticleStatus.Submitted,
  ArticleStatus.UnderReview,
  ArticleStatus.RevisionRequested,
  ArticleStatus.Approved,
  ArticleStatus.Scheduled,
  ArticleStatus.Published,
];

const CLOSED_COLUMNS: ArticleStatus[] = [ArticleStatus.Rejected, ArticleStatus.Archived];

const ALLOWED_MOVES: Record<string, ArticleStatus[]> = {
  [ArticleStatus.Draft]: [ArticleStatus.Submitted, ArticleStatus.UnderReview, ArticleStatus.Published],
  [ArticleStatus.Submitted]: [ArticleStatus.UnderReview, ArticleStatus.RevisionRequested, ArticleStatus.Approved, ArticleStatus.Published, ArticleStatus.Draft, ArticleStatus.Rejected],
  [ArticleStatus.UnderReview]: [ArticleStatus.RevisionRequested, ArticleStatus.Approved, ArticleStatus.Published, ArticleStatus.Draft, ArticleStatus.Rejected],
  [ArticleStatus.RevisionRequested]: [ArticleStatus.Submitted, ArticleStatus.Draft],
  [ArticleStatus.Approved]: [ArticleStatus.Scheduled, ArticleStatus.Published, ArticleStatus.Draft],
  [ArticleStatus.Scheduled]: [ArticleStatus.Published, ArticleStatus.Draft],
  [ArticleStatus.Published]: [ArticleStatus.Archived, ArticleStatus.Draft],
  [ArticleStatus.Archived]: [ArticleStatus.Published, ArticleStatus.Draft],
  [ArticleStatus.Rejected]: [ArticleStatus.Draft],
};

function KanbanCard({
  article,
  canPublishDirect,
  isFounder,
  currentUserId,
  onMove,
  onOpenSchedule,
}: {
  article: EditorialDeskArticle;
  canPublishDirect: boolean;
  isFounder: boolean;
  currentUserId: string;
  onMove: (article: EditorialDeskArticle, target: ArticleStatus) => void;
  onOpenSchedule: (article: EditorialDeskArticle) => void;
}) {
  const { t, locale } = useAdmin();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: article.id,
    data: { status: article.status },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
  };

  const options = isFounder
    ? [...PRIMARY_COLUMNS, ...CLOSED_COLUMNS].filter((s) => s !== article.status)
    : (ALLOWED_MOVES[article.status] || []).filter((s) => {
        if (!canPublishDirect) {
          if (
            s === ArticleStatus.Archived ||
            article.status === ArticleStatus.Published ||
            article.status === ArticleStatus.Archived
          ) {
            return false;
          }
        }
        if (
          s === ArticleStatus.Published &&
          article.status === ArticleStatus.Draft &&
          article.author_id &&
          article.author_id !== currentUserId
        ) {
          return false;
        }
        return true;
      });

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3 space-y-2 cursor-grab active:cursor-grabbing hover:border-[var(--admin-border-strong)]"
    >
      <Link
        href={`/admin/articles/${article.id}`}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="block text-xs font-semibold text-[var(--admin-text)] hover:text-[var(--admin-accent)] line-clamp-2 leading-snug"
      >
        {article.title}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--admin-text-muted)]">
        <span className="truncate max-w-[140px]">{article.category_name}</span>
        <span className="truncate max-w-[100px]">{article.author_name}</span>
      </div>
      {article.scheduled_for && (
        <div className="text-[10px] text-sky-700 dark:text-sky-400 tabular-nums">
          {formatAdminDateTime(article.scheduled_for, locale)}
        </div>
      )}
      <div
        className="flex items-center gap-1.5 pt-1 border-t border-[var(--admin-border)]"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {options.length > 0 && (
          <select
            aria-label={`${t("editorial.moveTo")}: ${article.title}`}
            value=""
            onChange={(e) => {
              if (e.target.value) onMove(article, e.target.value as ArticleStatus);
            }}
            className="h-7 flex-1 min-w-0 rounded border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-1.5 text-[11px] text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
          >
            <option value="">{t("editorial.moveTo")}…</option>
            {options.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}` as AdminTranslationKey)}
              </option>
            ))}
          </select>
        )}
        {canPublishDirect && (
          <button
            type="button"
            onClick={() => onOpenSchedule(article)}
            title={t("editorial.reschedule")}
            aria-label={`${t("editorial.reschedule")}: ${article.title}`}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer"
          >
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function KanbanColumn({
  status,
  articles,
  canPublishDirect,
  isFounder,
  currentUserId,
  onMove,
  onOpenSchedule,
}: {
  status: ArticleStatus;
  articles: EditorialDeskArticle[];
  canPublishDirect: boolean;
  isFounder: boolean;
  currentUserId: string;
  onMove: (article: EditorialDeskArticle, target: ArticleStatus) => void;
  onOpenSchedule: (article: EditorialDeskArticle) => void;
}) {
  const { t, locale } = useAdmin();
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex w-64 sm:w-72 shrink-0 flex-col rounded-lg border bg-[var(--admin-surface-subtle)]/70 p-2.5",
        isOver ? "border-[var(--admin-accent)] bg-[var(--admin-accent-soft)]/30" : "border-[var(--admin-border)]"
      )}
    >
      <div className="mb-2.5 flex items-center justify-between px-1">
        <span className="text-xs font-semibold text-[var(--admin-text)] truncate">
          {t(`status.${status}` as AdminTranslationKey)}
        </span>
        <span className="rounded bg-[var(--admin-surface)] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--admin-text-muted)] border border-[var(--admin-border)]">
          {formatAdminNumber(articles.length, locale)}
        </span>
      </div>
      <SortableContext items={articles.map((a) => a.id)} strategy={verticalListSortingStrategy}>
        <div className="flex-1 space-y-2 overflow-y-auto min-h-[140px] max-h-[62vh] pr-0.5">
          {articles.length === 0 ? (
            <div className="rounded border border-dashed border-[var(--admin-border)] py-6 text-center text-[11px] text-[var(--admin-text-muted)]">
              —
            </div>
          ) : (
            articles.map((a) => (
              <KanbanCard
                key={a.id}
                article={a}
                canPublishDirect={canPublishDirect}
                isFounder={isFounder}
                currentUserId={currentUserId}
                onMove={onMove}
                onOpenSchedule={onOpenSchedule}
              />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  );
}

function getIstDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: ADMIN_IST_TIMEZONE,
  }).format(d);
}

export default function EditorialDeskClient({
  defaultView = "kanban",
  initialArticles,
  categories,
  authors,
  canPublishDirect,
}: {
  defaultView?: DeskView;
  initialArticles: EditorialDeskArticle[];
  categories: EditorialDeskCategory[];
  authors: EditorialDeskAuthor[];
  canPublishDirect: boolean;
}) {
  const { user, t, locale } = useAdmin();
  const isFounder = user.roleSlug === "founder";

  const [view, setView] = useState<DeskView>(defaultView);
  const [articles, setArticles] = useState<EditorialDeskArticle[]>(initialArticles);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [authorId, setAuthorId] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [includeClosed, setIncludeClosed] = useState(false);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<EditorialDeskArticle | null>(null);
  const [scheduleInput, setScheduleInput] = useState("");
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Calendar state
  const [calendarMode, setCalendarMode] = useState<"month" | "week">("month");
  const [cursorDate, setCursorDate] = useState(() => new Date());

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getEditorialDeskData({
        search: search || undefined,
        status: statusFilter,
        categoryId: categoryId || undefined,
        authorId: authorId || undefined,
      });
      setArticles(res.articles);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load editorial desk");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, categoryId, authorId]);

  const reloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const channel = supabase
      .channel("admin-editorial-desk")
      .on("postgres_changes", { event: "*", schema: "public", table: "articles" }, () => {
        if (reloadTimer.current) clearTimeout(reloadTimer.current);
        reloadTimer.current = setTimeout(() => {
          reload();
        }, 600);
      })
      .subscribe();
    return () => {
      if (reloadTimer.current) clearTimeout(reloadTimer.current);
      supabase.removeChannel(channel);
    };
  }, [reload]);

  const handleMove = async (article: EditorialDeskArticle, target: ArticleStatus) => {
    if (article.status === target) return;
    const prevSnapshot = articles;
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, status: target } : a))
    );

    const res = await moveArticleStatus(article.id, target, {
      expectedUpdatedAt: article.updated_at,
    });
    if (!res.success) {
      setArticles(prevSnapshot);
      toast.error(res.conflict ? t("editorial.conflictError") : res.error);
      if (res.conflict) reload();
      return;
    }
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, status: target, updated_at: res.updated_at } : a))
    );
    toast.success(`${t(`status.${target}` as AdminTranslationKey)}`);
  };

  const onDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const onDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const article = articles.find((a) => a.id === String(active.id));
    if (!article) return;

    const overId = String(over.id);
    const targetCol =
      [...PRIMARY_COLUMNS, ...CLOSED_COLUMNS].find((c) => c === overId) ||
      articles.find((a) => a.id === overId)?.status;
    if (targetCol && targetCol !== article.status) {
      handleMove(article, targetCol);
    }
  };

  const openScheduleModal = (article: EditorialDeskArticle) => {
    setScheduleTarget(article);
    if (article.scheduled_for) {
      const d = new Date(article.scheduled_for);
      if (!Number.isNaN(d.getTime())) {
        // Convert UTC instant to local IST YYYY-MM-DDTHH:mm for datetime-local input
        const parts = new Intl.DateTimeFormat("sv-SE", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: ADMIN_IST_TIMEZONE,
        }).format(d);
        setScheduleInput(parts.replace(" ", "T"));
      }
    } else {
      setScheduleInput("");
    }
  };

  const handleSaveSchedule = async () => {
    if (!scheduleTarget) return;
    setSavingSchedule(true);
    try {
      // Interpret datetime-local explicitly as IST (+05:30) and store UTC ISO
      const utcIso = scheduleInput ? new Date(`${scheduleInput}:00+05:30`).toISOString() : null;
      const res = await rescheduleArticle(scheduleTarget.id, utcIso);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setArticles((prev) =>
        prev.map((a) =>
          a.id === scheduleTarget.id
            ? { ...a, scheduled_for: utcIso, updated_at: res.updated_at }
            : a
        )
      );
      toast.success(t("common.saved"));
      setScheduleTarget(null);
    } finally {
      setSavingSchedule(false);
    }
  };

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (categoryId && a.category_id !== categoryId) return false;
      if (authorId && a.author_id !== authorId) return false;
      if (q && !a.title.toLowerCase().includes(q) && !(a.english_title || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [articles, search, statusFilter, categoryId, authorId]);

  const calendarDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    if (calendarMode === "week") {
      const start = new Date(cursorDate);
      start.setDate(start.getDate() - start.getDay());
      return Array.from({ length: 7 }).map((_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return d;
      });
    }
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const start = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 35 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate, calendarMode]);

  const articlesByDate = useMemo(() => {
    const map = new Map<string, EditorialDeskArticle[]>();
    for (const a of filteredArticles) {
      const refIso = a.scheduled_for || a.created_at;
      const key = getIstDateKey(refIso);
      if (!key) continue;
      const list = map.get(key) || [];
      list.push(a);
      map.set(key, list);
    }
    return map;
  }, [filteredArticles]);

  const activeArticle = activeId ? articles.find((a) => a.id === activeId) : null;
  const visibleColumns = includeClosed ? [...PRIMARY_COLUMNS, ...CLOSED_COLUMNS] : PRIMARY_COLUMNS;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={view === "calendar" ? t("nav.editorialCalendar") : t("editorial.title")}
        subtitle={t("editorial.subtitle")}
        actions={
          <>
            <AdminButton variant="secondary" onClick={reload} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden="true" />
              {t("common.refresh")}
            </AdminButton>
            <Link href="/admin/articles/new">
              <AdminButton variant="primary">
                <PenTool className="h-4 w-4" aria-hidden="true" />
                {t("common.newArticle")}
              </AdminButton>
            </Link>
          </>
        }
      />

      <AdminTabs<DeskView>
        active={view}
        onChange={setView}
        tabs={[
          { id: "list", label: t("editorial.viewList"), icon: List },
          { id: "kanban", label: t("editorial.viewKanban"), icon: KanbanSquare },
          { id: "calendar", label: t("editorial.viewCalendar"), icon: CalendarDays },
        ]}
      />

      {/* Shared filter bar */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative flex-1 min-w-0 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
          <AdminInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={locale === "hi" ? "शीर्षक खोजें..." : "Search title..."}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AdminSelect aria-label={t("common.status")} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">{t("common.all")}</option>
            {[...PRIMARY_COLUMNS, ...CLOSED_COLUMNS].map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}` as AdminTranslationKey)}
              </option>
            ))}
          </AdminSelect>
          <AdminSelect aria-label={t("common.category")} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">{t("common.category")}: {t("common.all")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </AdminSelect>
          <AdminSelect aria-label={t("common.author")} value={authorId} onChange={(e) => setAuthorId(e.target.value)}>
            <option value="">{t("common.author")}: {t("common.all")}</option>
            {authors.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </AdminSelect>
          {view === "kanban" && (
            <label className="inline-flex items-center gap-2 text-xs text-[var(--admin-text-muted)] cursor-pointer px-2">
              <input
                type="checkbox"
                checked={includeClosed}
                onChange={(e) => setIncludeClosed(e.target.checked)}
                className="rounded border-[var(--admin-border)] accent-[var(--admin-accent)]"
              />
              {t("editorial.includeClosed")}
            </label>
          )}
        </div>
      </div>

      {error ? (
        <AdminErrorState message={error} onRetry={reload} />
      ) : view === "kanban" ? (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <div className="flex gap-3 overflow-x-auto pb-4">
            {visibleColumns.map((colStatus) => (
              <KanbanColumn
                key={colStatus}
                status={colStatus}
                articles={filteredArticles.filter((a) => a.status === colStatus)}
                canPublishDirect={canPublishDirect}
                isFounder={isFounder}
                currentUserId={user.id}
                onMove={handleMove}
                onOpenSchedule={openScheduleModal}
              />
            ))}
          </div>
          <DragOverlay>
            {activeArticle ? (
              <div className="w-64 rounded-md border border-[var(--admin-accent)] bg-[var(--admin-surface)] p-3 shadow-lg">
                <p className="text-xs font-semibold text-[var(--admin-text)] line-clamp-2">{activeArticle.title}</p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : view === "list" ? (
        filteredArticles.length === 0 ? (
          <AdminEmptyState title={t("common.emptyDefault")} />
        ) : (
          <AdminCard padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-xs font-medium text-[var(--admin-text-muted)]">
                  <tr>
                    <th className="px-4 py-3">{locale === "hi" ? "शीर्षक" : "Title"}</th>
                    <th className="px-4 py-3">{t("common.status")}</th>
                    <th className="px-4 py-3">{t("common.category")}</th>
                    <th className="px-4 py-3">{t("common.author")}</th>
                    <th className="px-4 py-3">{t("common.date")}</th>
                    <th className="px-4 py-3 text-right">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border)]">
                  {filteredArticles.map((a) => (
                    <tr key={a.id} className="hover:bg-[var(--admin-surface-subtle)]/60">
                      <td className="px-4 py-3 min-w-[220px] max-w-sm">
                        <Link href={`/admin/articles/${a.id}`} className="font-medium text-xs text-[var(--admin-text)] hover:text-[var(--admin-accent)] line-clamp-1">
                          {a.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <AdminStatusText status={a.status} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-[var(--admin-text-muted)]">{a.category_name}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-[var(--admin-text-muted)]">{a.author_name}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs tabular-nums text-[var(--admin-text-muted)]">
                        {formatAdminDate(a.scheduled_for || a.updated_at, locale)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/admin/articles/${a.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)]"
                            title={t("common.edit")}
                          >
                            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                          {a.slug && a.status === ArticleStatus.Published && (
                            <Link
                              href={`/articles/${encodeURIComponent(a.slug)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)]"
                              title={t("common.preview")}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminCard>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AdminButton
                size="sm"
                variant="secondary"
                aria-label={t("common.previous")}
                onClick={() => {
                  const next = new Date(cursorDate);
                  if (calendarMode === "week") next.setDate(next.getDate() - 7);
                  else next.setMonth(next.getMonth() - 1);
                  setCursorDate(next);
                }}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </AdminButton>
              <span className="min-w-[140px] text-center text-sm font-semibold text-[var(--admin-text)]">
                {new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
                  month: "long",
                  year: "numeric",
                  timeZone: ADMIN_IST_TIMEZONE,
                }).format(cursorDate)}
              </span>
              <AdminButton
                size="sm"
                variant="secondary"
                aria-label={t("common.next")}
                onClick={() => {
                  const next = new Date(cursorDate);
                  if (calendarMode === "week") next.setDate(next.getDate() + 7);
                  else next.setMonth(next.getMonth() + 1);
                  setCursorDate(next);
                }}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </AdminButton>
              <AdminButton size="sm" variant="ghost" onClick={() => setCursorDate(new Date())}>
                {t("editorial.today")}
              </AdminButton>
            </div>
            <div className="flex items-center gap-1 rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5">
              {(["month", "week"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCalendarMode(m)}
                  className={cn(
                    "rounded px-3 py-1 text-xs font-medium cursor-pointer",
                    calendarMode === m
                      ? "bg-[var(--admin-accent)] text-white"
                      : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  )}
                >
                  {m === "month" ? t("editorial.monthView") : t("editorial.weekView")}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-3 py-2 text-xs text-[var(--admin-text-muted)]">
            <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t("editorial.scheduleNote")}</span>
          </div>

          <div className="overflow-x-auto">
            <div className="grid min-w-[680px] grid-cols-7 gap-px rounded-lg border border-[var(--admin-border)] bg-[var(--admin-border)] overflow-hidden">
              {(locale === "hi"
                ? ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"]
                : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
              ).map((dayLabel) => (
                <div
                  key={dayLabel}
                  className="bg-[var(--admin-surface-subtle)] px-2 py-2 text-center text-[11px] font-semibold text-[var(--admin-text-muted)]"
                >
                  {dayLabel}
                </div>
              ))}
              {calendarDays.map((day) => {
                const key = getIstDateKey(day.toISOString());
                const dayItems = articlesByDate.get(key) || [];
                const isCurrentMonth = day.getMonth() === cursorDate.getMonth();
                const isToday = key === getIstDateKey(new Date().toISOString());
                return (
                  <div
                    key={key}
                    className={cn(
                      "min-h-[104px] bg-[var(--admin-surface)] p-1.5 space-y-1",
                      !isCurrentMonth && calendarMode === "month" && "opacity-55"
                    )}
                  >
                    <div
                      className={cn(
                        "inline-flex h-5 min-w-5 items-center justify-center rounded px-1 text-[11px] font-medium tabular-nums",
                        isToday ? "bg-[var(--admin-accent)] text-white" : "text-[var(--admin-text-muted)]"
                      )}
                    >
                      {day.getDate()}
                    </div>
                    <div className="space-y-1">
                      {dayItems.slice(0, 3).map((item) => (
                        <Link
                          key={item.id}
                          href={`/admin/articles/${item.id}`}
                          className="block rounded border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-1.5 py-1 text-[10px] font-medium text-[var(--admin-text)] hover:border-[var(--admin-accent)] truncate"
                        >
                          {item.title}
                        </Link>
                      ))}
                      {dayItems.length > 3 && (
                        <div className="px-1 text-[10px] text-[var(--admin-text-muted)]">
                          +{dayItems.length - 3}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <AdminModal
        open={Boolean(scheduleTarget)}
        title={t("editorial.reschedule")}
        description={scheduleTarget?.title}
        onClose={() => setScheduleTarget(null)}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="schedule-ist" className="text-xs font-medium text-[var(--admin-text)]">
              {t("common.istNote")}
            </label>
            <AdminInput
              id="schedule-ist"
              type="datetime-local"
              value={scheduleInput}
              onChange={(e) => setScheduleInput(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <AdminButton variant="ghost" onClick={() => setScheduleInput("")}>
              {locale === "hi" ? "समय हटाएँ" : "Clear date"}
            </AdminButton>
            <div className="flex items-center gap-2">
              <AdminButton variant="secondary" onClick={() => setScheduleTarget(null)}>
                {t("common.cancel")}
              </AdminButton>
              <AdminButton variant="primary" onClick={handleSaveSchedule} disabled={savingSchedule}>
                {savingSchedule ? t("common.saving") : t("common.save")}
              </AdminButton>
            </div>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
