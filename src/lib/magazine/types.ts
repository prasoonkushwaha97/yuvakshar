/**
 * Shared types, constants, validation, and permission helpers for Yuvakshar Digital Magazine.
 */

export const MAGAZINE_PRIVATE_BUCKET = "magazine-private";
export const MAGAZINE_PUBLISHED_BUCKET = "magazine-published";

/**
 * Supabase Free/standard per-object upload limit is 50 MB (52,428,800 bytes).
 * Enforced consistently on both client and server until infrastructure plan is upgraded.
 */
export const MAX_MAGAZINE_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_MAGAZINE_COVER_BYTES = 5 * 1024 * 1024;
export const MAX_EXCERPT_LENGTH = 420;

export const ALLOWED_COVER_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_MAGAZINE_STATUSES = [
  "draft",
  "scheduled",
  "published",
  "unpublished",
] as const;

export type MagazineStatus = (typeof ALLOWED_MAGAZINE_STATUSES)[number];

export interface MagazineEdition {
  id: string;
  title: string;
  slug: string;
  edition_label: string | null;
  month: number | null;
  year: number | null;
  status: string;
  cover_image: string | null;
  cover_storage_path: string | null;
  pdf_storage_path: string | null;
  draft_pdf_storage_path: string | null;
  pdf_public_url: string | null;
  pdf_file_size: number | null;
  pdf_revision: string | null;
  page_count: number | null;
  is_featured: boolean;
  published_at: string | null;
  scheduled_at: string | null;
  unpublished_at: string | null;
  official_chaupal_post_id: string | null;
  notification_sent_at: string | null;
  notification_status: string | null;
  upload_status: string;
  last_error: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MagazinePublicEdition {
  id: string;
  title: string;
  slug: string;
  edition_label: string | null;
  month: number | null;
  year: number | null;
  editorial_note?: string | null;
  cover_image: string | null;
  pdf_public_url: string | null;
  pdf_revision: string | null;
  page_count: number | null;
  is_featured: boolean;
  published_at: string | null;
}

export type MagazineReadingMode = "flipbook" | "scroll";
export type MagazineReaderTheme = "light" | "dark" | "system";
export type MagazineSpreadPreference = "auto" | "single" | "double";


export interface MagazineBookmarkRow {
  id: string;
  issue_id: string;
  page_number: number | null;
  created_at: string;
}

export interface MagazineAnalyticsSummary {
  dateRange: { from: string; to: string; preset: string };
  totals: {
    publishedEditions: number;
    totalViews: number;
    estimatedUniqueReaders: number;
    readingSessions: number;
    totalReadingSeconds: number;
    avgReadingSeconds: number;
    readingEngagementRate: number;
    completionCount: number;
    completionRate: number;
    totalShares: number;
    totalBookmarks: number;
  };
  trafficSources: { source: string; count: number; percent: number }[];
  devices: { device: string; count: number; percent: number }[];
  geography: { country: string; region: string; count: number }[];
  pages: {
    pageNumber: number;
    views: number;
    avgDurationSeconds: number;
    completions: number;
  }[];
  dailyTrend: { date: string; views: number; sessions: number }[];
}

export const HINDI_MONTHS = [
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
] as const;

export const ENGLISH_MONTHS = [
  "",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function getMonthLabelHi(month: number | null | undefined): string {
  if (!month || month < 1 || month > 12) return "";
  return HINDI_MONTHS[month] ?? "";
}

export function getMonthLabelEn(month: number | null | undefined): string {
  if (!month || month < 1 || month > 12) return "";
  return ENGLISH_MONTHS[month] ?? "";
}

export function formatEditionMonthYear(
  month: number | null | undefined,
  year: number | null | undefined,
  fallbackTitle?: string | null,
  editionLabel?: string | null
): string {
  const m = getMonthLabelHi(month);
  const y = year && year >= 2000 && year <= 2100 ? String(year) : "";
  const base = m && y ? `${m} ${y}` : fallbackTitle?.trim() || "युवाक्षर पत्रिका";
  if (editionLabel && editionLabel.trim()) {
    return `${base} · ${editionLabel.trim()}`;
  }
  return base;
}

export function validateMonthYear(month: unknown, year: unknown): {
  valid: boolean;
  month: number;
  year: number;
  error?: string;
} {
  const m = Number(month);
  const y = Number(year);
  if (!Number.isInteger(m) || m < 1 || m > 12) {
    return { valid: false, month: 0, year: 0, error: "कृपया मान्य माह (1–12) चुनें।" };
  }
  if (!Number.isInteger(y) || y < 2000 || y > 2100) {
    return { valid: false, month: 0, year: 0, error: "कृपया मान्य वर्ष (2000–2100) दर्ज करें।" };
  }
  return { valid: true, month: m, year: y };
}

export function normalizeMagazineStatus(raw: string | null | undefined): MagazineStatus {
  const s = (raw || "draft").trim().toLowerCase();
  if (s === "published") return "published";
  if (s === "scheduled") return "scheduled";
  if (s === "unpublished" || s === "archived") return "unpublished";
  return "draft";
}

export function getStatusLabelHi(raw: string | null | undefined): string {
  switch (normalizeMagazineStatus(raw)) {
    case "published":
      return "प्रकाशित";
    case "scheduled":
      return "निर्धारित";
    case "unpublished":
      return "अप्रकाशित";
    default:
      return "ड्राफ्ट";
  }
}

export function buildEditionSlug(
  month: number,
  year: number,
  editionLabel?: string | null,
  uniqueSuffix?: string
): string {
  const monthEn = (getMonthLabelEn(month) || `m${month}`).toLowerCase();
  const base = `${monthEn}-${year}`;
  const cleanLabel = (editionLabel || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  const parts = [base];
  if (cleanLabel) parts.push(cleanLabel);
  if (uniqueSuffix) parts.push(uniqueSuffix.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 6));
  return parts.join("-");
}

export function buildRevisionId(): string {
  return `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function clampPageNumber(rawPage: unknown, totalPages: number): number {
  const max = Math.max(1, Math.floor(totalPages || 1));
  const parsed = typeof rawPage === "number" ? rawPage : parseInt(String(rawPage ?? "1"), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(max, Math.floor(parsed));
}

export function sanitizeExcerpt(raw: string, maxLen = MAX_EXCERPT_LENGTH): string {
  return (raw || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(val >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatDurationCompact(seconds: number | null | undefined): string {
  const s = Math.max(0, Math.round(seconds || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm > 0 ? `${h}h ${rm}m` : `${h}h`;
}

/** Normalize role names to canonical platform roles (founder, admin, editor, member). */
export function normalizeEditorialRoleSlug(role: string | null | undefined): string {
  const s = (role || "").trim().toLowerCase();
  if (s === "founder" || s === "admin" || s === "editor" || s === "member") return s;
  return "";
}

/** Active Founder, Admin, or Editor may prepare magazine drafts & private previews. */
export function canUploadMagazineRole(role: string | null | undefined): boolean {
  const slug = normalizeEditorialRoleSlug(role);
  return slug === "founder" || slug === "admin" || slug === "editor";
}

/**
 * Baseline role-only check for magazine publication.
 * Admin is ALWAYS denied final magazine release!
 * An active Editor requires explicit active Founder delegation (`delegatedEditorId === userId`).
 */
export function canPublishMagazineRole(
  role: string | null | undefined,
  userId?: string | null,
  delegatedEditorId?: string | null
): boolean {
  const slug = normalizeEditorialRoleSlug(role);
  if (slug === "founder") return true;
  if (slug === "editor" && userId && delegatedEditorId && userId === delegatedEditorId) {
    return true;
  }
  return false;
}

/** Only active Founder may assign, replace, or revoke the delegated magazine publisher. */
export function canAssignMagazinePublisherRole(role: string | null | undefined): boolean {
  return normalizeEditorialRoleSlug(role) === "founder";
}

/** Only active Founder may permanently delete a magazine edition. */
export function canDeleteMagazineRole(role: string | null | undefined): boolean {
  return normalizeEditorialRoleSlug(role) === "founder";
}

export function getEditionReaderUrl(slugOrId: string, page?: number): string {
  const base = `/magazine/read/${encodeURIComponent(slugOrId)}`;
  if (page && page > 1) return `${base}?page=${Math.floor(page)}`;
  return base;
}

export function getEditionShareUrl(siteOrigin: string, slugOrId: string, page?: number, quote?: string): string {
  const cleanOrigin = siteOrigin.replace(/\/+$/, "");
  const url = new URL(`${cleanOrigin}/magazine/${encodeURIComponent(slugOrId)}`);
  if (page && page > 1) url.searchParams.set("page", String(Math.floor(page)));
  if (quote && quote.trim()) url.searchParams.set("q", sanitizeExcerpt(quote, 260));
  return url.toString();
}

export function getSafeFilename(rawName: string, fallbackExt = ".pdf"): string {
  const leaf = (rawName || "magazine").split(/[\\/]/).pop() || "magazine";
  const base = leaf
    .replace(/\.\.+/g, ".")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 60);
  if (!base) return `magazine${fallbackExt}`;
  return base.toLowerCase().endsWith(fallbackExt.toLowerCase()) ? base : `${base}${fallbackExt}`;
}

export function neutralizeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const needsPrefix = /^[=+\-@\t\r]/.test(str);
  const safe = needsPrefix ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
