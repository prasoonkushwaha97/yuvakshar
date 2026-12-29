"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ContentRenderer } from "@/components/content/ContentRenderer";
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Award,
  Edit2,
  ExternalLink,
  Eye,
  GripVertical,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ArticleStatus, type Article } from "@/types/content";
import {
  toggleEditorialPick,
  updateEditorialPickOrders,
  getArticles,
} from "@/lib/actions/articleActions";
import {
  EDITORIAL_PICK_DUPLICATE_MESSAGE_HI,
  EDITORIAL_PICK_LIMIT_MESSAGE_HI,
  EDITORIAL_PICK_UNPUBLISHED_MESSAGE_HI,
  MAX_EDITORIAL_PICKS,
  isArticleEligibleForEditorialPick,
} from "@/lib/editorial/editorialPicks";
import { getArticleImage, handleImageError } from "@/utils/imageHelper";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { EDITORIAL_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminButton,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminInput,
  AdminMenu,
  AdminModal,
  AdminPageHeader,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";

interface EditorialPicksManagerProps {
  initialPicks: Article[];
}

function SortablePickRow({
  article,
  index,
  total,
  disabled,
  onMove,
  onRemove,
  onPreview,
}: {
  article: Article;
  index: number;
  total: number;
  disabled: boolean;
  onMove: (fromIndex: number, toIndex: number) => void;
  onRemove: (article: Article) => void;
  onPreview: (article: Article) => void;
}) {
  const router = useRouter();
  const { t, locale } = useAdmin();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: article.id,
  });

  const title = article.title_hi || article.title_en || "Untitled";
  const imageUrl = getArticleImage(article);
  const isPublished = isArticleEligibleForEditorialPick(article);

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 40 : 1,
        opacity: isDragging ? 0.55 : 1,
      }}
      className="flex items-center gap-3 px-2 py-3 hover:bg-[var(--admin-surface-subtle)]/50 transition-colors"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        title={locale === "hi" ? "क्रम बदलने के लिए खींचें" : "Drag to reorder"}
        aria-label={locale === "hi" ? "क्रम बदलें" : "Reorder"}
        className="inline-flex h-8 w-8 shrink-0 cursor-grab active:cursor-grabbing items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)]"
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>

      <span className="w-6 shrink-0 text-center text-xs font-medium tabular-nums text-[var(--admin-text-muted)]">
        {index + 1}
      </span>

      <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-md bg-[var(--admin-surface-subtle)] border border-[var(--admin-border)]">
        <Image src={imageUrl} alt={title} fill onError={handleImageError} className="object-cover" />
      </div>

      <div className="min-w-0 flex-1">
        <Link
          href={`/admin/articles/${article.id}`}
          className="block truncate text-[13px] font-medium text-[var(--admin-text)] hover:text-[var(--admin-accent)]"
        >
          {title}
        </Link>
        <p className="mt-0.5 truncate text-xs text-[var(--admin-text-muted)]">
          {article.categories?.name_hi || article.category || (locale === "hi" ? "विविध" : "General")}
          {article.profiles?.name ? ` · ${article.profiles.name}` : ""}
          {" · "}
          <span className={isPublished ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>
            {isPublished ? (locale === "hi" ? "प्रकाशित" : "Published") : String(article.status || "—")}
          </span>
        </p>
      </div>

      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          disabled={disabled || index === 0}
          onClick={() => onMove(index, index - 1)}
          aria-label={locale === "hi" ? "ऊपर ले जाएँ" : "Move up"}
          title={locale === "hi" ? "ऊपर ले जाएँ" : "Move up"}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] disabled:opacity-30 disabled:pointer-events-none"
        >
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={disabled || index >= total - 1}
          onClick={() => onMove(index, index + 1)}
          aria-label={locale === "hi" ? "नीचे ले जाएँ" : "Move down"}
          title={locale === "hi" ? "नीचे ले जाएँ" : "Move down"}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] disabled:opacity-30 disabled:pointer-events-none"
        >
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <AdminMenu
        label={t("common.actions")}
        items={[
          {
            label: t("common.preview"),
            icon: Eye,
            onSelect: () => onPreview(article),
          },
          {
            label: t("common.edit"),
            icon: Edit2,
            onSelect: () => router.push(`/admin/articles/${article.id}`),
          },
          {
            label: locale === "hi" ? "चयन से हटाएँ" : "Remove pick",
            icon: Trash2,
            danger: true,
            dividerBefore: true,
            onSelect: () => onRemove(article),
          },
        ]}
      />
    </div>
  );
}

export default function EditorialPicksManager({ initialPicks }: EditorialPicksManagerProps) {
  const router = useRouter();
  const { t, locale } = useAdmin();
  const [isPending, startTransition] = useTransition();

  const [picks, setPicks] = useState<Article[]>(initialPicks);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [previewArticle, setPreviewArticle] = useState<Article | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Article | null>(null);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [allArticles, setAllArticles] = useState<Article[]>([]);
  const [addSearchQuery, setAddSearchQuery] = useState("");
  const [loadingAllArticles, setLoadingAllArticles] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);

  // Sync local state whenever server props refresh via router.refresh()
  useEffect(() => {
    setPicks(initialPicks);
  }, [initialPicks]);

  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor));

  const eligibleCount = picks.filter((p) => isArticleEligibleForEditorialPick(p)).length;
  const remainingSlots = Math.max(0, MAX_EDITORIAL_PICKS - eligibleCount);
  const isAtLimit = eligibleCount >= MAX_EDITORIAL_PICKS;

  const filteredPicks = picks.filter((art) => {
    const term = searchQuery.toLowerCase();
    if (!term) return true;
    const title = (art.title_hi || art.title_en || "").toLowerCase();
    const cat = (art.categories?.name_hi || art.category || "").toLowerCase();
    return title.includes(term) || cat.includes(term);
  });

  const persistOrder = (snapshot: Article[], reordered: Article[]) => {
    const normalized = reordered.map((item, idx) => ({
      ...item,
      editor_pick_order: idx,
    }));
    setPicks(normalized);

    startTransition(async () => {
      try {
        await updateEditorialPickOrders(
          normalized.map((item) => ({ id: item.id, editor_pick_order: item.editor_pick_order ?? 0 }))
        );
        toast.success(locale === "hi" ? "क्रम सहेजा गया" : "Order updated");
        router.refresh();
      } catch (err) {
        setPicks(snapshot);
        toast.error(err instanceof Error ? err.message : String(err));
      }
    });
  };

  const handleMove = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= picks.length || fromIndex === toIndex) return;
    persistOrder(picks, arrayMove(picks, fromIndex, toIndex));
  };

  const handleDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = picks.findIndex((item) => item.id === active.id);
    const newIndex = picks.findIndex((item) => item.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    persistOrder(picks, arrayMove(picks, oldIndex, newIndex));
  };

  const confirmRemove = () => {
    if (!removeTarget) return;
    const id = removeTarget.id;
    const snapshot = picks;
    setPicks(picks.filter((p) => p.id !== id));
    setRemoveTarget(null);

    startTransition(async () => {
      try {
        await toggleEditorialPick(id, false);
        toast.success(locale === "hi" ? "चयन से हटाया गया" : "Removed from Editorial Picks");
        router.refresh();
      } catch (err) {
        setPicks(snapshot);
        toast.error(err instanceof Error ? err.message : String(err));
      }
    });
  };

  const handleOpenAddModal = async () => {
    setIsAddModalOpen(true);
    setLoadingAllArticles(true);
    try {
      // Load all Published articles (up to 500) so no eligible article is hidden past index 100
      const res = await getArticles({ status: ArticleStatus.Published }, { limit: 500 });
      if (res.error) {
        toast.error(res.error);
      } else {
        setAllArticles((res.data || []).filter((a) => isArticleEligibleForEditorialPick(a)));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingAllArticles(false);
    }
  };

  const handleAddPick = (article: Article) => {
    if (!isArticleEligibleForEditorialPick(article)) {
      toast.error(EDITORIAL_PICK_UNPUBLISHED_MESSAGE_HI);
      return;
    }
    if (picks.some((p) => p.id === article.id)) {
      toast.error(EDITORIAL_PICK_DUPLICATE_MESSAGE_HI);
      return;
    }
    if (isAtLimit) {
      toast.error(EDITORIAL_PICK_LIMIT_MESSAGE_HI);
      return;
    }

    const nextOrder =
      picks.reduce((acc, p) => {
        const o = Number(p.editor_pick_order);
        return Number.isFinite(o) && o > acc ? Math.floor(o) : acc;
      }, -1) + 1;

    const snapshot = picks;
    setAddingId(article.id);
    setPicks([
      ...picks,
      {
        ...article,
        is_editor_pick: true,
        editor_pick_order: nextOrder,
      },
    ]);

    startTransition(async () => {
      try {
        await toggleEditorialPick(article.id, true, nextOrder);
        toast.success(locale === "hi" ? "संपादकीय चयन में जोड़ा गया" : "Added to Editorial Picks");
        router.refresh();
      } catch (err) {
        setPicks(snapshot);
        toast.error(err instanceof Error ? err.message : String(err));
      } finally {
        setAddingId(null);
      }
    });
  };

  const activeArticle = picks.find((p) => p.id === activeId);
  const filteredCandidates = allArticles.filter((art) => {
    if (!isArticleEligibleForEditorialPick(art)) return false;
    if (picks.some((p) => p.id === art.id)) return false;
    const term = addSearchQuery.toLowerCase().trim();
    if (!term) return true;
    const title = (art.title_hi || art.title_en || "").toLowerCase();
    const cat = (art.categories?.name_hi || art.category || "").toLowerCase();
    return title.includes(term) || cat.includes(term);
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={`संपादकीय चयन — ${eligibleCount}/${MAX_EDITORIAL_PICKS}`}
        subtitle={
          locale === "hi"
            ? `होमपेज पर प्रमुख रूप से दिखने वाले प्रकाशित लेखों का क्रम व्यवस्थित करें (${remainingSlots > 0 ? `${remainingSlots} और जोड़ सकते हैं` : "सीमा पूर्ण"})।`
            : `Curate and reorder published stories for the homepage Editorial Picks grid (${remainingSlots} remaining).`
        }
        actions={
          <AdminButton variant="primary" onClick={handleOpenAddModal} disabled={isPending}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {locale === "hi" ? "लेख जोड़ें" : "Add Pick"}
          </AdminButton>
        }
      />

      <AdminWorkspaceNav tabs={EDITORIAL_WORKSPACE_TABS} />

      {isAtLimit && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{EDITORIAL_PICK_LIMIT_MESSAGE_HI}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
          <AdminInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={locale === "hi" ? "चयनित लेख खोजें..." : "Search picks..."}
            className="pl-9"
          />
        </div>
        <span className="text-xs text-[var(--admin-text-muted)] tabular-nums">
          {isPending
            ? locale === "hi"
              ? "सहेजा जा रहा है..."
              : "Saving..."
            : `${eligibleCount} / ${MAX_EDITORIAL_PICKS} ${locale === "hi" ? "चयनित · खींचकर या तीर से क्रम बदलें" : "selected · drag or use arrows"}`}
        </span>
      </div>

      {filteredPicks.length === 0 ? (
        <AdminEmptyState
          icon={Award}
          title={locale === "hi" ? "कोई संपादकीय चयन नहीं मिला" : "No editorial picks yet"}
          description={
            searchQuery
              ? locale === "hi"
                ? "खोज से मेल खाता कोई लेख नहीं मिला।"
                : "No picks match your search."
              : locale === "hi"
                ? "होमपेज के लिए प्रमुख लेख चुनने हेतु 'लेख जोड़ें' पर क्लिक करें।"
                : "Select stories to highlight on the public homepage."
          }
          action={
            <AdminButton variant="primary" onClick={handleOpenAddModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {locale === "hi" ? "पहला लेख जोड़ें" : "Add first pick"}
            </AdminButton>
          }
        />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={filteredPicks.map((p) => p.id)} strategy={verticalListSortingStrategy}>
            <div className="divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)]">
              {filteredPicks.map((article, index) => (
                <SortablePickRow
                  key={article.id}
                  article={article}
                  index={index}
                  total={picks.length}
                  disabled={isPending || Boolean(searchQuery)}
                  onMove={handleMove}
                  onRemove={setRemoveTarget}
                  onPreview={setPreviewArticle}
                />
              ))}
            </div>
          </SortableContext>

          <DragOverlay>
            {activeArticle ? (
              <div className="flex items-center gap-3 rounded-xl border border-[var(--admin-accent)] bg-[var(--admin-surface)] px-3 py-2.5 shadow-lg">
                <GripVertical className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
                <span className="text-[13px] font-medium text-[var(--admin-text)] truncate">
                  {activeArticle.title_hi || activeArticle.title_en}
                </span>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* Preview Modal */}
      <AdminModal
        open={Boolean(previewArticle)}
        title={previewArticle?.title_hi || previewArticle?.title_en || t("common.preview")}
        onClose={() => setPreviewArticle(null)}
        maxWidth="max-w-2xl"
      >
        {previewArticle && (
          <div className="space-y-4">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-[var(--admin-surface-subtle)]">
              <Image
                src={getArticleImage(previewArticle)}
                alt={previewArticle.title_hi || ""}
                fill
                onError={handleImageError}
                className="object-cover"
              />
            </div>
            {previewArticle.summary_hi && (
              <p className="border-l-2 border-[var(--admin-accent)] pl-3 font-serif text-sm text-[var(--admin-text-muted)]">
                {previewArticle.summary_hi}
              </p>
            )}
            <div className="max-h-72 overflow-y-auto text-sm text-[var(--admin-text)] leading-relaxed">
              {previewArticle.content ? (
                <ContentRenderer content={previewArticle.content} />
              ) : (
                <p className="text-xs text-[var(--admin-text-muted)]">—</p>
              )}
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[var(--admin-border)]">
              {previewArticle.slug ? (
                <Link
                  href={`/articles/${encodeURIComponent(previewArticle.slug)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--admin-accent)] hover:underline"
                >
                  {t("shell.viewSite")}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Link>
              ) : (
                <span />
              )}
              <AdminButton variant="secondary" size="sm" onClick={() => setPreviewArticle(null)}>
                {t("common.close")}
              </AdminButton>
            </div>
          </div>
        )}
      </AdminModal>

      {/* Add Pick Modal */}
      <AdminModal
        open={isAddModalOpen}
        title={locale === "hi" ? `संपादकीय चयन में लेख जोड़ें (${eligibleCount}/${MAX_EDITORIAL_PICKS})` : `Add to Editorial Picks (${eligibleCount}/${MAX_EDITORIAL_PICKS})`}
        onClose={() => setIsAddModalOpen(false)}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          {isAtLimit && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-3 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{EDITORIAL_PICK_LIMIT_MESSAGE_HI}</span>
            </div>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
            <AdminInput
              value={addSearchQuery}
              onChange={(e) => setAddSearchQuery(e.target.value)}
              placeholder={locale === "hi" ? "प्रकाशित लेख खोजें..." : "Search published stories..."}
              className="pl-9"
            />
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[var(--admin-border)]">
            {loadingAllArticles ? (
              <p className="py-8 text-center text-xs text-[var(--admin-text-muted)]">{t("common.loading")}</p>
            ) : filteredCandidates.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--admin-text-muted)]">{t("common.emptyDefault")}</p>
            ) : (
              filteredCandidates.map((art) => (
                <div key={art.id} className="flex items-center gap-3 py-2.5">
                  <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded-md bg-[var(--admin-surface-subtle)]">
                    <Image
                      src={getArticleImage(art)}
                      alt={art.title_hi || ""}
                      fill
                      onError={handleImageError}
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-[var(--admin-text)]">
                      {art.title_hi || art.title_en}
                    </p>
                    <p className="text-xs text-[var(--admin-text-muted)] truncate">
                      {art.categories?.name_hi || art.category || "—"} ·{" "}
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {locale === "hi" ? "प्रकाशित" : "Published"}
                      </span>
                    </p>
                  </div>
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    disabled={isPending && addingId === art.id}
                    onClick={() => handleAddPick(art)}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {addingId === art.id
                      ? locale === "hi"
                        ? "जोड़ रहे..."
                        : "Adding..."
                      : locale === "hi"
                        ? "जोड़ें"
                        : "Add"}
                  </AdminButton>
                </div>
              ))
            )}
          </div>
        </div>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(removeTarget)}
        title={locale === "hi" ? "चयन से हटाएँ?" : "Remove from Editorial Picks?"}
        description={
          locale === "hi"
            ? `"${removeTarget?.title_hi || removeTarget?.title_en || ""}" होमपेज संपादकीय चयन से हट जाएगा।`
            : `"${removeTarget?.title_hi || removeTarget?.title_en || ""}" will be removed from the homepage picks strip.`
        }
        confirmLabel={locale === "hi" ? "हटाएँ" : "Remove"}
        danger
        onConfirm={confirmRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
