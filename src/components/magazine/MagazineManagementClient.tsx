"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Edit2,
  Eye,
  EyeOff,
  FileUp,
  ImagePlus,
  LayoutList,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
} from "lucide-react";
import {
  HINDI_MONTHS,
  MAX_MAGAZINE_PDF_BYTES,
  formatBytes,
  formatEditionMonthYear,
  normalizeMagazineStatus,
  type MagazineEdition,
} from "@/lib/magazine/types";
import { extractPdfMetaAndCover } from "@/lib/magazine/pdfHelpers";
import {
  createMagazineUploadSession,
  createReplaceAssetUploadUrl,
  deleteMagazineEditionPermanently,
  finalizeMagazineUpload,
  finalizeReplaceCover,
  finalizeReplacePdf,
  getAllMagazineEditionsForManagement,
  publishMagazineEdition,
  scheduleMagazineEdition,
  setFeaturedMagazineEdition,
  triggerMagazineUpdateNotification,
  unpublishMagazineEdition,
  updateMagazineEditionMeta,
} from "@/lib/actions/magazineActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { useMfaStepUp } from "@/components/admin/security/MfaStepUpProvider";
import {
  AdminBadge,
  AdminButton,
  AdminDisclosure,
  AdminDropzone,
  AdminEmptyState,
  AdminInput,
  AdminMenu,
  AdminModal,
  AdminPageHeader,
  AdminPopover,
  AdminSelect,
  AdminTabs,
  type AdminMenuItem,
} from "@/components/admin/ui/primitives";
import { formatAdminDate, formatAdminDateTime, formatAdminNumber } from "@/lib/admin/i18n";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Props {
  initialEditions: MagazineEdition[];
  canPublish: boolean;
  canDelete: boolean;
  storage: {
    totalBytes: number;
    privateBytes: number;
    publishedBytes: number;
    fileCount: number;
    maxFileBytes: number;
  };
  logs: Array<{
    id: string;
    issue_id: string | null;
    event_type: string;
    status: string;
    message: string | null;
    created_at: string;
  }>;
  analyticsHref?: string;
  delegationSlot?: React.ReactNode;
}

type StatusTab = "all" | "published" | "draft" | "scheduled";
type WizardStep = 1 | 2 | 3 | 4 | 5;

export default function MagazineManagementClient({
  initialEditions,
  canPublish,
  canDelete,
  storage: initialStorage,
  logs: initialLogs,
  analyticsHref = "/admin/magazine/analytics",
  delegationSlot,
}: Props) {
  const router = useRouter();
  const { t, locale } = useAdmin();
  const { runWithMfaRetry } = useMfaStepUp();

  const [editions, setEditions] = useState<MagazineEdition[]>(initialEditions);
  const [storage, setStorage] = useState(initialStorage);
  const [logs, setLogs] = useState(initialLogs);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [search, setSearch] = useState("");
  const [filterMonth, setFilterMonth] = useState("all");
  const [filterYear, setFilterYear] = useState("all");

  // 5-Step Create Issue Wizard
  const now = new Date();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);
  const [upMonth, setUpMonth] = useState(now.getMonth() + 1);
  const [upYear, setUpYear] = useState(now.getFullYear());
  const [upLabel, setUpLabel] = useState("");
  const [upPdfFile, setUpPdfFile] = useState<File | null>(null);
  const [upCustomCover, setUpCustomCover] = useState<File | null>(null);
  const [upCoverPreviewUrl, setUpCoverPreviewUrl] = useState<string | null>(null);
  const [upPageCount, setUpPageCount] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [upStatusText, setUpStatusText] = useState("");
  const [createdDraftId, setCreatedDraftId] = useState<string | null>(null);
  const [customCoverPreview, setCustomCoverPreview] = useState<string | null>(null);

  // Contextual modals
  const [scheduleTarget, setScheduleTarget] = useState<MagazineEdition | null>(null);
  const [scheduleDateTime, setScheduleDateTime] = useState("");
  const [editTarget, setEditTarget] = useState<MagazineEdition | null>(null);
  const [editMonth, setEditMonth] = useState(1);
  const [editYear, setEditYear] = useState(now.getFullYear());
  const [editLabel, setEditLabel] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<MagazineEdition | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  const [busyId, setBusyId] = useState<string | null>(null);
  const replacePdfInputRef = useRef<HTMLInputElement | null>(null);
  const replaceCoverInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetRef = useRef<MagazineEdition | null>(null);

  const refreshData = async () => {
    setRefreshing(true);
    try {
      const fresh = await getAllMagazineEditionsForManagement();
      setEditions(fresh.editions);
      setStorage(fresh.storage);
      setLogs(fresh.logs);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not refresh");
    } finally {
      setRefreshing(false);
    }
  };

  const resetWizard = () => {
    setWizardStep(1);
    setUpMonth(now.getMonth() + 1);
    setUpYear(now.getFullYear());
    setUpLabel("");
    setUpPdfFile(null);
    setUpCustomCover(null);
    setUpCoverPreviewUrl(null);
    setCustomCoverPreview(null);
    setUpPageCount(0);
    setUpStatusText("");
    setCreatedDraftId(null);
  };

  const counts = useMemo(() => {
    const published = editions.filter((e) => normalizeMagazineStatus(e.status) === "published").length;
    const draft = editions.filter((e) => {
      const st = normalizeMagazineStatus(e.status);
      return st === "draft" || st === "unpublished";
    }).length;
    const scheduled = editions.filter((e) => normalizeMagazineStatus(e.status) === "scheduled").length;
    return { all: editions.length, published, draft, scheduled };
  }, [editions]);

  const years = useMemo(() => {
    const set = new Set<number>();
    for (const e of editions) if (e.year) set.add(e.year);
    return Array.from(set).sort((a, b) => b - a);
  }, [editions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return editions.filter((ed) => {
      const st = normalizeMagazineStatus(ed.status);
      if (statusTab === "published" && st !== "published") return false;
      if (statusTab === "draft" && st !== "draft" && st !== "unpublished") return false;
      if (statusTab === "scheduled" && st !== "scheduled") return false;
      if (filterMonth !== "all" && String(ed.month || "") !== filterMonth) return false;
      if (filterYear !== "all" && String(ed.year || "") !== filterYear) return false;
      if (q) {
        const text = `${ed.title} ${ed.slug} ${ed.edition_label || ""} ${formatEditionMonthYear(ed.month, ed.year, ed.title)}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [editions, statusTab, search, filterMonth, filterYear]);

  const handleSelectPdf = async (file: File | null) => {
    setUpPdfFile(file);
    setUpCoverPreviewUrl(null);
    setUpPageCount(0);
    if (!file) return;
    if (file.size > MAX_MAGAZINE_PDF_BYTES) {
      toast.error(
        locale === "hi"
          ? `अधिकतम आकार ${formatBytes(MAX_MAGAZINE_PDF_BYTES)} हो सकता है।`
          : `Maximum file size is ${formatBytes(MAX_MAGAZINE_PDF_BYTES)}.`
      );
      setUpPdfFile(null);
      return;
    }
    setUpStatusText(locale === "hi" ? "PDF सत्यापित हो रही है..." : "Validating PDF…");
    try {
      const meta = await extractPdfMetaAndCover(file);
      setUpPageCount(meta.pageCount);
      setUpCoverPreviewUrl(meta.coverPreviewUrl);
      setUpStatusText(
        locale === "hi" ? `${meta.pageCount} पृष्ठ सत्यापित` : `${meta.pageCount} pages verified`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PDF validation failed");
      setUpPdfFile(null);
      setUpStatusText("");
    }
  };

  const handleSelectCustomCover = (file: File | null) => {
    setUpCustomCover(file);
    if (customCoverPreview) URL.revokeObjectURL(customCoverPreview);
    setCustomCoverPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleSaveDraftUpload = async (): Promise<string | null> => {
    if (!upPdfFile) {
      toast.error(locale === "hi" ? "कृपया PDF फ़ाइल चुनें।" : "Please select a PDF file.");
      return null;
    }
    setUploading(true);
    try {
      setUpStatusText(locale === "hi" ? "कवर तैयार किया जा रहा है..." : "Preparing cover…");
      let coverBlob: Blob | null = upCustomCover;
      let pageCount = upPageCount;

      if (!pageCount || !coverBlob) {
        const meta = await extractPdfMetaAndCover(upPdfFile);
        pageCount = meta.pageCount;
        if (!coverBlob) coverBlob = meta.coverBlob;
      }

      setUpStatusText(locale === "hi" ? "सुरक्षित अपलोड सत्र बन रहा है..." : "Starting secure upload…");
      const session = await createMagazineUploadSession({
        month: upMonth,
        year: upYear,
        editionLabel: upLabel || undefined,
        pdfFileName: upPdfFile.name,
        pdfFileSize: upPdfFile.size,
        coverMimeType: coverBlob.type || "image/webp",
      });

      setUpStatusText(locale === "hi" ? "PDF निजी संग्रह में अपलोड हो रही है..." : "Uploading PDF privately…");
      const pdfRes = await fetch(session.pdfSignedUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/pdf" },
        body: upPdfFile,
      });
      if (!pdfRes.ok) throw new Error("Failed to upload PDF");

      let uploadedCoverPath: string | null = null;
      if (session.coverSignedUrl && session.coverPath && coverBlob) {
        setUpStatusText(locale === "hi" ? "कवर अपलोड हो रहा है..." : "Uploading cover…");
        const covRes = await fetch(session.coverSignedUrl, {
          method: "PUT",
          headers: { "Content-Type": coverBlob.type || "image/webp" },
          body: coverBlob,
        });
        if (covRes.ok) uploadedCoverPath = session.coverPath;
      }

      await finalizeMagazineUpload({
        issueId: session.issueId,
        pdfPath: session.pdfPath,
        pdfFileSize: upPdfFile.size,
        pageCount,
        coverPath: uploadedCoverPath,
      });

      setCreatedDraftId(session.issueId);
      setUpStatusText("");
      await refreshData();
      toast.success(locale === "hi" ? "अंक प्रारूप के रूप में सहेजा गया।" : "Issue saved as draft.");
      return session.issueId;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = async (ed: MagazineEdition) => {
    setBusyId(ed.id);
    try {
      const res = await publishMagazineEdition(ed.id);
      if (res.warning) toast.warning(res.warning);
      else toast.success(locale === "hi" ? "पत्रिका अंक प्रकाशित हुआ।" : "Issue published.");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishCreatedDraft = async () => {
    let targetId = createdDraftId;
    if (!targetId) {
      targetId = await handleSaveDraftUpload();
    }
    if (!targetId) return;
    setUploading(true);
    try {
      const res = await publishMagazineEdition(targetId);
      if (res.warning) toast.warning(res.warning);
      else toast.success(locale === "hi" ? "अंक सफलतापूर्वक प्रकाशित हुआ।" : "Issue published.");
      await refreshData();
      setWizardOpen(false);
      resetWizard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setUploading(false);
    }
  };

  const handleUnpublish = async (ed: MagazineEdition) => {
    setBusyId(ed.id);
    try {
      await unpublishMagazineEdition(ed.id);
      toast.success(locale === "hi" ? "अंक अप्रकाशित किया गया।" : "Issue unpublished.");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to unpublish");
    } finally {
      setBusyId(null);
    }
  };

  const handleFeature = async (ed: MagazineEdition) => {
    setBusyId(ed.id);
    try {
      await setFeaturedMagazineEdition(ed.id, !ed.is_featured);
      toast.success(t("common.saved"));
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update");
    } finally {
      setBusyId(null);
    }
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleTarget || !scheduleDateTime) return;
    setBusyId(scheduleTarget.id);
    try {
      await scheduleMagazineEdition(scheduleTarget.id, new Date(scheduleDateTime).toISOString());
      toast.success(locale === "hi" ? "प्रकाशन निर्धारित किया गया।" : "Issue scheduled.");
      setScheduleTarget(null);
      setScheduleDateTime("");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to schedule");
    } finally {
      setBusyId(null);
    }
  };

  const handleEditMetaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setBusyId(editTarget.id);
    try {
      await updateMagazineEditionMeta({
        issueId: editTarget.id,
        month: editMonth,
        year: editYear,
        editionLabel: editLabel || null,
      });
      toast.success(t("common.saved"));
      setEditTarget(null);
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleReplacePdfSelected = async (file: File | null) => {
    const target = replaceTargetRef.current;
    if (!file || !target) return;
    setBusyId(target.id);
    try {
      const meta = await extractPdfMetaAndCover(file);
      const up = await createReplaceAssetUploadUrl({
        issueId: target.id,
        kind: "pdf",
        fileName: file.name,
        fileSize: file.size,
        mimeType: "application/pdf",
      });
      const res = await fetch(up.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/pdf" },
        body: file,
      });
      if (!res.ok) throw new Error("PDF replacement upload failed");

      let coverPath: string | null = null;
      const covUp = await createReplaceAssetUploadUrl({
        issueId: target.id,
        kind: "cover",
        fileName: "cover.webp",
        fileSize: meta.coverBlob.size,
        mimeType: "image/webp",
      });
      const covRes = await fetch(covUp.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/webp" },
        body: meta.coverBlob,
      });
      if (covRes.ok) coverPath = covUp.storagePath;

      await finalizeReplacePdf({
        issueId: target.id,
        pdfPath: up.storagePath,
        revision: up.revision,
        pageCount: meta.pageCount,
        pdfFileSize: file.size,
        coverPath,
      });
      toast.success(locale === "hi" ? "PDF और कवर अद्यतन हुए।" : "PDF & cover replaced.");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Replace failed");
    } finally {
      setBusyId(null);
      if (replacePdfInputRef.current) replacePdfInputRef.current.value = "";
    }
  };

  const handleReplaceCoverSelected = async (file: File | null) => {
    const target = replaceTargetRef.current;
    if (!file || !target) return;
    setBusyId(target.id);
    try {
      const up = await createReplaceAssetUploadUrl({
        issueId: target.id,
        kind: "cover",
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || "image/webp",
      });
      const res = await fetch(up.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "image/webp" },
        body: file,
      });
      if (!res.ok) throw new Error("Cover upload failed");
      await finalizeReplaceCover({
        issueId: target.id,
        coverPath: up.storagePath,
        revision: up.revision,
      });
      toast.success(locale === "hi" ? "कवर अद्यतन हुआ।" : "Cover updated.");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cover replace failed");
    } finally {
      setBusyId(null);
      if (replaceCoverInputRef.current) replaceCoverInputRef.current.value = "";
    }
  };

  const handleNotifyCorrection = async (ed: MagazineEdition) => {
    setBusyId(ed.id);
    try {
      const res = await triggerMagazineUpdateNotification(ed.id);
      toast.success(res.ok ? (locale === "hi" ? "सूचना भेजी गई।" : "Notification sent.") : "Issue sending update.");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Notification failed");
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!deleteTarget || deleteConfirmText !== "DELETE") return;
    setBusyId(deleteTarget.id);
    try {
      const res = await runWithMfaRetry(
        {
          actionLabel:
            locale === "hi"
              ? "पत्रिका अंक स्थायी रूप से हटाएँ"
              : "Permanently delete magazine issue",
          targetName: deleteTarget.title,
        },
        () => deleteMagazineEditionPermanently(deleteTarget.id)
      );
      if ("cancelled" in res && res.cancelled) return;
      if (!res.ok) {
        const msg =
          locale === "hi"
            ? res.error
            : ("errorEn" in res && typeof res.errorEn === "string" && res.errorEn) || res.error;
        toast.error(msg || (locale === "hi" ? "पत्रिका अंक हटाया नहीं जा सका।" : "Delete failed."));
        return;
      }
      toast.success(locale === "hi" ? "पत्रिका अंक हटाया गया।" : "Issue permanently deleted.");
      setDeleteTarget(null);
      setDeleteConfirmText("");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  };

  const wizardSteps: Array<{ num: WizardStep; label: string }> = [
    { num: 1, label: t("mag.stepDetails") },
    { num: 2, label: t("mag.stepFiles") },
    { num: 3, label: t("mag.stepPreview") },
    { num: 4, label: t("mag.stepReview") },
    { num: 5, label: t("mag.stepPublish") },
  ];

  const activeFilterCount = (filterMonth !== "all" ? 1 : 0) + (filterYear !== "all" ? 1 : 0);
  const MONTH_OPTIONS = HINDI_MONTHS.slice(1).map((label, idx) => ({ value: idx + 1, label }));
  const selectedMonthLabel = HINDI_MONTHS[upMonth] || String(upMonth);
  const finalPreviewCover = customCoverPreview || upCoverPreviewUrl;

  return (
    <div className="space-y-6">
      {/* Hidden inputs for contextual replace actions */}
      <input
        ref={replacePdfInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => handleReplacePdfSelected(e.target.files?.[0] || null)}
      />
      <input
        ref={replaceCoverInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handleReplaceCoverSelected(e.target.files?.[0] || null)}
      />

      <AdminPageHeader
        title={t("nav.magazineStudio")}
        subtitle={
          locale === "hi"
            ? "डिजिटल पत्रिका अंकों की लाइब्रेरी, पूर्वावलोकन और सुरक्षित प्रकाशन"
            : "Visual library of digital issues, previews, and controlled publishing"
        }
        actions={
          <AdminButton
            variant="primary"
            onClick={() => {
              resetWizard();
              setWizardOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("mag.newIssue")}
          </AdminButton>
        }
      />

      {/* Status tabs + quiet analytics link */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <AdminTabs<StatusTab>
          active={statusTab}
          onChange={setStatusTab}
          className="flex-1"
          tabs={[
            { id: "all", label: t("mag.tabAll"), count: counts.all },
            { id: "published", label: t("mag.tabPublished"), count: counts.published },
            { id: "draft", label: t("mag.tabDraft"), count: counts.draft },
            { id: "scheduled", label: t("mag.tabScheduled"), count: counts.scheduled },
          ]}
        />
        <Link
          href={analyticsHref}
          className="inline-flex items-center gap-1.5 pb-2 text-xs font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] shrink-0"
        >
          <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t("mag.tabAnalytics")}</span>
        </Link>
      </div>

      {/* Slim toolbar: Search + optional Month/Year filter popover */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
          <AdminInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={locale === "hi" ? "अंक खोजें..." : "Search issues..."}
            className="pl-9"
          />
        </div>
        <AdminPopover triggerLabel={t("common.filter")} icon={SlidersHorizontal} activeCount={activeFilterCount}>
          {(close) => (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                  {locale === "hi" ? "माह" : "Month"}
                </label>
                <AdminSelect value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} className="w-full">
                  <option value="all">{t("common.all")}</option>
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.value} value={String(m.value)}>{m.label}</option>
                  ))}
                </AdminSelect>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                  {locale === "hi" ? "वर्ष" : "Year"}
                </label>
                <AdminSelect value={filterYear} onChange={(e) => setFilterYear(e.target.value)} className="w-full">
                  <option value="all">{t("common.all")}</option>
                  {years.map((y) => (
                    <option key={y} value={String(y)}>{y}</option>
                  ))}
                </AdminSelect>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--admin-border)]">
                <button
                  type="button"
                  onClick={() => {
                    setFilterMonth("all");
                    setFilterYear("all");
                  }}
                  className="text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] cursor-pointer"
                >
                  {locale === "hi" ? "रीसेट" : "Reset"}
                </button>
                <AdminButton size="sm" variant="secondary" onClick={close}>
                  {locale === "hi" ? "लागू करें" : "Done"}
                </AdminButton>
              </div>
            </div>
          )}
        </AdminPopover>
        <AdminButton variant="ghost" size="sm" onClick={refreshData} disabled={refreshing} aria-label={t("common.refresh")}>
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} aria-hidden="true" />
        </AdminButton>
      </div>

      {/* Visual Magazine Cover Library */}
      {filtered.length === 0 ? (
        <AdminEmptyState
          icon={BookOpen}
          title={locale === "hi" ? "कोई पत्रिका अंक नहीं मिला" : "No magazine issues found"}
          description={
            locale === "hi"
              ? "नया डिजिटल अंक जोड़ने के लिए ऊपर 'नया अंक' पर क्लिक करें।"
              : "Click New Issue above to create your next digital magazine edition."
          }
          action={
            <AdminButton
              variant="primary"
              onClick={() => {
                resetWizard();
                setWizardOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("mag.newIssue")}
            </AdminButton>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((ed) => {
            const st = normalizeMagazineStatus(ed.status);
            const label = formatEditionMonthYear(ed.month, ed.year, ed.title, ed.edition_label);
            const isBusy = busyId === ed.id;

            const menuItems: AdminMenuItem[] = [
              {
                label: t("common.preview"),
                icon: Eye,
                onSelect: () => router.push(`/admin/magazine/preview/${ed.id}`),
              },
              ...(canDelete
                ? [
                    {
                      label: locale === "hi" ? "विषय-सूची बिल्डर" : "Issue builder",
                      icon: LayoutList,
                      onSelect: () => router.push(`/admin/magazine/builder/${ed.id}`),
                    },
                  ]
                : []),
              {
                label: locale === "hi" ? "विवरण संपादित करें" : "Edit details",
                icon: Edit2,
                onSelect: () => {
                  setEditTarget(ed);
                  setEditMonth(ed.month || now.getMonth() + 1);
                  setEditYear(ed.year || now.getFullYear());
                  setEditLabel(ed.edition_label || "");
                },
              },
              {
                label: locale === "hi" ? "PDF बदलें" : "Replace PDF",
                icon: FileUp,
                onSelect: () => {
                  replaceTargetRef.current = ed;
                  replacePdfInputRef.current?.click();
                },
              },
              {
                label: locale === "hi" ? "कवर बदलें" : "Replace cover",
                icon: ImagePlus,
                onSelect: () => {
                  replaceTargetRef.current = ed;
                  replaceCoverInputRef.current?.click();
                },
              },
              ...(canPublish
                ? [
                    {
                      label: st === "published"
                        ? locale === "hi" ? "अप्रकाशित करें" : "Unpublish"
                        : locale === "hi" ? "प्रकाशित करें" : "Publish now",
                      icon: st === "published" ? EyeOff : CheckCircle2,
                      dividerBefore: true,
                      onSelect: () => (st === "published" ? handleUnpublish(ed) : handlePublish(ed)),
                    },
                    {
                      label: locale === "hi" ? "निर्धारित करें" : "Schedule",
                      icon: CalendarClock,
                      onSelect: () => {
                        setScheduleTarget(ed);
                        setScheduleDateTime(ed.scheduled_at ? ed.scheduled_at.slice(0, 16) : "");
                      },
                    },
                    {
                      label: ed.is_featured
                        ? locale === "hi" ? "विशेषांक से हटाएँ" : "Unfeature"
                        : locale === "hi" ? "विशेषांक बनाएँ" : "Mark featured",
                      icon: Star,
                      onSelect: () => handleFeature(ed),
                    },
                    ...(st === "published"
                      ? [
                          {
                            label: locale === "hi" ? "अद्यतन सूचना भेजें" : "Notify readers",
                            icon: Bell,
                            onSelect: () => handleNotifyCorrection(ed),
                          },
                        ]
                      : []),
                  ]
                : []),
              ...(canDelete
                ? [
                    {
                      label: t("common.delete"),
                      icon: Trash2,
                      danger: true,
                      dividerBefore: true,
                      onSelect: () => {
                        setDeleteTarget(ed);
                        setDeleteConfirmText("");
                      },
                    },
                  ]
                : []),
            ];

            return (
              <article key={ed.id} className="group flex flex-col">
                <Link
                  href={`/admin/magazine/preview/${ed.id}`}
                  className="relative block aspect-[3/4] w-full overflow-hidden rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] transition-colors group-hover:border-[var(--admin-border-strong)]"
                >
                  {ed.cover_image ? (
                    <Image
                      src={ed.cover_image}
                      alt={label}
                      fill
                      sizes="(max-width: 640px) 45vw, (max-width: 1024px) 28vw, 220px"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[var(--admin-text-muted)]/60">
                      <BookOpen className="h-8 w-8" aria-hidden="true" />
                    </div>
                  )}
                  {isBusy && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                      <Loader2 className="h-5 w-5 animate-spin text-white" aria-hidden="true" />
                    </div>
                  )}
                </Link>

                <div className="mt-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/magazine/preview/${ed.id}`}
                      className="block truncate font-serif text-[14px] font-semibold text-[var(--admin-text)] group-hover:text-[var(--admin-accent)]"
                    >
                      {label}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <AdminBadge
                        status={st}
                        dot
                        label={
                          st === "published"
                            ? t("mag.tabPublished")
                            : st === "scheduled"
                              ? t("mag.tabScheduled")
                              : t("mag.tabDraft")
                        }
                      />
                      {ed.is_featured && (
                        <Star className="h-3 w-3 text-amber-500 fill-amber-500" aria-label="Featured" />
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--admin-text-muted)] tabular-nums">
                      {ed.page_count ? `${formatAdminNumber(ed.page_count, locale)} ${locale === "hi" ? "पृष्ठ" : "p."}` : "—"}
                      {ed.published_at
                        ? ` · ${formatAdminDate(ed.published_at, locale)}`
                        : ed.scheduled_at
                          ? ` · ${formatAdminDate(ed.scheduled_at, locale)}`
                          : ""}
                    </p>
                  </div>

                  <AdminMenu items={menuItems} label={t("common.actions")} className="shrink-0 -mr-1" />
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Unobtrusive Founder Delegation & Storage/Logs Disclosures */}
      <div className="space-y-3 pt-4 border-t border-[var(--admin-border)]">
        {delegationSlot}
        <AdminDisclosure
          title={locale === "hi" ? "भंडारण एवं प्रकाशन लॉग" : "Storage & activity log"}
          summary={`${formatAdminNumber(storage.fileCount, locale)} ${locale === "hi" ? "फ़ाइलें" : "files"} · ${formatBytes(storage.totalBytes)}`}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <p className="text-[var(--admin-text-muted)]">{locale === "hi" ? "निजी प्रारूप भंडारण" : "Private draft storage"}</p>
                <p className="mt-0.5 font-medium text-[var(--admin-text)] tabular-nums">{formatBytes(storage.privateBytes)}</p>
              </div>
              <div>
                <p className="text-[var(--admin-text-muted)]">{locale === "hi" ? "प्रकाशित भंडारण" : "Published storage"}</p>
                <p className="mt-0.5 font-medium text-[var(--admin-text)] tabular-nums">{formatBytes(storage.publishedBytes)}</p>
              </div>
              <div>
                <p className="text-[var(--admin-text-muted)]">{locale === "hi" ? "अधिकतम PDF सीमा" : "Max PDF limit"}</p>
                <p className="mt-0.5 font-medium text-[var(--admin-text)] tabular-nums">{formatBytes(storage.maxFileBytes)}</p>
              </div>
            </div>
            {logs.length > 0 && (
              <div className="divide-y divide-[var(--admin-border)] border-t border-[var(--admin-border)] pt-2">
                {logs.slice(0, 8).map((l) => (
                  <div key={l.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                    <span className="text-[var(--admin-text)] truncate">{l.message || l.event_type}</span>
                    <span className="shrink-0 text-[var(--admin-text-muted)] tabular-nums">
                      {formatAdminDateTime(l.created_at, locale)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </AdminDisclosure>
      </div>

      {/* 5-Step Create Issue Wizard */}
      <AdminModal
        open={wizardOpen}
        title={t("mag.newIssue")}
        onClose={() => {
          if (!uploading) {
            setWizardOpen(false);
            resetWizard();
          }
        }}
        maxWidth="max-w-xl"
      >
        <div className="space-y-5">
          {/* Calm Step Progress Bar */}
          <ol className="flex items-center justify-between gap-1 text-[11px] overflow-x-auto pb-1">
            {wizardSteps.map((s) => {
              const done = wizardStep > s.num;
              const current = wizardStep === s.num;
              return (
                <li key={s.num} className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={cn(
                      "inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums",
                      done
                        ? "bg-emerald-600 text-white"
                        : current
                          ? "bg-[var(--admin-accent)] text-white"
                          : "bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)]"
                    )}
                  >
                    {done ? <Check className="h-3 w-3" aria-hidden="true" /> : s.num}
                  </span>
                  <span className={cn("hidden sm:inline", current ? "font-medium text-[var(--admin-text)]" : "text-[var(--admin-text-muted)]")}>
                    {s.label}
                  </span>
                </li>
              );
            })}
          </ol>

          {/* Step 1: Issue Details */}
          {wizardStep === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                    {locale === "hi" ? "माह" : "Month"}
                  </label>
                  <AdminSelect value={upMonth} onChange={(e) => setUpMonth(Number(e.target.value))} className="w-full">
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </AdminSelect>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                    {locale === "hi" ? "वर्ष" : "Year"}
                  </label>
                  <AdminInput
                    type="number"
                    min={2020}
                    max={2100}
                    value={upYear}
                    onChange={(e) => setUpYear(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                  {locale === "hi" ? "अंक उप-शीर्षक (वैकल्पिक)" : "Edition label (optional)"}
                </label>
                <AdminInput
                  value={upLabel}
                  onChange={(e) => setUpLabel(e.target.value)}
                  placeholder={locale === "hi" ? "जैसे: विशेषांक, दीपावली अंक" : "e.g., Special Annual Issue"}
                />
              </div>
            </div>
          )}

          {/* Step 2: Cover & PDF (Contextual upload guidance shown ONLY here) */}
          {wizardStep === 2 && (
            <div className="space-y-4">
              <AdminDropzone
                accept="application/pdf"
                label={
                  upPdfFile
                    ? upPdfFile.name
                    : locale === "hi"
                      ? "पत्रिका PDF यहाँ छोड़ें या चुनें"
                      : "Drop magazine PDF here, or click to select"
                }
                hint={
                  upStatusText ||
                  (locale === "hi"
                    ? `केवल PDF · अधिकतम ${formatBytes(storage.maxFileBytes)} · पहले ड्राफ्ट के रूप में सुरक्षित रहेगा`
                    : `PDF only · Up to ${formatBytes(storage.maxFileBytes)} · Stored privately until published`)
                }
                onFiles={(files) => handleSelectPdf(files[0] || null)}
                busy={uploading}
              />

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                  {locale === "hi" ? "कस्टम कवर छवि (वैकल्पिक — अन्यथा PDF के पृष्ठ 1 से बनेगा)" : "Custom cover image (optional — defaults to PDF page 1)"}
                </label>
                <AdminDropzone
                  accept="image/jpeg,image/png,image/webp"
                  label={
                    upCustomCover
                      ? upCustomCover.name
                      : locale === "hi"
                        ? "कवर छवि चुनें (JPG, PNG, WebP)"
                        : "Choose cover image (JPG, PNG, WebP)"
                  }
                  onFiles={(files) => handleSelectCustomCover(files[0] || null)}
                  className="py-4"
                />
              </div>
            </div>
          )}

          {/* Step 3: Preview */}
          {wizardStep === 3 && (
            <div className="flex flex-col sm:flex-row items-center gap-5 py-2">
              <div className="relative h-56 w-40 shrink-0 overflow-hidden rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]">
                {finalPreviewCover ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={finalPreviewCover} alt="Cover preview" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[var(--admin-text-muted)]">
                    <BookOpen className="h-8 w-8" aria-hidden="true" />
                  </div>
                )}
              </div>
              <div className="space-y-1.5 text-center sm:text-left">
                <h3 className="font-serif text-lg font-semibold text-[var(--admin-text)]">
                  {selectedMonthLabel} {upYear}
                </h3>
                {upLabel && <p className="text-sm text-[var(--admin-text-muted)]">{upLabel}</p>}
                <p className="text-xs text-[var(--admin-text-muted)] tabular-nums">
                  {upPageCount} {locale === "hi" ? "पृष्ठ" : "pages"} · {upPdfFile ? formatBytes(upPdfFile.size) : ""}
                </p>
              </div>
            </div>
          )}

          {/* Step 4: Review */}
          {wizardStep === 4 && (
            <dl className="divide-y divide-[var(--admin-border)] rounded-xl border border-[var(--admin-border)] text-sm">
              <div className="flex justify-between px-4 py-2.5">
                <dt className="text-[var(--admin-text-muted)]">{locale === "hi" ? "अंक" : "Edition"}</dt>
                <dd className="font-medium text-[var(--admin-text)]">{selectedMonthLabel} {upYear}{upLabel ? ` · ${upLabel}` : ""}</dd>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <dt className="text-[var(--admin-text-muted)]">{locale === "hi" ? "PDF फ़ाइल" : "PDF File"}</dt>
                <dd className="font-medium text-[var(--admin-text)] truncate max-w-[240px]">{upPdfFile?.name || "—"}</dd>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <dt className="text-[var(--admin-text-muted)]">{locale === "hi" ? "पृष्ठ संख्या" : "Pages"}</dt>
                <dd className="font-medium text-[var(--admin-text)] tabular-nums">{upPageCount}</dd>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <dt className="text-[var(--admin-text-muted)]">{locale === "hi" ? "कवर स्रोत" : "Cover source"}</dt>
                <dd className="font-medium text-[var(--admin-text)]">
                  {upCustomCover ? (locale === "hi" ? "कस्टम छवि" : "Custom image") : (locale === "hi" ? "PDF पृष्ठ 1" : "PDF page 1")}
                </dd>
              </div>
            </dl>
          )}

          {/* Step 5: Publish */}
          {wizardStep === 5 && (
            <div className="space-y-4 text-center py-3">
              <p className="text-sm text-[var(--admin-text)]">
                {canPublish
                  ? locale === "hi"
                    ? "आप इस अंक को अभी ड्राफ्ट के रूप में सहेज सकते हैं या सीधे प्रकाशित कर सकते हैं।"
                    : "Save this issue privately as a draft or publish it immediately."
                  : locale === "hi"
                    ? "यह अंक निजी ड्राफ्ट के रूप में सहेजा जाएगा। अंतिम प्रकाशन संस्थापक या प्रत्यायोजित संपादक द्वारा किया जाएगा।"
                    : "This issue will be stored privately as a draft for Founder or delegated publication."}
              </p>
              {upStatusText && <p className="text-xs text-[var(--admin-accent)]">{upStatusText}</p>}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <AdminButton
                  variant={canPublish ? "secondary" : "primary"}
                  disabled={uploading}
                  onClick={async () => {
                    const id = await handleSaveDraftUpload();
                    if (id) {
                      setWizardOpen(false);
                      resetWizard();
                    }
                  }}
                >
                  {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  {locale === "hi" ? "प्रारूप सहेजें" : "Save as Draft"}
                </AdminButton>
                {canPublish && (
                  <AdminButton variant="primary" disabled={uploading} onClick={handlePublishCreatedDraft}>
                    {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    {locale === "hi" ? "अभी प्रकाशित करें" : "Publish Now"}
                  </AdminButton>
                )}
              </div>
            </div>
          )}

          {/* Stepper Navigation */}
          <div className="flex items-center justify-between pt-3 border-t border-[var(--admin-border)]">
            <AdminButton
              variant="ghost"
              disabled={wizardStep === 1 || uploading}
              onClick={() => setWizardStep((s) => (Math.max(1, s - 1) as WizardStep))}
            >
              {t("common.previous")}
            </AdminButton>
            {wizardStep < 5 && (
              <AdminButton
                variant="primary"
                disabled={wizardStep === 2 && !upPdfFile}
                onClick={() => setWizardStep((s) => (Math.min(5, s + 1) as WizardStep))}
              >
                {t("common.next")}
              </AdminButton>
            )}
          </div>
        </div>
      </AdminModal>

      {/* Edit Metadata Modal */}
      <AdminModal
        open={Boolean(editTarget)}
        title={locale === "hi" ? "अंक विवरण संपादित करें" : "Edit issue details"}
        onClose={() => setEditTarget(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleEditMetaSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">{locale === "hi" ? "माह" : "Month"}</label>
              <AdminSelect value={editMonth} onChange={(e) => setEditMonth(Number(e.target.value))} className="w-full">
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </AdminSelect>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">{locale === "hi" ? "वर्ष" : "Year"}</label>
              <AdminInput type="number" value={editYear} onChange={(e) => setEditYear(Number(e.target.value))} />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">{locale === "hi" ? "उप-शीर्षक" : "Edition label"}</label>
            <AdminInput value={editLabel} onChange={(e) => setEditLabel(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <AdminButton variant="secondary" onClick={() => setEditTarget(null)}>{t("common.cancel")}</AdminButton>
            <AdminButton variant="primary" type="submit" disabled={Boolean(busyId)}>{t("common.save")}</AdminButton>
          </div>
        </form>
      </AdminModal>

      {/* Schedule Modal */}
      <AdminModal
        open={Boolean(scheduleTarget)}
        title={locale === "hi" ? "प्रकाशन निर्धारित करें" : "Schedule publication"}
        onClose={() => setScheduleTarget(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleScheduleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">{t("common.istNote")}</label>
            <AdminInput
              type="datetime-local"
              value={scheduleDateTime}
              onChange={(e) => setScheduleDateTime(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <AdminButton variant="secondary" onClick={() => setScheduleTarget(null)}>{t("common.cancel")}</AdminButton>
            <AdminButton variant="primary" type="submit" disabled={Boolean(busyId)}>{t("common.save")}</AdminButton>
          </div>
        </form>
      </AdminModal>

      {/* Permanent Delete Confirmation (Founder only) */}
      <AdminModal
        open={Boolean(deleteTarget)}
        title={locale === "hi" ? "पत्रिका अंक स्थायी रूप से हटाएँ?" : "Permanently delete issue?"}
        onClose={() => setDeleteTarget(null)}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--admin-text-muted)]">
            {locale === "hi"
              ? "पुष्टि करने के लिए नीचे DELETE लिखें।"
              : "Type DELETE below to confirm permanent removal."}
          </p>
          <AdminInput
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="DELETE"
          />
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setDeleteTarget(null)}>{t("common.cancel")}</AdminButton>
            <AdminButton
              variant="danger"
              disabled={deleteConfirmText !== "DELETE" || Boolean(busyId)}
              onClick={handlePermanentDelete}
            >
              {t("common.delete")}
            </AdminButton>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
