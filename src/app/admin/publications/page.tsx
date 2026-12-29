"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  Plus,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { useMfaStepUp } from "@/components/admin/security/MfaStepUpProvider";
import PublicationComposerDrawer from "@/components/admin/publications/PublicationComposerDrawer";
import {
  AdminBadge,
  AdminButton,
  AdminEmptyState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminPageHeader,
  AdminSelect,
  AdminTabs,
} from "@/components/admin/ui/primitives";
import {
  getAdminPublicationsOverview,
  transitionPublicationStatus,
  type UnifiedAdminPublicationItem,
} from "@/lib/actions/publicationActions";
import {
  PUBLICATION_FORMATS,
  PUBLICATION_FORMAT_LABELS,
  PUBLICATION_STATUS_LABELS,
  PUBLICATION_TYPES,
  PUBLICATION_TYPE_LABELS,
  type PublicationStatus,
} from "@/lib/publications/publicationsCore";
import { formatAdminDateTime } from "@/lib/admin/i18n";

type PubTab = "all" | "draft" | "review" | "scheduled" | "published" | "archived";

export default function AdminPublicationsPage() {
  const { locale, user } = useAdmin();
  const { runWithMfaRetry } = useMfaStepUp();
  const hi = locale === "hi";
  const canPublish = user.roleSlug === "founder" || user.roleSlug === "admin";

  const [tab, setTab] = useState<PubTab>("all");
  const [items, setItems] = useState<UnifiedAdminPublicationItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({
    total: 0,
    published: 0,
    draft: 0,
    review: 0,
    scheduled: 0,
    archived: 0,
  });
  const [migrationPending, setMigrationPending] = useState(false);
  const [categoryMigrationPending, setCategoryMigrationPending] = useState(false);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [formatFilter, setFormatFilter] = useState("all");

  // Shared Create/Edit Composer Drawer
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<UnifiedAdminPublicationItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminPublicationsOverview();
      if (!res.ok || !res.data) {
        toast.error(hi ? res.error || "लोड विफल" : res.errorEn || "Failed to load");
        return;
      }
      setItems(res.data.items);
      setCounts(res.data.counts);
      setMigrationPending(res.data.migrationPending);
      setCategoryMigrationPending(res.data.categoryMigrationPending);
    } finally {
      setLoading(false);
    }
  }, [hi]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNewComposer = () => {
    setEditingItem(null);
    setComposerOpen(true);
  };

  const openEditComposer = (item: UnifiedAdminPublicationItem) => {
    setEditingItem(item);
    setComposerOpen(true);
  };

  const handleStatusChange = async (
    item: UnifiedAdminPublicationItem,
    nextStatus: PublicationStatus
  ) => {
    const res = await runWithMfaRetry(
      {
        actionLabel: hi ? "प्रकाशन स्थिति बदलें" : "Change publication status",
        targetName: item.title,
        currentRole: PUBLICATION_STATUS_LABELS[item.status][hi ? "hi" : "en"],
        proposedRole: PUBLICATION_STATUS_LABELS[nextStatus][hi ? "hi" : "en"],
      },
      () => transitionPublicationStatus({ id: item.id, source: item.source, nextStatus })
    );
    if ("cancelled" in res && res.cancelled) return;
    if (!res.ok) {
      toast.error(hi ? res.error || "विफल" : res.errorEn || res.error || "Failed");
      return;
    }
    toast.success(hi ? "स्थिति अद्यतन हुई।" : "Status updated.");
    await loadData();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (tab === "draft" && item.status !== "draft") return false;
      if (tab === "published" && item.status !== "published") return false;
      if (tab === "scheduled" && item.status !== "scheduled") return false;
      if (tab === "archived" && item.status !== "archived" && item.status !== "unpublished") return false;
      if (
        tab === "review" &&
        !["submitted_for_review", "under_review", "changes_requested", "approved"].includes(item.status)
      ) {
        return false;
      }
      if (typeFilter !== "all" && item.publication_type !== typeFilter) return false;
      if (formatFilter !== "all" && item.format !== formatFilter) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.slug.toLowerCase().includes(q) &&
        !(item.subtitle || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, tab, typeFilter, formatFilter, search]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={hi ? "प्रकाशन प्रबंधन" : "Publications"}
        subtitle={
          hi
            ? "पत्रिकाएँ, विशेषांक, शोध रिपोर्ट, विशेष स्टोरी, पुस्तकें और दस्तावेज़ — एक ही सूची और साझा workflow।"
            : "Magazines, special issues, reports, special stories, books, and documents in one unified workflow."
        }
        actions={
          <AdminButton variant="primary" onClick={openNewComposer}>
            <Plus className="h-4 w-4" />
            {hi ? "नया प्रकाशन" : "New Publication"}
          </AdminButton>
        }
      />

      {migrationPending && (
        <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            {hi
              ? "Migration 064 अभी डेटाबेस में लागू नहीं हुआ है। मौजूदा प्रकाशन सुरक्षित हैं; नए स्वतंत्र प्रकाशन जोड़ने हेतु Migration 064 लागू करें।"
              : "Migration 064 is not yet applied. Existing publications remain safe; apply Migration 064 to create new publications."}
          </p>
        </div>
      )}

      {categoryMigrationPending && (
        <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            {hi
              ? "मौजूदा पत्रिका अंकों की श्रेणी (category) बदलने के लिए Migration 065 को डेटाबेस में लागू करना आवश्यक है। तब तक सभी मौजूदा अंक सुरक्षित रूप से 'पत्रिका' श्रेणी में दिख रहे हैं।"
              : "Apply Migration 065 to enable category changes on existing magazine issues. All existing issues safely appear under Magazine until then."}
          </p>
        </div>
      )}

      {/* Unified KPI Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: hi ? "कुल प्रकाशन" : "Total Publications", value: counts.total || 0 },
          { label: hi ? "प्रकाशित" : "Published", value: counts.published || 0 },
          {
            label: hi ? "प्रारूप व समीक्षा" : "Drafts & Review",
            value: (counts.draft || 0) + (counts.review || 0),
          },
          { label: hi ? "निर्धारित" : "Scheduled", value: counts.scheduled || 0 },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4 space-y-1"
          >
            <p className="text-xs text-[var(--admin-text-muted)]">{card.label}</p>
            <p className="text-2xl font-bold text-[var(--admin-text)]">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Unified Tabs & Filters */}
      <AdminTabs<PubTab>
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "all", label: hi ? `सभी (${counts.total || 0})` : `All (${counts.total || 0})` },
          { id: "draft", label: hi ? `प्रारूप (${counts.draft || 0})` : `Drafts (${counts.draft || 0})` },
          { id: "review", label: hi ? `समीक्षा (${counts.review || 0})` : `Review (${counts.review || 0})` },
          { id: "scheduled", label: hi ? `निर्धारित (${counts.scheduled || 0})` : `Scheduled (${counts.scheduled || 0})` },
          { id: "published", label: hi ? `प्रकाशित (${counts.published || 0})` : `Published (${counts.published || 0})` },
          { id: "archived", label: hi ? `संग्रहित (${counts.archived || 0})` : `Archived (${counts.archived || 0})` },
        ]}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" />
          <AdminInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={hi ? "शीर्षक या स्लग खोजें..." : "Search title or slug..."}
            className="pl-9"
          />
        </div>
        <AdminSelect value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="all">{hi ? "सभी श्रेणियाँ" : "All categories"}</option>
          {PUBLICATION_TYPES.map((t) => (
            <option key={t} value={t}>
              {PUBLICATION_TYPE_LABELS[t][hi ? "hi" : "en"]}
            </option>
          ))}
        </AdminSelect>
        <AdminSelect value={formatFilter} onChange={(e) => setFormatFilter(e.target.value)}>
          <option value="all">{hi ? "सभी प्रारूप" : "All formats"}</option>
          {PUBLICATION_FORMATS.map((f) => (
            <option key={f} value={f}>
              {PUBLICATION_FORMAT_LABELS[f][hi ? "hi" : "en"]}
            </option>
          ))}
        </AdminSelect>
      </div>

      {/* Unified Listing Table */}
      {loading ? (
        <AdminLoadingSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          icon={BookOpen}
          title={hi ? "कोई प्रकाशन नहीं मिला" : "No publications found"}
          description={
            hi
              ? "चयनित फ़िल्टर बदलें या नया रिकॉर्ड जोड़ने के लिए 'नया प्रकाशन' चुनें।"
              : "Adjust the filters or click 'New Publication' to create one."
          }
        />
      ) : (
        <div className="overflow-x-auto border-t border-[var(--admin-border)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--admin-border)] text-[var(--admin-text-muted)]">
              <tr>
                <th className="py-3 pr-4">{hi ? "शीर्षक" : "Title"}</th>
                <th className="py-3 px-3">{hi ? "श्रेणी" : "Category"}</th>
                <th className="py-3 px-3">{hi ? "प्रारूप" : "Format"}</th>
                <th className="py-3 px-3">{hi ? "स्थिति" : "Status"}</th>
                <th className="py-3 px-3">{hi ? "अद्यतन" : "Updated"}</th>
                <th className="py-3 pl-3 text-right">{hi ? "कार्रवाई" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-border)]">
              {filtered.map((item) => (
                <tr key={item.compositeId} className="hover:bg-[var(--admin-surface-hover)]">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-9 shrink-0 overflow-hidden rounded border border-[var(--admin-border)] bg-[var(--admin-bg)]">
                        {item.cover_url ? (
                          <img
                            src={item.cover_url}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[var(--admin-text-muted)]">
                            <BookOpen className="h-3.5 w-3.5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--admin-text)] truncate">
                          {item.title}
                        </div>
                        <Link
                          href={item.reader_href}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--admin-text-muted)] hover:text-[var(--admin-accent)]"
                        >
                          <span>{item.reader_href}</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {PUBLICATION_TYPE_LABELS[item.publication_type][hi ? "hi" : "en"]}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {PUBLICATION_FORMAT_LABELS[item.format][hi ? "hi" : "en"]}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <AdminBadge
                      status={
                        item.status === "published"
                          ? "published"
                          : item.status === "scheduled"
                          ? "scheduled"
                          : item.status === "archived" || item.status === "unpublished"
                          ? "archived"
                          : "draft"
                      }
                      label={PUBLICATION_STATUS_LABELS[item.status][hi ? "hi" : "en"]}
                    />
                  </td>
                  <td className="py-3 px-3 text-[var(--admin-text-muted)] whitespace-nowrap">
                    {formatAdminDateTime(item.updated_at, locale)}
                  </td>
                  <td className="py-3 pl-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <AdminButton size="sm" variant="secondary" onClick={() => openEditComposer(item)}>
                        {hi ? "संपादित करें" : "Edit"}
                      </AdminButton>
                      {canPublish && item.status !== "published" && (
                        <AdminButton
                          size="sm"
                          variant="primary"
                          onClick={() => handleStatusChange(item, "published")}
                        >
                          {hi ? "प्रकाशित करें" : "Publish"}
                        </AdminButton>
                      )}
                      {canPublish && item.status === "published" && (
                        <AdminButton
                          size="sm"
                          variant="secondary"
                          onClick={() => handleStatusChange(item, "unpublished")}
                        >
                          {hi ? "वापस लें" : "Withdraw"}
                        </AdminButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PublicationComposerDrawer
        open={composerOpen}
        editingItem={editingItem}
        canPublish={canPublish}
        locale={locale}
        migrationPending={migrationPending}
        onClose={() => setComposerOpen(false)}
        onSaved={loadData}
      />
    </div>
  );
}
