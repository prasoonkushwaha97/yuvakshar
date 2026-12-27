"use client";

import React, { useState } from "react";
import { Globe, Pencil, Plus } from "lucide-react";
import { saveSeoSetting, type SeoSettingRecord } from "@/lib/actions/cmsWebsiteActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { WEBSITE_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminButton,
  AdminDisclosure,
  AdminEmptyState,
  AdminInput,
  AdminPageHeader,
  AdminSlideOver,
  AdminTextarea,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";
import { formatAdminDate } from "@/lib/admin/i18n";
import { toast } from "sonner";

export default function SeoCmsClient({ initialItems }: { initialItems: SeoSettingRecord[] }) {
  const { t, locale } = useAdmin();
  const [items, setItems] = useState(initialItems);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<SeoSettingRecord>>({});
  const [busy, setBusy] = useState(false);

  const openNew = () => {
    setEditing({
      route_path: "/",
      meta_title: "",
      meta_description: "",
      robots: "index, follow",
      open_graph_image: "",
      canonical_url: "",
    });
    setDrawerOpen(true);
  };

  const openEdit = (item: SeoSettingRecord) => {
    setEditing({ ...item });
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await saveSeoSetting({
        id: editing.id,
        route_path: editing.route_path || "/",
        meta_title: editing.meta_title || "",
        meta_description: editing.meta_description || "",
        open_graph_image: editing.open_graph_image || "",
        canonical_url: editing.canonical_url || "",
        robots: editing.robots || "index, follow",
      });
      if (!res.success || !res.item) {
        toast.error(res.error || "Save failed");
        return;
      }
      toast.success(t("common.saved"));
      setDrawerOpen(false);
      const row = res.item;
      setItems((prev) => {
        const exists = prev.some((x) => x.route_path === row.route_path);
        return exists ? prev.map((x) => (x.route_path === row.route_path ? row : x)) : [...prev, row];
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.seo")}
        subtitle={t("cms.seo.subtitle")}
        actions={
          <AdminButton variant="primary" onClick={openNew}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {locale === "hi" ? "नया नियम" : "Add Rule"}
          </AdminButton>
        }
      />

      <AdminWorkspaceNav tabs={WEBSITE_WORKSPACE_TABS} />

      {items.length === 0 ? (
        <AdminEmptyState
          icon={Globe}
          title={locale === "hi" ? "कोई रूट SEO नियम नहीं मिला" : "No route SEO overrides yet"}
          description={
            locale === "hi"
              ? "डिफ़ॉल्ट SEO स्वतः सक्रिय है। किसी विशेष पृष्ठ के लिए शीर्षक या विवरण बदलने हेतु नियम जोड़ें।"
              : "Default site metadata is active. Add overrides only for routes needing custom titles or previews."
          }
        />
      ) : (
        <div className="divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)]">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 py-3.5 px-1">
              <div className="min-w-0">
                <p className="font-mono text-xs font-medium text-[var(--admin-accent)]">{item.route_path}</p>
                <p className="mt-0.5 truncate text-sm font-medium text-[var(--admin-text)]">{item.meta_title || "—"}</p>
                {item.meta_description && (
                  <p className="mt-0.5 truncate text-xs text-[var(--admin-text-muted)]">{item.meta_description}</p>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="hidden sm:inline text-xs tabular-nums text-[var(--admin-text-muted)]">
                  {formatAdminDate(item.updated_at, locale)}
                </span>
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  aria-label={t("common.edit")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminSlideOver
        open={drawerOpen}
        title={t("cms.seo.title")}
        onClose={() => setDrawerOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setDrawerOpen(false)}>{t("common.cancel")}</AdminButton>
            <AdminButton type="submit" form="seo-rule-form" variant="primary" disabled={busy}>
              {busy ? t("common.saving") : t("common.save")}
            </AdminButton>
          </div>
        }
      >
        <form id="seo-rule-form" onSubmit={handleSave} className="space-y-4">
          {/* Live search result snippet preview */}
          <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/50 p-3.5 space-y-1">
            <p className="text-[11px] text-[var(--admin-text-muted)] truncate">
              https://www.yuvakshar.tech{editing.route_path || "/"}
            </p>
            <p className="text-sm font-medium text-blue-700 dark:text-blue-400 line-clamp-1">
              {editing.meta_title || "Yuvakshar — युवाक्षर"}
            </p>
            <p className="text-xs text-[var(--admin-text-muted)] line-clamp-2">
              {editing.meta_description || (locale === "hi" ? "खोज परिणामों में दिखने वाला संक्षिप्त विवरण।" : "Description displayed in search snippets.")}
            </p>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "रूट पथ" : "Route path"}
            </label>
            <AdminInput
              required
              placeholder="/about"
              value={editing.route_path || ""}
              onChange={(e) => setEditing((p) => ({ ...p, route_path: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "मेटा शीर्षक" : "Meta title"}
            </label>
            <AdminInput
              required
              value={editing.meta_title || ""}
              onChange={(e) => setEditing((p) => ({ ...p, meta_title: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "मेटा विवरण" : "Meta description"}
            </label>
            <AdminTextarea
              rows={3}
              value={editing.meta_description || ""}
              onChange={(e) => setEditing((p) => ({ ...p, meta_description: e.target.value }))}
            />
          </div>

          <AdminDisclosure title={locale === "hi" ? "उन्नत विकल्प (Canonical, Robots, OG)" : "Advanced (Canonical, Robots, OG)"}>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--admin-text-muted)]">Canonical URL</label>
                <AdminInput
                  placeholder="https://www.yuvakshar.tech/..."
                  value={editing.canonical_url || ""}
                  onChange={(e) => setEditing((p) => ({ ...p, canonical_url: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--admin-text-muted)]">Robots</label>
                <AdminInput
                  value={editing.robots || "index, follow"}
                  onChange={(e) => setEditing((p) => ({ ...p, robots: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--admin-text-muted)]">Open Graph Image URL</label>
                <AdminInput
                  placeholder="https://..."
                  value={editing.open_graph_image || ""}
                  onChange={(e) => setEditing((p) => ({ ...p, open_graph_image: e.target.value }))}
                />
              </div>
            </div>
          </AdminDisclosure>
        </form>
      </AdminSlideOver>
    </div>
  );
}
