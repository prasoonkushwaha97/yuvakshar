// Pure Yuvakshar Publications domain core (zero Next.js or path-alias imports for direct unit tests).

export const PUBLICATION_TYPES = [
  "magazine",
  "special_issue",
  "special_story",
  "research_publication",
  "report",
  "document",
  "literary_collection",
  "booklet",
] as const;

export type PublicationType = (typeof PUBLICATION_TYPES)[number];

export const PUBLICATION_FORMATS = ["web", "pdf", "hybrid"] as const;
export type PublicationFormat = (typeof PUBLICATION_FORMATS)[number];

export const PUBLICATION_STATUSES = [
  "draft",
  "submitted_for_review",
  "under_review",
  "changes_requested",
  "approved",
  "scheduled",
  "published",
  "unpublished",
  "archived",
] as const;

export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

export const PUBLICATION_DOWNLOAD_POLICIES = [
  "reader_only",
  "allow_download",
  "private_editorial",
] as const;

export type PublicationDownloadPolicy = (typeof PUBLICATION_DOWNLOAD_POLICIES)[number];

export const DOCUMENT_ROLES = [
  "source_original",
  "public_copy",
  "supporting_evidence",
  "editorial_commentary",
] as const;

export type DocumentRole = (typeof DOCUMENT_ROLES)[number];

export const DOCUMENT_PRIVACY_REVIEW_STATUSES = [
  "pending_review",
  "approved_public",
  "restricted_private",
  "redacted_copy_ready",
] as const;

export type DocumentPrivacyReviewStatus = (typeof DOCUMENT_PRIVACY_REVIEW_STATUSES)[number];

export const PUBLICATION_TYPE_LABELS: Record<PublicationType, { hi: string; en: string }> = {
  magazine: { hi: "पत्रिका", en: "Magazine" },
  special_issue: { hi: "विशेषांक", en: "Special Issue" },
  special_story: { hi: "विशेष स्टोरी", en: "Special Story" },
  research_publication: { hi: "शोध प्रकाशन", en: "Research Publication" },
  report: { hi: "प्रतिवेदन", en: "Report" },
  document: { hi: "दस्तावेज़", en: "Document" },
  literary_collection: { hi: "साहित्यिक संग्रह", en: "Literary Collection" },
  booklet: { hi: "पुस्तक / पुस्तिका", en: "Book / Booklet" },
};

export const PUBLICATION_FORMAT_LABELS: Record<PublicationFormat, { hi: string; en: string }> = {
  web: { hi: "वेब प्रकाशन", en: "Web" },
  pdf: { hi: "PDF प्रकाशन", en: "PDF" },
  hybrid: { hi: "वेब व PDF", en: "Hybrid" },
};

export const PUBLICATION_STATUS_LABELS: Record<PublicationStatus, { hi: string; en: string }> = {
  draft: { hi: "प्रारूप", en: "Draft" },
  submitted_for_review: { hi: "समीक्षा हेतु प्रस्तुत", en: "Submitted for Review" },
  under_review: { hi: "समीक्षाधीन", en: "Under Review" },
  changes_requested: { hi: "संशोधन अपेक्षित", en: "Changes Requested" },
  approved: { hi: "स्वीकृत", en: "Approved" },
  scheduled: { hi: "निर्धारित", en: "Scheduled" },
  published: { hi: "प्रकाशित", en: "Published" },
  unpublished: { hi: "अप्रकाशित / वापस लिया गया", en: "Unpublished / Withdrawn" },
  archived: { hi: "संग्रहित", en: "Archived" },
};

export const DOWNLOAD_POLICY_LABELS: Record<PublicationDownloadPolicy, { hi: string; en: string }> = {
  reader_only: { hi: "केवल रीडर (बिना डाउनलोड बटन)", en: "Reader only" },
  allow_download: { hi: "रीडर एवं डाउनलोड", en: "Reader with download" },
  private_editorial: { hi: "केवल निजी संपादकीय पहुँच", en: "Private editorial access only" },
};

export const DOCUMENT_ROLE_LABELS: Record<DocumentRole, { hi: string; en: string }> = {
  source_original: { hi: "मूल स्रोत दस्तावेज", en: "Original Source Document" },
  public_copy: { hi: "सार्वजनिक प्रति", en: "Public Copy" },
  supporting_evidence: { hi: "सहायक प्रमाण", en: "Supporting Evidence" },
  editorial_commentary: { hi: "संपादकीय टिप्पणी", en: "Editorial Commentary" },
};

export const PRIVACY_REVIEW_LABELS: Record<DocumentPrivacyReviewStatus, { hi: string; en: string }> = {
  pending_review: { hi: "गोपनीयता समीक्षा प्रतीक्षित", en: "Pending Privacy Review" },
  approved_public: { hi: "सार्वजनिक प्रकाशन स्वीकृत", en: "Approved Public" },
  restricted_private: { hi: "प्रतिबंधित / निजी", en: "Restricted Private" },
  redacted_copy_ready: { hi: "संशोधित (Redacted) प्रति तैयार", en: "Redacted Copy Ready" },
};

export type PublicationSortOption = "latest" | "oldest" | "title";

export interface UnifiedPublicationSummary {
  id: string;
  source: "magazine" | "publication";
  slug: string;
  title: string;
  subtitle: string | null;
  summary: string | null;
  publicationType: PublicationType;
  format: PublicationFormat;
  coverUrl: string | null;
  creditName: string | null;
  subject: string | null;
  pageCount: number | null;
  publishedAt: string | null;
  isFeatured: boolean;
  href: string;
  readHref: string | null;
}

export interface LegacyMagazineLike {
  id: string;
  slug?: string | null;
  title: string;
  publication_type?: string | null;
  editorial_note?: string | null;
  description?: string | null;
  cover_image?: string | null;
  page_count?: number | null;
  published_at?: string | null;
  created_at?: string | null;
  is_featured?: boolean | null;
  edition_label?: string | null;
  issue_label?: string | null;
  volume?: number | null;
  issue_number?: number | null;
  month?: number | null;
  year?: number | null;
  editorial_author_name?: string | null;
}

const HINDI_MONTHS = [
  "",
  "जनवरी",
  "फ़रवरी",
  "मार्च",
  "अप्रैल",
  "मई",
  "जून",
  "जुलाई",
  "अगस्त",
  "सितंबर",
  "अक्टूबर",
  "नवंबर",
  "दिसंबर",
];

function buildMagazineSubtitle(mag: LegacyMagazineLike): string | null {
  if (mag.edition_label && mag.edition_label.trim()) return mag.edition_label.trim();
  if (mag.issue_label && mag.issue_label.trim()) return mag.issue_label.trim();
  const parts: string[] = [];
  if (mag.volume) parts.push(`वर्ष ${mag.volume}`);
  if (mag.issue_number) parts.push(`अंक ${mag.issue_number}`);
  if (mag.month && mag.month >= 1 && mag.month <= 12 && mag.year) {
    parts.push(`${HINDI_MONTHS[mag.month]} ${mag.year}`);
  } else if (mag.year) {
    parts.push(String(mag.year));
  }
  return parts.length > 0 ? parts.join(" • ") : null;
}

export function normalizePublicationCategoryParam(raw?: string | null): PublicationType | "all" {
  if (!raw) return "all";
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned || cleaned === "all" || cleaned === "सभी") return "all";
  if ((PUBLICATION_TYPES as readonly string[]).includes(cleaned)) {
    return cleaned as PublicationType;
  }
  // Friendly aliases for shared links
  if (cleaned === "magazines" || cleaned === "patrika" || cleaned === "पत्रिका") return "magazine";
  if (cleaned === "special" || cleaned === "विशेषांक") return "special_issue";
  if (cleaned === "research" || cleaned === "शोध") return "research_publication";
  if (cleaned === "books" || cleaned === "book" || cleaned === "पुस्तकें") return "booklet";
  if (cleaned === "documents" || cleaned === "दस्तावेज") return "document";
  return "all";
}

export function normalizeMagazineStatusToPublicationStatus(raw?: string | null): PublicationStatus {
  const s = (raw || "draft").trim().toLowerCase();
  if ((PUBLICATION_STATUSES as readonly string[]).includes(s)) {
    return s as PublicationStatus;
  }
  if (s === "ready") return "approved";
  if (s === "pending_review" || s === "in_review") return "under_review";
  return "draft";
}

export function isMissingColumnError(err: unknown, columnName: string): boolean {
  if (!err || typeof err !== "object") return false;
  const code = String((err as { code?: unknown }).code || "");
  const msg = String((err as { message?: unknown }).message || "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    (msg.includes(columnName.toLowerCase()) && (msg.includes("does not exist") || msg.includes("schema cache")))
  );
}

export function normalizePublicationSortParam(raw?: string | null): PublicationSortOption {
  const s = (raw || "").trim().toLowerCase();
  if (s === "oldest") return "oldest";
  if (s === "title") return "title";
  return "latest";
}

export type AdaptiveShelfMode = "empty" | "single" | "single-shelf" | "multi-shelf" | "paginated";

export function getAdaptiveShelfMode(count: number): AdaptiveShelfMode {
  if (count <= 0) return "empty";
  if (count === 1) return "single";
  if (count <= 4) return "single-shelf";
  if (count <= 12) return "multi-shelf";
  return "paginated";
}

/**
 * Adapts a `magazine_issues` row into the unified public publication read model
 * without duplicating records or breaking `/magazine/read/[slug]` links.
 * Honors the record's persisted `publication_type` (defaults to `"magazine"`).
 */
export function adaptMagazineToPublicationSummary(mag: LegacyMagazineLike): UnifiedPublicationSummary {
  const slugOrId = (mag.slug || mag.id).trim();
  const resolvedType: PublicationType =
    mag.publication_type && (PUBLICATION_TYPES as readonly string[]).includes(mag.publication_type)
      ? (mag.publication_type as PublicationType)
      : "magazine";

  return {
    id: `mag:${mag.id}`,
    source: "magazine",
    slug: slugOrId,
    title: mag.title,
    subtitle: buildMagazineSubtitle(mag),
    summary: mag.editorial_note?.trim() || mag.description?.trim() || null,
    publicationType: resolvedType,
    format: "pdf",
    coverUrl: mag.cover_image || null,
    creditName: mag.editorial_author_name || "युवाक्षर",
    subject: null,
    pageCount:
      typeof mag.page_count === "number" && Number.isFinite(mag.page_count) && mag.page_count > 0
        ? Math.floor(mag.page_count)
        : null,
    publishedAt: mag.published_at || mag.created_at || null,
    isFeatured: Boolean(mag.is_featured),
    href: `/magazine/${encodeURIComponent(slugOrId)}`,
    readHref: `/magazine/read/${encodeURIComponent(slugOrId)}`,
  };
}

const VALID_TRANSITIONS: Record<PublicationStatus, readonly PublicationStatus[]> = {
  draft: ["submitted_for_review", "under_review", "approved", "scheduled", "published", "archived"],
  submitted_for_review: ["under_review", "changes_requested", "approved", "scheduled", "published", "draft"],
  under_review: ["changes_requested", "approved", "scheduled", "published", "draft"],
  changes_requested: ["submitted_for_review", "under_review", "draft", "archived"],
  approved: ["scheduled", "published", "changes_requested", "draft"],
  scheduled: ["published", "draft", "approved", "archived"],
  published: ["unpublished", "archived"],
  unpublished: ["draft", "approved", "published", "archived"],
  archived: ["draft", "unpublished"],
};

export function canTransitionPublicationStatus(
  from: PublicationStatus,
  to: PublicationStatus
): boolean {
  if (from === to) return true;
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function validatePublicationForPublish(input: {
  title?: string | null;
  slug?: string | null;
  format: PublicationFormat;
  webContent?: string | null;
  pdfUrl?: string | null;
  pdfStoragePath?: string | null;
  downloadPolicy?: PublicationDownloadPolicy | null;
}): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!input.title || input.title.trim().length < 2) {
    errors.push("Title is required.");
  }
  if (!input.slug || !isValidPublicationSlug(input.slug)) {
    errors.push("A valid unique slug is required.");
  }
  if (input.downloadPolicy === "private_editorial") {
    errors.push("Private editorial publications cannot be published publicly.");
  }
  const hasWeb = Boolean(input.webContent && input.webContent.trim().length >= 20);
  const hasPdf = Boolean(
    (input.pdfUrl && input.pdfUrl.trim().length > 0) ||
      (input.pdfStoragePath && input.pdfStoragePath.trim().length > 0)
  );
  if (input.format === "web" && !hasWeb) {
    errors.push("Web publications require web content.");
  }
  if (input.format === "pdf" && !hasPdf) {
    errors.push("PDF publications require an uploaded or approved PDF file.");
  }
  if (input.format === "hybrid" && (!hasWeb || !hasPdf)) {
    errors.push("Hybrid publications require both web content and a PDF file.");
  }
  return { ok: errors.length === 0, errors };
}

export function isValidPublicationSlug(slug: string): boolean {
  const s = slug.trim();
  if (s.length < 2 || s.length > 140) return false;
  if (/\s/.test(s)) return false;
  return /^[a-z0-9\u0900-\u097F-]+$/i.test(s) && !s.startsWith("-") && !s.endsWith("-");
}

export function sanitizePublicationSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^a-z0-9\u0900-\u097F\s-]/gi, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

/**
 * Validates actual PDF magic bytes (`%PDF-`) rather than trusting file extension or MIME header.
 */
export function isValidPdfSignature(bytes: Uint8Array): boolean {
  if (!bytes || bytes.length < 5) return false;
  return (
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d // -
  );
}

export function isPublicationTableMissingError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = String((err as { code?: unknown }).code || "");
  const msg = String((err as { message?: unknown }).message || "").toLowerCase();
  return code === "42P01" || code === "PGRST205" || msg.includes("does not exist") || msg.includes("schema cache");
}

// Reuses existing Supabase Storage buckets (no new buckets required).
export const PUBLICATIONS_PRIVATE_BUCKET = "publications-private";
export const PUBLICATIONS_PUBLIC_BUCKET = "publications-public";
export const MAX_PUBLICATION_PDF_BYTES = 50 * 1024 * 1024; // 50 MB (matches bucket limit)
export const MAX_PUBLICATION_COVER_BYTES = 5 * 1024 * 1024; // 5 MB (matches magazine cover limit)

export const ALLOWED_PUBLICATION_COVER_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_PUBLICATION_PDF_MIME_TYPES = ["application/pdf"] as const;

export type PublicationUploadKind = "cover" | "pdf";
export type CategoryFieldGroup = "issue" | "document" | "book" | "general";

export function getCategoryFieldGroup(type: PublicationType | "" | null | undefined): CategoryFieldGroup {
  if (type === "magazine" || type === "special_issue") return "issue";
  if (type === "report" || type === "document" || type === "research_publication") return "document";
  if (type === "booklet" || type === "literary_collection") return "book";
  return "general";
}

export function formatFileSizeHindi(bytes: number | null | undefined): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validatePublicationUploadFile(input: {
  kind: PublicationUploadKind;
  mimeType: string;
  fileSize: number;
  fileName?: string;
}): { ok: boolean; errorHi?: string; errorEn?: string } {
  const mime = (input.mimeType || "").trim().toLowerCase();
  const ext = (input.fileName || "").trim().toLowerCase().split(".").pop() || "";

  if (input.kind === "cover") {
    const allowedMime = (ALLOWED_PUBLICATION_COVER_MIME_TYPES as readonly string[]).includes(mime);
    const allowedExt = ["jpg", "jpeg", "png", "webp"].includes(ext);
    if (!allowedMime && !(mime === "" && allowedExt)) {
      return {
        ok: false,
        errorHi: "केवल JPEG, PNG या WebP कवर छवि स्वीकार्य है।",
        errorEn: "Only JPEG, PNG, or WebP cover images are allowed.",
      };
    }
    if (!Number.isFinite(input.fileSize) || input.fileSize <= 0) {
      return {
        ok: false,
        errorHi: "खाली फ़ाइल अपलोड नहीं की जा सकती।",
        errorEn: "Empty files cannot be uploaded.",
      };
    }
    if (input.fileSize > MAX_PUBLICATION_COVER_BYTES) {
      return {
        ok: false,
        errorHi: "कवर छवि का आकार अधिकतम 5 MB हो सकता है।",
        errorEn: "Cover image size cannot exceed 5 MB.",
      };
    }
    return { ok: true };
  }

  // PDF upload
  const isPdfMime = (ALLOWED_PUBLICATION_PDF_MIME_TYPES as readonly string[]).includes(mime);
  const isPdfExt = ext === "pdf";
  if (!isPdfMime && !(mime === "" && isPdfExt)) {
    return {
      ok: false,
      errorHi: "केवल PDF फ़ाइल (.pdf) स्वीकार्य है।",
      errorEn: "Only PDF files (.pdf) are allowed.",
    };
  }
  if (!Number.isFinite(input.fileSize) || input.fileSize <= 0) {
    return {
      ok: false,
      errorHi: "खाली PDF फ़ाइल अपलोड नहीं की जा सकती।",
      errorEn: "Empty PDF files cannot be uploaded.",
    };
  }
  if (input.fileSize > MAX_PUBLICATION_PDF_BYTES) {
    return {
      ok: false,
      errorHi: "PDF फ़ाइल का आकार अधिकतम 50 MB हो सकता है।",
      errorEn: "PDF file size cannot exceed 50 MB.",
    };
  }
  return { ok: true };
}

/**
 * Validates actual image magic bytes (JPEG, PNG, WebP) so server never trusts client MIME headers.
 */
export function isValidImageMagicBytes(bytes: Uint8Array, mimeType?: string): boolean {
  if (!bytes || bytes.length < 12) return false;
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  const isWebp =
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50; // P

  const m = (mimeType || "").trim().toLowerCase();
  if (m === "image/jpeg" || m === "image/jpg") return isJpeg;
  if (m === "image/png") return isPng;
  if (m === "image/webp") return isWebp;
  return isJpeg || isPng || isWebp;
}

/**
 * Rejects path traversal, leading slashes, backslashes, and paths outside expectedPrefix.
 */
export function isSafePublicationStoragePath(path: string, expectedPrefix: string): boolean {
  if (!path || typeof path !== "string") return false;
  if (!expectedPrefix || typeof expectedPrefix !== "string") return false;
  if (path.startsWith("/") || path.includes("\\") || path.includes("..") || path.includes("\0")) {
    return false;
  }
  const normalizedPrefix = expectedPrefix.endsWith("/") ? expectedPrefix : `${expectedPrefix}/`;
  return path.startsWith(normalizedPrefix) && path.length > normalizedPrefix.length;
}

export function sanitizeUploadFilename(raw: string, fallbackExt: string): string {
  const base = (raw || "file")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  if (!base) return `file${fallbackExt}`;
  return base.endsWith(fallbackExt) ? base : `${base.replace(/\.[^.]+$/, "")}${fallbackExt}`;
}

