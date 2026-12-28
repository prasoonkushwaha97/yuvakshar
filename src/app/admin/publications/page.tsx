"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  Plus,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { useMfaStepUp } from "@/components/admin/security/MfaStepUpProvider";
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
  createOrUpdatePublication,
  getAdminPublicationsOverview,
  transitionPublicationStatus,
  type PublicationRecord,
} from "@/lib/actions/publicationActions";
import {
  DOWNLOAD_POLICY_LABELS,
  PUBLICATION_DOWNLOAD_POLICIES,
  PUBLICATION_FORMATS,
  PUBLICATION_FORMAT_LABELS,
  PUBLICATION_STATUS_LABELS,
  PUBLICATION_TYPES,
  PUBLICATION_TYPE_LABELS,
  type PublicationDownloadPolicy,
  type PublicationFormat,
  type PublicationStatus,
  type PublicationType,
} from "@/lib/publications/publicationsCore";
import { formatAdminDateTime } from "@/lib/admin/i18n";

type PubTab = "all" | "draft" | "review" | "scheduled" | "published" | "archived";

export default function AdminPublicationsPage() {
  const { locale, user } = useAdmin();
  const { runWithMfaRetry } = useMfaStepUp();
  const hi = locale === "hi";
  const canPublish = user.roleSlug === "founder" || user.roleSlug === "admin";

  const [tab, setTab] = useState<PubTab>("all");
  const [publications, setPublications] = useState<PublicationRecord[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({
    total: 0,
    published: 0,
    draft: 0,
    review: 0,
    scheduled: 0,
    archived: 0,
  });
  const [magazineCount, setMagazineCount] = useState(0);
  const [publishedMagazineCount, setPublishedMagazineCount] = useState(0);
  const [migrationPending, setMigrationPending] = useState(false);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [formatFilter, setFormatFilter] = useState("all");

  // Composer Drawer
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [slug, setSlug] = useState("");
  const [summary, setSummary] = useState("");
  const [pubType, setPubType] = useState<PublicationType>("report");
  const [format, setFormat] = useState<PublicationFormat>("pdf");
  const [coverUrl, setCoverUrl] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [webContent, setWebContent] = useState("");
  const [subject, setSubject] = useState("");
  const [credit, setCredit] = useState("युवाक्षर प्रकाशन");
  const [downloadPolicy, setDownloadPolicy] = useState<PublicationDownloadPolicy>("allow_download");
  const [issuingAuthority, setIssuingAuthority] = useState("");
  const [documentDate, setDocumentDate] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminPublicationsOverview();
      if (!res.ok || !res.data) {
        toast.error(hi ? res.error || "लोड विफल" : res.errorEn || "Failed to load");
        return;
      }
      setPublications(res.data.publications);
      setCounts(res.data.counts);
      setMagazineCount(res.data.magazineCount);
      setPublishedMagazineCount(res.data.publishedMagazineCount);
      setMigrationPending(res.data.migrationPending);
    } finally {
      setLoading(false);
    }
  }, [hi]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNewComposer = () => {
    setEditingId(undefined);
    setTitle("");
    setSubtitle("");
    setSlug("");
    setSummary("");
    setPubType("report");
    setFormat("pdf");
    setCoverUrl("");
    setPdfUrl("");
    setWebContent("");
    setSubject("");
    setCredit("युवाक्षर प्रकाशन");
    setDownloadPolicy("allow_download");
    setIssuingAuthority("");
    setDocumentDate("");
    setReferenceNumber("");
    setComposerOpen(true);
  };

  const openEditComposer = (p: PublicationRecord) => {
    setEditingId(p.id);
    setTitle(p.title);
    setSubtitle(p.subtitle || "");
    setSlug(p.slug);
    setSummary(p.summary || "");
    setPubType(p.publication_type);
    setFormat(p.format);
    setCoverUrl(p.cover_url || "");
    setPdfUrl(p.pdf_url || "");
    setWebContent(p.web_content || "");
    setSubject(p.subject || "");
    setCredit(p.institutional_credit || "युवाक्षर प्रकाशन");
    setDownloadPolicy(p.download_policy);
    setIssuingAuthority(p.issuing_authority || "");
    setDocumentDate(p.document_date || "");
    setReferenceNumber(p.reference_number || "");
    setComposerOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await createOrUpdatePublication({
        id: editingId,
        title,
        subtitle,
        slug,
        summary,
        publicationType: pubType,
        format,
        coverUrl,
        pdfUrl,
        webContent,
        subject,
        institutionalCredit: credit,
        downloadPolicy,
        issuingAuthority,
        documentDate,
        referenceNumber,
      });
      if (!res.ok) {
        toast.error(hi ? res.error || "सहेजने में त्रुटि" : res.errorEn || "Save failed");
        return;
      }
      toast.success(hi ? "प्रकाशन प्रारूप सहेजा गया।" : "Publication draft saved.");
      setComposerOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (p: PublicationRecord, nextStatus: PublicationStatus) => {
    const res = await runWithMfaRetry(
      {
        actionLabel: hi ? "प्रकाशन स्थिति बदलें" : "Change publication status",
        targetName: p.title,
        currentRole: PUBLICATION_STATUS_LABELS[p.status][hi ? "hi" : "en"],
        proposedRole: PUBLICATION_STATUS_LABELS[nextStatus][hi ? "hi" : "en"],
      },
      () => transitionPublicationStatus({ id: p.id, nextStatus })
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
    return publications.filter((p) => {
      if (tab === "draft" && p.status !== "draft") return false;
      if (tab === "published" && p.status !== "published") return false;
      if (tab === "scheduled" && p.status !== "scheduled") return false;
      if (tab === "archived" && p.status !== "archived" && p.status !== "unpublished") return false;
      if (
        tab === "review" &&
        !["submitted_for_review", "under_review", "changes_requested", "approved"].includes(p.status)
      ) {
        return false;
      }
      if (typeFilter !== "all" && p.publication_type !== typeFilter) return false;
      if (formatFilter !== "all" && p.format !== formatFilter) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.slug.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [publications, tab, typeFilter, formatFilter, search]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={hi ? "प्रकाशन केंद्र" : "Publication Studio"}
        subtitle={
          hi
            ? "पत्रिकाएँ, विशेषांक, शोध प्रतिवेदन, विशेष स्टोरी, पुस्तिकाएँ एवं दस्तावेज"
            : "Magazines, special issues, reports, research publications, and documents"
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/magazine">
              <AdminButton variant="secondary">
                <BookOpen className="h-4 w-4" />
                {hi ? "पत्रिका स्टूडियो" : "Magazine Builder"}
              </AdminButton>
            </Link>
            <AdminButton variant="primary" onClick={openNewComposer}>
              <Plus className="h-4 w-4" />
              {hi ? "नया प्रकाशन" : "New Publication"}
            </AdminButton>
          </div>
        }
      />

      {migrationPending && (
        <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            {hi
              ? "Migration 064 अभी डेटाबेस में लागू नहीं हुआ है। मौजूदा सभी पत्रिकाएँ पूरी तरह सुरक्षित और सक्रिय हैं; स्वतंत्र प्रकाशन सहेजने हेतु Migration 064 की स्वीकृति आवश्यक है।"
              : "Migration 064 is not yet applied. All existing magazines remain active and intact; approve Migration 064 to enable independent publications."}
          </p>
        </div>
      )}

      {/* Honest KPI Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: hi ? "प्रकाशित पत्रिकाएँ" : "Published Magazines",
            value: `${publishedMagazineCount} / ${magazineCount}`,
            href: "/admin/magazine",
          },
          {
            label: hi ? "स्वतंत्र प्रकाशन" : "Independent Publications",
            value: counts.total,
          },
          {
            label: hi ? "प्रारूप व समीक्षा" : "Drafts & Review",
            value: (counts.draft || 0) + (counts.review || 0),
          },
          {
            label: hi ? "प्रकाशित (स्वतंत्र)" : "Published (Independent)",
            value: counts.published || 0,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4 space-y-1"
          >
            <p className="text-xs text-[var(--admin-text-muted)]">{card.label}</p>
            <p className="text-2xl font-bold text-[var(--admin-text)]">{card.value}</p>
            {card.href && (
              <Link href={card.href} className="text-[11px] text-[var(--admin-accent)] hover:underline inline-flex items-center gap-1">
                {hi ? "प्रबंधित करें" : "Manage"} <ExternalLink className="h-3 w-3" />
              </Link>
            )}
          </div>
        ))}
      </div>

      {/* Tabs & Filters */}
      <AdminTabs<PubTab>
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "all", label: hi ? `सभी (${counts.total})` : `All (${counts.total})` },
          { id: "draft", label: hi ? `प्रारूप (${counts.draft})` : `Drafts (${counts.draft})` },
          { id: "review", label: hi ? `समीक्षा (${counts.review})` : `Review (${counts.review})` },
          { id: "scheduled", label: hi ? `निर्धारित (${counts.scheduled})` : `Scheduled (${counts.scheduled})` },
          { id: "published", label: hi ? `प्रकाशित (${counts.published})` : `Published (${counts.published})` },
          { id: "archived", label: hi ? `संग्रहित (${counts.archived})` : `Archived (${counts.archived})` },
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
          <option value="all">{hi ? "सभी प्रकार" : "All types"}</option>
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

      {/* Table */}
      {loading ? (
        <AdminLoadingSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          icon={BookOpen}
          title={hi ? "कोई स्वतंत्र प्रकाशन नहीं" : "No independent publications yet"}
          description={
            hi
              ? "नया शोध प्रतिवेदन, विशेष स्टोरी, पुस्तिका या दस्तावेज जोड़ने के लिए 'नया प्रकाशन' चुनें। मौजूदा मासिक पत्रिकाएँ 'पत्रिका स्टूडियो' में उपलब्ध हैं।"
              : "Click 'New Publication' to create a report, special story, booklet, or document. Existing issues remain in Magazine Builder."
          }
        />
      ) : (
        <div className="overflow-x-auto border-t border-[var(--admin-border)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--admin-border)] text-[var(--admin-text-muted)]">
              <tr>
                <th className="py-3 pr-4">{hi ? "शीर्षक" : "Title"}</th>
                <th className="py-3 px-3">{hi ? "प्रकार" : "Type"}</th>
                <th className="py-3 px-3">{hi ? "प्रारूप" : "Format"}</th>
                <th className="py-3 px-3">{hi ? "स्थिति" : "Status"}</th>
                <th className="py-3 px-3">{hi ? "अद्यतन" : "Updated"}</th>
                <th className="py-3 pl-3 text-right">{hi ? "कार्रवाई" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-border)]">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--admin-surface-hover)]">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-[var(--admin-text)]">{p.title}</div>
                    <div className="text-[11px] font-mono text-[var(--admin-text-muted)]">/publications/{p.slug}</div>
                  </td>
                  <td className="py-3 px-3">{PUBLICATION_TYPE_LABELS[p.publication_type][hi ? "hi" : "en"]}</td>
                  <td className="py-3 px-3">{PUBLICATION_FORMAT_LABELS[p.format][hi ? "hi" : "en"]}</td>
                  <td className="py-3 px-3">
                    <AdminBadge
                      status={p.status === "published" ? "published" : p.status === "scheduled" ? "scheduled" : p.status === "archived" ? "archived" : "draft"}
                      label={PUBLICATION_STATUS_LABELS[p.status][hi ? "hi" : "en"]}
                    />
                  </td>
                  <td className="py-3 px-3 text-[var(--admin-text-muted)] whitespace-nowrap">
                    {formatAdminDateTime(p.updated_at, locale)}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <AdminButton size="sm" variant="secondary" onClick={() => openEditComposer(p)}>
                        {hi ? "संपादित करें" : "Edit"}
                      </AdminButton>
                      {canPublish && p.status !== "published" && (
                        <AdminButton size="sm" variant="primary" onClick={() => handleStatusChange(p, "published")}>
                          {hi ? "प्रकाशित करें" : "Publish"}
                        </AdminButton>
                      )}
                      {canPublish && p.status === "published" && (
                        <AdminButton size="sm" variant="secondary" onClick={() => handleStatusChange(p, "unpublished")}>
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

      {/* Composer Drawer */}
      {composerOpen && (
        <div className="fixed inset-0 z-[var(--admin-z-modal)] flex justify-end">
          <div className="fixed inset-0 bg-black/45" onClick={() => setComposerOpen(false)} />
          <div className="relative z-10 w-full max-w-xl bg-[var(--admin-surface)] border-l border-[var(--admin-border)] h-full overflow-y-auto admin-scroll p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] pb-3">
              <h2 className="text-base font-bold text-[var(--admin-text)]">
                {editingId ? (hi ? "प्रकाशन संपादित करें" : "Edit Publication") : hi ? "नया प्रकाशन" : "New Publication"}
              </h2>
              <button type="button" onClick={() => setComposerOpen(false)} className="p-1.5 rounded-lg hover:bg-[var(--admin-surface-hover)]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">{hi ? "शीर्षक *" : "Title *"}</label>
                <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} className="w-full" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{hi ? "उपशीर्षक" : "Subtitle"}</label>
                  <AdminInput value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className="w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{hi ? "URL स्लग" : "Slug"}</label>
                  <AdminInput value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="auto-from-title" className="w-full font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{hi ? "प्रकाशन प्रकार" : "Type"}</label>
                  <AdminSelect value={pubType} onChange={(e) => setPubType(e.target.value as PublicationType)} className="w-full">
                    {PUBLICATION_TYPES.map((t) => (
                      <option key={t} value={t}>{PUBLICATION_TYPE_LABELS[t][hi ? "hi" : "en"]}</option>
                    ))}
                  </AdminSelect>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{hi ? "प्रारूप" : "Format"}</label>
                  <AdminSelect value={format} onChange={(e) => setFormat(e.target.value as PublicationFormat)} className="w-full">
                    {PUBLICATION_FORMATS.map((f) => (
                      <option key={f} value={f}>{PUBLICATION_FORMAT_LABELS[f][hi ? "hi" : "en"]}</option>
                    ))}
                  </AdminSelect>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">{hi ? "सारांश" : "Summary"}</label>
                <textarea
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{hi ? "कवर छवि URL" : "Cover URL"}</label>
                  <AdminInput value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} className="w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{hi ? "डाउनलोड नीति" : "Download Policy"}</label>
                  <AdminSelect value={downloadPolicy} onChange={(e) => setDownloadPolicy(e.target.value as PublicationDownloadPolicy)} className="w-full">
                    {PUBLICATION_DOWNLOAD_POLICIES.map((dp) => (
                      <option key={dp} value={dp}>{DOWNLOAD_POLICY_LABELS[dp][hi ? "hi" : "en"]}</option>
                    ))}
                  </AdminSelect>
                </div>
              </div>
              {(format === "pdf" || format === "hybrid") && (
                <div>
                  <label className="block font-semibold mb-1">{hi ? "PDF URL" : "PDF URL"}</label>
                  <AdminInput value={pdfUrl} onChange={(e) => setPdfUrl(e.target.value)} className="w-full" />
                </div>
              )}
              {(format === "web" || format === "hybrid") && (
                <div>
                  <label className="block font-semibold mb-1">{hi ? "वेब सामग्री (अनुच्छेद खाली पंक्ति से अलग करें, ## शीर्षक हेतु)" : "Web Content"}</label>
                  <textarea
                    rows={6}
                    value={webContent}
                    onChange={(e) => setWebContent(e.target.value)}
                    className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] px-3 py-2 text-xs"
                  />
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{hi ? "विषय" : "Subject"}</label>
                  <AdminInput value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{hi ? "संस्थागत श्रेय" : "Institutional Credit"}</label>
                  <AdminInput value={credit} onChange={(e) => setCredit(e.target.value)} className="w-full" />
                </div>
              </div>
              <div className="border-t border-[var(--admin-border)] pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{hi ? "जारीकर्ता संस्था (RTI/दस्तावेज)" : "Issuing Authority"}</label>
                  <AdminInput value={issuingAuthority} onChange={(e) => setIssuingAuthority(e.target.value)} className="w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{hi ? "संदर्भ संख्या" : "Ref Number"}</label>
                  <AdminInput value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} className="w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{hi ? "दस्तावेज तिथि" : "Document Date"}</label>
                  <AdminInput type="date" value={documentDate} onChange={(e) => setDocumentDate(e.target.value)} className="w-full" />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--admin-border)]">
              <AdminButton variant="secondary" onClick={() => setComposerOpen(false)}>
                {hi ? "रद्द करें" : "Cancel"}
              </AdminButton>
              <AdminButton variant="primary" disabled={saving || migrationPending} onClick={handleSave}>
                {saving ? (hi ? "सहेजा जा रहा है..." : "Saving...") : hi ? "प्रारूप सहेजें" : "Save Draft"}
              </AdminButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
