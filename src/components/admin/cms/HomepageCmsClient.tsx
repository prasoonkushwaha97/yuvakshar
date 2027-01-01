"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FolderTree,
  GripVertical,
  LayoutTemplate,
  Loader2,
  Megaphone,
  Monitor,
  Pencil,
  Plus,
  RotateCcw,
  Smartphone,
  Tablet,
  Trash2,
  Users,
} from "lucide-react";
import {
  deleteHomepageSection,
  reorderHomepageSections,
  saveHomepageSection,
  toggleHomepageSectionActive,
  type HomepageLayoutRecord,
  type HomepageSectionRecord,
} from "@/lib/actions/cmsWebsiteActions";
import {
  HOMEPAGE_SECTION_REGISTRY,
  getSectionDefinition,
  isSingletonSectionBlocked,
  reorderListByIds,
} from "@/lib/cms/homepageRegistry";
import { DEFAULT_ARTICLE_COUNT, MAX_ARTICLE_COUNT } from "@/lib/cms/homepagePlan";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { WEBSITE_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminBadge,
  AdminButton,
  AdminDisclosure,
  AdminEmptyState,
  AdminInput,
  AdminPageHeader,
  AdminSelect,
  AdminSlideOver,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";
import { formatAdminDateTime } from "@/lib/admin/i18n";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type PreviewDevice = "desktop" | "tablet" | "mobile";

function SectionPreviewWireframe({ type, compact = false }: { type: string; compact?: boolean }) {
  if (type === "hero") {
    return (
      <div className={cn("grid gap-2 pt-2", compact ? "grid-cols-1" : "grid-cols-3")}>
        <div className={cn("rounded-md bg-[var(--admin-surface-subtle)]", compact ? "h-16" : "col-span-2 h-16")} />
        {!compact && (
          <div className="space-y-1.5">
            <div className="h-3.5 w-4/5 rounded bg-[var(--admin-surface-subtle)]" />
            <div className="h-2.5 w-full rounded bg-[var(--admin-surface-subtle)]/75" />
            <div className="h-2.5 w-2/3 rounded bg-[var(--admin-surface-subtle)]/75" />
          </div>
        )}
      </div>
    );
  }
  if (type === "magazine_spotlight") {
    return (
      <div className="flex items-center gap-3 pt-2">
        <div className="h-12 w-9 rounded bg-[var(--admin-surface-subtle)] shrink-0" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3 w-1/3 rounded bg-[var(--admin-surface-subtle)]" />
          <div className="h-2 w-2/3 rounded bg-[var(--admin-surface-subtle)]/75" />
        </div>
      </div>
    );
  }
  if (type === "category_strip") {
    return (
      <div className="flex gap-1.5 pt-2 overflow-hidden">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-5 w-14 rounded-full bg-[var(--admin-surface-subtle)] shrink-0" />
        ))}
      </div>
    );
  }
  return (
    <div className={cn("grid gap-2 pt-2", compact ? "grid-cols-1" : "grid-cols-3")}>
      {(compact ? [1] : [1, 2, 3]).map((i) => (
        <div key={i} className="space-y-1">
          <div className="h-8 rounded-md bg-[var(--admin-surface-subtle)]" />
          <div className="h-2 w-3/4 rounded bg-[var(--admin-surface-subtle)]/80" />
        </div>
      ))}
    </div>
  );
}

function SortableSectionRow({
  section,
  index,
  total,
  locale,
  onMove,
  onToggle,
  onEdit,
  onRequestDelete,
}: {
  section: HomepageSectionRecord;
  index: number;
  total: number;
  locale: "hi" | "en";
  onMove: (index: number, delta: -1 | 1) => void;
  onToggle: (s: HomepageSectionRecord) => void;
  onEdit: (s: HomepageSectionRecord) => void;
  onRequestDelete: (s: HomepageSectionRecord) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  });
  const def = getSectionDefinition(section.section_type);
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group flex items-start gap-2.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3 transition-shadow",
        isDragging && "shadow-lg border-[var(--admin-accent)]/60",
        !section.is_active && "opacity-60"
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={locale === "hi" ? "खींचकर क्रम बदलें" : "Drag to reorder"}
        className="mt-0.5 flex h-7 w-6 shrink-0 items-center justify-center rounded text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-grab active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-[var(--admin-surface-subtle)] px-1 text-[10px] font-bold text-[var(--admin-text-muted)] tabular-nums">
            {index + 1}
          </span>
          <span className="font-serif text-sm font-semibold text-[var(--admin-text)] truncate">
            {section.title || (def ? (locale === "hi" ? def.labelHi : def.labelEn) : section.section_type)}
          </span>
          <AdminBadge
            status={section.is_active ? "Published" : "Archived"}
            dot
            label={
              section.is_active
                ? locale === "hi"
                  ? "दृश्यमान"
                  : "Visible"
                : locale === "hi"
                ? "छुपा"
                : "Hidden"
            }
          />
        </div>
        <p className="mt-0.5 text-[11px] text-[var(--admin-text-muted)] truncate">
          {section.subtitle || (def ? (locale === "hi" ? def.descriptionHi : def.descriptionEn) : section.section_type)}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            aria-label={locale === "hi" ? "ऊपर ले जाएं" : "Move up"}
            onClick={() => onMove(index, -1)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] disabled:opacity-30 cursor-pointer"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            aria-label={locale === "hi" ? "नीचे ले जाएं" : "Move down"}
            onClick={() => onMove(index, 1)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] disabled:opacity-30 cursor-pointer"
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={
              section.is_active
                ? locale === "hi"
                  ? "अनुभाग छुपाएँ"
                  : "Hide section"
                : locale === "hi"
                ? "अनुभाग दिखाएँ"
                : "Show section"
            }
            onClick={() => onToggle(section)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
          >
            {section.is_active ? (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            aria-label={locale === "hi" ? "संपादित करें" : "Edit"}
            onClick={() => onEdit(section)}
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[var(--admin-accent)] hover:bg-[var(--admin-accent-soft)] cursor-pointer"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            <span>{locale === "hi" ? "संपादित" : "Edit"}</span>
          </button>
          {!def?.protected && (
            <button
              type="button"
              aria-label={locale === "hi" ? "अनुभाग हटाएँ" : "Remove section"}
              onClick={() => onRequestDelete(section)}
              className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const SOURCE_SECTION_TYPES = ["latest_articles", "featured_grid", "category_strip"];

export default function HomepageCmsClient({
  initialSections,
  layouts,
  categories,
}: {
  initialSections: HomepageSectionRecord[];
  layouts: HomepageLayoutRecord[];
  categories: { id: string; name: string }[];
}) {
  const { t, locale } = useAdmin();
  const prefersReducedMotion = useReducedMotion();
  const [savedSections, setSavedSections] = useState(initialSections);
  const [sections, setSections] = useState(initialSections);
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("desktop");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<HomepageSectionRecord>>({});
  const [deleteTarget, setDeleteTarget] = useState<HomepageSectionRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const hasUnsavedOrder = useMemo(() => {
    if (sections.length !== savedSections.length) return false;
    return sections.some((s, i) => s.id !== savedSections[i]?.id);
  }, [sections, savedSections]);

  const existingTypes = useMemo(() => sections.map((s) => s.section_type), [sections]);
  const visibleSections = useMemo(() => sections.filter((s) => s.is_active), [sections]);

  const openNew = () => {
    const firstAllowed =
      HOMEPAGE_SECTION_REGISTRY.find(
        (d) => !isSingletonSectionBlocked(d.type, existingTypes, null)
      )?.type || "latest_articles";
    setEditing({
      section_type: firstAllowed,
      title: "",
      subtitle: "",
      sort_order: sections.length + 1,
      is_active: true,
    });
    setDrawerOpen(true);
  };

  const openEdit = (s: HomepageSectionRecord) => {
    setEditing({ ...s });
    setDrawerOpen(true);
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    const secType = editing.section_type || "latest_articles";
    const editingOriginal = editing.id
      ? sections.find((x) => x.id === editing.id)?.section_type
      : null;
    if (isSingletonSectionBlocked(secType, existingTypes, editingOriginal)) {
      toast.error(
        locale === "hi"
          ? "यह अनुभाग होमपेज पर पहले से मौजूद है।"
          : "This singleton section already exists on the homepage."
      );
      return;
    }

    setBusy(true);
    try {
      const res = await saveHomepageSection({
        id: editing.id,
        section_type: secType,
        title: editing.title || "",
        subtitle: editing.subtitle || "",
        sort_order: editing.sort_order ?? sections.length + 1,
        is_active: Boolean(editing.is_active),
        category_id: editing.category_id ?? null,
        article_count: editing.article_count,
      });
      if (!res.success || !res.section) {
        toast.error(res.error || "Save failed");
        return;
      }
      toast.success(t("common.saved"));
      setDrawerOpen(false);
      const saved = res.section;
      const updater = (prev: HomepageSectionRecord[]) =>
        editing.id ? prev.map((x) => (x.id === editing.id ? saved : x)) : [...prev, saved];
      setSections(updater);
      setSavedSections(updater);
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (s: HomepageSectionRecord) => {
    const next = !s.is_active;
    const apply = (list: HomepageSectionRecord[]) =>
      list.map((x) => (x.id === s.id ? { ...x, is_active: next } : x));
    setSections(apply);
    const res = await toggleHomepageSectionActive(s.id, next);
    if (!res.success) {
      const revert = (list: HomepageSectionRecord[]) =>
        list.map((x) => (x.id === s.id ? { ...x, is_active: !next } : x));
      setSections(revert);
      toast.error(res.error || "Update failed");
      return;
    }
    setSavedSections(apply);
    toast.success(t("common.saved"));
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => reorderListByIds(prev, prev[index].id, prev[target].id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setSections((prev) => reorderListByIds(prev, String(active.id), String(over.id)));
  };

  const handleSaveOrder = async () => {
    setSavingOrder(true);
    try {
      const res = await reorderHomepageSections(sections.map((s) => s.id));
      if (!res.success) {
        toast.error(res.error || "Reorder failed");
        return;
      }
      setSavedSections(sections);
      toast.success(locale === "hi" ? "नया क्रम सहेजा गया।" : "Section order saved.");
    } finally {
      setSavingOrder(false);
    }
  };

  const handleUndoOrder = () => {
    setSections(savedSections);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteHomepageSection(deleteTarget.id);
      if (!res.success) {
        toast.error(res.error || "Delete failed");
        return;
      }
      const next = (list: HomepageSectionRecord[]) => list.filter((x) => x.id !== deleteTarget.id);
      setSections(next);
      setSavedSections(next);
      setDeleteTarget(null);
      toast.success(locale === "hi" ? "अनुभाग हटाया गया।" : "Section removed.");
    } finally {
      setDeleting(false);
    }
  };

  const editingDef = editing.section_type ? getSectionDefinition(editing.section_type) : undefined;
  const previewMaxWidth =
    previewDevice === "mobile"
      ? "max-w-[360px]"
      : previewDevice === "tablet"
      ? "max-w-[640px]"
      : "max-w-full";

  return (
    <div className="space-y-5 pb-10">
      <AdminPageHeader
        title={t("nav.website")}
        subtitle={
          locale === "hi"
            ? "होमपेज अनुभाग, नेविगेशन, बैनर और SEO को एक ही स्पष्ट स्थान से प्रबंधित करें।"
            : "Manage homepage structure, navigation, website content, and SEO in one place."
        }
        actions={
          <AdminButton variant="primary" onClick={openNew}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {locale === "hi" ? "नया अनुभाग" : "Add Section"}
          </AdminButton>
        }
      />

      <AdminWorkspaceNav tabs={WEBSITE_WORKSPACE_TABS} />

      {/* Unsaved order sticky feedback bar */}
      <AnimatePresence>
        {hasUnsavedOrder && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/90 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200"
          >
            <span className="font-medium">
              {locale === "hi"
                ? "अनुभाग क्रम में असहेजित परिवर्तन हैं।"
                : "You have unsaved section order changes."}
            </span>
            <div className="flex items-center gap-2">
              <AdminButton variant="secondary" size="sm" onClick={handleUndoOrder} disabled={savingOrder}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {locale === "hi" ? "पूर्ववत करें" : "Undo"}
              </AdminButton>
              <AdminButton variant="primary" size="sm" onClick={handleSaveOrder} disabled={savingOrder}>
                {savingOrder ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {locale === "hi" ? "क्रम सहेजें" : "Save Order"}
              </AdminButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Two-panel Visual Homepage Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Panel: Reorderable Section List */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[var(--admin-text-muted)]">
            <span className="font-semibold uppercase tracking-wider">
              {locale === "hi" ? "होमपेज अनुभाग" : "Sections"} ({sections.length})
            </span>
            <span className="text-[11px]">
              {locale === "hi" ? "खींचकर या तीर से क्रम बदलें" : "Drag or use arrows"}
            </span>
          </div>

          {sections.length === 0 ? (
            <AdminEmptyState
              icon={LayoutTemplate}
              title={locale === "hi" ? "डिफ़ॉल्ट होमपेज सक्रिय है" : "Default homepage layout is live"}
              description={
                locale === "hi"
                  ? "अनुभाग क्रम और शीर्षक बदलने के लिए 'नया अनुभाग' पर क्लिक करें।"
                  : "Click Add Section to customize block ordering and headings."
              }
              action={
                <AdminButton variant="secondary" size="sm" onClick={openNew}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {locale === "hi" ? "नया अनुभाग" : "Add Section"}
                </AdminButton>
              }
            />
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2">
                  {sections.map((s, idx) => (
                    <SortableSectionRow
                      key={s.id}
                      section={s}
                      index={idx}
                      total={sections.length}
                      locale={locale}
                      onMove={handleMove}
                      onToggle={handleToggle}
                      onEdit={openEdit}
                      onRequestDelete={setDeleteTarget}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}

          {/* Contextual Links to Authoritative Separate Modules (Zero Duplication) */}
          <div className="pt-2 border-t border-[var(--admin-border)] flex flex-wrap gap-2">
            <Link
              href="/admin/cms/ads"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--admin-text-muted)] hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] transition-colors"
            >
              <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === "hi" ? "विज्ञापन प्रबंधन →" : "Ads CMS →"}</span>
            </Link>
            <Link
              href="/admin/cms/partners"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--admin-text-muted)] hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] transition-colors"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === "hi" ? "सहयोगी संस्थाएँ →" : "Partners →"}</span>
            </Link>
            <Link
              href="/admin/categories"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--admin-text-muted)] hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent)] transition-colors"
            >
              <FolderTree className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === "hi" ? "श्रेणियाँ →" : "Categories →"}</span>
            </Link>
          </div>
        </div>

        {/* Right Panel: Responsive Structural Preview */}
        <div className="lg:col-span-7 space-y-3 lg:sticky lg:top-20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5">
              {(
                [
                  { id: "desktop", icon: Monitor, label: locale === "hi" ? "डेस्कटॉप" : "Desktop" },
                  { id: "tablet", icon: Tablet, label: locale === "hi" ? "टैबलेट" : "Tablet" },
                  { id: "mobile", icon: Smartphone, label: locale === "hi" ? "मोबाइल" : "Mobile" },
                ] as const
              ).map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreviewDevice(id)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                    previewDevice === id
                      ? "bg-[var(--admin-accent)] text-white"
                      : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>

            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--admin-accent)] hover:underline"
            >
              <span>{t("shell.viewSite")}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>

          <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/40 p-3 sm:p-4 flex justify-center">
            <motion.div
              layout={!prefersReducedMotion}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
              className={cn(
                "w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-hidden transition-all",
                previewMaxWidth
              )}
            >
              <div className="flex items-center justify-between border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/60 px-3.5 py-2 text-[11px] text-[var(--admin-text-muted)]">
                <span className="font-medium text-[var(--admin-text)]">www.yuvakshar.tech</span>
                <span>{locale === "hi" ? "संरचना पूर्वावलोकन" : "Structural Preview"}</span>
              </div>

              {visibleSections.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--admin-text-muted)]">
                  {locale === "hi"
                    ? "कोई दृश्यमान अनुभाग नहीं — लाइव होमपेज डिफ़ॉल्ट क्रम दिखाएगा।"
                    : "No visible sections — live homepage uses default editorial layout."}
                </div>
              ) : (
                <div className="divide-y divide-[var(--admin-border)]">
                  {visibleSections.map((s) => {
                    const def = getSectionDefinition(s.section_type);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => openEdit(s)}
                        className="w-full text-left p-3.5 hover:bg-[var(--admin-surface-subtle)]/40 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-serif text-sm font-semibold text-[var(--admin-text)] truncate">
                            {s.title || (def ? (locale === "hi" ? def.labelHi : def.labelEn) : s.section_type)}
                          </span>
                          <span className="text-[10px] text-[var(--admin-text-muted)] shrink-0">
                            {def ? (locale === "hi" ? def.labelHi : def.labelEn) : s.section_type}
                          </span>
                        </div>
                        <SectionPreviewWireframe
                          type={s.section_type}
                          compact={previewDevice === "mobile"}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="border-t border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/40 px-3.5 py-2 text-center text-[10px] text-[var(--admin-text-muted)]">
                {locale === "hi" ? "फ़ुटर एवं नेविगेशन लिंक" : "Footer & navigation links"}
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Collapsed Layout History (progressive disclosure) */}
      {layouts.length > 0 && (
        <AdminDisclosure
          title={locale === "hi" ? "लेआउट संस्करण इतिहास" : "Layout version history"}
          summary={`${layouts.length} ${locale === "hi" ? "सहेजे गए संस्करण" : "saved versions"}`}
        >
          <div className="divide-y divide-[var(--admin-border)]">
            {layouts.map((l) => (
              <div key={l.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div>
                  <span className="font-medium text-[var(--admin-text)]">{l.name}</span>
                  <span className="ml-2 text-[var(--admin-text-muted)]">v{l.version}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[var(--admin-text-muted)] tabular-nums">
                    {formatAdminDateTime(l.created_at, locale)}
                  </span>
                  <AdminBadge status={l.is_published ? "Published" : "Draft"} dot />
                </div>
              </div>
            ))}
          </div>
        </AdminDisclosure>
      )}

      {/* Unified Section Editor Drawer */}
      <AdminSlideOver
        open={drawerOpen}
        title={
          editing.id
            ? locale === "hi"
              ? "अनुभाग संपादित करें"
              : "Edit section"
            : locale === "hi"
            ? "नया अनुभाग जोड़ें"
            : "Add section"
        }
        description={
          editingDef ? (locale === "hi" ? editingDef.descriptionHi : editingDef.descriptionEn) : undefined
        }
        onClose={() => setDrawerOpen(false)}
        footer={
          <div className="flex items-center justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setDrawerOpen(false)}>
              {t("common.cancel")}
            </AdminButton>
            <AdminButton variant="primary" type="submit" form="homepage-section-form" disabled={busy}>
              {busy ? t("common.saving") : t("common.save")}
            </AdminButton>
          </div>
        }
      >
        <form id="homepage-section-form" onSubmit={handleSaveSection} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "अनुभाग का प्रकार" : "Section type"}
            </label>
            <AdminSelect
              className="w-full"
              value={editing.section_type || "latest_articles"}
              onChange={(e) => setEditing((prev) => ({ ...prev, section_type: e.target.value }))}
            >
              {HOMEPAGE_SECTION_REGISTRY.map((def) => {
                const blocked = isSingletonSectionBlocked(
                  def.type,
                  existingTypes,
                  editing.id ? sections.find((x) => x.id === editing.id)?.section_type : null
                );
                return (
                  <option key={def.type} value={def.type} disabled={blocked}>
                    {locale === "hi" ? def.labelHi : def.labelEn}
                    {blocked ? (locale === "hi" ? " (पहले से मौजूद)" : " (already added)") : ""}
                  </option>
                );
              })}
            </AdminSelect>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "शीर्षक" : "Title"}
            </label>
            <AdminInput
              required
              value={editing.title || ""}
              onChange={(e) => setEditing((prev) => ({ ...prev, title: e.target.value }))}
              placeholder={locale === "hi" ? "उदाहरण: संपादकीय चयन" : "e.g. Editorial Picks"}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "उपशीर्षक (वैकल्पिक)" : "Subtitle (optional)"}
            </label>
            <AdminInput
              value={editing.subtitle || ""}
              onChange={(e) => setEditing((prev) => ({ ...prev, subtitle: e.target.value }))}
              placeholder={locale === "hi" ? "संक्षिप्त विवरण" : "Short description"}
            />
          </div>

          {SOURCE_SECTION_TYPES.includes(editing.section_type || "latest_articles") && (
            <>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                  {locale === "hi" ? "सामग्री स्रोत (श्रेणी)" : "Content source (category)"}
                </label>
                <AdminSelect
                  className="w-full"
                  value={editing.category_id || ""}
                  onChange={(e) => setEditing((prev) => ({ ...prev, category_id: e.target.value || null }))}
                >
                  <option value="">{locale === "hi" ? "कोई श्रेणी नहीं" : "No category"}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </AdminSelect>
                {editing.section_type === "category_strip" && !editing.category_id && (
                  <p className="text-xs text-[var(--admin-text-muted)]">
                    {locale === "hi"
                      ? "श्रेणी चुने बिना यह खंड होमपेज पर नहीं दिखेगा।"
                      : "This section stays hidden until a category is chosen."}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                  {locale === "hi" ? "लेखों की संख्या" : "Number of articles"}
                </label>
                <AdminInput
                  type="number"
                  min={1}
                  max={MAX_ARTICLE_COUNT}
                  value={editing.article_count ?? DEFAULT_ARTICLE_COUNT}
                  onChange={(e) => setEditing((prev) => ({ ...prev, article_count: Number(e.target.value) }))}
                />
              </div>
            </>
          )}

          <label className="flex items-center gap-2 text-xs text-[var(--admin-text)] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(editing.is_active)}
              onChange={(e) => setEditing((prev) => ({ ...prev, is_active: e.target.checked }))}
              className="rounded accent-[#c2410c]"
            />
            {locale === "hi" ? "सार्वजनिक होमपेज पर दिखाएँ" : "Visible on public homepage"}
          </label>

          {editingDef?.manageHref && (
            <div className="pt-3 border-t border-[var(--admin-border)]">
              <Link
                href={editingDef.manageHref}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--admin-accent)] hover:underline"
              >
                <span>
                  {locale === "hi"
                    ? editingDef.manageLabelHi || "संबंधित सामग्री प्रबंधित करें"
                    : editingDef.manageLabelEn || "Manage content"}
                </span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          )}
        </form>
      </AdminSlideOver>

      {/* Safe Section Removal Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="alertdialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
              onClick={() => !deleting && setDeleteTarget(null)}
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            />
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              className="relative z-10 w-full max-w-sm rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 shadow-2xl space-y-4"
            >
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[var(--admin-text)]">
                  {locale === "hi" ? "अनुभाग हटाएँ?" : "Remove section?"}
                </h3>
                <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
                  {locale === "hi"
                    ? `"${deleteTarget.title}" केवल होमपेज से हटेगा। लेख, प्रकाशन या श्रेणियाँ सुरक्षित रहेंगी।`
                    : `"${deleteTarget.title}" will be removed from the homepage only. Underlying content stays safe.`}
                </p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <AdminButton variant="secondary" size="sm" disabled={deleting} onClick={() => setDeleteTarget(null)}>
                  {t("common.cancel")}
                </AdminButton>
                <AdminButton variant="primary" size="sm" disabled={deleting} onClick={handleConfirmDelete}>
                  {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  <span>{locale === "hi" ? "हटाएँ" : "Remove"}</span>
                </AdminButton>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
