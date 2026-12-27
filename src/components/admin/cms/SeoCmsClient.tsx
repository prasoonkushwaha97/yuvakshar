"use client";

import React, { useState } from "react";
import { Globe, Plus } from "lucide-react";
import { saveSeoSetting, type SeoSettingRecord } from "@/lib/actions/cmsWebsiteActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminButton,
  AdminCard,
  AdminEmptyState,
  AdminInput,
  AdminModal,
  AdminPageHeader,
} from "@/components/admin/ui/primitives";
import { formatAdminDateTime } from "@/lib/admin/i18n";
import { toast } from "sonner";

export default function SeoCmsClient({ initialItems }: { initialItems: SeoSettingRecord[] }) {
  const { t, locale } = useAdmin();
  const [items, setItems] = useState(initialItems);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<SeoSettingRecord>>({});
  const [busy, setBusy] = useState(false);

  const openNew = () => {
    setEditing({ route_path: "/", meta_title: "", meta_description: "", robots: "index, follow", open_graph_image: "", canonical_url: "" });
    setModalOpen(true);
  };

  const openEdit = (item: SeoSettingRecord) => {
    setEditing({ ...item });
    setModalOpen(true);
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
      if (!res.success) {
        toast.error(res.error || "Save failed");
        return;
      }
      toast.success(t("common.saved"));
      setModalOpen(false);
      // Reload clean server snapshot
      setItems((prev) => {
        const exists = prev.some((x) => x.route_path === editing.route_path);
        const row: SeoSettingRecord = {
          id: editing.id || `tmp-${Date.now()}`,
          route_path: editing.route_path || "/",
          meta_title: editing.meta_title || "",
          meta_description: editing.meta_description || "",
          open_graph_image: editing.open_graph_image || "",
          canonical_url: editing.canonical_url || "",
          robots: editing.robots || "index, follow",
          updated_at: new Date().toISOString(),
        };
        return exists ? prev.map((x) => (x.route_path === row.route_path ? row : x)) : [...prev, row];
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("cms.seo.title")}
        subtitle={t("cms.seo.subtitle")}
        actions={
          <AdminButton variant="primary" onClick={openNew}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("common.create")}
          </AdminButton>
        }
      />

      {items.length === 0 ? (
        <AdminEmptyState
          icon={Globe}
          title={locale === "hi" ? "कोई रूट SEO नियम नहीं मिला" : "No route SEO overrides yet"}
          description={
            locale === "hi"
              ? "साइट-व्यापी मेटा डेटा के अतिरिक्त किसी भी रूट के लिए कस्टम शीर्षक और विवरण जोड़ें।"
              : "Add route-specific titles, descriptions, canonical URLs, and Open Graph images."
          }
        />
      ) : (
        <AdminCard padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-xs font-medium text-[var(--admin-text-muted)]">
                <tr>
                  <th className="px-4 py-3">{locale === "hi" ? "रूट पथ" : "Route"}</th>
                  <th className="px-4 py-3">{locale === "hi" ? "मेटा शीर्षक" : "Meta Title"}</th>
                  <th className="px-4 py-3">Robots</th>
                  <th className="px-4 py-3">{t("common.date")}</th>
                  <th className="px-4 py-3 text-right">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--admin-text)]">{item.route_path}</td>
                    <td className="px-4 py-3 text-xs text-[var(--admin-text)] max-w-sm truncate">{item.meta_title || "—"}</td>
                    <td className="px-4 py-3 text-xs font-mono text-[var(--admin-text-muted)]">{item.robots}</td>
                    <td className="px-4 py-3 text-xs tabular-nums text-[var(--admin-text-muted)]">
                      {formatAdminDateTime(item.updated_at, locale)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <AdminButton size="sm" variant="secondary" onClick={() => openEdit(item)}>
                        {t("common.edit")}
                      </AdminButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>
      )}

      <AdminModal open={modalOpen} title={t("cms.seo.title")} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">{locale === "hi" ? "रूट पथ" : "Route Path"}</label>
            <AdminInput
              required
              placeholder="/about"
              value={editing.route_path || ""}
              onChange={(e) => setEditing((p) => ({ ...p, route_path: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">{locale === "hi" ? "मेटा शीर्षक" : "Meta Title"}</label>
            <AdminInput
              required
              value={editing.meta_title || ""}
              onChange={(e) => setEditing((p) => ({ ...p, meta_title: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">{locale === "hi" ? "मेटा विवरण" : "Meta Description"}</label>
            <textarea
              rows={3}
              value={editing.meta_description || ""}
              onChange={(e) => setEditing((p) => ({ ...p, meta_description: e.target.value }))}
              className="w-full rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] p-2.5 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-medium">Canonical URL</label>
              <AdminInput
                placeholder="https://www.yuvakshar.tech/..."
                value={editing.canonical_url || ""}
                onChange={(e) => setEditing((p) => ({ ...p, canonical_url: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Robots</label>
              <AdminInput
                value={editing.robots || "index, follow"}
                onChange={(e) => setEditing((p) => ({ ...p, robots: e.target.value }))}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Open Graph Image URL</label>
            <AdminInput
              placeholder="https://..."
              value={editing.open_graph_image || ""}
              onChange={(e) => setEditing((p) => ({ ...p, open_graph_image: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--admin-border)] pt-3">
            <AdminButton variant="secondary" onClick={() => setModalOpen(false)}>{t("common.cancel")}</AdminButton>
            <AdminButton type="submit" variant="primary" disabled={busy}>
              {busy ? t("common.saving") : t("common.save")}
            </AdminButton>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
