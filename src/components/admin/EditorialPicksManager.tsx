"use client";

import React, { useState, useTransition } from "react";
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
import type { Article } from "@/types/content";
import {
  toggleEditorialPick,
  updateEditorialPickOrders,
  getArticles,
} from "@/lib/actions/articleActions";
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
import { formatAdminDate } from "@/lib/admin/i18n";

interface EditorialPicksManagerProps {
  initialPicks: Article[];
}

function SortablePickRow({
  article,
  index,
  onRemove,
  onPreview,
}: {
  article: Article;
  index: number;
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
          {article.editor_pick_at ? ` · ${formatAdminDate(article.editor_pick_at, locale)}` : ""}
        </p>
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
  const [, startTransition] = useTransition();

  const [picks, setPicks] = useState<Article[]>(initialPicks);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [previewArticle, setPreviewArticle] = useState<Article | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Article | null>(null);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [allArticles, setAllArticles] = useState<Article[]>([]);
  const [addSearchQuery, setAddSearchQuery] = useState("");
  const [loadingAllArticles, setLoadingAllArticles] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor));

  const filteredPicks = picks.filter((art) => {
    const term = searchQuery.toLowerCase();
    if (!term) return true;
    const title = (art.title_hi || art.title_en || "").toLowerCase();
    const cat = (art.categories?.name_hi || art.category || "").toLowerCase();
    return title.includes(term) || cat.includes(term);
  });

  const handleDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = picks.findIndex((item) => item.id === active.id);
    const newIndex = picks.findIndex((item) => item.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const snapshot = picks;
    const reordered = arrayMove(picks, oldIndex, newIndex).map((item, idx) => ({
      ...item,
      editor_pick_order: idx,
    }));
    setPicks(reordered);

    startTransition(async () => {
      try {
        await updateEditorialPickOrders(
          reordered.map((item) => ({ id: item.id, editor_pick_order: item.editor_pick_order ?? 0 }))
        );
        toast.success(locale === "hi" ? "क्रम सहेजा गया" : "Order updated");
        router.refresh();
      } catch (err) {
        setPicks(snapshot);
        toast.error(err instanceof Error ? err.message : String(err));
      }
    });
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
    if (allArticles.length === 0) {
      setLoadingAllArticles(true);
      try {
        const res = await getArticles({}, { limit: 100 });
        setAllArticles(res.data || []);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      } finally {
        setLoadingAllArticles(false);
      }
    }
  };

  const handleAddPick = (article: Article) => {
    if (picks.some((p) => p.id === article.id)) return;
    const nextOrder = picks.length;
    const snapshot = picks;
    setPicks([
      ...picks,
      {
        ...article,
        is_editor_pick: true,
        editor_pick_order: nextOrder,
        editor_pick_at: new Date().toISOString(),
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
      }
    });
  };

  const activeArticle = picks.find((p) => p.id === activeId);
  const filteredCandidates = allArticles.filter((art) => {
    if (picks.some((p) => p.id === art.id)) return false;
    const term = addSearchQuery.toLowerCase();
    return (art.title_hi || art.title_en || "").toLowerCase().includes(term);
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.editorialPicks")}
        subtitle={
          locale === "hi"
            ? "होमपेज पर प्रमुख रूप से दिखने वाले चुनिंदा लेखों का क्रम व्यवस्थित करें (अधिकतम 8)।"
            : "Curate and reorder featured stories displayed in the homepage Editorial Picks strip (up to 8)."
        }
        actions={
          <AdminButton variant="primary" onClick={handleOpenAddModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {locale === "hi" ? "लेख जोड़ें" : "Add Pick"}
          </AdminButton>
        }
      />

      <AdminWorkspaceNav tabs={EDITORIAL_WORKSPACE_TABS} />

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
          {picks.length} / 8 {locale === "hi" ? "चयनित · खींचकर क्रम बदलें" : "selected · drag to reorder"}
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
        title={locale === "hi" ? "संपादकीय चयन में लेख जोड़ें" : "Add to Editorial Picks"}
        onClose={() => setIsAddModalOpen(false)}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
            <AdminInput
              value={addSearchQuery}
              onChange={(e) => setAddSearchQuery(e.target.value)}
              placeholder={locale === "hi" ? "लेख खोजें..." : "Search published stories..."}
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
                      {art.categories?.name_hi || art.category || "—"}
                    </p>
                  </div>
                  <AdminButton size="sm" variant="secondary" onClick={() => handleAddPick(art)}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {locale === "hi" ? "जोड़ें" : "Add"}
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
