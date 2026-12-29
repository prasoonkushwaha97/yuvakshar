"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  ImagePlus,
  Link2,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  AdminButton,
  AdminInput,
  AdminSelect,
} from "@/components/admin/ui/primitives";
import {
  cleanupDraftPublicationUpload,
  createOrUpdatePublication,
  createPublicationUploadSignedUrl,
  finalizePublicationUpload,
  type UnifiedAdminPublicationItem,
} from "@/lib/actions/publicationActions";
import {
  ALLOWED_PUBLICATION_COVER_MIME_TYPES,
  ALLOWED_PUBLICATION_PDF_MIME_TYPES,
  DOWNLOAD_POLICY_LABELS,
  PUBLICATION_DOWNLOAD_POLICIES,
  PUBLICATION_FORMATS,
  PUBLICATION_FORMAT_LABELS,
  PUBLICATION_TYPES,
  PUBLICATION_TYPE_LABELS,
  formatFileSizeHindi,
  getCategoryFieldGroup,
  sanitizePublicationSlug,
  validatePublicationUploadFile,
  type PublicationDownloadPolicy,
  type PublicationFormat,
  type PublicationType,
  type PublicationUploadKind,
} from "@/lib/publications/publicationsCore";

interface UploadSlotState {
  status: "idle" | "uploading" | "verifying" | "done" | "error";
  progress: number;
  fileName: string;
  fileSize: number;
  error: string | null;
  lastFile: File | null;
}

const INITIAL_UPLOAD_STATE: UploadSlotState = {
  status: "idle",
  progress: 0,
  fileName: "",
  fileSize: 0,
  error: null,
  lastFile: null,
};

const HINDI_MONTH_OPTIONS = [
  { value: "1", label: "जनवरी" },
  { value: "2", label: "फ़रवरी" },
  { value: "3", label: "मार्च" },
  { value: "4", label: "अप्रैल" },
  { value: "5", label: "मई" },
  { value: "6", label: "जून" },
  { value: "7", label: "जुलाई" },
  { value: "8", label: "अगस्त" },
  { value: "9", label: "सितंबर" },
  { value: "10", label: "अक्टूबर" },
  { value: "11", label: "नवंबर" },
  { value: "12", label: "दिसंबर" },
];

function uploadWithProgress(
  signedUrl: string,
  file: File,
  onProgress: (pct: number) => void,
  onXhr: (xhr: XMLHttpRequest) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    onXhr(xhr);
    xhr.open("PUT", signedUrl, true);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`HTTP ${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new Error("NETWORK_ERROR"));
    xhr.onabort = () => reject(new Error("ABORTED"));
    xhr.send(file);
  });
}

export interface PublicationComposerDrawerProps {
  open: boolean;
  editingItem: UnifiedAdminPublicationItem | null;
  canPublish: boolean;
  locale: "hi" | "en";
  migrationPending: boolean;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export default function PublicationComposerDrawer({
  open,
  editingItem,
  canPublish,
  locale,
  migrationPending,
  onClose,
  onSaved,
}: PublicationComposerDrawerProps) {
  const hi = locale === "hi";
  const isEditing = Boolean(editingItem);
  const isEditingMagazine = Boolean(editingItem && editingItem.source === "magazine");

  // Core metadata
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [pubType, setPubType] = useState<PublicationType | "">("");
  const [format, setFormat] = useState<PublicationFormat>("pdf");
  const [summary, setSummary] = useState("");
  const [categoryChangedOnce, setCategoryChangedOnce] = useState(false);

  // Category-specific preserved fields (never cleared when switching categories)
  const [subtitle, setSubtitle] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [volume, setVolume] = useState("");
  const [issueNumber, setIssueNumber] = useState("");
  const [issuingAuthority, setIssuingAuthority] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [documentDate, setDocumentDate] = useState("");
  const [credit, setCredit] = useState("युवाक्षर प्रकाशन");
  const [subject, setSubject] = useState("");
  const [downloadPolicy, setDownloadPolicy] = useState<PublicationDownloadPolicy>("allow_download");
  const [webContent, setWebContent] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);

  // Cover & PDF values
  const [coverUrl, setCoverUrl] = useState("");
  const [coverStoragePath, setCoverStoragePath] = useState<string | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [showCoverUrlInput, setShowCoverUrlInput] = useState(false);

  const [pdfUrl, setPdfUrl] = useState("");
  const [pdfStoragePath, setPdfStoragePath] = useState<string | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [removePdf, setRemovePdf] = useState(false);
  const [showPdfUrlInput, setShowPdfUrlInput] = useState(false);

  // Upload states
  const [coverUpload, setCoverUpload] = useState<UploadSlotState>(INITIAL_UPLOAD_STATE);
  const [pdfUpload, setPdfUpload] = useState<UploadSlotState>(INITIAL_UPLOAD_STATE);
  const coverXhrRef = useRef<XMLHttpRequest | null>(null);
  const pdfXhrRef = useRef<XMLHttpRequest | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Hydrate form whenever drawer opens / target changes
  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setCategoryChangedOnce(false);
    setShowCoverUrlInput(false);
    setShowPdfUrlInput(false);
    setCoverUpload(INITIAL_UPLOAD_STATE);
    setPdfUpload(INITIAL_UPLOAD_STATE);
    setRemoveCover(false);
    setRemovePdf(false);

    if (editingItem) {
      setTitle(editingItem.title);
      setSlug(editingItem.slug);
      setSlugTouched(true);
      setPubType(editingItem.publication_type);
      setFormat(editingItem.format);
      setSummary(editingItem.summary || "");
      setSubtitle(editingItem.subtitle || "");
      setMonth(editingItem.month ? String(editingItem.month) : "");
      setYear(editingItem.year ? String(editingItem.year) : "");
      setVolume(editingItem.volume ? String(editingItem.volume) : "");
      setIssueNumber(editingItem.issue_number ? String(editingItem.issue_number) : "");
      setIssuingAuthority(editingItem.issuing_authority || "");
      setReferenceNumber(editingItem.reference_number || "");
      setDocumentDate(editingItem.document_date || "");
      setCredit(editingItem.institutional_credit || "युवाक्षर प्रकाशन");
      setSubject(editingItem.subject || "");
      setDownloadPolicy(editingItem.download_policy);
      setWebContent(editingItem.web_content || "");
      setIsFeatured(editingItem.is_featured);
      setCoverUrl(editingItem.cover_url || "");
      setCoverStoragePath(editingItem.cover_storage_path || null);
      setCoverPreviewUrl(editingItem.cover_url || null);
      setPdfUrl(editingItem.pdf_url || "");
      setPdfStoragePath(editingItem.pdf_storage_path || null);
      setPdfPreviewUrl(editingItem.reader_href || editingItem.pdf_url || null);
    } else {
      // New publication: NO category auto-selected!
      setTitle("");
      setSlug("");
      setSlugTouched(false);
      setPubType("");
      setFormat("pdf");
      setSummary("");
      setSubtitle("");
      setMonth("");
      setYear("");
      setVolume("");
      setIssueNumber("");
      setIssuingAuthority("");
      setReferenceNumber("");
      setDocumentDate("");
      setCredit("युवाक्षर प्रकाशन");
      setSubject("");
      setDownloadPolicy("allow_download");
      setWebContent("");
      setIsFeatured(false);
      setCoverUrl("");
      setCoverStoragePath(null);
      setCoverPreviewUrl(null);
      setPdfUrl("");
      setPdfStoragePath(null);
      setPdfPreviewUrl(null);
    }
  }, [open, editingItem]);

  if (!open) return null;

  const isUploadingAny =
    coverUpload.status === "uploading" ||
    coverUpload.status === "verifying" ||
    pdfUpload.status === "uploading" ||
    pdfUpload.status === "verifying";

  const fieldGroup = getCategoryFieldGroup(pubType);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugTouched && !isEditingMagazine) {
      setSlug(sanitizePublicationSlug(val));
    }
  };

  const handleCategoryChange = (val: string) => {
    if (isEditing && val !== pubType) {
      setCategoryChangedOnce(true);
    }
    setPubType(val as PublicationType | "");
  };

  const startUpload = async (kind: PublicationUploadKind, file: File) => {
    const setSlot = kind === "cover" ? setCoverUpload : setPdfUpload;
    const xhrRef = kind === "cover" ? coverXhrRef : pdfXhrRef;

    const validation = validatePublicationUploadFile({
      kind,
      mimeType: file.type,
      fileSize: file.size,
      fileName: file.name,
    });
    if (!validation.ok) {
      setSlot({
        status: "error",
        progress: 0,
        fileName: file.name,
        fileSize: file.size,
        error: hi ? validation.errorHi || "अमान्य फ़ाइल।" : validation.errorEn || "Invalid file.",
        lastFile: null,
      });
      return;
    }

    setSlot({
      status: "uploading",
      progress: 0,
      fileName: file.name,
      fileSize: file.size,
      error: null,
      lastFile: file,
    });

    const signedRes = await createPublicationUploadSignedUrl({
      kind,
      fileName: file.name,
      mimeType: file.type,
      fileSize: file.size,
      recordId: editingItem?.id,
      source: editingItem?.source,
    });

    if (!signedRes.ok || !signedRes.data) {
      setSlot({
        status: "error",
        progress: 0,
        fileName: file.name,
        fileSize: file.size,
        error:
          (hi ? signedRes.error : signedRes.errorEn) ||
          (hi ? "अपलोड लिंक तैयार नहीं हो सका।" : "Could not prepare upload URL."),
        lastFile: file,
      });
      return;
    }

    const { signedUrl, storagePath } = signedRes.data;

    try {
      await uploadWithProgress(
        signedUrl,
        file,
        (pct) => setSlot((prev) => ({ ...prev, progress: pct })),
        (xhr) => {
          xhrRef.current = xhr;
        }
      );
      xhrRef.current = null;
    } catch (err) {
      xhrRef.current = null;
      const msg = err instanceof Error ? err.message : "";
      if (msg === "ABORTED") {
        setSlot(INITIAL_UPLOAD_STATE);
        toast.info(hi ? "अपलोड रद्द कर दिया गया।" : "Upload cancelled.");
        return;
      }
      setSlot({
        status: "error",
        progress: 0,
        fileName: file.name,
        fileSize: file.size,
        error: hi
          ? "अपलोड विफल हुआ। पुरानी फ़ाइल सुरक्षित है — पुनः प्रयास करें।"
          : "Upload failed. Existing file preserved — please retry.",
        lastFile: file,
      });
      return;
    }

    // Verify real magic bytes on the server
    setSlot((prev) => ({ ...prev, status: "verifying", progress: 100 }));
    const finalRes = await finalizePublicationUpload({
      kind,
      storagePath,
      mimeType: file.type,
      recordId: editingItem?.id,
      source: editingItem?.source,
    });

    if (!finalRes.ok || !finalRes.data) {
      setSlot({
        status: "error",
        progress: 0,
        fileName: file.name,
        fileSize: file.size,
        error:
          (hi ? finalRes.error : finalRes.errorEn) ||
          (hi ? "फ़ाइल सत्यापन विफल।" : "File verification failed."),
        lastFile: null,
      });
      return;
    }

    if (kind === "cover") {
      setCoverStoragePath(finalRes.data.storagePath);
      setCoverPreviewUrl(finalRes.data.previewUrl);
      setRemoveCover(false);
    } else {
      setPdfStoragePath(finalRes.data.storagePath);
      setPdfPreviewUrl(finalRes.data.previewUrl);
      setRemovePdf(false);
    }

    setSlot({
      status: "done",
      progress: 100,
      fileName: file.name,
      fileSize: file.size,
      error: null,
      lastFile: file,
    });
    toast.success(
      kind === "cover"
        ? hi
          ? "कवर छवि सफलतापूर्वक अपलोड हुई।"
          : "Cover image uploaded."
        : hi
        ? "PDF फ़ाइल सफलतापूर्वक अपलोड हुई।"
        : "PDF uploaded."
    );
  };

  const cancelUpload = (kind: PublicationUploadKind) => {
    const xhrRef = kind === "cover" ? coverXhrRef : pdfXhrRef;
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
    if (kind === "cover") setCoverUpload(INITIAL_UPLOAD_STATE);
    else setPdfUpload(INITIAL_UPLOAD_STATE);
  };

  const handleRemoveFile = async (kind: PublicationUploadKind) => {
    if (kind === "cover") {
      if (coverStoragePath && coverStoragePath.startsWith("drafts/")) {
        await cleanupDraftPublicationUpload({ storagePath: coverStoragePath }).catch(() => {});
      }
      setCoverStoragePath(null);
      setCoverUrl("");
      setCoverPreviewUrl(null);
      setRemoveCover(true);
      setCoverUpload(INITIAL_UPLOAD_STATE);
      if (coverInputRef.current) coverInputRef.current.value = "";
    } else {
      if (pdfStoragePath && pdfStoragePath.startsWith("drafts/")) {
        await cleanupDraftPublicationUpload({ storagePath: pdfStoragePath }).catch(() => {});
      }
      setPdfStoragePath(null);
      setPdfUrl("");
      setPdfPreviewUrl(null);
      setRemovePdf(true);
      setPdfUpload(INITIAL_UPLOAD_STATE);
      if (pdfInputRef.current) pdfInputRef.current.value = "";
    }
  };

  const handleSave = async () => {
    setFormError(null);
    if (!title.trim() || title.trim().length < 2) {
      setFormError(hi ? "कृपया प्रकाशन का शीर्षक दर्ज करें।" : "Please enter a title.");
      return;
    }
    if (!pubType) {
      setFormError(hi ? "कृपया एक श्रेणी चुनें।" : "Please select a category.");
      return;
    }
    if (isUploadingAny) {
      setFormError(
        hi
          ? "कृपया फ़ाइल अपलोड पूरा होने या रद्द करने तक प्रतीक्षा करें।"
          : "Wait for uploads to finish or cancel them."
      );
      return;
    }

    setSaving(true);
    try {
      const res = await createOrUpdatePublication({
        id: editingItem?.id,
        source: editingItem?.source,
        title: title.trim(),
        subtitle: subtitle.trim() || undefined,
        slug: slug.trim() || undefined,
        summary: summary.trim() || undefined,
        publicationType: pubType,
        format,
        coverUrl: coverUrl || undefined,
        coverStoragePath,
        pdfUrl: pdfUrl || undefined,
        pdfStoragePath,
        removeCover,
        removePdf,
        webContent: webContent || undefined,
        subject: subject.trim() || undefined,
        institutionalCredit: credit.trim() || undefined,
        downloadPolicy,
        issuingAuthority: issuingAuthority.trim() || undefined,
        documentDate: documentDate || undefined,
        referenceNumber: referenceNumber.trim() || undefined,
        isFeatured,
        volume: volume ? Number(volume) : null,
        issueNumber: issueNumber ? Number(issueNumber) : null,
        month: month ? Number(month) : null,
        year: year ? Number(year) : null,
      });

      if (!res.ok) {
        const msg = (hi ? res.error : res.errorEn) || (hi ? "सहेजने में त्रुटि।" : "Save failed.");
        setFormError(msg);
        toast.error(msg);
        return;
      }

      toast.success(hi ? "प्रकाशन सफलतापूर्वक सहेजा गया।" : "Publication saved.");
      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const hasCover = Boolean(coverPreviewUrl || coverUrl);
  const hasPdf = Boolean(pdfPreviewUrl || pdfUrl || pdfStoragePath);

  return (
    <div className="fixed inset-0 z-[var(--admin-z-modal)] flex justify-end">
      <div
        className="fixed inset-0 bg-black/50"
        onClick={() => {
          if (!isUploadingAny && !saving) onClose();
        }}
      />
      <div className="relative z-10 flex h-full w-full max-w-xl flex-col bg-[var(--admin-surface)] border-l border-[var(--admin-border)] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--admin-border)] px-5 py-3.5">
          <h2 className="text-base font-bold text-[var(--admin-text)]">
            {isEditing
              ? hi
                ? "प्रकाशन संपादित करें"
                : "Edit Publication"
              : hi
              ? "नया प्रकाशन"
              : "New Publication"}
          </h2>
          <button
            type="button"
            disabled={isUploadingAny || saving}
            onClick={onClose}
            aria-label={hi ? "बंद करें" : "Close"}
            className="rounded-lg p-1.5 hover:bg-[var(--admin-surface-hover)] disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body (extra bottom padding so sticky footer never covers last input/preview) */}
        <div className="flex-1 overflow-y-auto admin-scroll px-5 py-4 pb-28 space-y-5 text-xs">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40 px-3.5 py-2.5 text-red-800 dark:text-red-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {isEditingMagazine && (
            <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] px-3.5 py-2.5 text-[11px] text-[var(--admin-text-muted)]">
              {hi
                ? "इस मौजूदा पत्रिका रिकॉर्ड की PDF फ़ाइल, बुकमार्क, रीडिंग प्रोग्रेस और reader लिंक (/magazine/read/...) सुरक्षित रहेंगे। श्रेणी बदलने पर नया डुप्लिकेट रिकॉर्ड नहीं बनेगा।"
                : "This record's existing PDF, bookmarks, reading progress, and reader URL remain intact. Changing its category will not duplicate the record."}
            </div>
          )}

          {/* SECTION 1: मुख्य जानकारी */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--admin-text-muted)] border-b border-[var(--admin-border)] pb-1.5">
              {hi ? "1. मुख्य जानकारी" : "1. Basic Information"}
            </h3>

            <div>
              <label className="block font-semibold mb-1">{hi ? "शीर्षक *" : "Title *"}</label>
              <AdminInput
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder={hi ? "प्रकाशन का शीर्षक दर्ज करें..." : "Enter publication title..."}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">{hi ? "श्रेणी *" : "Category *"}</label>
                <AdminSelect
                  value={pubType}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full"
                >
                  <option value="">{hi ? "श्रेणी चुनें" : "Select category"}</option>
                  {PUBLICATION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {PUBLICATION_TYPE_LABELS[t][hi ? "hi" : "en"]}
                    </option>
                  ))}
                </AdminSelect>
              </div>
              <div>
                <label className="block font-semibold mb-1">{hi ? "प्रारूप *" : "Format *"}</label>
                <AdminSelect
                  value={format}
                  disabled={isEditingMagazine}
                  onChange={(e) => setFormat(e.target.value as PublicationFormat)}
                  className="w-full disabled:opacity-60"
                >
                  {PUBLICATION_FORMATS.map((f) => (
                    <option key={f} value={f}>
                      {PUBLICATION_FORMAT_LABELS[f][hi ? "hi" : "en"]}
                    </option>
                  ))}
                </AdminSelect>
              </div>
            </div>

            {categoryChangedOnce && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                {hi
                  ? "श्रेणी बदलने पर भी पहले से भरे हुए अन्य विवरण सुरक्षित रखे गए हैं।"
                  : "Previously entered fields are preserved across category changes."}
              </p>
            )}

            <div>
              <label className="block font-semibold mb-1">{hi ? "URL स्लग" : "URL Slug"}</label>
              <AdminInput
                value={slug}
                disabled={isEditingMagazine}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="auto-generated-from-title"
                className="w-full font-mono disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">
                {hi ? "संक्षिप्त विवरण / सारांश" : "Summary / Description"}
              </label>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder={hi ? "पाठकों के लिए संक्षिप्त परिचय..." : "Short description for readers..."}
                className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] px-3 py-2 text-xs"
              />
            </div>
          </section>

          {/* SECTION 2: कवर */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--admin-text-muted)] border-b border-[var(--admin-border)] pb-1.5">
              {hi ? "2. कवर" : "2. Cover Image"}
            </h3>

            <input
              ref={coverInputRef}
              type="file"
              accept={ALLOWED_PUBLICATION_COVER_MIME_TYPES.join(",")}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void startUpload("cover", file);
              }}
            />

            <div className="flex flex-col sm:flex-row gap-3 items-start">
              {hasCover && (
                <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-[var(--admin-border)] bg-[var(--admin-bg)]">
                  <img
                    src={coverPreviewUrl || coverUrl}
                    alt={title || "कवर पूर्वावलोकन"}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="flex-1 w-full space-y-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={coverUpload.status === "uploading" || coverUpload.status === "verifying"}
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] px-4 py-2 text-xs font-semibold text-[var(--admin-text)] hover:bg-[var(--admin-surface-hover)] disabled:opacity-50"
                  >
                    <ImagePlus className="h-4 w-4 text-[var(--admin-accent)]" />
                    <span>{hasCover ? (hi ? "कवर बदलें" : "Replace Cover") : hi ? "कवर अपलोड करें" : "Upload Cover"}</span>
                  </button>

                  {hasCover && coverUpload.status !== "uploading" && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveFile("cover")}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{hi ? "हटाएँ" : "Remove"}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowCoverUrlInput((v) => !v)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>{hi ? "URL से जोड़ें" : "Add via URL"}</span>
                  </button>
                </div>

                <p className="text-[11px] text-[var(--admin-text-muted)]">
                  {hi ? "स्वीकार्य: JPEG, PNG, WebP (अधिकतम 5 MB)" : "Allowed: JPEG, PNG, WebP (max 5 MB)"}
                </p>

                {(coverUpload.status === "uploading" || coverUpload.status === "verifying") && (
                  <div className="space-y-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-bg)] p-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate font-medium inline-flex items-center gap-1.5">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--admin-accent)]" />
                        {coverUpload.status === "verifying"
                          ? hi
                            ? "सत्यापित किया जा रहा है..."
                            : "Verifying..."
                          : `${coverUpload.progress}%`}
                      </span>
                      <button
                        type="button"
                        onClick={() => cancelUpload("cover")}
                        className="text-red-600 hover:underline shrink-0"
                      >
                        {hi ? "रद्द करें" : "Cancel"}
                      </button>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-zinc-700">
                      <div
                        className="h-full bg-[var(--admin-accent)] transition-all"
                        style={{ width: `${coverUpload.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {coverUpload.status === "done" && (
                  <p className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {coverUpload.fileName} ({formatFileSizeHindi(coverUpload.fileSize)})
                    </span>
                  </p>
                )}

                {coverUpload.status === "error" && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-red-600 dark:text-red-400">
                    <span>{coverUpload.error}</span>
                    {coverUpload.lastFile && (
                      <button
                        type="button"
                        onClick={() => coverUpload.lastFile && void startUpload("cover", coverUpload.lastFile)}
                        className="inline-flex items-center gap-1 font-semibold underline"
                      >
                        <RefreshCw className="h-3 w-3" />
                        {hi ? "पुनः प्रयास" : "Retry"}
                      </button>
                    )}
                  </div>
                )}

                {showCoverUrlInput && (
                  <AdminInput
                    value={coverUrl}
                    onChange={(e) => {
                      setCoverUrl(e.target.value);
                      setCoverPreviewUrl(e.target.value || null);
                      setRemoveCover(false);
                    }}
                    placeholder="https://... (वैकल्पिक)"
                    className="w-full"
                  />
                )}
              </div>
            </div>
          </section>

          {/* SECTION 3: प्रकाशन फ़ाइल */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--admin-text-muted)] border-b border-[var(--admin-border)] pb-1.5">
              {hi ? "3. प्रकाशन फ़ाइल" : "3. Publication File"}
            </h3>

            {(format === "pdf" || format === "hybrid") && (
              <div className="space-y-2">
                {isEditingMagazine ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] px-3.5 py-2.5">
                    <div className="inline-flex items-center gap-2 min-w-0">
                      <FileText className="h-4 w-4 shrink-0 text-[var(--admin-accent)]" />
                      <span className="truncate font-medium">
                        {hi ? "मौजूदा PDF फ़ाइल सुरक्षित है" : "Existing PDF file preserved"}
                      </span>
                    </div>
                    {editingItem?.reader_href && (
                      <Link
                        href={editingItem.reader_href}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--admin-accent)] hover:underline"
                      >
                        {hi ? "Reader खोलें" : "Open Reader"}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                ) : (
                  <>
                    <input
                      ref={pdfInputRef}
                      type="file"
                      accept={ALLOWED_PUBLICATION_PDF_MIME_TYPES.join(",")}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void startUpload("pdf", file);
                      }}
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={pdfUpload.status === "uploading" || pdfUpload.status === "verifying"}
                        onClick={() => pdfInputRef.current?.click()}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] px-4 py-2 text-xs font-semibold text-[var(--admin-text)] hover:bg-[var(--admin-surface-hover)] disabled:opacity-50"
                      >
                        <Upload className="h-4 w-4 text-[var(--admin-accent)]" />
                        <span>
                          {hasPdf
                            ? hi
                              ? "PDF बदलें"
                              : "Replace PDF"
                            : hi
                            ? "PDF अपलोड करें"
                            : "Upload PDF"}
                        </span>
                      </button>

                      {hasPdf && pdfUpload.status !== "uploading" && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveFile("pdf")}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{hi ? "हटाएँ" : "Remove"}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowPdfUrlInput((v) => !v)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        <span>{hi ? "URL से जोड़ें" : "Add via URL"}</span>
                      </button>
                    </div>

                    <p className="text-[11px] text-[var(--admin-text-muted)]">
                      {hi ? "स्वीकार्य: केवल PDF (.pdf), अधिकतम 50 MB" : "Allowed: PDF only (.pdf), max 50 MB"}
                    </p>

                    {(pdfUpload.status === "uploading" || pdfUpload.status === "verifying") && (
                      <div className="space-y-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-bg)] p-2.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate font-medium inline-flex items-center gap-1.5">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--admin-accent)]" />
                            {pdfUpload.status === "verifying"
                              ? hi
                                ? "PDF सत्यापित हो रही है..."
                                : "Verifying PDF..."
                              : `${pdfUpload.fileName} (${pdfUpload.progress}%)`}
                          </span>
                          <button
                            type="button"
                            onClick={() => cancelUpload("pdf")}
                            className="text-red-600 hover:underline shrink-0"
                          >
                            {hi ? "रद्द करें" : "Cancel"}
                          </button>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-zinc-700">
                          <div
                            className="h-full bg-[var(--admin-accent)] transition-all"
                            style={{ width: `${pdfUpload.progress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {hasPdf && pdfUpload.status !== "uploading" && pdfUpload.status !== "verifying" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] px-3 py-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span className="truncate">
                            {pdfUpload.fileName ||
                              (pdfStoragePath ? pdfStoragePath.split("/").pop() : "PDF जुड़ी हुई है")}
                            {pdfUpload.fileSize > 0 ? ` (${formatFileSizeHindi(pdfUpload.fileSize)})` : ""}
                          </span>
                        </span>
                        {(pdfPreviewUrl || pdfUrl) && (
                          <a
                            href={pdfPreviewUrl || pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[var(--admin-accent)] hover:underline shrink-0"
                          >
                            {hi ? "पूर्वावलोकन" : "Preview"}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    )}

                    {pdfUpload.status === "error" && (
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-red-600 dark:text-red-400">
                        <span>{pdfUpload.error}</span>
                        {pdfUpload.lastFile && (
                          <button
                            type="button"
                            onClick={() => pdfUpload.lastFile && void startUpload("pdf", pdfUpload.lastFile)}
                            className="inline-flex items-center gap-1 font-semibold underline"
                          >
                            <RefreshCw className="h-3 w-3" />
                            {hi ? "पुनः प्रयास" : "Retry"}
                          </button>
                        )}
                      </div>
                    )}

                    {showPdfUrlInput && (
                      <AdminInput
                        value={pdfUrl}
                        onChange={(e) => {
                          setPdfUrl(e.target.value);
                          setPdfPreviewUrl(e.target.value || null);
                          setRemovePdf(false);
                        }}
                        placeholder="https://...pdf (वैकल्पिक)"
                        className="w-full"
                      />
                    )}

                    <div>
                      <label className="block font-semibold mb-1">
                        {hi ? "डाउनलोड नीति" : "Download Policy"}
                      </label>
                      <AdminSelect
                        value={downloadPolicy}
                        onChange={(e) => setDownloadPolicy(e.target.value as PublicationDownloadPolicy)}
                        className="w-full"
                      >
                        {PUBLICATION_DOWNLOAD_POLICIES.map((dp) => (
                          <option key={dp} value={dp}>
                            {DOWNLOAD_POLICY_LABELS[dp][hi ? "hi" : "en"]}
                          </option>
                        ))}
                      </AdminSelect>
                    </div>
                  </>
                )}
              </div>
            )}

            {!isEditingMagazine && (format === "web" || format === "hybrid") && (
              <div>
                <label className="block font-semibold mb-1">
                  {hi
                    ? "वेब सामग्री (अनुच्छेद खाली पंक्ति से अलग करें, ## शीर्षक हेतु)"
                    : "Web Content"}
                </label>
                <textarea
                  rows={6}
                  value={webContent}
                  onChange={(e) => setWebContent(e.target.value)}
                  className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] px-3 py-2 text-xs"
                />
              </div>
            )}
          </section>

          {/* SECTION 4: अतिरिक्त विवरण (category-specific, preserves hidden fields) */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--admin-text-muted)] border-b border-[var(--admin-border)] pb-1.5">
              {hi ? "4. अतिरिक्त विवरण" : "4. Additional Details"}
            </h3>

            {!pubType && (
              <p className="text-[11px] text-[var(--admin-text-muted)]">
                {hi
                  ? "प्रासंगिक विवरण देखने के लिए ऊपर श्रेणी चुनें।"
                  : "Select a category above to see relevant detail fields."}
              </p>
            )}

            {fieldGroup === "issue" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block font-semibold mb-1">
                    {hi ? "संस्करण लेबल (Edition Label)" : "Edition Label"}
                  </label>
                  <AdminInput
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder={hi ? "जैसे: वार्षिक विशेषांक" : "e.g., Annual Special"}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{hi ? "महीना" : "Month"}</label>
                  <AdminSelect value={month} onChange={(e) => setMonth(e.target.value)} className="w-full">
                    <option value="">{hi ? "चुनें" : "Select"}</option>
                    {HINDI_MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </AdminSelect>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{hi ? "वर्ष" : "Year"}</label>
                  <AdminInput
                    type="number"
                    min={2000}
                    max={2100}
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="2026"
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{hi ? "खंड (Volume)" : "Volume"}</label>
                  <AdminInput
                    type="number"
                    min={1}
                    value={volume}
                    onChange={(e) => setVolume(e.target.value)}
                    placeholder="1"
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{hi ? "अंक संख्या (Issue No.)" : "Issue Number"}</label>
                  <AdminInput
                    type="number"
                    min={1}
                    value={issueNumber}
                    onChange={(e) => setIssueNumber(e.target.value)}
                    placeholder="1"
                    className="w-full"
                  />
                </div>
              </div>
            )}

            {fieldGroup === "document" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    {hi ? "जारीकर्ता संस्था (Issuer)" : "Issuing Authority"}
                  </label>
                  <AdminInput
                    value={issuingAuthority}
                    onChange={(e) => setIssuingAuthority(e.target.value)}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {hi ? "संदर्भ संख्या (Reference No.)" : "Reference Number"}
                  </label>
                  <AdminInput
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {hi ? "दस्तावेज़ तिथि (Document Date)" : "Document Date"}
                  </label>
                  <AdminInput
                    type="date"
                    value={documentDate}
                    onChange={(e) => setDocumentDate(e.target.value)}
                    className="w-full"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">{hi ? "विषय" : "Subject"}</label>
                  <AdminInput
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full"
                  />
                </div>
              </div>
            )}

            {fieldGroup === "book" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    {hi ? "लेखक / संपादक" : "Author / Editor"}
                  </label>
                  <AdminInput
                    value={credit}
                    onChange={(e) => setCredit(e.target.value)}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {hi ? "प्रकाशक (Publisher)" : "Publisher"}
                  </label>
                  <AdminInput
                    value={issuingAuthority}
                    onChange={(e) => setIssuingAuthority(e.target.value)}
                    className="w-full"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">{hi ? "विषय" : "Subject"}</label>
                  <AdminInput
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full"
                  />
                </div>
              </div>
            )}

            {fieldGroup === "general" && pubType && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    {hi ? "लेखक / श्रेय" : "Author / Credit"}
                  </label>
                  <AdminInput
                    value={credit}
                    onChange={(e) => setCredit(e.target.value)}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{hi ? "विषय" : "Subject"}</label>
                  <AdminInput
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full"
                  />
                </div>
              </div>
            )}

            {canPublish && (
              <label className="flex items-center gap-2 pt-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="rounded border-[var(--admin-border)]"
                />
                <span>{hi ? "प्रमुख प्रकाशन में दिखाएँ (Featured)" : "Feature this publication"}</span>
              </label>
            )}
          </section>
        </div>

        {/* Sticky Footer (never overlaps last input/preview thanks to pb-28 on scroll body) */}
        <div className="shrink-0 flex items-center justify-end gap-2 border-t border-[var(--admin-border)] bg-[var(--admin-surface)] px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <AdminButton
            variant="secondary"
            disabled={isUploadingAny || saving}
            onClick={onClose}
          >
            {hi ? "रद्द करें" : "Cancel"}
          </AdminButton>
          <AdminButton
            variant="primary"
            disabled={saving || isUploadingAny || (!isEditingMagazine && migrationPending)}
            onClick={handleSave}
          >
            {saving
              ? hi
                ? "सहेजा जा रहा है..."
                : "Saving..."
              : isUploadingAny
              ? hi
                ? "अपलोड जारी..."
                : "Uploading..."
              : hi
              ? "सहेजें"
              : "Save"}
          </AdminButton>
        </div>
      </div>
    </div>
  );
}
