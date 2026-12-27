"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, LayoutTemplate, Plus } from "lucide-react";
import {
  reorderHomepageSections,
  saveHomepageSection,
  toggleHomepageSectionActive,
  type HomepageLayoutRecord,
  type HomepageSectionRecord,
} from "@/lib/actions/cmsWebsiteActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminEmptyState,
  AdminInput,
  AdminModal,
  AdminPageHeader,
  AdminSelect,
} from "@/components/admin/ui/primitives";
import { formatAdminDateTime } from "@/lib/admin/i18n";
import { toast } from "sonner";

export default function HomepageCmsClient({
  initialSections,
  layouts,
}: {
  initialSections: HomepageSectionRecord[];
  layouts: HomepageLayoutRecord[];
}) {
  const { t, locale } = useAdmin();
  const [sections, setSections] = useState(initialSections);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<HomepageSectionRecord>>({});
  const [busy, setBusy] = useState(false);

  const openNew = () => {
    setEditing({
      section_type: "latest_articles",
      title: "",
      subtitle: "",
      sort_order: sections.length + 1,
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (s: HomepageSectionRecord) => {
    setEditing({ ...s });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await saveHomepageSection({
        id: editing.id,
        section_type: editing.section_type || "custom",
        title: editing.title || "",
        subtitle: editing.subtitle || "",
        sort_order: editing.sort_order ?? sections.length + 1,
        is_active: Boolean(editing.is_active),
      });
      if (!res.success || !res.section) {
        toast.error(res.error || "Save failed");
        return;
      }
      toast.success(t("common.saved"));
      setModalOpen(false);
      const saved = res.section;
      setSections((prev) =>
        editing.id
          ? prev.map((x) => (x.id === editing.id ? saved : x))
          : [...prev, saved]
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (s: HomepageSectionRecord) => {
    const next = !s.is_active;
    setSections((prev) => prev.map((x) => (x.id === s.id ? { ...x, is_active: next } : x)));
    const res = await toggleHomepageSectionActive(s.id, next);
    if (!res.success) {
      setSections((prev) => prev.map((x) => (x.id === s.id ? { ...x, is_active: !next } : x)));
      toast.error(res.error || "Update failed");
      return;
    }
    toast.success(t("common.saved"));
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setSections(next);
    const res = await reorderHomepageSections(next.map((s) => s.id));
    if (!res.success) {
      toast.error(res.error || "Reorder failed");
      setSections(sections);
    } else {
      toast.success(t("common.saved"));
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={t("cms.homepage.title")}
        subtitle={t("cms.homepage.subtitle")}
        actions={
          <>
            <Link href="/" target="_blank" rel="noopener noreferrer">
              <AdminButton variant="secondary">
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                {t("common.preview")}
              </AdminButton>
            </Link>
            <AdminButton variant="primary" onClick={openNew}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("common.create")}
            </AdminButton>
          </>
        }
      />

      <div className="space-y-3">
        <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
          {locale === "hi" ? "होमपेज अनुभाग" : "Homepage Sections"}
        </h2>
        {sections.length === 0 ? (
          <AdminEmptyState
            icon={LayoutTemplate}
            title={locale === "hi" ? "अभी कोई अनुभाग कॉन्फ़िगर नहीं है" : "No homepage sections configured yet"}
            description={
              locale === "hi"
                ? "वर्तमान मुख्य पृष्ठ डिफ़ॉल्ट लेआउट से रेंडर हो रहा है। अनुकूलन हेतु नया अनुभाग जोड़ें।"
                : "The live homepage currently renders default editorial blocks. Add a section to customize."
            }
          />
        ) : (
          <div className="space-y-2">
            {sections.map((s, idx) => (
              <AdminCard key={s.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between py-3.5">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--admin-text)]">{s.title}</span>
                    <AdminBadge status="Draft" label={s.section_type} />
                    <AdminBadge
                      status={s.is_active ? "Published" : "Archived"}
                      label={s.is_active ? (locale === "hi" ? "सक्रिय" : "Active") : (locale === "hi" ? "छुपा हुआ" : "Hidden")}
                    />
                  </div>
                  {s.subtitle && <p className="text-xs text-[var(--admin-text-muted)] truncate">{s.subtitle}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <AdminButton size="sm" variant="ghost" disabled={idx === 0} onClick={() => handleMove(idx, -1)} aria-label="Move up">
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </AdminButton>
                  <AdminButton size="sm" variant="ghost" disabled={idx === sections.length - 1} onClick={() => handleMove(idx, 1)} aria-label="Move down">
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </AdminButton>
                  <AdminButton size="sm" variant="secondary" onClick={() => handleToggle(s)}>
                    {s.is_active ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                  </AdminButton>
                  <AdminButton size="sm" variant="secondary" onClick={() => openEdit(s)}>
                    {t("common.edit")}
                  </AdminButton>
                </div>
              </AdminCard>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
          {locale === "hi" ? "लेआउट संस्करण इतिहास" : "Layout Versions"}
        </h2>
        {layouts.length === 0 ? (
          <AdminEmptyState title={t("common.emptyDefault")} />
        ) : (
          <AdminCard padded={false}>
            <div className="divide-y divide-[var(--admin-border)]">
              {layouts.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                  <div>
                    <span className="font-semibold text-[var(--admin-text)]">{l.name}</span>
                    <span className="ml-2 text-[var(--admin-text-muted)]">v{l.version}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[var(--admin-text-muted)] tabular-nums">{formatAdminDateTime(l.created_at, locale)}</span>
                    <AdminBadge status={l.is_published ? "Published" : "Draft"} label={l.is_published ? (locale === "hi" ? "प्रकाशित" : "Published") : (locale === "hi" ? "प्रारूप" : "Draft")} />
                  </div>
                </div>
              ))}
            </div>
          </AdminCard>
        )}
      </div>

      <AdminModal
        open={modalOpen}
        title={editing.id ? t("common.edit") : t("common.create")}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text)]">
              {locale === "hi" ? "अनुभाग प्रकार" : "Section Type"}
            </label>
            <AdminSelect
              className="w-full"
              value={editing.section_type || "latest_articles"}
              onChange={(e) => setEditing((prev) => ({ ...prev, section_type: e.target.value }))}
            >
              <option value="hero">Hero</option>
              <option value="editorial_picks">Editorial Picks</option>
              <option value="latest_articles">Latest Articles</option>
              <option value="featured_grid">Featured Grid</option>
              <option value="magazine_spotlight">Magazine Spotlight</option>
              <option value="category_strip">Category Strip</option>
            </AdminSelect>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text)]">
              {locale === "hi" ? "शीर्षक" : "Title"}
            </label>
            <AdminInput
              required
              value={editing.title || ""}
              onChange={(e) => setEditing((prev) => ({ ...prev, title: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text)]">
              {locale === "hi" ? "उपशीर्षक" : "Subtitle"}
            </label>
            <AdminInput
              value={editing.subtitle || ""}
              onChange={(e) => setEditing((prev) => ({ ...prev, subtitle: e.target.value }))}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--admin-text)] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={Boolean(editing.is_active)}
              onChange={(e) => setEditing((prev) => ({ ...prev, is_active: e.target.checked }))}
              className="accent-[var(--admin-accent)]"
            />
            {locale === "hi" ? "सार्वजनिक रूप से दृश्यमान" : "Visible on homepage"}
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--admin-border)]">
            <AdminButton variant="secondary" onClick={() => setModalOpen(false)}>
              {t("common.cancel")}
            </AdminButton>
            <AdminButton type="submit" variant="primary" disabled={busy}>
              {busy ? t("common.saving") : t("common.save")}
            </AdminButton>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
