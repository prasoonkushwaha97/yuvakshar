"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  FileUp,
  ImagePlus,
  Loader2,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  HINDI_MONTHS,
  MAX_MAGAZINE_PDF_BYTES,
  formatBytes,
  formatEditionMonthYear,
  getStatusLabelHi,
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
import { toast } from "sonner";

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
}

export default function MagazineManagementClient({
  initialEditions,
  canPublish,
  canDelete,
  storage: initialStorage,
  logs: initialLogs,
  analyticsHref = "/admin/magazine/analytics",
}: Props) {
  const [editions, setEditions] = useState<MagazineEdition[]>(initialEditions);
  const [storage, setStorage] = useState(initialStorage);
  const [logs, setLogs] = useState(initialLogs);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterMonth, setFilterMonth] = useState("all");
  const [filterYear, setFilterYear] = useState("all");
  const [filterDate, setFilterDate] = useState("");

  // Upload modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const now = new Date();
  const [upMonth, setUpMonth] = useState(now.getMonth() + 1);
  const [upYear, setUpYear] = useState(now.getFullYear());
  const [upLabel, setUpLabel] = useState("");
  const [upPdfFile, setUpPdfFile] = useState<File | null>(null);
  const [upCustomCover, setUpCustomCover] = useState<File | null>(null);
  const [upPreviewUrl, setUpPreviewUrl] = useState<string | null>(null);
  const [upPageCount, setUpPageCount] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [upStatusText, setUpStatusText] = useState("");

  // Schedule modal
  const [scheduleTarget, setScheduleTarget] = useState<MagazineEdition | null>(null);
  const [scheduleDateTime, setScheduleDateTime] = useState("");

  // Edit meta modal
  const [editTarget, setEditTarget] = useState<MagazineEdition | null>(null);
  const [editMonth, setEditMonth] = useState(1);
  const [editYear, setEditYear] = useState(now.getFullYear());
  const [editLabel, setEditLabel] = useState("");

  // Delete confirm modal (Founder only)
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
      toast.error(err instanceof Error ? err.message : "डेटा रीफ़्रेश नहीं हो सका।");
    } finally {
      setRefreshing(false);
    }
  };

  const years = useMemo(() => {
    const set = new Set<number>();
    for (const e of editions) {
      if (e.year) set.add(e.year);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [editions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return editions.filter((ed) => {
      const st = normalizeMagazineStatus(ed.status);
      if (filterStatus !== "all" && st !== filterStatus) return false;
      if (filterMonth !== "all" && String(ed.month || "") !== filterMonth) return false;
      if (filterYear !== "all" && String(ed.year || "") !== filterYear) return false;
      if (filterDate && !ed.created_at.startsWith(filterDate)) return false;
      if (q) {
        const text = `${ed.title} ${ed.slug} ${ed.edition_label || ""} ${formatEditionMonthYear(ed.month, ed.year, ed.title)}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [editions, search, filterStatus, filterMonth, filterYear, filterDate]);

  const handleSelectPdf = async (file: File | null) => {
    setUpPdfFile(file);
    setUpPreviewUrl(null);
    setUpPageCount(0);
    if (!file) return;
    if (file.size > MAX_MAGAZINE_PDF_BYTES) {
      toast.error(`फ़ाइल का आकार अधिकतम ${formatBytes(MAX_MAGAZINE_PDF_BYTES)} हो सकता है।`);
      setUpPdfFile(null);
      return;
    }
    setUpStatusText("PDF की जाँच व कवर तैयार हो रहा है...");
    try {
      const meta = await extractPdfMetaAndCover(file);
      setUpPageCount(meta.pageCount);
      setUpPreviewUrl(meta.coverPreviewUrl);
      setUpStatusText(`${meta.pageCount} पृष्ठ सत्यापित`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PDF सत्यापन विफल रहा।");
      setUpPdfFile(null);
      setUpStatusText("");
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upPdfFile) {
      toast.error("कृपया PDF फ़ाइल चुनें।");
      return;
    }
    setUploading(true);
    try {
      setUpStatusText("कवर तैयार किया जा रहा है...");
      let coverBlob: Blob | null = null;
      let pageCount = upPageCount;

      if (upCustomCover) {
        coverBlob = upCustomCover;
      }
      if (!pageCount || !coverBlob) {
        const meta = await extractPdfMetaAndCover(upPdfFile);
        pageCount = meta.pageCount;
        if (!coverBlob) coverBlob = meta.coverBlob;
      }

      setUpStatusText("सुरक्षित अपलोड सत्र बन रहा है...");
      const session = await createMagazineUploadSession({
        month: upMonth,
        year: upYear,
        editionLabel: upLabel || undefined,
        pdfFileName: upPdfFile.name,
        pdfFileSize: upPdfFile.size,
        coverMimeType: coverBlob.type || "image/webp",
      });

      setUpStatusText("PDF अपलोड हो रही है...");
      const pdfRes = await fetch(session.pdfSignedUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/pdf" },
        body: upPdfFile,
      });
      if (!pdfRes.ok) throw new Error("PDF निजी संग्रह में अपलोड नहीं हो सकी।");

      let uploadedCoverPath: string | null = null;
      if (session.coverSignedUrl && session.coverPath && coverBlob) {
        setUpStatusText("कवर चित्र अपलोड हो रहा है...");
        const covRes = await fetch(session.coverSignedUrl, {
          method: "PUT",
          headers: { "Content-Type": coverBlob.type || "image/webp" },
          body: coverBlob,
        });
        if (covRes.ok) uploadedCoverPath = session.coverPath;
      }

      setUpStatusText("फ़ाइल सत्यापित की जा रही है...");
      await finalizeMagazineUpload({
        issueId: session.issueId,
        pdfPath: session.pdfPath,
        pdfFileSize: upPdfFile.size,
        pageCount,
        coverPath: uploadedCoverPath,
      });

      toast.success("नया पत्रिका अंक ड्राफ्ट के रूप में सहेजा गया।");
      setUploadOpen(false);
      setUpPdfFile(null);
      setUpCustomCover(null);
      setUpPreviewUrl(null);
      setUpLabel("");
      setUpPageCount(0);
      setUpStatusText("");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "अपलोड विफल रहा।");
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = async (ed: MagazineEdition) => {
    setBusyId(ed.id);
    try {
      const res = await publishMagazineEdition(ed.id);
      if (res.warning) toast.warning(res.warning);
      else toast.success("पत्रिका अंक सफलतापूर्वक प्रकाशित हुआ।");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "प्रकाशन विफल रहा।");
    } finally {
      setBusyId(null);
    }
  };

  const handleUnpublish = async (ed: MagazineEdition) => {
    setBusyId(ed.id);
    try {
      await unpublishMagazineEdition(ed.id);
      toast.success("अंक अप्रकाशित किया गया और सार्वजनिक PDF हटाई गई।");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "अप्रकाशित करने में त्रुटि।");
    } finally {
      setBusyId(null);
    }
  };

  const handleFeature = async (ed: MagazineEdition) => {
    setBusyId(ed.id);
    try {
      await setFeaturedMagazineEdition(ed.id, !ed.is_featured);
      toast.success(ed.is_featured ? "विशेषांक से हटाया गया।" : "विशेषांक के रूप में चुना गया।");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "त्रुटि हुई।");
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
      toast.success("प्रकाशन निर्धारित किया गया।");
      setScheduleTarget(null);
      setScheduleDateTime("");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "निर्धारण विफल रहा।");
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
      toast.success("अंक विवरण अद्यतन किया गया।");
      setEditTarget(null);
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "अपडेट विफल रहा।");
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
      if (!res.ok) throw new Error("नई PDF अपलोड विफल रही।");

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
      toast.success("PDF और कवर सफलतापूर्वक बदल दिए गए।");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PDF बदलने में त्रुटि हुई।");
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
      if (!res.ok) throw new Error("कवर अपलोड विफल रहा।");
      await finalizeReplaceCover({
        issueId: target.id,
        coverPath: up.storagePath,
        revision: up.revision,
      });
      toast.success("कवर चित्र अद्यतन किया गया।");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "कवर बदलने में त्रुटि।");
    } finally {
      setBusyId(null);
      if (replaceCoverInputRef.current) replaceCoverInputRef.current.value = "";
    }
  };

  const handleNotifyCorrection = async (ed: MagazineEdition) => {
    setBusyId(ed.id);
    try {
      const res = await triggerMagazineUpdateNotification(ed.id);
      toast.success(
        res.ok ? `अद्यतन सूचना स्थिति: ${res.status}` : "अद्यतन सूचना भेजने में समस्या आई।"
      );
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "त्रुटि हुई।");
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!deleteTarget || deleteConfirmText !== "DELETE") return;
    setBusyId(deleteTarget.id);
    try {
      await deleteMagazineEditionPermanently(deleteTarget.id);
      toast.success("पत्रिका अंक स्थायी रूप से हटा दिया गया।");
      setDeleteTarget(null);
      setDeleteConfirmText("");
      await refreshData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "हटाने में त्रुटि हुई।");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1400px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 dark:text-white">
            पत्रिका प्रबंधन
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            अपलोड → पूर्वावलोकन → प्रकाशन · अधिकतम फ़ाइल आकार: {formatBytes(storage.maxFileBytes)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canPublish && (
            <Link
              href={analyticsHref}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <BarChart3 className="w-4 h-4" /> एनालिटिक्स
            </Link>
          )}
          <button
            type="button"
            onClick={refreshData}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-4 h-4" /> नया अंक अपलोड करें
          </button>
        </div>
      </div>

      {/* Storage Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-slate-500">कुल अंक</p>
          <p className="text-lg font-bold mt-0.5">{editions.length}</p>
        </div>
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-slate-500">प्रकाशित</p>
          <p className="text-lg font-bold mt-0.5 text-emerald-600">
            {editions.filter((e) => normalizeMagazineStatus(e.status) === "published").length}
          </p>
        </div>
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-slate-500">पत्रिका स्टोरेज उपयोग</p>
          <p className="text-lg font-bold mt-0.5">{formatBytes(storage.totalBytes)}</p>
        </div>
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-slate-500">प्रति PDF सीमा</p>
          <p className="text-lg font-bold mt-0.5">{formatBytes(storage.maxFileBytes)}</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="अंक खोजें..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
        >
          <option value="all">सभी स्थितियाँ</option>
          <option value="draft">ड्राफ्ट</option>
          <option value="scheduled">निर्धारित</option>
          <option value="published">प्रकाशित</option>
          <option value="unpublished">अप्रकाशित</option>
        </select>
        <select
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
        >
          <option value="all">सभी माह</option>
          {HINDI_MONTHS.slice(1).map((m, idx) => (
            <option key={m} value={String(idx + 1)}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={filterYear}
          onChange={(e) => setFilterYear(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
        >
          <option value="all">सभी वर्ष</option>
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          aria-label="अपलोड तिथि फ़िल्टर"
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
        />
      </div>

      {/* Hidden Replace Inputs */}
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

      {/* Editions List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            कोई पत्रिका अंक नहीं मिला।
          </div>
        ) : (
          filtered.map((ed) => {
            const st = normalizeMagazineStatus(ed.status);
            const label = formatEditionMonthYear(ed.month, ed.year, ed.title, ed.edition_label);
            const hasMissingPdf = !ed.draft_pdf_storage_path && !ed.pdf_public_url;
            const isBusy = busyId === ed.id;

            return (
              <div key={ed.id} className="p-4 flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-14 h-20 rounded-sm bg-slate-100 dark:bg-slate-800 overflow-hidden relative shrink-0 border border-slate-200 dark:border-slate-700">
                    {ed.cover_image ? (
                      <Image src={ed.cover_image} alt={label} fill className="object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <BookOpen className="w-5 h-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif font-bold text-base text-slate-900 dark:text-white">
                        {label}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          st === "published"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : st === "scheduled"
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                            : st === "unpublished"
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {getStatusLabelHi(st)}
                      </span>
                      {ed.is_featured && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-100 text-orange-800">
                          विशेषांक
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                      <span>URL: /magazine/{ed.slug}</span>
                      {ed.page_count ? <span>{ed.page_count} पृष्ठ</span> : null}
                      {ed.pdf_file_size ? <span>{formatBytes(ed.pdf_file_size)}</span> : null}
                      {ed.published_at ? (
                        <span>प्रकाशित: {new Date(ed.published_at).toLocaleDateString("hi-IN")}</span>
                      ) : ed.scheduled_at ? (
                        <span>निर्धारित: {new Date(ed.scheduled_at).toLocaleString("hi-IN")}</span>
                      ) : (
                        <span>अपलोड: {new Date(ed.created_at).toLocaleDateString("hi-IN")}</span>
                      )}
                      {ed.notification_status && <span>सूचना: {ed.notification_status}</span>}
                    </div>

                    {(hasMissingPdf || ed.last_error || !ed.cover_image) && (
                      <div className="flex flex-wrap gap-2 text-[11px]">
                        {hasMissingPdf && (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                            <AlertTriangle className="w-3 h-3" /> PDF अपलोड लंबित
                          </span>
                        )}
                        {!ed.cover_image && (
                          <span className="text-slate-400">कवर अभी सेट नहीं</span>
                        )}
                        {ed.last_error && (
                          <span className="text-red-600">{ed.last_error}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Per-edition actions */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <Link
                    href={`/admin/magazine/preview/${ed.id}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Eye className="w-3.5 h-3.5" /> पूर्वावलोकन
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setEditTarget(ed);
                      setEditMonth(ed.month || 1);
                      setEditYear(ed.year || now.getFullYear());
                      setEditLabel(ed.edition_label || "");
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    संपादित
                  </button>

                  {canPublish && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          replaceTargetRef.current = ed;
                          replacePdfInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <FileUp className="w-3.5 h-3.5" /> PDF बदलें
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          replaceTargetRef.current = ed;
                          replaceCoverInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" /> कवर
                      </button>

                      {st !== "published" ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy || hasMissingPdf}
                            onClick={() => handlePublish(ed)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-40 cursor-pointer"
                          >
                            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                            प्रकाशित करें
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || hasMissingPdf}
                            onClick={() => setScheduleTarget(ed)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 text-blue-700 dark:border-blue-800 dark:text-blue-300 disabled:opacity-40 cursor-pointer"
                          >
                            <CalendarClock className="w-3.5 h-3.5" /> निर्धारित
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleFeature(ed)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                              ed.is_featured
                                ? "border-orange-400 bg-orange-50 text-orange-700"
                                : "border-slate-200 dark:border-slate-700"
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${ed.is_featured ? "fill-current" : ""}`} />
                            {ed.is_featured ? "विशेषांक" : "फ़ीचर"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleNotifyCorrection(ed)}
                            title="अद्यतन सूचना भेजें"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Bell className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUnpublish(ed)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 text-amber-800 dark:border-amber-800 dark:text-amber-300 cursor-pointer"
                          >
                            <EyeOff className="w-3.5 h-3.5" /> अप्रकाशित
                          </button>
                        </>
                      )}
                    </>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setDeleteTarget(ed);
                        setDeleteConfirmText("");
                      }}
                      aria-label="स्थायी रूप से हटाएं"
                      className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Minimal Operational Logs (Publishers/Admin only) */}
      {canPublish && logs.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
          <h2 className="font-semibold text-sm">तकनीकी स्थिति व लॉग</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-56 overflow-y-auto">
            {logs.map((l) => (
              <div key={l.id} className="py-1.5 flex items-center justify-between gap-2">
                <span className={l.status === "error" ? "text-red-600" : l.status === "warning" ? "text-amber-600" : "text-slate-600 dark:text-slate-300"}>
                  <strong>{l.event_type}</strong>: {l.message}
                </span>
                <span className="text-slate-400 shrink-0">{new Date(l.created_at).toLocaleString("hi-IN")}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Upload Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-serif font-bold text-lg">नया पत्रिका अंक अपलोड करें</h2>
              <button type="button" onClick={() => setUploadOpen(false)} className="p-1 rounded-full hover:bg-slate-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUploadSubmit} className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold block mb-1">प्रकाशन माह *</label>
                  <select
                    value={upMonth}
                    onChange={(e) => setUpMonth(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                    required
                  >
                    {HINDI_MONTHS.slice(1).map((m, i) => (
                      <option key={m} value={i + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">प्रकाशन वर्ष *</label>
                  <input
                    type="number"
                    min={2000}
                    max={2100}
                    value={upYear}
                    onChange={(e) => setUpYear(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">
                  संस्करण पहचान (केवल एक ही माह में एकाधिक अंक होने पर)
                </label>
                <input
                  type="text"
                  value={upLabel}
                  onChange={(e) => setUpLabel(e.target.value.slice(0, 60))}
                  placeholder="वैकल्पिक (जैसे: विशेषांक 2)"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">
                  PDF फ़ाइल * (अधिकतम {formatBytes(MAX_MAGAZINE_PDF_BYTES)})
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  required
                  onChange={(e) => handleSelectPdf(e.target.files?.[0] || null)}
                  className="w-full text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">
                  कस्टम कवर चित्र (वैकल्पिक — अन्यथा पहले पृष्ठ से स्वतः बनेगा)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setUpCustomCover(e.target.files?.[0] || null)}
                  className="w-full text-xs"
                />
              </div>

              {upPreviewUrl && (
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={upPreviewUrl} alt="कवर पूर्वावलोकन" className="w-12 h-16 object-cover rounded-sm border" />
                  <div className="text-xs">
                    <p className="font-semibold">स्वतः कवर तैयार</p>
                    <p className="text-slate-500">{upPageCount} पृष्ठ</p>
                  </div>
                </div>
              )}

              {upStatusText && <p className="text-xs text-[#C2410C] font-medium">{upStatusText}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="px-4 py-2 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={uploading || !upPdfFile}
                  className="px-5 py-2 rounded-full bg-[#C2410C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {uploading ? "अपलोड हो रहा है..." : "ड्राफ्ट सहेजें"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule Modal */}
      {scheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleScheduleSubmit} className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-serif font-bold text-base">प्रकाशन निर्धारित करें</h3>
            <p className="text-xs text-slate-500">
              नोट: सर्वर क्रॉन दैनिक 08:30 IST (03:00 UTC) पर निर्धारित अंकों को प्रकाशित करता है।
            </p>
            <input
              type="datetime-local"
              required
              value={scheduleDateTime}
              onChange={(e) => setScheduleDateTime(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setScheduleTarget(null)} className="px-3 py-1.5 rounded-full border text-xs cursor-pointer">रद्द</button>
              <button type="submit" className="px-4 py-1.5 rounded-full bg-blue-600 text-white text-xs font-semibold cursor-pointer">निर्धारित करें</button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleEditMetaSubmit} className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-serif font-bold text-base">अंक विवरण संपादित करें</h3>
            <div className="grid grid-cols-2 gap-2">
              <select value={editMonth} onChange={(e) => setEditMonth(Number(e.target.value))} className="rounded-lg border px-2 py-2 text-xs">
                {HINDI_MONTHS.slice(1).map((m, i) => (
                  <option key={m} value={i + 1}>{m}</option>
                ))}
              </select>
              <input type="number" min={2000} max={2100} value={editYear} onChange={(e) => setEditYear(Number(e.target.value))} className="rounded-lg border px-2 py-2 text-xs" />
            </div>
            <input type="text" value={editLabel} onChange={(e) => setEditLabel(e.target.value.slice(0, 60))} placeholder="वैकल्पिक संस्करण लेबल" className="w-full rounded-lg border px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditTarget(null)} className="px-3 py-1.5 rounded-full border text-xs cursor-pointer">रद्द</button>
              <button type="submit" className="px-4 py-1.5 rounded-full bg-[#C2410C] text-white text-xs font-semibold cursor-pointer">सहेजें</button>
            </div>
          </form>
        </div>
      )}

      {/* Founder Permanent Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-red-200 dark:border-red-900">
            <h3 className="font-serif font-bold text-base text-red-600">स्थायी रूप से हटाएं</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              पुष्टि के लिए नीचे <strong>DELETE</strong> लिखें। यह क्रिया पूर्ववत नहीं की जा सकती।
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="w-full rounded-lg border border-red-300 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 rounded-full border text-xs cursor-pointer">रद्द</button>
              <button
                type="button"
                disabled={deleteConfirmText !== "DELETE" || busyId === deleteTarget.id}
                onClick={handlePermanentDelete}
                className="px-4 py-1.5 rounded-full bg-red-600 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                स्थायी हटाएं
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
