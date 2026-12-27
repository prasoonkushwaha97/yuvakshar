"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Link as LinkIcon, Plus, Trash2 } from "lucide-react";
import {
  createNavigationItem,
  deleteNavigationItem,
  getNavigationMenus,
} from "@/lib/actions/globalSettingsActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { WEBSITE_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminButton,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminMenu,
  AdminModal,
  AdminPageHeader,
  AdminSelect,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";
import { toast } from "sonner";

interface NavItemRow {
  id: string;
  label: string;
  url: string;
  sort_order: number;
  is_active?: boolean;
}

interface NavMenuRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  navigation_items: NavItemRow[];
}

export default function GlobalNavigationPage() {
  const { t, locale } = useAdmin();
  const [menus, setMenus] = useState<NavMenuRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NavItemRow | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [newItem, setNewItem] = useState({ menu_id: "", label: "", url: "", sort_order: 0 });

  const fetchMenus = useCallback(async () => {
    setLoading(true);
    try {
      const data = (await getNavigationMenus()) as NavMenuRow[];
      setMenus(data || []);
      setNewItem((prev) => ({
        ...prev,
        menu_id: prev.menu_id || data?.[0]?.id || "",
      }));
    } catch {
      toast.error(locale === "hi" ? "मेनू लोड नहीं हो सके।" : "Failed to load menus.");
    } finally {
      setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    fetchMenus();
  }, [fetchMenus]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.menu_id || !newItem.label.trim() || !newItem.url.trim()) return;
    setSubmitting(true);
    try {
      const res = await createNavigationItem(
        newItem.menu_id,
        newItem.label.trim(),
        newItem.url.trim(),
        Number(newItem.sort_order) || 0
      );
      if (res.success) {
        toast.success(t("common.saved"));
        setAddOpen(false);
        setNewItem((prev) => ({ ...prev, label: "", url: "", sort_order: prev.sort_order + 1 }));
        await fetchMenus();
      } else {
        toast.error(res.error || "Could not add link");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const res = await deleteNavigationItem(deleteTarget.id);
      if (res.success) {
        toast.success(locale === "hi" ? "लिंक हटाया गया।" : "Link removed.");
        setDeleteTarget(null);
        await fetchMenus();
      } else {
        toast.error(res.error || "Delete failed");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.navigation")}
        subtitle={
          locale === "hi"
            ? "वेबसाइट के हेडर और फ़ुटर मेनू लिंक व्यवस्थित करें।"
            : "Manage public header and footer navigation links."
        }
        actions={
          <AdminButton variant="primary" onClick={() => setAddOpen(true)} disabled={menus.length === 0}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {locale === "hi" ? "लिंक जोड़ें" : "Add Link"}
          </AdminButton>
        }
      />

      <AdminWorkspaceNav tabs={WEBSITE_WORKSPACE_TABS} />

      {loading ? (
        <AdminLoadingSkeleton rows={4} />
      ) : menus.length === 0 ? (
        <AdminEmptyState icon={LinkIcon} title={t("common.emptyDefault")} />
      ) : (
        <div className="space-y-8">
          {menus.map((menu) => {
            const items = [...(menu.navigation_items || [])].sort(
              (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
            );
            return (
              <section key={menu.id} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2 border-b border-[var(--admin-border)] pb-2">
                  <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">{menu.name}</h2>
                  <span className="text-xs text-[var(--admin-text-muted)] font-mono">{menu.slug}</span>
                </div>

                {items.length === 0 ? (
                  <p className="py-5 text-xs text-[var(--admin-text-muted)]">
                    {locale === "hi" ? "इस मेनू में अभी कोई लिंक नहीं है।" : "No links in this menu yet."}
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--admin-border)]">
                    {items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0 flex items-center gap-3">
                          <LinkIcon className="h-3.5 w-3.5 shrink-0 text-[var(--admin-text-muted)]" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-[var(--admin-text)]">{item.label}</p>
                            <p className="truncate text-xs font-mono text-[var(--admin-text-muted)]">{item.url}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] tabular-nums text-[var(--admin-text-muted)]">
                            #{item.sort_order}
                          </span>
                          <AdminMenu
                            label={t("common.actions")}
                            items={[
                              {
                                label: t("common.delete"),
                                icon: Trash2,
                                danger: true,
                                onSelect: () => setDeleteTarget(item),
                              },
                            ]}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <AdminModal
        open={addOpen}
        title={locale === "hi" ? "नया नेविगेशन लिंक जोड़ें" : "Add navigation link"}
        onClose={() => setAddOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">{locale === "hi" ? "मेनू" : "Menu"}</label>
            <AdminSelect
              className="w-full"
              value={newItem.menu_id}
              onChange={(e) => setNewItem({ ...newItem, menu_id: e.target.value })}
            >
              {menus.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.slug})
                </option>
              ))}
            </AdminSelect>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">{locale === "hi" ? "नाम" : "Label"}</label>
            <AdminInput
              required
              placeholder={locale === "hi" ? "जैसे: करेंट अफेयर्स" : "e.g., Magazine"}
              value={newItem.label}
              onChange={(e) => setNewItem({ ...newItem, label: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">URL / Path</label>
            <AdminInput
              required
              placeholder="/magazine"
              value={newItem.url}
              onChange={(e) => setNewItem({ ...newItem, url: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">{locale === "hi" ? "क्रम" : "Order"}</label>
            <AdminInput
              type="number"
              min={0}
              value={newItem.sort_order}
              onChange={(e) => setNewItem({ ...newItem, sort_order: parseInt(e.target.value, 10) || 0 })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <AdminButton variant="secondary" onClick={() => setAddOpen(false)}>{t("common.cancel")}</AdminButton>
            <AdminButton variant="primary" type="submit" disabled={submitting}>{t("common.save")}</AdminButton>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title={t("common.delete")}
        description={
          locale === "hi"
            ? `"${deleteTarget?.label || ""}" लिंक मेनू से हटाया जाएगा।`
            : `Remove "${deleteTarget?.label || ""}" from navigation?`
        }
        confirmLabel={t("common.delete")}
        danger
        busy={submitting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
