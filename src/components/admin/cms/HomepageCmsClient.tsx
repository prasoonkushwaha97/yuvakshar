"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutTemplate,
  Pencil,
  Plus,
} from "lucide-react";
import {
  reorderHomepageSections,
  saveHomepageSection,
  toggleHomepageSectionActive,
  type HomepageLayoutRecord,
  type HomepageSectionRecord,
} from "@/lib/actions/cmsWebsiteActions";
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

const SECTION_DESCRIPTIONS: Record<string, { hi: string; en: string; manageHref?: string }> = {
  hero: { hi: "मुख्य शीर्षक एवं प्रमुख समाचार", en: "Lead story and headline feature" },
  editorial_picks: {
    hi: "संपादकों द्वारा चुने गए प्रमुख लेख",
    en: "Curated stories from Editorial Picks",
    manageHref: "/admin/articles/editorial-picks",
  },
  latest_articles: { hi: "ताज़ा प्रकाशित लेखों की सूची", en: "Chronological feed of published stories" },
  featured_grid: { hi: "प्रमुख खबरों का ग्रिड", en: "Multi-column highlight grid" },
  magazine_spotlight: {
    hi: "नवीनतम डिजिटल पत्रिका अंक",
    en: "Latest digital magazine spotlight",
    manageHref: "/admin/magazine",
  },
  category_strip: {
    hi: "श्रेणी-वार लेख खंड",
    en: "Category-filtered article strip",
    manageHref: "/admin/categories",
  },
};

function SectionPreviewWireframe({ type }: { type: string }) {
  if (type === "hero") {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
        <div className="sm:col-span-2 h-20 rounded-md bg-[var(--admin-surface-subtle)]" />
        <div className="space-y-2">
          <div className="h-4 w-4/5 rounded bg-[var(--admin-surface-subtle)]" />
          <div className="h-3 w-full rounded bg-[var(--admin-surface-subtle)]/70" />
          <div className="h-3 w-2/3 rounded bg-[var(--admin-surface-subtle)]/70" />
        </div>
      </div>
    );
  }
  if (type === "magazine_spotlight") {
    return (
      <div className="flex items-center gap-3 pt-2">
        <div className="h-16 w-12 rounded-md bg-[var(--admin-surface-subtle)] shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-1/3 rounded bg-[var(--admin-surface-subtle)]" />
          <div className="h-2.5 w-2/3 rounded bg-[var(--admin-surface-subtle)]/70" />
        </div>
      </div>
    );
  }
  if (type === "category_strip") {
    return (
      <div className="flex gap-2 pt-2 overflow-hidden">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-7 w-20 rounded-full bg-[var(--admin-surface-subtle)] shrink-0" />
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-2.5 pt-2">
      {[1, 2, 3].map((i) => (
        <div key={i} className="space-y-1.5">
          <div className="h-10 rounded-md bg-[var(--admin-surface-subtle)]" />
          <div className="h-2.5 w-3/4 rounded bg-[var(--admin-surface-subtle)]/80" />
        </div>
      ))}
    </div>
  );
}

export default function HomepageCmsClient({
  initialSections,
  layouts,
}: {
  initialSections: HomepageSectionRecord[];
  layouts: HomepageLayoutRecord[];
}) {
  const { t, locale } = useAdmin();
  const [sections, setSections] = useState(initialSections);
  const [drawerOpen, setDrawerOpen] = useState(false);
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
    setDrawerOpen(true);
  };

  const openEdit = (s: HomepageSectionRecord) => {
    setEditing({ ...s });
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await saveHomepageSection({
        id: editing.id,
        section_type: editing.section_type || "latest_articles",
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
      setDrawerOpen(false);
      const saved = res.section;
      setSections((prev) =>
        editing.id ? prev.map((x) => (x.id === editing.id ? saved : x)) : [...prev, saved]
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
    const prev = sections;
    const next = [...sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setSections(next);
    const res = await reorderHomepageSections(next.map((s) => s.id));
    if (!res.success) {
      toast.error(res.error || "Reorder failed");
      setSections(prev);
    } else {
      toast.success(t("common.saved"));
    }
  };

  const editingMeta = editing.section_type ? SECTION_DESCRIPTIONS[editing.section_type] : undefined;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.website")}
        subtitle={t("cms.homepage.subtitle")}
        actions={
          <AdminButton variant="primary" onClick={openNew}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {locale === "hi" ? "नया अनुभाग" : "Add Section"}
          </AdminButton>
        }
      />

      <AdminWorkspaceNav tabs={WEBSITE_WORKSPACE_TABS} />

      {/* Visual structural preview of the live homepage */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--admin-text-muted)]">
          <span>
            {locale === "hi"
              ? "संपादित करने के लिए किसी भी अनुभाग पर क्लिक करें। सभी परिवर्तन सीधे होमपेज संरचना पर लागू होते हैं।"
              : "Click any homepage block below to edit its title, order, or visibility."}
          </span>
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[var(--admin-accent)] hover:underline shrink-0"
          >
            <span>{t("shell.viewSite")}</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>

        {/* Simulated browser frame holding clickable homepage blocks */}
        <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/70 px-4 py-2 text-[11px] text-[var(--admin-text-muted)]">
            <span className="font-medium text-[var(--admin-text)]">www.yuvakshar.tech</span>
            <span>{locale === "hi" ? "शीर्ष नेविगेशन" : "Header"}</span>
          </div>

          {sections.length === 0 ? (
            <div className="p-6">
              <AdminEmptyState
                icon={LayoutTemplate}
                title={locale === "hi" ? "डिफ़ॉल्ट होमपेज सक्रिय है" : "Default homepage layout is live"}
                description={
                  locale === "hi"
                    ? "कस्टम अनुभाग बनाने के लिए ऊपर 'नया अनुभाग' पर क्लिक करें या सीधे संपादकीय चयन से प्रमुख लेख बदलें।"
                    : "Click Add Section to customize block ordering and titles, or curate stories from Editorial Picks."
                }
                action={
                  <Link href="/admin/articles/editorial-picks">
                    <AdminButton variant="secondary" size="sm">
                      {t("nav.editorialPicks")}
                    </AdminButton>
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-[var(--admin-border)]">
              {sections.map((s, idx) => {
                const desc = SECTION_DESCRIPTIONS[s.section_type];
                return (
                  <div
                    key={s.id}
                    onClick={() => openEdit(s)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openEdit(s);
                      }
                    }}
                    className={cn(
                      "group p-4 sm:p-5 transition-colors hover:bg-[var(--admin-surface-subtle)]/40 cursor-pointer",
                      !s.is_active && "opacity-55"
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-base font-semibold text-[var(--admin-text)]">
                            {s.title}
                          </span>
                          <AdminBadge
                            status={s.is_active ? "Published" : "Archived"}
                            dot
                            label={s.is_active ? (locale === "hi" ? "दृश्यमान" : "Visible") : (locale === "hi" ? "छुपा" : "Hidden")}
                          />
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--admin-text-muted)]">
                          {s.subtitle || (desc ? (locale === "hi" ? desc.hi : desc.en) : s.section_type)}
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label="Move up"
                          onClick={() => handleMove(idx, -1)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sections.length - 1}
                          aria-label="Move down"
                          onClick={() => handleMove(idx, 1)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={s.is_active ? "Hide section" : "Show section"}
                          onClick={() => handleToggle(s)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
                        >
                          {s.is_active ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          aria-label={t("common.edit")}
                          onClick={() => openEdit(s)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-accent)] hover:bg-[var(--admin-accent-soft)] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <SectionPreviewWireframe type={s.section_type} />
                  </div>
                );
              })}
            </div>
          )}

          <div className="border-t border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/50 px-4 py-2 text-center text-[11px] text-[var(--admin-text-muted)]">
            {locale === "hi" ? "फ़ुटर एवं संपर्क लिंक" : "Footer & links"}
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

      {/* Contextual Side Inspector Drawer */}
      <AdminSlideOver
        open={drawerOpen}
        title={editing.id ? (locale === "hi" ? "अनुभाग संपादित करें" : "Edit section") : (locale === "hi" ? "नया अनुभाग जोड़ें" : "Add section")}
        description={editingMeta ? (locale === "hi" ? editingMeta.hi : editingMeta.en) : undefined}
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
        <form id="homepage-section-form" onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "अनुभाग का प्रकार" : "Section type"}
            </label>
            <AdminSelect
              className="w-full"
              value={editing.section_type || "latest_articles"}
              onChange={(e) => setEditing((prev) => ({ ...prev, section_type: e.target.value }))}
            >
              <option value="hero">{locale === "hi" ? "मुख्य समाचार (Hero)" : "Hero Lead"}</option>
              <option value="editorial_picks">{locale === "hi" ? "संपादकीय चयन" : "Editorial Picks"}</option>
              <option value="latest_articles">{locale === "hi" ? "ताज़ा लेख" : "Latest Articles"}</option>
              <option value="featured_grid">{locale === "hi" ? "प्रमुख ग्रिड" : "Featured Grid"}</option>
              <option value="magazine_spotlight">{locale === "hi" ? "पत्रिका विशेषांक" : "Magazine Spotlight"}</option>
              <option value="category_strip">{locale === "hi" ? "श्रेणी पट्टी" : "Category Strip"}</option>
            </AdminSelect>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "शीर्षक" : "Heading"}
            </label>
            <AdminInput
              required
              value={editing.title || ""}
              onChange={(e) => setEditing((prev) => ({ ...prev, title: e.target.value }))}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "उपशीर्षक (वैकल्पिक)" : "Subtitle (optional)"}
            </label>
            <AdminInput
              value={editing.subtitle || ""}
              onChange={(e) => setEditing((prev) => ({ ...prev, subtitle: e.target.value }))}
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-[var(--admin-text)] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={Boolean(editing.is_active)}
              onChange={(e) => setEditing((prev) => ({ ...prev, is_active: e.target.checked }))}
              className="rounded border-[var(--admin-border)] accent-[var(--admin-accent)]"
            />
            {locale === "hi" ? "होमपेज पर दृश्यमान रखें" : "Show on live homepage"}
          </label>

          {editingMeta?.manageHref && (
            <div className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/50 p-3 text-xs space-y-1.5">
              <p className="text-[var(--admin-text-muted)]">
                {locale === "hi"
                  ? "इस अनुभाग के भीतर दिखने वाले लेख/अंक यहाँ से प्रबंधित होते हैं:"
                  : "Manage the actual items displayed inside this block:"}
              </p>
              <Link
                href={editingMeta.manageHref}
                className="inline-flex items-center gap-1 font-medium text-[var(--admin-accent)] hover:underline"
              >
                <span>{locale === "hi" ? "सामग्री प्रबंधित करें" : "Open content manager"}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          )}
        </form>
      </AdminSlideOver>
    </div>
  );
}
