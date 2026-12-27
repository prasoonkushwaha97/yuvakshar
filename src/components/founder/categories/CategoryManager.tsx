"use client";

import React, { useMemo, useState } from "react";
import {
  CornerDownRight,
  Edit2,
  FolderTree,
  Merge,
  Plus,
  Power,
  Search,
  Trash2,
} from "lucide-react";
import {
  createCategory,
  deleteCategory,
  getCategories,
  mergeCategories,
  toggleCategoryStatus,
  updateCategory,
} from "@/lib/actions/categoryActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { WEBSITE_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminBadge,
  AdminButton,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminInput,
  AdminMenu,
  AdminModal,
  AdminPageHeader,
  AdminSelect,
  AdminTextarea,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";
import { formatAdminNumber } from "@/lib/admin/i18n";
import { toast } from "sonner";
import type { Category } from "@/types/content";

export default function CategoryManager({ initialCategories }: { initialCategories: Category[] }) {
  const { t, locale } = useAdmin();
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [selected, setSelected] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [mergeTargetId, setMergeTargetId] = useState("");

  const [formData, setFormData] = useState({
    name_hi: "",
    name_en: "",
    slug: "",
    description_hi: "",
    description_en: "",
    color: "#C2410C",
    is_active: true,
    parent_id: "",
    sort_order: 0,
  });

  const refresh = async () => {
    const fresh = await getCategories();
    setCategories(fresh || []);
  };

  const openCreate = () => {
    setSelected(null);
    setFormData({
      name_hi: "",
      name_en: "",
      slug: "",
      description_hi: "",
      description_en: "",
      color: "#C2410C",
      is_active: true,
      parent_id: "",
      sort_order: categories.length,
    });
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setSelected(cat);
    setFormData({
      name_hi: cat.name_hi,
      name_en: cat.name_en || "",
      slug: cat.slug,
      description_hi: cat.description_hi || "",
      description_en: cat.description_en || "",
      color: cat.color || "#C2410C",
      is_active: cat.is_active,
      parent_id: cat.parent_id || "",
      sort_order: cat.sort_order || 0,
    });
    setModalOpen(true);
  };

  const openMerge = (cat: Category) => {
    setSelected(cat);
    setMergeTargetId("");
    setMergeOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = { ...formData, parent_id: formData.parent_id || null };
      if (selected) {
        await updateCategory(selected.id, payload);
        toast.success(t("common.saved"));
      } else {
        await createCategory(payload);
        toast.success(locale === "hi" ? "श्रेणी बनाई गई।" : "Category created.");
      }
      setModalOpen(false);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggle = async (cat: Category) => {
    try {
      await toggleCategoryStatus(cat.id, cat.is_active);
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, is_active: !cat.is_active } : c))
      );
      toast.success(t("common.saved"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    try {
      await deleteCategory(deleteTarget.id);
      setCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast.success(locale === "hi" ? "श्रेणी हटाई गई।" : "Category deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setIsSaving(false);
    }
  };

  const handleMerge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !mergeTargetId) return;
    setIsSaving(true);
    try {
      await mergeCategories(selected.id, mergeTargetId);
      toast.success(locale === "hi" ? "श्रेणियाँ विलय की गईं।" : "Categories merged.");
      setMergeOpen(false);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Merge failed");
    } finally {
      setIsSaving(false);
    }
  };

  const isSearching = search.trim().length > 0;
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return categories
        .filter(
          (c) =>
            c.name_hi.toLowerCase().includes(q) ||
            (c.name_en || "").toLowerCase().includes(q) ||
            c.slug.toLowerCase().includes(q)
        )
        .map((cat) => ({ cat, isChild: false }));
    }
    const ordered: Array<{ cat: Category; isChild: boolean }> = [];
    const roots = categories
      .filter((c) => !c.parent_id)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    for (const root of roots) {
      ordered.push({ cat: root, isChild: false });
      const children = categories
        .filter((c) => c.parent_id === root.id)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      for (const ch of children) ordered.push({ cat: ch, isChild: true });
    }
    return ordered;
  }, [categories, search]);

  const availableParents = categories.filter((c) => !c.parent_id && c.id !== selected?.id);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.categories")}
        subtitle={
          locale === "hi"
            ? "विषयों और उप-श्रेणियों का क्रम, स्थिति और लेख संख्या"
            : "Organize editorial topics, hierarchy, and visibility"
        }
        actions={
          <AdminButton variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {locale === "hi" ? "नई श्रेणी" : "New Category"}
          </AdminButton>
        }
      />

      <AdminWorkspaceNav tabs={WEBSITE_WORKSPACE_TABS} />

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
        <AdminInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={locale === "hi" ? "श्रेणी खोजें..." : "Search categories..."}
          className="pl-9"
        />
      </div>

      {rows.length === 0 ? (
        <AdminEmptyState icon={FolderTree} title={t("common.emptyDefault")} />
      ) : (
        <div className="divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)]">
          {rows.map(({ cat, isChild }) => (
            <div
              key={cat.id}
              className="flex items-center justify-between gap-3 py-3 px-1 hover:bg-[var(--admin-surface-subtle)]/50 transition-colors"
            >
              <div className={`min-w-0 flex items-center gap-3 ${isChild && !isSearching ? "pl-6" : ""}`}>
                {isChild && !isSearching && (
                  <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-[var(--admin-text-muted)]" aria-hidden="true" />
                )}
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color || "#C2410C" }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-medium text-[var(--admin-text)]">{cat.name_hi}</span>
                    {!cat.is_active && (
                      <AdminBadge status="Archived" label={locale === "hi" ? "निष्क्रिय" : "Hidden"} />
                    )}
                  </div>
                  <p className="truncate text-xs text-[var(--admin-text-muted)]">
                    {cat.name_en ? `${cat.name_en} · ` : ""}
                    <span className="font-mono">{cat.slug}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="hidden sm:inline text-xs tabular-nums text-[var(--admin-text-muted)]">
                  {formatAdminNumber(cat._count?.articles || 0, locale)}{" "}
                  {locale === "hi" ? "लेख" : "stories"}
                </span>
                <AdminMenu
                  label={t("common.actions")}
                  items={[
                    { label: t("common.edit"), icon: Edit2, onSelect: () => openEdit(cat) },
                    {
                      label: cat.is_active
                        ? locale === "hi" ? "निष्क्रिय करें" : "Disable"
                        : locale === "hi" ? "सक्रिय करें" : "Enable",
                      icon: Power,
                      onSelect: () => handleToggle(cat),
                    },
                    {
                      label: locale === "hi" ? "विलय करें" : "Merge into…",
                      icon: Merge,
                      onSelect: () => openMerge(cat),
                    },
                    {
                      label: t("common.delete"),
                      icon: Trash2,
                      danger: true,
                      dividerBefore: true,
                      onSelect: () => setDeleteTarget(cat),
                    },
                  ]}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <AdminModal
        open={modalOpen}
        title={selected ? (locale === "hi" ? "श्रेणी संपादित करें" : "Edit category") : (locale === "hi" ? "नई श्रेणी" : "New category")}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {locale === "hi" ? "नाम (हिंदी)" : "Name (Hindi)"}
              </label>
              <AdminInput
                required
                value={formData.name_hi}
                onChange={(e) => setFormData({ ...formData, name_hi: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {locale === "hi" ? "नाम (English)" : "Name (English)"}
              </label>
              <AdminInput
                value={formData.name_en}
                onChange={(e) => setFormData({ ...formData, name_en: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">URL Slug</label>
              <AdminInput
                required
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {locale === "hi" ? "मुख्य श्रेणी" : "Parent category"}
              </label>
              <AdminSelect
                className="w-full"
                value={formData.parent_id}
                onChange={(e) => setFormData({ ...formData, parent_id: e.target.value })}
              >
                <option value="">{locale === "hi" ? "कोई नहीं (शीर्ष स्तर)" : "None (top level)"}</option>
                {availableParents.map((p) => (
                  <option key={p.id} value={p.id}>{p.name_hi}</option>
                ))}
              </AdminSelect>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "संक्षिप्त विवरण" : "Description"}
            </label>
            <AdminTextarea
              rows={2}
              value={formData.description_hi}
              onChange={(e) => setFormData({ ...formData, description_hi: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {locale === "hi" ? "रंग" : "Accent color"}
              </label>
              <input
                type="color"
                value={formData.color}
                onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-1 cursor-pointer"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {locale === "hi" ? "क्रम" : "Sort order"}
              </label>
              <AdminInput
                type="number"
                value={formData.sort_order}
                onChange={(e) => setFormData({ ...formData, sort_order: parseInt(e.target.value, 10) || 0 })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--admin-border)]">
            <AdminButton variant="secondary" onClick={() => setModalOpen(false)}>{t("common.cancel")}</AdminButton>
            <AdminButton variant="primary" type="submit" disabled={isSaving}>{t("common.save")}</AdminButton>
          </div>
        </form>
      </AdminModal>

      {/* Merge Modal */}
      <AdminModal
        open={mergeOpen}
        title={locale === "hi" ? "श्रेणियाँ विलय करें" : "Merge category"}
        description={selected?.name_hi}
        onClose={() => setMergeOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleMerge} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "लक्ष्य श्रेणी चुनें" : "Target category"}
            </label>
            <AdminSelect
              required
              className="w-full"
              value={mergeTargetId}
              onChange={(e) => setMergeTargetId(e.target.value)}
            >
              <option value="">{locale === "hi" ? "चुनें..." : "Select…"}</option>
              {categories
                .filter((c) => c.id !== selected?.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>{c.name_hi}</option>
                ))}
            </AdminSelect>
          </div>
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setMergeOpen(false)}>{t("common.cancel")}</AdminButton>
            <AdminButton variant="primary" type="submit" disabled={isSaving || !mergeTargetId}>
              {locale === "hi" ? "विलय करें" : "Merge"}
            </AdminButton>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title={t("common.delete")}
        description={
          locale === "hi"
            ? `"${deleteTarget?.name_hi || ""}" श्रेणी हटाई जाएगी।`
            : `Delete category "${deleteTarget?.name_hi || ""}"?`
        }
        confirmLabel={t("common.delete")}
        danger
        busy={isSaving}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
