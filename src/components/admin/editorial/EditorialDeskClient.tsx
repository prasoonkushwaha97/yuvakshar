"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  Award,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Edit2,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  List,
  PenTool,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
} from "lucide-react";
import { EditorialQuickInspector } from "@/components/admin/editorial/EditorialQuickInspector";
import { ArticleStatus } from "@/types/content";
import {
  getEditorialDeskData,
  moveArticleStatus,
  rescheduleArticle,
  type EditorialDeskArticle,
  type EditorialDeskAuthor,
  type EditorialDeskCategory,
} from "@/lib/actions/workflowActions";
import {
  bulkDeleteArticles,
  deleteArticle,
  toggleEditorialPick,
  toggleFeaturedArticle,
} from "@/lib/actions/articleActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminButton,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminErrorState,
  AdminInput,
  AdminMenu,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminPopover,
  AdminSelect,
  AdminStatusText,
  type AdminMenuItem,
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

function getAllowedMoves(
  article: EditorialDeskArticle,
  isFounder: boolean,
  canPublishDirect: boolean,
  currentUserId: string
): ArticleStatus[] {
  if (isFounder) {
    return [...PRIMARY_COLUMNS, ...CLOSED_COLUMNS].filter((s) => s !== article.status);
  }
  return (ALLOWED_MOVES[article.status] || []).filter((s) => {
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
}

function BoardCard({
  article,
  canPublishDirect,
  isFounder,
  currentUserId,
  onMove,
  onOpenSchedule,
  onInspect,
}: {
  article: EditorialDeskArticle;
  canPublishDirect: boolean;
  isFounder: boolean;
  currentUserId: string;
  onMove: (article: EditorialDeskArticle, target: ArticleStatus) => void;
  onOpenSchedule: (article: EditorialDeskArticle) => void;
  onInspect?: (article: EditorialDeskArticle) => void;
}) {
  const { t, locale } = useAdmin();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: article.id,
    data: { status: article.status },
  });
  const options = getAllowedMoves(article, isFounder, canPublishDirect, currentUserId);

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.45 : 1,
      }}
      {...attributes}
      {...listeners}
      className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3 space-y-2 cursor-grab active:cursor-grabbing hover:border-[var(--admin-border-strong)] transition-colors"
    >
      <Link
        href={`/admin/articles/${article.id}`}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="block text-[13px] font-medium text-[var(--admin-text)] hover:text-[var(--admin-accent)] line-clamp-2 leading-snug"
      >
        {article.title}
      </Link>
      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--admin-text-muted)]">
        <span className="truncate">{article.author_name}</span>
        {article.scheduled_for && (
          <span className="shrink-0 tabular-nums text-sky-700 dark:text-sky-400">
            {formatAdminDate(article.scheduled_for, locale)}
          </span>
        )}
      </div>
      <div
        className="flex items-center gap-1.5 pt-1.5 border-t border-[var(--admin-border)]/70"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {options.length > 0 && (
          <select
            aria-label={`${t("editorial.moveTo")}: ${article.title}`}
            value=""
            onChange={(e) => {
              if (e.target.value) onMove(article, e.target.value as ArticleStatus);
            }}
            className="h-7 flex-1 min-w-0 rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/60 px-1.5 text-[11px] text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
          >
            <option value="">{t("editorial.moveTo")}…</option>
            {options.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}` as AdminTranslationKey)}
              </option>
            ))}
          </select>
        )}
        {onInspect && (
          <button
            type="button"
            onClick={() => onInspect(article)}
            title={locale === "hi" ? "निरीक्षण करें" : "Inspect"}
            aria-label={`Inspect ${article.title}`}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-accent-soft)] hover:text-[var(--admin-accent)] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
        {canPublishDirect && (
          <button
            type="button"
            onClick={() => onOpenSchedule(article)}
            title={t("editorial.reschedule")}
            aria-label={`${t("editorial.reschedule")}: ${article.title}`}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer"
          >
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function BoardColumn({
  status,
  articles,
  canPublishDirect,
  isFounder,
  currentUserId,
  onMove,
  onOpenSchedule,
  onInspect,
}: {
  status: ArticleStatus;
  articles: EditorialDeskArticle[];
  canPublishDirect: boolean;
  isFounder: boolean;
  currentUserId: string;
  onMove: (article: EditorialDeskArticle, target: ArticleStatus) => void;
  onOpenSchedule: (article: EditorialDeskArticle) => void;
  onInspect?: (article: EditorialDeskArticle) => void;
}) {
  const { t, locale } = useAdmin();
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "os-glass flex w-64 sm:w-[276px] shrink-0 flex-col rounded-2xl border p-2.5 transition-all",
        isOver ? "border-[var(--admin-accent)] bg-[var(--admin-accent-soft)]/60" : "border-[var(--admin-border)]"
      )}
    >
      <div className="mb-2.5 flex items-center justify-between px-1.5">
        <span className="text-xs font-semibold text-[var(--admin-text)] truncate">
          {t(`status.${status}` as AdminTranslationKey)}
        </span>
        <span className="rounded-full bg-[var(--admin-accent-soft)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--admin-accent)]">
          {formatAdminNumber(articles.length, locale)}
        </span>
      </div>
      <SortableContext items={articles.map((a) => a.id)} strategy={verticalListSortingStrategy}>
        <div className="flex-1 space-y-2 overflow-y-auto min-h-[120px] max-h-[64vh] pr-0.5">
          {articles.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--admin-border)] py-6 text-center text-[11px] text-[var(--admin-text-muted)]">
              —
            </div>
          ) : (
            articles.map((a) => (
              <BoardCard
                key={a.id}
                article={a}
                canPublishDirect={canPublishDirect}
                isFounder={isFounder}
                currentUserId={currentUserId}
                onMove={onMove}
                onOpenSchedule={onOpenSchedule}
                onInspect={onInspect}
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

const LIST_PAGE_SIZE = 20;

export default function EditorialDeskClient({
  defaultView = "list",
  initialStatus = "all",
  initialSearch = "",
  initialArticles,
  categories,
  authors,
  canPublishDirect,
  canDelete = false,
}: {
  defaultView?: DeskView;
  initialStatus?: string;
  initialSearch?: string;
  initialArticles: EditorialDeskArticle[];
  categories: EditorialDeskCategory[];
  authors: EditorialDeskAuthor[];
  canPublishDirect: boolean;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const { user, t, locale } = useAdmin();
  const isFounder = user.roleSlug === "founder";

  const [view, setView] = useState<DeskView>(defaultView);
  const [articles, setArticles] = useState<EditorialDeskArticle[]>(initialArticles);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState(initialSearch);
  const [categoryId, setCategoryId] = useState("");
  const [authorId, setAuthorId] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [includeClosed, setIncludeClosed] = useState(false);
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = useState<EditorialDeskArticle | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [inspectedArticle, setInspectedArticle] = useState<EditorialDeskArticle | null>(null);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<EditorialDeskArticle | null>(null);
  const [scheduleInput, setScheduleInput] = useState("");
  const [savingSchedule, setSavingSchedule] = useState(false);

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
      setSelectedIds(new Set());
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
        }, 650);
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

  const handleToggleFeatured = async (article: EditorialDeskArticle) => {
    try {
      await toggleFeaturedArticle(article.id, !article.featured);
      setArticles((prev) =>
        prev.map((a) => (a.id === article.id ? { ...a, featured: !a.featured } : a))
      );
      toast.success(t("common.saved"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update");
    }
  };

  const handleTogglePick = async (article: EditorialDeskArticle) => {
    try {
      await toggleEditorialPick(article.id, !article.is_editor_pick);
      setArticles((prev) =>
        prev.map((a) => (a.id === article.id ? { ...a, is_editor_pick: !a.is_editor_pick } : a))
      );
      toast.success(t("common.saved"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyAction(true);
    try {
      await deleteArticle(deleteTarget.id);
      setArticles((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      toast.success(locale === "hi" ? "लेख हटाया गया" : "Article deleted");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setBusyAction(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    setBusyAction(true);
    try {
      await bulkDeleteArticles(Array.from(selectedIds));
      setArticles((prev) => prev.filter((a) => !selectedIds.has(a.id)));
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
      toast.success(locale === "hi" ? "चयनित लेख हटाए गए" : "Selected articles deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete selected");
    } finally {
      setBusyAction(false);
    }
  };

  const onDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));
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
        const parts = new Intl.DateTimeFormat("sv-SE", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: ADMIN_IST_TIMEZONE,
        }).format(d);
        setScheduleInput(parts.replace(" ", "T"));
        return;
      }
    }
    setScheduleInput("");
  };

  const handleSaveSchedule = async () => {
    if (!scheduleTarget) return;
    setSavingSchedule(true);
    try {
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

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, categoryId, authorId]);

  const paginatedList = useMemo(() => {
    const start = (page - 1) * LIST_PAGE_SIZE;
    return filteredArticles.slice(start, start + LIST_PAGE_SIZE);
  }, [filteredArticles, page]);

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) +
    (categoryId ? 1 : 0) +
    (authorId ? 1 : 0) +
    (view === "kanban" && includeClosed ? 1 : 0);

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
    const start = new Date(year, month, 1 - first.getDay());
    return Array.from({ length: 35 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate, calendarMode]);

  const articlesByDate = useMemo(() => {
    const map = new Map<string, EditorialDeskArticle[]>();
    for (const a of filteredArticles) {
      const key = getIstDateKey(a.scheduled_for || a.created_at);
      if (!key) continue;
      const list = map.get(key) || [];
      list.push(a);
      map.set(key, list);
    }
    return map;
  }, [filteredArticles]);

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedList.length && paginatedList.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedList.map((a) => a.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeArticle = activeId ? articles.find((a) => a.id === activeId) : null;
  const visibleColumns = includeClosed ? [...PRIMARY_COLUMNS, ...CLOSED_COLUMNS] : PRIMARY_COLUMNS;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("editorial.title")}
        subtitle={t("editorial.subtitle")}
        actions={
          <Link href="/admin/articles/new">
            <AdminButton variant="primary">
              <PenTool className="h-4 w-4" aria-hidden="true" />
              {t("common.newArticle")}
            </AdminButton>
          </Link>
        }
      />

      {/* Single Calm Toolbar: Search + Filters Popover + Compact View Selector */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2 min-w-0">
          <div className="relative flex-1 max-w-sm min-w-0">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
            <AdminInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale === "hi" ? "शीर्षक खोजें..." : "Search stories..."}
              className="pl-9"
            />
          </div>

          <AdminPopover
            triggerLabel={t("common.filter")}
            icon={SlidersHorizontal}
            activeCount={activeFilterCount}
            align="left"
          >
            {(close) => (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--admin-text-muted)]">{t("common.status")}</label>
                  <AdminSelect
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full"
                  >
                    <option value="all">{t("common.all")}</option>
                    {[...PRIMARY_COLUMNS, ...CLOSED_COLUMNS].map((s) => (
                      <option key={s} value={s}>
                        {t(`status.${s}` as AdminTranslationKey)}
                      </option>
                    ))}
                  </AdminSelect>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--admin-text-muted)]">{t("common.category")}</label>
                  <AdminSelect
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full"
                  >
                    <option value="">{t("common.all")}</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </AdminSelect>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--admin-text-muted)]">{t("common.author")}</label>
                  <AdminSelect
                    value={authorId}
                    onChange={(e) => setAuthorId(e.target.value)}
                    className="w-full"
                  >
                    <option value="">{t("common.all")}</option>
                    {authors.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </AdminSelect>
                </div>

                {view === "kanban" && (
                  <label className="flex items-center gap-2 text-xs text-[var(--admin-text)] pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeClosed}
                      onChange={(e) => setIncludeClosed(e.target.checked)}
                      className="rounded border-[var(--admin-border)] accent-[var(--admin-accent)]"
                    />
                    {t("editorial.includeClosed")}
                  </label>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-[var(--admin-border)]">
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("all");
                      setCategoryId("");
                      setAuthorId("");
                      setIncludeClosed(false);
                    }}
                    className="text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] cursor-pointer"
                  >
                    {locale === "hi" ? "रीसेट करें" : "Reset"}
                  </button>
                  <AdminButton size="sm" variant="secondary" onClick={close}>
                    {locale === "hi" ? "लागू करें" : "Done"}
                  </AdminButton>
                </div>
              </div>
            )}
          </AdminPopover>
        </div>

        {/* Compact View Selector + Quiet Editorial Picks link */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="tablist"
            aria-label="Editorial view"
            className="inline-flex items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5"
          >
            {([
              { id: "list" as const, label: t("editorial.viewList"), icon: List },
              { id: "kanban" as const, label: t("editorial.viewKanban"), icon: Columns3 },
              { id: "calendar" as const, label: t("editorial.viewCalendar"), icon: CalendarDays },
            ]).map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setView(item.id)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "bg-[var(--admin-surface-subtle)] text-[var(--admin-text)]"
                      : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <Link
            href="/admin/articles/editorial-picks"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-xs font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:border-[var(--admin-border-strong)]"
          >
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("editorial.viewPicks")}</span>
          </Link>

          <AdminMenu
            label={t("common.actions")}
            items={[
              {
                label: t("common.refresh"),
                icon: RefreshCw,
                onSelect: reload,
                disabled: loading,
              },
            ]}
          />
        </div>
      </div>

      {/* Contextual Bulk Action Bar (hidden until items are selected) */}
      {view === "list" && selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--admin-accent)]/30 bg-[var(--admin-accent-soft)] px-4 py-2.5 text-xs">
          <span className="font-medium text-[var(--admin-text)] tabular-nums">
            {formatAdminNumber(selectedIds.size, locale)} {locale === "hi" ? "लेख चयनित" : "selected"}
          </span>
          <div className="flex items-center gap-2">
            <AdminButton size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
              {t("common.cancel")}
            </AdminButton>
            {canDelete && (
              <AdminButton size="sm" variant="danger" onClick={() => setBulkDeleteOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t("common.delete")}
              </AdminButton>
            )}
          </div>
        </div>
      )}

      {error ? (
        <AdminErrorState message={error} onRetry={reload} />
      ) : view === "list" ? (
        filteredArticles.length === 0 ? (
          <AdminEmptyState title={t("common.emptyDefault")} />
        ) : (
          <div>
            <div className="overflow-x-auto border-t border-[var(--admin-border)]">
              <table className="w-full text-left">
                <thead className="border-b border-[var(--admin-border)] text-[11px] font-medium uppercase tracking-wide text-[var(--admin-text-muted)]">
                  <tr>
                    <th className="w-9 py-3 pl-2 pr-1">
                      <input
                        type="checkbox"
                        aria-label={locale === "hi" ? "सभी चुनें" : "Select all"}
                        checked={paginatedList.length > 0 && selectedIds.size === paginatedList.length}
                        onChange={toggleSelectAll}
                        className="rounded border-[var(--admin-border)] accent-[var(--admin-accent)]"
                      />
                    </th>
                    <th className="py-3 pr-4">{locale === "hi" ? "लेख" : "Story"}</th>
                    <th className="hidden md:table-cell py-3 px-3">{t("common.category")}</th>
                    <th className="hidden sm:table-cell py-3 px-3">{t("common.status")}</th>
                    <th className="hidden lg:table-cell py-3 px-3">{t("common.date")}</th>
                    <th className="w-12 py-3 pl-2 text-right">
                      <span className="sr-only">{t("common.actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border)]">
                  {paginatedList.map((a) => {
                    const menuItems: AdminMenuItem[] = [
                      {
                        label: t("common.edit"),
                        icon: Edit2,
                        onSelect: () => router.push(`/admin/articles/${a.id}`),
                      },
                      ...(a.slug && a.status === ArticleStatus.Published
                        ? [
                            {
                              label: t("common.preview"),
                              icon: ExternalLink,
                              onSelect: () => window.open(`/articles/${encodeURIComponent(a.slug!)}`, "_blank", "noopener,noreferrer"),
                            },
                          ]
                        : []),
                      ...(canPublishDirect
                        ? [
                            {
                              label: t("editorial.reschedule"),
                              icon: CalendarDays,
                              onSelect: () => openScheduleModal(a),
                            },
                            {
                              label: a.featured
                                ? locale === "hi" ? "विशेष हटाएँ" : "Unfeature"
                                : locale === "hi" ? "विशेष बनाएँ" : "Feature story",
                              icon: Star,
                              onSelect: () => handleToggleFeatured(a),
                            },
                            {
                              label: a.is_editor_pick
                                ? locale === "hi" ? "चयन से हटाएँ" : "Remove Editorial Pick"
                                : locale === "hi" ? "संपादकीय चयन में जोड़ें" : "Add to Editorial Picks",
                              icon: Award,
                              onSelect: () => handleTogglePick(a),
                            },
                          ]
                        : []),
                      ...(canDelete
                        ? [
                            {
                              label: t("common.delete"),
                              icon: Trash2,
                              danger: true,
                              dividerBefore: true,
                              onSelect: () => setDeleteTarget(a),
                            },
                          ]
                        : []),
                    ];

                    return (
                      <tr
                        key={a.id}
                        className="group hover:bg-[var(--admin-surface-subtle)]/50 transition-colors"
                      >
                        <td className="py-3 pl-2 pr-1 align-middle">
                          <input
                            type="checkbox"
                            aria-label={a.title}
                            checked={selectedIds.has(a.id)}
                            onChange={() => toggleSelectOne(a.id)}
                            className="rounded border-[var(--admin-border)] accent-[var(--admin-accent)]"
                          />
                        </td>
                        <td className="py-3 pr-4 min-w-[200px]">
                          <Link
                            href={`/admin/articles/${a.id}`}
                            className="flex items-center gap-3 min-w-0"
                          >
                            <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded-md bg-[var(--admin-surface-subtle)] border border-[var(--admin-border)]">
                              {a.cover_image ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={a.cover_image}
                                  alt=""
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[var(--admin-text-muted)]/60">
                                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-[13px] font-medium text-[var(--admin-text)] group-hover:text-[var(--admin-accent)] line-clamp-1 transition-colors">
                                {a.title}
                              </p>
                              <p className="mt-0.5 text-xs text-[var(--admin-text-muted)] truncate">
                                {a.author_name}
                                {a.featured ? ` · ${locale === "hi" ? "विशेष" : "Featured"}` : ""}
                              </p>
                            </div>
                          </Link>
                        </td>
                        <td className="hidden md:table-cell py-3 px-3 whitespace-nowrap text-xs text-[var(--admin-text-muted)]">
                          {a.category_name}
                        </td>
                        <td className="hidden sm:table-cell py-3 px-3 whitespace-nowrap">
                          <AdminStatusText status={a.status} />
                        </td>
                        <td className="hidden lg:table-cell py-3 px-3 whitespace-nowrap text-xs tabular-nums text-[var(--admin-text-muted)]">
                          {formatAdminDate(a.scheduled_for || a.updated_at, locale)}
                        </td>
                        <td className="py-3 pl-2 text-right align-middle">
                          <AdminMenu items={menuItems} label={t("common.actions")} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <AdminPagination
              page={page}
              total={filteredArticles.length}
              pageSize={LIST_PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        )
      ) : view === "kanban" ? (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <div className="flex gap-3 overflow-x-auto pb-4">
            {visibleColumns.map((colStatus) => (
              <BoardColumn
                key={colStatus}
                status={colStatus}
                articles={filteredArticles.filter((a) => a.status === colStatus)}
                canPublishDirect={canPublishDirect}
                isFounder={isFounder}
                currentUserId={user.id}
                onMove={handleMove}
                onOpenSchedule={openScheduleModal}
                onInspect={setInspectedArticle}
              />
            ))}
          </div>
          <DragOverlay>
            {activeArticle ? (
              <div className="w-64 rounded-xl border border-[var(--admin-accent)] bg-[var(--admin-surface)] p-3 shadow-lg">
                <p className="text-[13px] font-medium text-[var(--admin-text)] line-clamp-2">{activeArticle.title}</p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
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
              <span className="min-w-[140px] text-center font-serif text-base font-semibold text-[var(--admin-text)]">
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
            <div className="flex items-center gap-2">
              <span className="hidden md:inline text-xs text-[var(--admin-text-muted)]">
                {t("editorial.scheduleNote")}
              </span>
              <div className="flex items-center gap-0.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5">
                {(["month", "week"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCalendarMode(m)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer",
                      calendarMode === m
                        ? "bg-[var(--admin-surface-subtle)] text-[var(--admin-text)]"
                        : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                    )}
                  >
                    {m === "month" ? t("editorial.monthView") : t("editorial.weekView")}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="grid min-w-[680px] grid-cols-7 gap-px rounded-xl border border-[var(--admin-border)] bg-[var(--admin-border)] overflow-hidden">
              {(locale === "hi"
                ? ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"]
                : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
              ).map((dayLabel) => (
                <div
                  key={dayLabel}
                  className="bg-[var(--admin-surface-subtle)] px-2 py-2 text-center text-[11px] font-medium text-[var(--admin-text-muted)]"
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
                      "min-h-[104px] bg-[var(--admin-surface)] p-2 space-y-1",
                      !isCurrentMonth && calendarMode === "month" && "opacity-50"
                    )}
                  >
                    <div
                      className={cn(
                        "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-medium tabular-nums",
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
                          className="block rounded-md bg-[var(--admin-surface-subtle)] px-1.5 py-1 text-[11px] text-[var(--admin-text)] hover:text-[var(--admin-accent)] truncate"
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

      {/* Reschedule modal */}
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

      {/* Single delete confirmation */}
      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title={locale === "hi" ? "लेख हटाएँ?" : "Delete article?"}
        description={
          locale === "hi"
            ? `"${deleteTarget?.title || ""}" स्थायी रूप से हट जाएगा।`
            : `"${deleteTarget?.title || ""}" will be permanently deleted.`
        }
        confirmLabel={t("common.delete")}
        danger
        busy={busyAction}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Bulk delete confirmation */}
      <AdminConfirmDialog
        open={bulkDeleteOpen}
        title={locale === "hi" ? "चयनित लेख हटाएँ?" : "Delete selected articles?"}
        description={
          locale === "hi"
            ? `${formatAdminNumber(selectedIds.size, locale)} लेख स्थायी रूप से हट जाएंगे।`
            : `${formatAdminNumber(selectedIds.size, locale)} selected stories will be permanently deleted.`
        }
        confirmLabel={t("common.delete")}
        danger
        busy={busyAction}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />

      {/* Contextual Article Inspector */}
      <EditorialQuickInspector
        article={inspectedArticle}
        allowedMoves={
          inspectedArticle
            ? getAllowedMoves(inspectedArticle, isFounder, canPublishDirect, user.id)
            : []
        }
        onClose={() => setInspectedArticle(null)}
        onMove={handleMove}
        onOpenSchedule={openScheduleModal}
      />
    </div>
  );
}
