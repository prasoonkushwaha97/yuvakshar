"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasPermission } from "@/domains/users/permissions";
import { requireStepUpMfaIfEnrolled } from "@/lib/rbacService";
import { MFA_REQUIRED_CODE } from "@/lib/security/mfaError";
import { isUuid, normalizeRoleSlug, safeUrl } from "@/lib/security/safe";
import {
  PUBLICATION_DOWNLOAD_POLICIES,
  PUBLICATION_FORMATS,
  PUBLICATION_STATUSES,
  PUBLICATION_TYPES,
  adaptMagazineToPublicationSummary,
  canTransitionPublicationStatus,
  isMissingColumnError,
  isPublicationTableMissingError,
  isValidPublicationSlug,
  normalizeMagazineStatusToPublicationStatus,
  sanitizePublicationSlug,
  validatePublicationForPublish,
  type DocumentPrivacyReviewStatus,
  type DocumentRole,
  type PublicationDownloadPolicy,
  type PublicationFormat,
  type PublicationStatus,
  type PublicationType,
  type UnifiedPublicationSummary,
} from "@/lib/publications/publicationsCore";

export interface PublicationRecord {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  summary: string | null;
  publication_type: PublicationType;
  format: PublicationFormat;
  status: PublicationStatus;
  language: "hi" | "en" | "bilingual";
  cover_url: string | null;
  pdf_url: string | null;
  pdf_storage_path: string | null;
  web_content: string | null;
  table_of_contents: Array<{ label: string; anchor?: string }>;
  references_list: Array<{ title: string; url?: string }>;
  citation_text: string | null;
  download_policy: PublicationDownloadPolicy;
  author_id: string | null;
  institutional_credit: string | null;
  subject: string | null;
  tags: string[];
  is_featured: boolean;
  featured_order: number;
  issuing_authority: string | null;
  document_date: string | null;
  reference_number: string | null;
  source_url: string | null;
  page_count: number | null;
  seo_title: string | null;
  seo_description: string | null;
  revision_note: string | null;
  scheduled_for: string | null;
  published_at: string | null;
  last_revised_at: string | null;
  view_count: number;
  reader_open_count: number;
  download_count: number;
  created_at: string;
  updated_at: string;
}

export interface PublicationDocumentRecord {
  id: string;
  publication_id: string;
  title: string;
  document_type: string | null;
  document_role: DocumentRole;
  issuing_authority: string | null;
  department: string | null;
  document_date: string | null;
  reference_number: string | null;
  source_url: string | null;
  language: string;
  page_count: number | null;
  description: string | null;
  public_url: string | null;
  download_policy: PublicationDownloadPolicy;
  privacy_review_status: DocumentPrivacyReviewStatus;
  redaction_verified: boolean;
  document_version: string;
  sort_order: number;
}

export interface PublicationContributorRecord {
  id: string;
  display_name: string;
  role_label: string;
  profile_id: string | null;
}

export interface PublicationRevisionRecord {
  id: string;
  version_number: string;
  revision_type: string;
  public_note: string | null;
  created_at: string;
}

type ActionResult<T = undefined> = {
  ok: boolean;
  data?: T;
  code?: typeof MFA_REQUIRED_CODE | "MIGRATION_PENDING" | "FORBIDDEN" | "UNAUTHORIZED";
  error?: string;
  errorEn?: string;
};

async function getCaller() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return { user: null, role: null };

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  return { user, role: normalizeRoleSlug(profile?.role || "member") };
}

/**
 * Unified public read model combining published `magazine_issues` (preserving canonical `/magazine/[slug]` links)
 * and published independent `publications` (gracefully returning magazines only if Migration 064 is pending).
 */
export async function getPublicPublicationsHub(filters?: {
  type?: string;
  subject?: string;
  year?: string;
  q?: string;
  sort?: "latest" | "oldest" | "title";
  page?: number;
  pageSize?: number;
}): Promise<{
  items: UnifiedPublicationSummary[];
  featured: UnifiedPublicationSummary[];
  total: number;
  totalAllPublished: number;
  availableTypes: PublicationType[];
  categoryCounts: Record<string, number>;
  years: string[];
  subjects: string[];
  page: number;
  pageSize: number;
  sourceErrors: { magazines: boolean; publications: boolean };
}> {
  const pageSize = Math.min(Math.max(filters?.pageSize || 12, 1), 48);
  const page = Math.max(filters?.page || 1, 1);
  const sort = filters?.sort || "latest";

  const fetchPublishedMagazines = async () => {
    const withType = await supabaseAdmin
      .from("magazine_issues")
      .select(
        "id, slug, title, publication_type, editorial_note, edition_label, volume, issue_number, month, year, cover_image, page_count, published_at, created_at, is_featured, status"
      )
      .in("status", ["published", "Published"])
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(200);

    if (withType.error && isMissingColumnError(withType.error, "publication_type")) {
      return supabaseAdmin
        .from("magazine_issues")
        .select(
          "id, slug, title, editorial_note, edition_label, volume, issue_number, month, year, cover_image, page_count, published_at, created_at, is_featured, status"
        )
        .in("status", ["published", "Published"])
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(200);
    }
    return withType;
  };

  const [magRes, pubRes] = await Promise.all([
    fetchPublishedMagazines(),
    supabaseAdmin
      .from("publications")
      .select(
        "id, slug, title, subtitle, summary, publication_type, format, cover_url, page_count, institutional_credit, subject, published_at, created_at, is_featured, status, download_policy"
      )
      .eq("status", "published")
      .neq("download_policy", "private_editorial")
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(200),
  ]);

  const magError = Boolean(magRes.error);
  const pubTableMissing = Boolean(pubRes.error && isPublicationTableMissingError(pubRes.error));
  const pubError = Boolean(pubRes.error && !pubTableMissing);

  if (magError) {
    console.error("[getPublicPublicationsHub] magazine_issues query failed:", magRes.error?.message);
  }
  if (pubError) {
    console.error("[getPublicPublicationsHub] publications query failed:", pubRes.error?.message);
  }

  const magItems: UnifiedPublicationSummary[] = magError
    ? []
    : ((magRes.data || []) as Array<Record<string, unknown>>).map((m) =>
        adaptMagazineToPublicationSummary({
          id: String(m.id),
          slug: (m.slug as string | null) || null,
          title: String(m.title),
          publication_type: (m.publication_type as string | null) || "magazine",
          editorial_note: (m.editorial_note as string | null) || null,
          edition_label: (m.edition_label as string | null) || null,
          volume: typeof m.volume === "number" ? m.volume : null,
          issue_number: typeof m.issue_number === "number" ? m.issue_number : null,
          month: typeof m.month === "number" ? m.month : null,
          year: typeof m.year === "number" ? m.year : null,
          cover_image: (m.cover_image as string | null) || null,
          page_count: typeof m.page_count === "number" ? m.page_count : null,
          published_at: (m.published_at as string | null) || null,
          created_at: (m.created_at as string | null) || null,
          is_featured: Boolean(m.is_featured),
        })
      );

  const pubItems: UnifiedPublicationSummary[] =
    pubTableMissing || pubError
      ? []
      : (pubRes.data || []).map((p) => {
          const slug = String(p.slug);
          const format = (p.format as PublicationFormat) || "pdf";
          const rawPages = (p as unknown as Record<string, unknown>).page_count;
          return {
            id: `pub:${p.id}`,
            source: "publication" as const,
            slug,
            title: String(p.title),
            subtitle: (p.subtitle as string | null) || null,
            summary: (p.summary as string | null) || null,
            publicationType: (p.publication_type as PublicationType) || "report",
            format,
            coverUrl: (p.cover_url as string | null) || null,
            creditName: (p.institutional_credit as string | null) || "युवाक्षर प्रकाशन",
            subject: (p.subject as string | null) || null,
            pageCount:
              typeof rawPages === "number" && Number.isFinite(rawPages) && rawPages > 0
                ? Math.floor(rawPages)
                : null,
            publishedAt: (p.published_at as string | null) || (p.created_at as string | null) || null,
            isFeatured: Boolean(p.is_featured),
            href: `/publications/${encodeURIComponent(slug)}`,
            readHref:
              format === "pdf" || format === "hybrid"
                ? `/publications/${encodeURIComponent(slug)}/read`
                : null,
          };
        });

  // Deduplicate safely by composite id (`pub:<id>` / `mag:<id>`)
  const seenIds = new Set<string>();
  const combined: UnifiedPublicationSummary[] = [];
  for (const item of [...pubItems, ...magItems]) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    combined.push(item);
  }

  combined.sort((a, b) => {
    if (sort === "title") {
      return a.title.localeCompare(b.title, "hi");
    }
    const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    const safeTa = Number.isNaN(ta) ? 0 : ta;
    const safeTb = Number.isNaN(tb) ? 0 : tb;
    return sort === "oldest" ? safeTa - safeTb : safeTb - safeTa;
  });

  const categoryCounts: Record<string, number> = { all: combined.length };
  for (const item of combined) {
    categoryCounts[item.publicationType] = (categoryCounts[item.publicationType] || 0) + 1;
  }

  const years = Array.from(
    new Set(
      combined
        .map((i) => {
          if (!i.publishedAt) return "";
          const y = new Date(i.publishedAt).getFullYear();
          return Number.isFinite(y) ? String(y) : "";
        })
        .filter((y) => /^\d{4}$/.test(y))
    )
  ).sort((a, b) => Number(b) - Number(a));

  const subjects = Array.from(
    new Set(combined.map((i) => i.subject || "").filter(Boolean))
  ).sort();

  const availableTypes = Array.from(
    new Set(combined.map((i) => i.publicationType))
  ) as PublicationType[];

  const featured = combined.filter((i) => i.isFeatured).slice(0, 3);

  let filtered = combined;
  if (filters?.type && filters.type !== "all") {
    filtered = filtered.filter((i) => i.publicationType === filters.type);
  }
  if (filters?.subject && filters.subject !== "all") {
    filtered = filtered.filter((i) => i.subject === filters.subject);
  }
  if (filters?.year && /^\d{4}$/.test(filters.year)) {
    filtered = filtered.filter((i) => {
      if (!i.publishedAt) return false;
      const y = new Date(i.publishedAt).getFullYear();
      return Number.isFinite(y) && String(y) === filters.year;
    });
  }
  if (filters?.q && filters.q.trim()) {
    const q = filters.q.trim().toLowerCase().normalize("NFC");
    filtered = filtered.filter(
      (i) =>
        i.title.toLowerCase().normalize("NFC").includes(q) ||
        (i.subtitle || "").toLowerCase().normalize("NFC").includes(q) ||
        (i.summary || "").toLowerCase().normalize("NFC").includes(q) ||
        (i.creditName || "").toLowerCase().normalize("NFC").includes(q) ||
        (i.subject || "").toLowerCase().normalize("NFC").includes(q)
    );
  }

  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    featured,
    total: filtered.length,
    totalAllPublished: combined.length,
    availableTypes,
    categoryCounts,
    years,
    subjects,
    page,
    pageSize,
    sourceErrors: { magazines: magError, publications: pubError },
  };
}

/**
 * Loads a single published independent publication by slug, with approved-public supporting documents,
 * contributors, and public revision history. Never returns drafts, private files, or unreviewed docs.
 */
export async function getPublicPublicationBySlug(slug: string): Promise<{
  publication: PublicationRecord;
  documents: PublicationDocumentRecord[];
  contributors: PublicationContributorRecord[];
  revisions: PublicationRevisionRecord[];
} | null> {
  const decoded = decodeURIComponent(slug || "").trim();
  if (!decoded) return null;

  const { data: pub, error } = await supabaseAdmin
    .from("publications")
    .select("*")
    .eq("slug", decoded)
    .eq("status", "published")
    .neq("download_policy", "private_editorial")
    .maybeSingle();

  if (error || !pub) return null;

  const [docsRes, contribRes, revRes] = await Promise.all([
    supabaseAdmin
      .from("publication_documents")
      .select(
        "id, publication_id, title, document_type, document_role, issuing_authority, department, document_date, reference_number, source_url, language, page_count, description, public_url, download_policy, privacy_review_status, redaction_verified, document_version, sort_order"
      )
      .eq("publication_id", pub.id)
      .eq("privacy_review_status", "approved_public")
      .neq("download_policy", "private_editorial")
      .order("sort_order", { ascending: true }),
    supabaseAdmin
      .from("publication_contributors")
      .select("id, display_name, role_label, profile_id")
      .eq("publication_id", pub.id)
      .order("sort_order", { ascending: true }),
    supabaseAdmin
      .from("publication_revisions")
      .select("id, version_number, revision_type, public_note, created_at")
      .eq("publication_id", pub.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return {
    publication: pub as PublicationRecord,
    documents: (docsRes.data || []) as PublicationDocumentRecord[],
    contributors: (contribRes.data || []) as PublicationContributorRecord[],
    revisions: (revRes.data || []) as PublicationRevisionRecord[],
  };
}

export interface UnifiedAdminPublicationItem {
  id: string;
  compositeId: string;
  source: "publication" | "magazine";
  slug: string;
  title: string;
  subtitle: string | null;
  summary: string | null;
  publication_type: PublicationType;
  format: PublicationFormat;
  status: PublicationStatus;
  cover_url: string | null;
  pdf_url: string | null;
  web_content: string | null;
  subject: string | null;
  institutional_credit: string | null;
  download_policy: PublicationDownloadPolicy;
  issuing_authority: string | null;
  document_date: string | null;
  reference_number: string | null;
  is_featured: boolean;
  published_at: string | null;
  updated_at: string;
  reader_href: string;
}

function computeUnifiedCounts(items: UnifiedAdminPublicationItem[]): Record<string, number> {
  const counts: Record<string, number> = {
    total: items.length,
    published: 0,
    draft: 0,
    review: 0,
    scheduled: 0,
    archived: 0,
  };
  for (const item of items) {
    if (item.status === "published") counts.published += 1;
    else if (item.status === "draft") counts.draft += 1;
    else if (item.status === "scheduled") counts.scheduled += 1;
    else if (item.status === "archived" || item.status === "unpublished") counts.archived += 1;
    else counts.review += 1;
  }
  return counts;
}

export async function getAdminPublicationsOverview(): Promise<
  ActionResult<{
    items: UnifiedAdminPublicationItem[];
    publications: PublicationRecord[];
    counts: Record<string, number>;
    magazineCount: number;
    publishedMagazineCount: number;
    migrationPending: boolean;
    categoryMigrationPending: boolean;
  }>
> {
  const { user, role } = await getCaller();
  if (!user) return { ok: false, code: "UNAUTHORIZED", error: "लॉगिन आवश्यक है।", errorEn: "Sign in required." };
  if (!hasPermission(role, "prepare_magazine")) {
    return { ok: false, code: "FORBIDDEN", error: "अनुमति नहीं है।", errorEn: "Forbidden." };
  }

  let categoryMigrationPending = false;
  const fetchAllMagazines = async () => {
    const withType = await supabaseAdmin
      .from("magazine_issues")
      .select(
        "id, slug, title, publication_type, editorial_note, edition_label, volume, issue_number, month, year, cover_image, pdf_public_url, pdf_storage_path, status, is_featured, published_at, created_at, updated_at"
      )
      .order("updated_at", { ascending: false })
      .limit(200);

    if (withType.error && isMissingColumnError(withType.error, "publication_type")) {
      categoryMigrationPending = true;
      return supabaseAdmin
        .from("magazine_issues")
        .select(
          "id, slug, title, editorial_note, edition_label, volume, issue_number, month, year, cover_image, pdf_public_url, pdf_storage_path, status, is_featured, published_at, created_at, updated_at"
        )
        .order("updated_at", { ascending: false })
        .limit(200);
    }
    return withType;
  };

  const [magRes, pubRes] = await Promise.all([
    fetchAllMagazines(),
    supabaseAdmin
      .from("publications")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(200),
  ]);

  const migrationPending = Boolean(pubRes.error && isPublicationTableMissingError(pubRes.error));
  const publications = migrationPending ? [] : ((pubRes.data || []) as PublicationRecord[]);

  const magRows = (magRes.data || []) as Array<Record<string, unknown>>;
  const magItems: UnifiedAdminPublicationItem[] = magRows.map((m) => {
    const slugOrId = String(m.slug || m.id).trim();
    const rawType = typeof m.publication_type === "string" ? m.publication_type : "magazine";
    const resolvedType: PublicationType = (PUBLICATION_TYPES as readonly string[]).includes(rawType)
      ? (rawType as PublicationType)
      : "magazine";
    return {
      id: String(m.id),
      compositeId: `mag:${String(m.id)}`,
      source: "magazine",
      slug: slugOrId,
      title: String(m.title),
      subtitle: (m.edition_label as string | null) || null,
      summary: (m.editorial_note as string | null) || null,
      publication_type: resolvedType,
      format: "pdf",
      status: normalizeMagazineStatusToPublicationStatus(m.status as string | null),
      cover_url: (m.cover_image as string | null) || null,
      pdf_url: (m.pdf_public_url as string | null) || null,
      web_content: null,
      subject: null,
      institutional_credit: "युवाक्षर",
      download_policy: "allow_download",
      issuing_authority: null,
      document_date: null,
      reference_number: null,
      is_featured: Boolean(m.is_featured),
      published_at: (m.published_at as string | null) || null,
      updated_at: String(m.updated_at || m.published_at || m.created_at || new Date().toISOString()),
      reader_href: `/magazine/read/${encodeURIComponent(slugOrId)}`,
    };
  });

  const pubItems: UnifiedAdminPublicationItem[] = publications.map((p) => ({
    id: p.id,
    compositeId: `pub:${p.id}`,
    source: "publication",
    slug: p.slug,
    title: p.title,
    subtitle: p.subtitle,
    summary: p.summary,
    publication_type: p.publication_type,
    format: p.format,
    status: p.status,
    cover_url: p.cover_url,
    pdf_url: p.pdf_url,
    web_content: p.web_content,
    subject: p.subject,
    institutional_credit: p.institutional_credit,
    download_policy: p.download_policy,
    issuing_authority: p.issuing_authority,
    document_date: p.document_date,
    reference_number: p.reference_number,
    is_featured: p.is_featured,
    published_at: p.published_at,
    updated_at: p.updated_at,
    reader_href: `/publications/${encodeURIComponent(p.slug)}`,
  }));

  const items = [...pubItems, ...magItems].sort((a, b) => {
    const ta = new Date(a.updated_at).getTime();
    const tb = new Date(b.updated_at).getTime();
    return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
  });

  const counts = computeUnifiedCounts(items);
  const publishedMagazineCount = magItems.filter((m) => m.status === "published").length;

  return {
    ok: true,
    data: {
      items,
      publications,
      counts,
      magazineCount: magItems.length,
      publishedMagazineCount,
      migrationPending,
      categoryMigrationPending,
    },
  };
}

export async function createOrUpdatePublication(input: {
  id?: string;
  source?: "publication" | "magazine";
  title: string;
  subtitle?: string;
  slug?: string;
  summary?: string;
  publicationType: PublicationType;
  format: PublicationFormat;
  language?: "hi" | "en" | "bilingual";
  coverUrl?: string;
  pdfUrl?: string;
  webContent?: string;
  institutionalCredit?: string;
  subject?: string;
  tags?: string[];
  downloadPolicy?: PublicationDownloadPolicy;
  isFeatured?: boolean;
  issuingAuthority?: string;
  documentDate?: string;
  referenceNumber?: string;
  sourceUrl?: string;
  citationText?: string;
  seoTitle?: string;
  seoDescription?: string;
  revisionNote?: string;
}): Promise<ActionResult<{ id: string; slug: string }>> {
  const { user, role } = await getCaller();
  if (!user) return { ok: false, code: "UNAUTHORIZED", error: "लॉगिन आवश्यक है।", errorEn: "Sign in required." };
  if (!hasPermission(role, "prepare_magazine")) {
    return { ok: false, code: "FORBIDDEN", error: "अनुमति नहीं है।", errorEn: "Forbidden." };
  }

  if (!PUBLICATION_TYPES.includes(input.publicationType)) {
    return { ok: false, error: "अमान्य प्रकाशन प्रकार।", errorEn: "Invalid publication type." };
  }
  if (!PUBLICATION_FORMATS.includes(input.format)) {
    return { ok: false, error: "अमान्य प्रकाशन प्रारूप।", errorEn: "Invalid publication format." };
  }
  const downloadPolicy = input.downloadPolicy || "allow_download";
  if (!PUBLICATION_DOWNLOAD_POLICIES.includes(downloadPolicy)) {
    return { ok: false, error: "अमान्य डाउनलोड नीति।", errorEn: "Invalid download policy." };
  }

  const title = (input.title || "").trim().slice(0, 220);
  if (title.length < 2) {
    return { ok: false, error: "प्रकाशन शीर्षक आवश्यक है।", errorEn: "Publication title is required." };
  }

  const slug = sanitizePublicationSlug(input.slug || title);
  if (!isValidPublicationSlug(slug)) {
    return { ok: false, error: "कृपया मान्य URL स्लग दर्ज करें।", errorEn: "Please enter a valid URL slug." };
  }

  // Update existing magazine_issues record IN PLACE (zero duplication, preserves PDF storage & reader URLs)
  if (input.source === "magazine" && input.id) {
    if (!isUuid(input.id)) return { ok: false, error: "अमान्य ID।", errorEn: "Invalid ID." };
    const { data: existingMag, error: loadErr } = await supabaseAdmin
      .from("magazine_issues")
      .select("id, slug, is_featured")
      .eq("id", input.id)
      .maybeSingle();

    if (loadErr || !existingMag) {
      return { ok: false, error: "प्रकाशन रिकॉर्ड नहीं मिला।", errorEn: "Publication record not found." };
    }

    const magPatch: Record<string, unknown> = {
      title,
      edition_label: input.subtitle?.trim().slice(0, 260) || null,
      editorial_note: input.summary?.trim().slice(0, 2000) || null,
      publication_type: input.publicationType,
      cover_image: input.coverUrl?.trim() ? safeUrl(input.coverUrl.trim(), "") || null : null,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    };
    if (role === "founder" || role === "admin") {
      magPatch.is_featured = Boolean(input.isFeatured ?? existingMag.is_featured);
    }

    const { data, error } = await supabaseAdmin
      .from("magazine_issues")
      .update(magPatch)
      .eq("id", input.id)
      .select("id, slug")
      .single();

    if (error) {
      if (isMissingColumnError(error, "publication_type")) {
        return {
          ok: false,
          code: "MIGRATION_PENDING",
          error: "श्रेणी बदलने के लिए Migration 065 की स्वीकृति और स्थापना आवश्यक है।",
          errorEn: "Migration 065 must be applied to change categories on existing magazine issues.",
        };
      }
      return { ok: false, error: error.message || "सहेजने में त्रुटि।", errorEn: error.message || "Save failed." };
    }

    revalidatePath("/publications");
    revalidatePath("/magazine");
    if (data.slug) {
      revalidatePath(`/magazine/${data.slug}`);
      revalidatePath(`/magazine/read/${data.slug}`);
    }
    revalidatePath("/admin/publications");
    revalidatePath("/sitemap.xml");
    return { ok: true, data: { id: data.id, slug: String(data.slug || data.id) } };
  }

  const payload: Record<string, unknown> = {
    title,
    slug,
    subtitle: input.subtitle?.trim().slice(0, 260) || null,
    summary: input.summary?.trim().slice(0, 1000) || null,
    publication_type: input.publicationType,
    format: input.format,
    language: input.language || "hi",
    cover_url: input.coverUrl?.trim() ? safeUrl(input.coverUrl.trim(), "") || null : null,
    pdf_url: input.pdfUrl?.trim() ? safeUrl(input.pdfUrl.trim(), "") || null : null,
    web_content: input.webContent || null,
    institutional_credit: input.institutionalCredit?.trim().slice(0, 160) || "युवाक्षर प्रकाशन",
    subject: input.subject?.trim().slice(0, 120) || null,
    tags: Array.isArray(input.tags) ? input.tags.map((t) => t.trim()).filter(Boolean).slice(0, 12) : [],
    download_policy: downloadPolicy,
    is_featured: Boolean(input.isFeatured) && (role === "founder" || role === "admin"),
    issuing_authority: input.issuingAuthority?.trim().slice(0, 200) || null,
    document_date: input.documentDate?.trim() || null,
    reference_number: input.referenceNumber?.trim().slice(0, 120) || null,
    source_url: input.sourceUrl?.trim() ? safeUrl(input.sourceUrl.trim(), "") || null : null,
    citation_text: input.citationText?.trim().slice(0, 600) || null,
    seo_title: input.seoTitle?.trim().slice(0, 160) || null,
    seo_description: input.seoDescription?.trim().slice(0, 320) || null,
    revision_note: input.revisionNote?.trim().slice(0, 500) || null,
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };

  if (input.id) {
    if (!isUuid(input.id)) return { ok: false, error: "अमान्य ID।", errorEn: "Invalid ID." };
    const { data, error } = await supabaseAdmin
      .from("publications")
      .update(payload)
      .eq("id", input.id)
      .select("id, slug")
      .single();

    if (error) {
      if (isPublicationTableMissingError(error)) {
        return {
          ok: false,
          code: "MIGRATION_PENDING",
          error: "Migration 064 अभी लागू नहीं हुआ है।",
          errorEn: "Migration 064 is not yet applied.",
        };
      }
      return { ok: false, error: error.message || "सहेजने में त्रुटि।", errorEn: error.message || "Save failed." };
    }
    revalidatePath("/publications");
    revalidatePath(`/publications/${data.slug}`);
    revalidatePath("/admin/publications");
    return { ok: true, data: { id: data.id, slug: data.slug } };
  }

  payload.created_by = user.id;
  payload.status = "draft";
  const { data, error } = await supabaseAdmin
    .from("publications")
    .insert(payload)
    .select("id, slug")
    .single();

  if (error) {
    if (isPublicationTableMissingError(error)) {
      return {
        ok: false,
        code: "MIGRATION_PENDING",
        error: "Migration 064 अभी लागू नहीं हुआ है।",
        errorEn: "Migration 064 is not yet applied.",
      };
    }
    return { ok: false, error: error.message || "प्रकाशन बनाने में त्रुटि।", errorEn: error.message || "Create failed." };
  }

  revalidatePath("/admin/publications");
  return { ok: true, data: { id: data.id, slug: data.slug } };
}

export async function transitionPublicationStatus(input: {
  id: string;
  source?: "publication" | "magazine";
  nextStatus: PublicationStatus;
  scheduledFor?: string | null;
  revisionNote?: string | null;
}): Promise<ActionResult> {
  const { user, role } = await getCaller();
  if (!user) return { ok: false, code: "UNAUTHORIZED", error: "लॉगिन आवश्यक है।", errorEn: "Sign in required." };
  if (!hasPermission(role, "prepare_magazine")) {
    return { ok: false, code: "FORBIDDEN", error: "अनुमति नहीं है।", errorEn: "Forbidden." };
  }
  if (!isUuid(input.id) || !PUBLICATION_STATUSES.includes(input.nextStatus)) {
    return { ok: false, error: "अमान्य अनुरोध।", errorEn: "Invalid request." };
  }

  // Final publish / unpublish / archive require Founder or Admin
  const privilegedStatuses: PublicationStatus[] = ["approved", "scheduled", "published", "unpublished", "archived"];
  if (privilegedStatuses.includes(input.nextStatus) && role !== "founder" && role !== "admin") {
    return {
      ok: false,
      code: "FORBIDDEN",
      error: "केवल संस्थापक या प्रशासक प्रकाशन स्वीकृत, प्रकाशित या संग्रहित कर सकते हैं।",
      errorEn: "Only Founder or Admin can approve, schedule, publish, withdraw, or archive publications.",
    };
  }

  if (input.nextStatus === "published" || input.nextStatus === "unpublished") {
    const mfa = await requireStepUpMfaIfEnrolled();
    if (!mfa.ok) {
      return {
        ok: false,
        code: MFA_REQUIRED_CODE,
        error: mfa.errorHi || "MFA सत्यापन आवश्यक है।",
        errorEn: mfa.errorEn || "MFA verification required.",
      };
    }
  }

  // Shared status workflow for existing magazine_issues records
  if (input.source === "magazine") {
    const { data: mag, error: magErr } = await supabaseAdmin
      .from("magazine_issues")
      .select("id, slug, status, published_at, pdf_public_url, pdf_storage_path")
      .eq("id", input.id)
      .maybeSingle();

    if (magErr || !mag) {
      return { ok: false, error: "प्रकाशन रिकॉर्ड नहीं मिला।", errorEn: "Publication record not found." };
    }

    const currentStatus = normalizeMagazineStatusToPublicationStatus(mag.status as string | null);
    if (!canTransitionPublicationStatus(currentStatus, input.nextStatus)) {
      return {
        ok: false,
        error: "यह स्थिति परिवर्तन मान्य नहीं है।",
        errorEn: `Invalid transition from ${currentStatus} to ${input.nextStatus}.`,
      };
    }

    if (
      (input.nextStatus === "published" || input.nextStatus === "scheduled") &&
      !mag.pdf_public_url &&
      !mag.pdf_storage_path
    ) {
      return {
        ok: false,
        error: "प्रकाशन से पहले मान्य PDF फ़ाइल आवश्यक है।",
        errorEn: "A valid PDF file is required before publishing.",
      };
    }

    const now = new Date().toISOString();
    const patch: Record<string, unknown> = {
      status: input.nextStatus,
      updated_by: user.id,
      updated_at: now,
    };
    if (input.nextStatus === "published") patch.published_at = mag.published_at || now;
    if (input.nextStatus === "scheduled") {
      if (!input.scheduledFor) {
        return { ok: false, error: "प्रकाशन समय चुनें।", errorEn: "Select a scheduled time." };
      }
      patch.scheduled_at = new Date(input.scheduledFor).toISOString();
    }
    if (input.nextStatus === "unpublished") patch.unpublished_at = now;

    const { error: updErr } = await supabaseAdmin
      .from("magazine_issues")
      .update(patch)
      .eq("id", input.id);
    if (updErr) return { ok: false, error: "स्थिति अद्यतन नहीं हुई।", errorEn: "Status update failed." };

    revalidatePath("/publications");
    revalidatePath("/magazine");
    if (mag.slug) {
      revalidatePath(`/magazine/${mag.slug}`);
      revalidatePath(`/magazine/read/${mag.slug}`);
    }
    revalidatePath("/admin/publications");
    revalidatePath("/sitemap.xml");
    return { ok: true };
  }

  const { data: pub, error } = await supabaseAdmin
    .from("publications")
    .select("*")
    .eq("id", input.id)
    .maybeSingle();

  if (error || !pub) return { ok: false, error: "प्रकाशन नहीं मिला।", errorEn: "Publication not found." };

  if (!canTransitionPublicationStatus(pub.status as PublicationStatus, input.nextStatus)) {
    return {
      ok: false,
      error: "यह स्थिति परिवर्तन मान्य नहीं है।",
      errorEn: `Invalid transition from ${pub.status} to ${input.nextStatus}.`,
    };
  }

  if (input.nextStatus === "published" || input.nextStatus === "scheduled") {
    const check = validatePublicationForPublish({
      title: pub.title,
      slug: pub.slug,
      format: pub.format as PublicationFormat,
      webContent: pub.web_content,
      pdfUrl: pub.pdf_url,
      pdfStoragePath: pub.pdf_storage_path,
      downloadPolicy: pub.download_policy as PublicationDownloadPolicy,
    });
    if (!check.ok) {
      return { ok: false, error: check.errors.join(" "), errorEn: check.errors.join(" ") };
    }
  }

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = {
    status: input.nextStatus,
    updated_by: user.id,
    updated_at: now,
  };
  if (input.nextStatus === "approved") {
    patch.approved_by = user.id;
    patch.approved_at = now;
  }
  if (input.nextStatus === "published") {
    patch.published_at = pub.published_at || now;
  }
  if (input.nextStatus === "scheduled") {
    if (!input.scheduledFor) {
      return { ok: false, error: "प्रकाशन समय चुनें।", errorEn: "Select a scheduled time." };
    }
    patch.scheduled_for = new Date(input.scheduledFor).toISOString();
  }
  if (input.nextStatus === "unpublished") patch.withdrawn_at = now;
  if (input.nextStatus === "archived") patch.archived_at = now;
  if (input.revisionNote?.trim()) {
    patch.revision_note = input.revisionNote.trim().slice(0, 500);
    patch.last_revised_at = now;
  }

  const { error: updErr } = await supabaseAdmin.from("publications").update(patch).eq("id", input.id);
  if (updErr) return { ok: false, error: "स्थिति अद्यतन नहीं हुई।", errorEn: "Status update failed." };

  revalidatePath("/publications");
  revalidatePath(`/publications/${pub.slug}`);
  revalidatePath("/admin/publications");
  revalidatePath("/sitemap.xml");
  return { ok: true };
}
