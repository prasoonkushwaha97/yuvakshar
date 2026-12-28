"use server";

import { revalidatePath } from "next/cache";
import { invalidatePublicContent } from "@/lib/cache/revalidatePublic";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  canPublishMagazineIssueForUser,
  hasAnyRole,
  hasPermission,
  requireStepUpMfaIfEnrolled,
} from "@/lib/rbacService";
import { CANONICAL_SITE_URL, isUuid, normalizeRoleSlug, safeUrl } from "@/lib/security/safe";
import { logGovernanceAction } from "./governanceAuditActions";
import {
  notifyMagazineCreated,
  notifyMagazinePublished,
  notifyMagazineArchived,
} from "@/lib/notificationService";
import { emitNotificationEvent } from "@/lib/server/notificationEmitter";
import {
  checkNotificationRule,
  enqueueNotificationJob,
  processNotificationQueue,
} from "@/lib/server/notificationQueue";
import {
  ALLOWED_COVER_MIME_TYPES,
  MAGAZINE_PRIVATE_BUCKET,
  MAGAZINE_PUBLISHED_BUCKET,
  MAX_MAGAZINE_COVER_BYTES,
  MAX_MAGAZINE_PDF_BYTES,
  buildEditionSlug,
  buildRevisionId,
  canAssignMagazinePublisherRole,
  canDeleteMagazineRole,
  canUploadMagazineRole,
  formatEditionMonthYear,
  getMonthLabelEn,
  getSafeFilename,
  validateMonthYear,
  type MagazineAnalyticsSummary,
  type MagazineBookmarkRow,
  type MagazineEdition,
  type MagazinePublicEdition,
} from "@/lib/magazine/types";

const ALLOWED_ISSUE_STATUSES = new Set([
  "draft",
  "scheduled",
  "published",
  "unpublished",
  "archived",
  "Draft",
  "Published",
  "Archived",
]);

const EDITION_SELECT =
  "id, title, slug, edition_label, month, year, status, cover_image, cover_storage_path, pdf_storage_path, draft_pdf_storage_path, pdf_public_url, pdf_file_size, pdf_revision, page_count, is_featured, published_at, scheduled_at, unpublished_at, official_chaupal_post_id, notification_sent_at, notification_status, upload_status, last_error, created_by, updated_by, created_at, updated_at";

const PUBLIC_EDITION_SELECT =
  "id, title, slug, edition_label, month, year, editorial_note, cover_image, pdf_public_url, pdf_revision, page_count, is_featured, published_at";

async function requireAuthenticatedProfile() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null }, error: new Error("auth") }));
  if (error || !user) {
    throw new Error("कृपया पहले लॉगिन करें।");
  }
  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("id, role, status, name, username")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || (profile.status || "active").toLowerCase() !== "active") {
    throw new Error("आपका खाता सक्रिय नहीं है।");
  }
  return { user, profile, supabase };
}

async function logOperationalEvent(params: {
  issueId?: string | null;
  eventType: string;
  status: "ok" | "warning" | "error";
  message: string;
  actorId?: string | null;
  details?: Record<string, unknown>;
}) {
  try {
    await supabaseAdmin.from("magazine_operational_logs").insert({
      issue_id: params.issueId || null,
      event_type: params.eventType,
      status: params.status,
      message: params.message.slice(0, 500),
      details: params.details || {},
      actor_id: params.actorId || null,
    });
  } catch {
    // Non-fatal logging failure
  }
}

async function resolveOfficialYuvaksharAccountId(): Promise<string | null> {
  // Look up the authorized official Yuvakshar editorial profile by username or exact name
  const { data: byUsername } = await supabaseAdmin
    .from("profiles")
    .select("id, status, role")
    .in("username", ["yuvakshar", "yuvakshar."])
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (byUsername?.id) return byUsername.id;

  const { data: byName } = await supabaseAdmin
    .from("profiles")
    .select("id, status")
    .eq("name", "युवाक्षर")
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  return byName?.id || null;
}

async function notifyAllRegisteredUsersOfMagazine(
  issue: Pick<MagazineEdition, "id" | "month" | "year" | "title" | "edition_label">,
  isCorrection = false,
  customMessage?: string
): Promise<"sent" | "partial" | "failed" | "skipped"> {
  try {
    const label = formatEditionMonthYear(issue.month, issue.year, issue.title, issue.edition_label);
    const title = isCorrection ? `पत्रिका अद्यतन: ${label}` : `नई युवाक्षर पत्रिका: ${label}`;
    const message =
      customMessage?.trim().slice(0, 240) ||
      (isCorrection
        ? `${label} अंक में महत्वपूर्ण संशोधन किया गया है।`
        : `युवाक्षर का ${label} डिजिटल अंक अब पढ़ने के लिए उपलब्ध है।`);

    const { data: users, error } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("status", "active")
      .limit(2000);

    if (error || !users || users.length === 0) return "skipped";

    let okCount = 0;
    let failCount = 0;

    // Emit through centralized notification infrastructure
    const batchSize = 25;
    for (let i = 0; i < users.length; i += batchSize) {
      const batch = users.slice(i, i + batchSize);
      const results = await Promise.allSettled(
        batch.map((u) =>
          emitNotificationEvent({
            eventKey: isCorrection ? "magazine.bookmark_updated" : "magazine.issue_published",
            recipientId: u.id,
            title,
            message,
            actionUrl: "/magazine",
            entityType: "magazine_issue",
            entityId: issue.id,
            dedupKey: isCorrection
              ? `mag_upd_${issue.id}_${Date.now()}_${u.id}`
              : `mag_pub_${issue.id}_${u.id}`,
            metadata: { issue_id: issue.id, destination: "/magazine" },
          })
        )
      );
      for (const r of results) {
        if (r.status === "fulfilled" && r.value?.success) okCount += 1;
        else if (r.status === "rejected" || (r.status === "fulfilled" && r.value?.error)) failCount += 1;
      }
    }

    if (failCount === 0) return "sent";
    if (okCount > 0) return "partial";
    return "failed";
  } catch (err) {
    await logOperationalEvent({
      issueId: issue.id,
      eventType: "notification_delivery",
      status: "error",
      message: err instanceof Error ? err.message : "Notification delivery failed",
    });
    return "failed";
  }
}

async function createOrRestoreOfficialChaupalPost(
  issue: Pick<MagazineEdition, "id" | "slug" | "month" | "year" | "title" | "edition_label" | "official_chaupal_post_id">
): Promise<{ postId: string | null; warning?: string }> {
  try {
    // If an official post already exists, unhide and reuse it (prevents duplicates)
    if (issue.official_chaupal_post_id) {
      await supabaseAdmin
        .from("chaupal_posts")
        .update({ is_hidden: false, is_draft: false })
        .eq("id", issue.official_chaupal_post_id);
      return { postId: issue.official_chaupal_post_id };
    }

    const officialId = await resolveOfficialYuvaksharAccountId();
    if (!officialId) {
      return {
        postId: null,
        warning: "आधिकारिक युवाक्षर खाता कॉन्फ़िगर नहीं मिला — चौपाल पोस्ट स्वचालित रूप से नहीं बनाई गई।",
      };
    }

    const label = formatEditionMonthYear(issue.month, issue.year, issue.title, issue.edition_label);
    const magUrl = `${CANONICAL_SITE_URL}/magazine/${encodeURIComponent(issue.slug || issue.id)}`;
    const content = `युवाक्षर का नया डिजिटल पत्रिका अंक (${label}) अब प्रकाशित हो चुका है।\n\nपढ़ें: ${magUrl}`;

    const { data: post, error } = await supabaseAdmin
      .from("chaupal_posts")
      .insert({
        author_id: officialId,
        content,
        is_draft: false,
        is_hidden: false,
      })
      .select("id")
      .single();

    if (error || !post?.id) {
      await logOperationalEvent({
        issueId: issue.id,
        eventType: "chaupal_official_post",
        status: "warning",
        message: error?.message || "Failed to insert official Chaupal post",
      });
      return { postId: null, warning: "आधिकारिक चौपाल पोस्ट बनाने में त्रुटि हुई।" };
    }

    return { postId: post.id };
  } catch (err) {
    await logOperationalEvent({
      issueId: issue.id,
      eventType: "chaupal_official_post",
      status: "error",
      message: err instanceof Error ? err.message : "Chaupal post error",
    });
    return { postId: null, warning: "आधिकारिक चौपाल पोस्ट बनाने में त्रुटि हुई।" };
  }
}

async function copyPrivateObjectToPublished(
  privatePath: string,
  publishedPath: string,
  contentType: string
): Promise<string> {
  const { data: blob, error: dlErr } = await supabaseAdmin.storage
    .from(MAGAZINE_PRIVATE_BUCKET)
    .download(privatePath);
  if (dlErr || !blob) {
    throw new Error(`निजी संग्रह से फ़ाइल नहीं पढ़ी जा सकी: ${dlErr?.message || "missing"}`);
  }

  const buffer = Buffer.from(await blob.arrayBuffer());
  const { error: upErr } = await supabaseAdmin.storage
    .from(MAGAZINE_PUBLISHED_BUCKET)
    .upload(publishedPath, buffer, {
      contentType,
      upsert: true,
      cacheControl: "31536000",
    });

  if (upErr) {
    throw new Error(`प्रकाशित संग्रह में फ़ाइल अपलोड विफल: ${upErr.message}`);
  }

  const { data: pubData } = supabaseAdmin.storage
    .from(MAGAZINE_PUBLISHED_BUCKET)
    .getPublicUrl(publishedPath);
  return pubData.publicUrl;
}

function invalidateMagazinePaths(slugOrId?: string) {
  revalidatePath("/magazine");
  revalidatePath("/admin/magazine");
  revalidatePath("/admin/magazine/analytics");
  revalidatePath("/workspace/magazine");
  if (slugOrId) {
    revalidatePath(`/magazine/${slugOrId}`);
    revalidatePath(`/magazine/read/${slugOrId}`);
  }
  invalidatePublicContent(["magazines"], ["/magazine", "/sitemap.xml"]);
}

/* -------------------------------------------------------------------------- */
/* PUBLIC LIBRARY & READER QUERIES                                            */
/* -------------------------------------------------------------------------- */

async function getPublicReadClient() {
  const { createClient: createAnonClient } = await import("@supabase/supabase-js");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createAnonClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getPublicMagazineLibrary(): Promise<{
  prominent: MagazinePublicEdition | null;
  prominentKind: "featured" | "latest";
  previous: MagazinePublicEdition[];
}> {
  const client = await getPublicReadClient();
  if (!client) {
    return { prominent: null, prominentKind: "latest", previous: [] };
  }

  const { data, error } = await client
    .from("magazine_issues")
    .select(PUBLIC_EDITION_SELECT)
    .in("status", ["published", "Published"])
    .order("year", { ascending: false, nullsFirst: false })
    .order("month", { ascending: false, nullsFirst: false })
    .order("published_at", { ascending: false, nullsFirst: false });

  if (error || !data || data.length === 0) {
    return { prominent: null, prominentKind: "latest", previous: [] };
  }

  const editions = data as MagazinePublicEdition[];
  const featured = editions.find((e) => e.is_featured);
  const prominent = featured || editions[0];
  const prominentKind = featured ? "featured" : "latest";
  const previous = editions.filter((e) => e.id !== prominent.id);

  return { prominent, prominentKind, previous };
}

export async function getPublicMagazineEdition(
  slugOrId: string
): Promise<MagazinePublicEdition | null> {
  if (!slugOrId || typeof slugOrId !== "string") return null;
  const trimmed = decodeURIComponent(slugOrId).trim().slice(0, 120);
  if (!trimmed) return null;

  const client = await getPublicReadClient();
  if (!client) return null;

  const query = client
    .from("magazine_issues")
    .select(PUBLIC_EDITION_SELECT)
    .in("status", ["published", "Published"]);

  const { data, error } = isUuid(trimmed)
    ? await query.eq("id", trimmed).maybeSingle()
    : await query.eq("slug", trimmed).maybeSingle();

  if (error || !data) return null;
  return data as MagazinePublicEdition;
}

/* -------------------------------------------------------------------------- */
/* MANAGEMENT LIST, UPLOAD, PREVIEW, REPLACE, PUBLISH, SCHEDULE, DELETE       */
/* -------------------------------------------------------------------------- */

export async function getAllMagazineEditionsForManagement(): Promise<{
  editions: MagazineEdition[];
  role: string;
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
}> {
  const { user, profile } = await requireAuthenticatedProfile();
  if (!canUploadMagazineRole(profile.role)) {
    throw new Error("आपको पत्रिका प्रबंधन की अनुमति नहीं है।");
  }

  const { data: editions, error } = await supabaseAdmin
    .from("magazine_issues")
    .select(EDITION_SELECT)
    .order("year", { ascending: false, nullsFirst: false })
    .order("month", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error) throw error;

  let privateBytes = 0;
  let publishedBytes = 0;
  let fileCount = 0;
  try {
    const { data: storageRows } = await supabaseAdmin.storage
      .from(MAGAZINE_PRIVATE_BUCKET)
      .list("editions", { limit: 100 });
    fileCount += storageRows?.length || 0;
  } catch {
    // ignore storage listing issues
  }

  for (const ed of (editions || []) as MagazineEdition[]) {
    if (ed.pdf_file_size && ed.pdf_file_size > 0) {
      if (ed.draft_pdf_storage_path) privateBytes += Number(ed.pdf_file_size);
      if (ed.pdf_storage_path && ed.status.toLowerCase() === "published") {
        publishedBytes += Number(ed.pdf_file_size);
      }
    }
  }

  let logs: Array<{
    id: string;
    issue_id: string | null;
    event_type: string;
    status: string;
    message: string | null;
    created_at: string;
  }> = [];

  const canPublish = await canPublishMagazineIssueForUser(user.id);
  const canViewManagementLogs = ["founder", "admin"].includes(normalizeRoleSlug(profile.role) || "");

  if (canViewManagementLogs) {
    const { data: logRows } = await supabaseAdmin
      .from("magazine_operational_logs")
      .select("id, issue_id, event_type, status, message, created_at")
      .order("created_at", { ascending: false })
      .limit(20);
    logs = logRows || [];
  }

  return {
    editions: (editions || []) as MagazineEdition[],
    role: profile.role,
    canPublish,
    canDelete: canDeleteMagazineRole(profile.role),
    storage: {
      totalBytes: privateBytes + publishedBytes,
      privateBytes,
      publishedBytes,
      fileCount,
      maxFileBytes: MAX_MAGAZINE_PDF_BYTES,
    },
    logs,
  };
}

export async function createMagazineUploadSession(input: {
  month: number;
  year: number;
  editionLabel?: string;
  pdfFileName: string;
  pdfFileSize: number;
  coverMimeType?: string;
}): Promise<{
  issueId: string;
  slug: string;
  pdfSignedUrl: string;
  pdfPath: string;
  coverSignedUrl: string | null;
  coverPath: string | null;
}> {
  const { user, profile } = await requireAuthenticatedProfile();
  if (!canUploadMagazineRole(profile.role)) {
    throw new Error("आपको पत्रिका अपलोड करने की अनुमति नहीं है।");
  }

  const mv = validateMonthYear(input.month, input.year);
  if (!mv.valid) throw new Error(mv.error || "अमान्य माह या वर्ष।");

  const size = Number(input.pdfFileSize || 0);
  if (!Number.isFinite(size) || size <= 0) {
    throw new Error("अमान्य PDF फ़ाइल आकार।");
  }
  if (size > MAX_MAGAZINE_PDF_BYTES) {
    throw new Error("PDF फ़ाइल का आकार अधिकतम 50 MB की वर्तमान सर्वर सीमा से अधिक है।");
  }

  const safePdfName = getSafeFilename(input.pdfFileName, ".pdf");
  const cleanLabel = typeof input.editionLabel === "string" ? input.editionLabel.trim().slice(0, 60) : "";

  // Ensure unique collision-free slug even when multiple editions share the same month & year
  let slug = buildEditionSlug(mv.month, mv.year, cleanLabel || null);
  const { data: existingSlug } = await supabaseAdmin
    .from("magazine_issues")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (existingSlug?.id) {
    slug = buildEditionSlug(mv.month, mv.year, cleanLabel || null, Date.now().toString(36).slice(-4));
  }

  const title = `${getMonthLabelEn(mv.month)} ${mv.year}${cleanLabel ? ` — ${cleanLabel}` : ""}`;
  const revision = buildRevisionId();

  const { data: issue, error: insErr } = await supabaseAdmin
    .from("magazine_issues")
    .insert({
      title,
      slug,
      edition_label: cleanLabel || null,
      month: mv.month,
      year: mv.year,
      status: "draft",
      upload_status: "pending",
      pdf_revision: revision,
      pdf_file_size: size,
      created_by: user.id,
      updated_by: user.id,
    })
    .select("id, slug")
    .single();

  if (insErr || !issue) {
    throw new Error(insErr?.message || "ड्राफ्ट अंक बनाने में त्रुटि हुई।");
  }

  const pdfPath = `editions/${issue.id}/${revision}-${safePdfName}`;
  const { data: pdfSign, error: pdfSignErr } = await supabaseAdmin.storage
    .from(MAGAZINE_PRIVATE_BUCKET)
    .createSignedUploadUrl(pdfPath);

  if (pdfSignErr || !pdfSign?.signedUrl) {
    await supabaseAdmin.from("magazine_issues").delete().eq("id", issue.id);
    throw new Error(`PDF अपलोड लिंक तैयार नहीं हो सका: ${pdfSignErr?.message || "error"}`);
  }

  let coverSignedUrl: string | null = null;
  let coverPath: string | null = null;
  const coverMime =
    input.coverMimeType && (ALLOWED_COVER_MIME_TYPES as readonly string[]).includes(input.coverMimeType)
      ? input.coverMimeType
      : "image/webp";
  const coverExt = coverMime === "image/png" ? "png" : coverMime === "image/jpeg" || coverMime === "image/jpg" ? "jpg" : "webp";
  coverPath = `editions/${issue.id}/cover-${revision}.${coverExt}`;
  const { data: coverSign } = await supabaseAdmin.storage
    .from(MAGAZINE_PRIVATE_BUCKET)
    .createSignedUploadUrl(coverPath);
  if (coverSign?.signedUrl) {
    coverSignedUrl = coverSign.signedUrl;
  } else {
    coverPath = null;
  }

  await supabaseAdmin
    .from("magazine_issues")
    .update({ draft_pdf_storage_path: pdfPath })
    .eq("id", issue.id);

  return {
    issueId: issue.id,
    slug: issue.slug,
    pdfSignedUrl: pdfSign.signedUrl,
    pdfPath,
    coverSignedUrl,
    coverPath,
  };
}

export async function finalizeMagazineUpload(input: {
  issueId: string;
  pdfPath: string;
  pdfFileSize: number;
  pageCount: number;
  coverPath?: string | null;
}): Promise<{ ok: boolean; coverPreviewUrl: string | null }> {
  const { user, profile } = await requireAuthenticatedProfile();
  if (!canUploadMagazineRole(profile.role)) throw new Error("Forbidden");
  if (!isUuid(input.issueId)) throw new Error("अमान्य अंक ID।");

  // Validate PDF magic bytes on server by downloading first range / object check
  const { data: fileBlob, error: dlErr } = await supabaseAdmin.storage
    .from(MAGAZINE_PRIVATE_BUCKET)
    .download(input.pdfPath);

  if (dlErr || !fileBlob) {
    await supabaseAdmin
      .from("magazine_issues")
      .update({ upload_status: "error", last_error: "Uploaded PDF missing in private storage" })
      .eq("id", input.issueId);
    throw new Error("अपलोड की गई PDF फ़ाइल सत्यापित नहीं हो सकी।");
  }

  const headerBytes = new Uint8Array(await fileBlob.slice(0, 8).arrayBuffer());
  const headerStr = new TextDecoder().decode(headerBytes);
  if (!headerStr.startsWith("%PDF-")) {
    await supabaseAdmin.storage.from(MAGAZINE_PRIVATE_BUCKET).remove([input.pdfPath]);
    await supabaseAdmin
      .from("magazine_issues")
      .update({ upload_status: "error", last_error: "Invalid PDF magic bytes" })
      .eq("id", input.issueId);
    throw new Error("अपलोड की गई फ़ाइल मान्य PDF नहीं है।");
  }

  const updates: Record<string, unknown> = {
    draft_pdf_storage_path: input.pdfPath,
    pdf_file_size: Math.min(MAX_MAGAZINE_PDF_BYTES, Math.max(1, Number(input.pdfFileSize || fileBlob.size))),
    page_count: Math.max(1, Math.floor(Number(input.pageCount || 1))),
    upload_status: "ready",
    last_error: null,
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };

  let coverPreviewUrl: string | null = null;
  if (input.coverPath) {
    // Store cover in published bucket under cover-only non-guessable path OR keep signed url?
    // Keep private cover in magazine-private for drafts; copy to magazine-published on publish.
    updates.cover_storage_path = input.coverPath;
    const { data: signed } = await supabaseAdmin.storage
      .from(MAGAZINE_PRIVATE_BUCKET)
      .createSignedUrl(input.coverPath, 3600);
    coverPreviewUrl = signed?.signedUrl || null;
  }

  await supabaseAdmin.from("magazine_issues").update(updates).eq("id", input.issueId);

  await logOperationalEvent({
    issueId: input.issueId,
    eventType: "pdf_upload",
    status: "ok",
    message: `PDF uploaded (${Math.round((fileBlob.size / 1024 / 1024) * 10) / 10} MB, ${updates.page_count} pages)`,
    actorId: user.id,
  });

  // Notify editorial team of successful upload
  await notifyMagazineCreated(input.issueId, `नया अंक ड्राफ्ट तैयार`).catch(() => {});
  invalidateMagazinePaths();

  return { ok: true, coverPreviewUrl };
}

export async function getMagazineDraftPreviewData(issueId: string): Promise<{
  edition: MagazineEdition;
  signedPdfUrl: string | null;
  signedCoverUrl: string | null;
}> {
  const { profile } = await requireAuthenticatedProfile();
  if (!canUploadMagazineRole(profile.role)) {
    throw new Error("आपको ड्राफ्ट पूर्वावलोकन की अनुमति नहीं है।");
  }
  if (!isUuid(issueId)) throw new Error("अमान्य अंक ID।");

  const { data: edition, error } = await supabaseAdmin
    .from("magazine_issues")
    .select(EDITION_SELECT)
    .eq("id", issueId)
    .single();

  if (error || !edition) throw new Error("पत्रिका अंक नहीं मिला।");

  let signedPdfUrl: string | null = null;
  if (edition.draft_pdf_storage_path) {
    const { data: s } = await supabaseAdmin.storage
      .from(MAGAZINE_PRIVATE_BUCKET)
      .createSignedUrl(edition.draft_pdf_storage_path, 3600);
    signedPdfUrl = s?.signedUrl || null;
  } else if (edition.pdf_public_url) {
    signedPdfUrl = edition.pdf_public_url;
  }

  let signedCoverUrl: string | null = edition.cover_image || null;
  if (!signedCoverUrl && edition.cover_storage_path) {
    const { data: c } = await supabaseAdmin.storage
      .from(MAGAZINE_PRIVATE_BUCKET)
      .createSignedUrl(edition.cover_storage_path, 3600);
    signedCoverUrl = c?.signedUrl || null;
  }

  return {
    edition: edition as MagazineEdition,
    signedPdfUrl,
    signedCoverUrl,
  };
}

export async function createReplaceAssetUploadUrl(input: {
  issueId: string;
  kind: "pdf" | "cover";
  fileName: string;
  fileSize: number;
  mimeType: string;
}): Promise<{ signedUrl: string; storagePath: string; revision: string }> {
  const { user, profile } = await requireAuthenticatedProfile();
  if (!isUuid(input.issueId)) throw new Error("अमान्य अंक ID।");

  const { data: issueRow } = await supabaseAdmin
    .from("magazine_issues")
    .select("id, status")
    .eq("id", input.issueId)
    .maybeSingle();
  if (!issueRow) throw new Error("पत्रिका अंक नहीं मिला।");

  const issueStatus = (issueRow.status || "").toLowerCase();
  if (issueStatus === "published" || issueStatus === "scheduled") {
    const allowed = await canPublishMagazineIssueForUser(user.id);
    if (!allowed) {
      throw new Error("प्रकाशित या निर्धारित अंक की फ़ाइल बदलने की अनुमति केवल संस्थापक या नामित संपादक को है।");
    }
  } else if (!canUploadMagazineRole(profile.role)) {
    throw new Error("आपको पत्रिका मसौदा फ़ाइल अपलोड करने की अनुमति नहीं है।");
  }

  const maxBytes = input.kind === "pdf" ? MAX_MAGAZINE_PDF_BYTES : MAX_MAGAZINE_COVER_BYTES;
  if (input.fileSize <= 0 || input.fileSize > maxBytes) {
    throw new Error(
      input.kind === "pdf"
        ? "PDF आकार अधिकतम 50 MB हो सकता है।"
        : "कवर चित्र अधिकतम 5 MB हो सकता है।"
    );
  }

  const revision = buildRevisionId();
  const ext =
    input.kind === "pdf"
      ? ".pdf"
      : input.mimeType === "image/png"
      ? ".png"
      : input.mimeType === "image/jpeg" || input.mimeType === "image/jpg"
      ? ".jpg"
      : ".webp";
  const safeName = getSafeFilename(input.fileName, ext);
  const storagePath = `editions/${input.issueId}/${input.kind}-${revision}-${safeName}`;

  const { data, error } = await supabaseAdmin.storage
    .from(MAGAZINE_PRIVATE_BUCKET)
    .createSignedUploadUrl(storagePath);
  if (error || !data?.signedUrl) {
    throw new Error(`अपलोड लिंक तैयार नहीं हो सका: ${error?.message || "error"}`);
  }

  return { signedUrl: data.signedUrl, storagePath, revision };
}

export async function finalizeReplacePdf(input: {
  issueId: string;
  pdfPath: string;
  revision: string;
  pageCount: number;
  pdfFileSize: number;
  coverPath?: string | null;
}): Promise<{ ok: boolean }> {
  const { user, profile } = await requireAuthenticatedProfile();
  if (!isUuid(input.issueId)) throw new Error("अमान्य अंक ID।");

  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from("magazine_issues")
    .select(EDITION_SELECT)
    .eq("id", input.issueId)
    .single();
  if (fetchErr || !existing) throw new Error("पत्रिका अंक नहीं मिला।");

  const isPublished = (existing.status || "").toLowerCase() === "published";
  const isScheduled = (existing.status || "").toLowerCase() === "scheduled";
  if (isPublished || isScheduled) {
    const allowed = await canPublishMagazineIssueForUser(user.id);
    if (!allowed) {
      throw new Error("प्रकाशित या निर्धारित अंक की PDF बदलने की अनुमति केवल संस्थापक या नामित संपादक को है।");
    }
  } else if (!canUploadMagazineRole(profile.role)) {
    throw new Error("Forbidden");
  }
  const updates: Record<string, unknown> = {
    draft_pdf_storage_path: input.pdfPath,
    pdf_revision: input.revision,
    page_count: Math.max(1, Math.floor(input.pageCount || 1)),
    pdf_file_size: Math.min(MAX_MAGAZINE_PDF_BYTES, Math.max(1, input.pdfFileSize)),
    upload_status: "ready",
    last_error: null,
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };

  if (input.coverPath) {
    updates.cover_storage_path = input.coverPath;
  }

  if (isPublished) {
    const newPubPdfPath = `editions/${existing.id}/${input.revision}.pdf`;
    const newPubUrl = await copyPrivateObjectToPublished(
      input.pdfPath,
      newPubPdfPath,
      "application/pdf"
    );
    updates.pdf_storage_path = newPubPdfPath;
    updates.pdf_public_url = newPubUrl;

    if (input.coverPath) {
      const ext = input.coverPath.endsWith(".png") ? "png" : input.coverPath.endsWith(".jpg") ? "jpg" : "webp";
      const mime = ext === "png" ? "image/png" : ext === "jpg" ? "image/jpeg" : "image/webp";
      const newCoverPubPath = `editions/${existing.id}/cover-${input.revision}.${ext}`;
      const newCoverUrl = await copyPrivateObjectToPublished(input.coverPath, newCoverPubPath, mime);
      updates.cover_image = newCoverUrl;
    }

    // Remove previous revision from published bucket to avoid stale caching
    if (existing.pdf_storage_path && existing.pdf_storage_path !== newPubPdfPath) {
      await supabaseAdmin.storage
        .from(MAGAZINE_PUBLISHED_BUCKET)
        .remove([existing.pdf_storage_path])
        .catch(() => {});
    }
  }

  await supabaseAdmin.from("magazine_issues").update(updates).eq("id", input.issueId);
  await logOperationalEvent({
    issueId: input.issueId,
    eventType: "pdf_replaced",
    status: "ok",
    message: `PDF replaced (revision ${input.revision})`,
    actorId: user.id,
  });
  invalidateMagazinePaths(existing.slug);
  return { ok: true };
}

export async function finalizeReplaceCover(input: {
  issueId: string;
  coverPath: string;
  revision: string;
}): Promise<{ ok: boolean; coverUrl: string | null }> {
  const { user, profile } = await requireAuthenticatedProfile();
  if (!isUuid(input.issueId)) throw new Error("अमान्य अंक ID।");

  const { data: existing } = await supabaseAdmin
    .from("magazine_issues")
    .select("id, slug, status")
    .eq("id", input.issueId)
    .single();
  if (!existing) throw new Error("पत्रिका अंक नहीं मिला।");

  const existingStatus = (existing.status || "").toLowerCase();
  if (existingStatus === "published" || existingStatus === "scheduled") {
    const allowed = await canPublishMagazineIssueForUser(user.id);
    if (!allowed) {
      throw new Error("प्रकाशित या निर्धारित अंक का कवर बदलने की अनुमति केवल संस्थापक या नामित संपादक को है।");
    }
  } else if (!canUploadMagazineRole(profile.role)) {
    throw new Error("Forbidden");
  }

  const ext = input.coverPath.endsWith(".png") ? "png" : input.coverPath.endsWith(".jpg") ? "jpg" : "webp";
  const mime = ext === "png" ? "image/png" : ext === "jpg" ? "image/jpeg" : "image/webp";

  let coverUrl: string | null = null;
  const updates: Record<string, unknown> = {
    cover_storage_path: input.coverPath,
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };

  if ((existing.status || "").toLowerCase() === "published") {
    const pubCoverPath = `editions/${existing.id}/cover-${input.revision}.${ext}`;
    coverUrl = await copyPrivateObjectToPublished(input.coverPath, pubCoverPath, mime);
    updates.cover_image = coverUrl;
  }

  await supabaseAdmin.from("magazine_issues").update(updates).eq("id", input.issueId);
  invalidateMagazinePaths(existing.slug);
  return { ok: true, coverUrl };
}

export async function updateMagazineEditionMeta(input: {
  issueId: string;
  month: number;
  year: number;
  editionLabel?: string | null;
}): Promise<{ ok: boolean }> {
  const { user, profile } = await requireAuthenticatedProfile();
  if (!canUploadMagazineRole(profile.role)) throw new Error("Forbidden");
  if (!isUuid(input.issueId)) throw new Error("अमान्य अंक ID।");

  const mv = validateMonthYear(input.month, input.year);
  if (!mv.valid) throw new Error(mv.error || "अमान्य माह/वर्ष।");

  const cleanLabel = typeof input.editionLabel === "string" ? input.editionLabel.trim().slice(0, 60) : null;
  const title = `${getMonthLabelEn(mv.month)} ${mv.year}${cleanLabel ? ` — ${cleanLabel}` : ""}`;

  const { data: existing } = await supabaseAdmin
    .from("magazine_issues")
    .select("slug")
    .eq("id", input.issueId)
    .single();

  const { error } = await supabaseAdmin
    .from("magazine_issues")
    .update({
      month: mv.month,
      year: mv.year,
      edition_label: cleanLabel || null,
      title,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.issueId);
  if (error) throw error;

  invalidateMagazinePaths(existing?.slug);
  return { ok: true };
}

export async function publishMagazineEditionInternal(
  issueId: string,
  actorId: string | null,
  options?: { skipNotifications?: boolean }
): Promise<{ ok: boolean; warning?: string }> {
  const { data: issue, error } = await supabaseAdmin
    .from("magazine_issues")
    .select(EDITION_SELECT)
    .eq("id", issueId)
    .single();

  if (error || !issue) throw new Error("पत्रिका अंक नहीं मिला।");

  const revision = issue.pdf_revision || buildRevisionId();
  let pdfStoragePath = issue.pdf_storage_path;
  let pdfPublicUrl = issue.pdf_public_url;
  let coverImage = issue.cover_image;

  if (issue.draft_pdf_storage_path) {
    pdfStoragePath = `editions/${issue.id}/${revision}.pdf`;
    pdfPublicUrl = await copyPrivateObjectToPublished(
      issue.draft_pdf_storage_path,
      pdfStoragePath,
      "application/pdf"
    );
  } else if (!pdfPublicUrl) {
    throw new Error("प्रकाशन के लिए PDF फ़ाइल अपलोड नहीं की गई है।");
  }

  if (issue.cover_storage_path) {
    const ext = issue.cover_storage_path.endsWith(".png")
      ? "png"
      : issue.cover_storage_path.endsWith(".jpg")
      ? "jpg"
      : "webp";
    const mime = ext === "png" ? "image/png" : ext === "jpg" ? "image/jpeg" : "image/webp";
    const pubCoverPath = `editions/${issue.id}/cover-${revision}.${ext}`;
    coverImage = await copyPrivateObjectToPublished(issue.cover_storage_path, pubCoverPath, mime);
  }

  const nowIso = new Date().toISOString();
  const { error: updErr } = await supabaseAdmin
    .from("magazine_issues")
    .update({
      status: "published",
      pdf_revision: revision,
      pdf_storage_path: pdfStoragePath,
      pdf_public_url: pdfPublicUrl,
      cover_image: coverImage,
      published_at: issue.published_at || nowIso,
      scheduled_at: null,
      unpublished_at: null,
      last_error: null,
      updated_by: actorId || issue.updated_by,
      updated_at: nowIso,
    })
    .eq("id", issue.id);

  if (updErr) throw updErr;

  // Automatic Official Chaupal Post (idempotent)
  const chaupalRes = await createOrRestoreOfficialChaupalPost(issue as MagazineEdition);
  if (chaupalRes.postId && chaupalRes.postId !== issue.official_chaupal_post_id) {
    await supabaseAdmin
      .from("magazine_issues")
      .update({ official_chaupal_post_id: chaupalRes.postId })
      .eq("id", issue.id);
  }

  // Centralized Notifications (idempotent — only send once on initial publish)
  let notifStatus = issue.notification_status;
  if (!options?.skipNotifications && !issue.notification_sent_at) {
    notifStatus = await notifyAllRegisteredUsersOfMagazine(issue as MagazineEdition, false);
    await supabaseAdmin
      .from("magazine_issues")
      .update({
        notification_sent_at: nowIso,
        notification_status: notifStatus,
      })
      .eq("id", issue.id);
    notifyMagazinePublished(issue.id, issue.title).catch(() => {});
    // Non-blocking, rule-gated Web Push enqueue (never interrupts publishing)
    (async () => {
      try {
        const rule = await checkNotificationRule("magazine_published");
        if (!rule.enabled || !rule.pushEnabled) return;
        const label = formatEditionMonthYear(issue.month, issue.year, issue.title, issue.edition_label);
        await enqueueNotificationJob({
          eventKey: "magazine.issue_published",
          dedupKey: `mag_push_${issue.id}`,
          category: rule.category || "magazine",
          payload: {
            title: "युवाक्षर | नई पत्रिका",
            body: `युवाक्षर का नया अंक (${label}) प्रकाशित हो गया है।`,
            url: "/magazine",
            image: coverImage && /^https:\/\//i.test(coverImage) ? coverImage : undefined,
            priority: "normal",
          },
          targetFilter: {
            audience: "all_eligible",
            inApp: false,
            push: true,
          },
        });
        await processNotificationQueue(5);
      } catch {
        // Never interrupt magazine publishing
      }
    })();
  }

  await logOperationalEvent({
    issueId: issue.id,
    eventType: "magazine_published",
    status: chaupalRes.warning || notifStatus === "failed" ? "warning" : "ok",
    message: chaupalRes.warning || `Published successfully (notifications: ${notifStatus || "skipped"})`,
    actorId,
  });

  invalidateMagazinePaths(issue.slug);
  return { ok: true, warning: chaupalRes.warning };
}

export async function publishMagazineEdition(issueId: string): Promise<{ ok: boolean; warning?: string }> {
  const { user } = await requireAuthenticatedProfile();
  if (!(await canPublishMagazineIssueForUser(user.id))) {
    throw new Error("पत्रिका प्रकाशित करने की अनुमति केवल संस्थापक (Founder) या संस्थापक द्वारा नामित एक संपादक (Editor) को है। प्रशासक (Admin) अंतिम प्रकाशन नहीं कर सकते।");
  }
  if (!isUuid(issueId)) throw new Error("अमान्य अंक ID।");

  const res = await publishMagazineEditionInternal(issueId, user.id);
  await logGovernanceAction("PUBLISH_MAGAZINE_EDITION", "magazine_issues", issueId, {});
  return res;
}

export async function scheduleMagazineEdition(issueId: string, scheduledAtIso: string): Promise<{ ok: boolean }> {
  const { user } = await requireAuthenticatedProfile();
  if (!(await canPublishMagazineIssueForUser(user.id))) {
    throw new Error("पत्रिका प्रकाशन निर्धारित करने की अनुमति केवल संस्थापक (Founder) या नामित संपादक को है।");
  }
  if (!isUuid(issueId)) throw new Error("अमान्य अंक ID।");

  const dt = new Date(scheduledAtIso);
  if (Number.isNaN(dt.getTime()) || dt.getTime() <= Date.now()) {
    throw new Error("कृपया भविष्य की मान्य तिथि और समय चुनें।");
  }

  const { data: issue, error } = await supabaseAdmin
    .from("magazine_issues")
    .update({
      status: "scheduled",
      scheduled_at: dt.toISOString(),
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", issueId)
    .select("slug, title")
    .single();
  if (error) throw error;

  await logOperationalEvent({
    issueId,
    eventType: "magazine_scheduled",
    status: "ok",
    message: `Scheduled for ${dt.toISOString()}`,
    actorId: user.id,
  });
  invalidateMagazinePaths(issue?.slug);
  return { ok: true };
}

export async function unpublishMagazineEdition(issueId: string): Promise<{ ok: boolean }> {
  const { user } = await requireAuthenticatedProfile();
  if (!(await canPublishMagazineIssueForUser(user.id))) {
    throw new Error("पत्रिका अप्रकाशित करने की अनुमति केवल संस्थापक (Founder) या नामित संपादक को है।");
  }
  if (!isUuid(issueId)) throw new Error("अमान्य अंक ID।");

  const { data: issue, error } = await supabaseAdmin
    .from("magazine_issues")
    .select("id, slug, title, pdf_storage_path, official_chaupal_post_id")
    .eq("id", issueId)
    .single();
  if (error || !issue) throw new Error("पत्रिका अंक नहीं मिला।");

  // Remove public PDF asset while keeping private draft source intact
  if (issue.pdf_storage_path) {
    await supabaseAdmin.storage
      .from(MAGAZINE_PUBLISHED_BUCKET)
      .remove([issue.pdf_storage_path])
      .catch(() => {});
  }

  await supabaseAdmin
    .from("magazine_issues")
    .update({
      status: "unpublished",
      is_featured: false,
      pdf_public_url: null,
      pdf_storage_path: null,
      unpublished_at: new Date().toISOString(),
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", issueId);

  // Hide auto-generated official Chaupal post (preserve all unrelated user Chaupal posts)
  if (issue.official_chaupal_post_id) {
    await supabaseAdmin
      .from("chaupal_posts")
      .update({ is_hidden: true })
      .eq("id", issue.official_chaupal_post_id);
  }

  await logOperationalEvent({
    issueId,
    eventType: "magazine_unpublished",
    status: "ok",
    message: "Unpublished and removed public PDF asset",
    actorId: user.id,
  });
  notifyMagazineArchived(issueId, issue.title).catch(() => {});
  invalidateMagazinePaths(issue.slug);
  return { ok: true };
}

export async function setFeaturedMagazineEdition(issueId: string, featured: boolean): Promise<{ ok: boolean }> {
  const { user } = await requireAuthenticatedProfile();
  if (!(await canPublishMagazineIssueForUser(user.id))) {
    throw new Error("विशेषांक सेट करने की अनुमति केवल संस्थापक (Founder) या नामित संपादक को है।");
  }
  if (!isUuid(issueId)) throw new Error("अमान्य अंक ID।");

  if (featured) {
    const { data: issue } = await supabaseAdmin
      .from("magazine_issues")
      .select("status, slug")
      .eq("id", issueId)
      .single();
    if (!issue || (issue.status || "").toLowerCase() !== "published") {
      throw new Error("केवल प्रकाशित अंक को ही विशेषांक (Featured) चुना जा सकता है।");
    }
    // Clear existing featured flag first (unique partial index enforces max 1)
    await supabaseAdmin
      .from("magazine_issues")
      .update({ is_featured: false })
      .eq("is_featured", true);
    await supabaseAdmin
      .from("magazine_issues")
      .update({ is_featured: true, updated_by: user.id, updated_at: new Date().toISOString() })
      .eq("id", issueId);
    invalidateMagazinePaths(issue.slug);
  } else {
    const { data: issue } = await supabaseAdmin
      .from("magazine_issues")
      .update({ is_featured: false, updated_by: user.id, updated_at: new Date().toISOString() })
      .eq("id", issueId)
      .select("slug")
      .single();
    invalidateMagazinePaths(issue?.slug);
  }

  return { ok: true };
}

export async function triggerMagazineUpdateNotification(
  issueId: string,
  customMessage?: string
): Promise<{ ok: boolean; status: string }> {
  const { user, profile } = await requireAuthenticatedProfile();
  if (!["founder", "admin"].includes(normalizeRoleSlug(profile.role) || "")) {
    throw new Error("वैश्विक पत्रिका अद्यतन सूचना भेजने की अनुमति केवल संस्थापक या प्रशासक को है।");
  }
  if (!isUuid(issueId)) throw new Error("अमान्य अंक ID।");

  const { data: issue } = await supabaseAdmin
    .from("magazine_issues")
    .select(EDITION_SELECT)
    .eq("id", issueId)
    .single();
  if (!issue || (issue.status || "").toLowerCase() !== "published") {
    throw new Error("केवल प्रकाशित अंक की अद्यतन सूचना भेजी जा सकती है।");
  }

  const status = await notifyAllRegisteredUsersOfMagazine(issue as MagazineEdition, true, customMessage);
  await supabaseAdmin
    .from("magazine_issues")
    .update({ notification_status: status, updated_by: user.id })
    .eq("id", issueId);

  return { ok: status !== "failed", status };
}

export async function deleteMagazineEditionPermanently(
  issueId: string
): Promise<{ ok: boolean; code?: "MFA_REQUIRED"; error?: string; errorEn?: string }> {
  const { user, profile } = await requireAuthenticatedProfile();
  if (!canDeleteMagazineRole(profile.role)) {
    throw new Error("केवल संस्थापक (Founder) ही पत्रिका अंक को स्थायी रूप से हटा सकते हैं।");
  }
  const mfa = await requireStepUpMfaIfEnrolled();
  if (!mfa.ok) {
    return {
      ok: false,
      code: "MFA_REQUIRED",
      error: mfa.errorHi || "कृपया MFA सत्यापित करें।",
      errorEn: mfa.errorEn || "Please verify MFA to continue.",
    };
  }
  if (!isUuid(issueId)) throw new Error("अमान्य अंक ID।");

  const { data: issue } = await supabaseAdmin
    .from("magazine_issues")
    .select("id, slug, title, pdf_storage_path, draft_pdf_storage_path, cover_storage_path, official_chaupal_post_id")
    .eq("id", issueId)
    .single();
  if (!issue) throw new Error("अंक नहीं मिला।");

  const privPaths = [issue.draft_pdf_storage_path, issue.cover_storage_path].filter(Boolean) as string[];
  if (privPaths.length > 0) {
    await supabaseAdmin.storage.from(MAGAZINE_PRIVATE_BUCKET).remove(privPaths).catch(() => {});
  }
  if (issue.pdf_storage_path) {
    await supabaseAdmin.storage.from(MAGAZINE_PUBLISHED_BUCKET).remove([issue.pdf_storage_path]).catch(() => {});
  }
  if (issue.official_chaupal_post_id) {
    await supabaseAdmin
      .from("chaupal_posts")
      .update({ is_hidden: true })
      .eq("id", issue.official_chaupal_post_id);
  }

  const { error } = await supabaseAdmin.from("magazine_issues").delete().eq("id", issueId);
  if (error) throw error;

  await logGovernanceAction("DELETE_MAGAZINE_EDITION", "magazine_issues", issueId, { title: issue.title });
  await logOperationalEvent({
    issueId: null,
    eventType: "magazine_deleted",
    status: "warning",
    message: `Founder deleted edition: ${issue.title}`,
    actorId: user.id,
  });
  invalidateMagazinePaths(issue.slug);
  return { ok: true };
}

/* -------------------------------------------------------------------------- */
/* BOOKMARKS (INTEGRATED WITH EXISTING ACCOUNT SYSTEM)                        */
/* -------------------------------------------------------------------------- */

export async function getMagazineBookmarksForUser(issueId?: string): Promise<MagazineBookmarkRow[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return [];

  let q = supabase
    .from("magazine_bookmarks")
    .select("id, issue_id, page_number, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (issueId && isUuid(issueId)) q = q.eq("issue_id", issueId);
  const { data } = await q;
  return (data || []) as MagazineBookmarkRow[];
}

export async function toggleMagazineBookmarkServer(
  issueId: string,
  pageNumber: number | null
): Promise<{ saved: boolean }> {
  const { user, supabase } = await requireAuthenticatedProfile();
  if (!isUuid(issueId)) throw new Error("अमान्य अंक ID।");
  const normalizedPage = pageNumber && pageNumber >= 1 ? Math.floor(pageNumber) : null;

  const findQ = supabase
    .from("magazine_bookmarks")
    .select("id")
    .eq("user_id", user.id)
    .eq("issue_id", issueId);
  const { data: existing } =
    normalizedPage === null
      ? await findQ.is("page_number", null).maybeSingle()
      : await findQ.eq("page_number", normalizedPage).maybeSingle();

  if (existing?.id) {
    await supabase.from("magazine_bookmarks").delete().eq("id", existing.id);
    return { saved: false };
  }

  const { error } = await supabase.from("magazine_bookmarks").insert({
    user_id: user.id,
    issue_id: issueId,
    page_number: normalizedPage,
  });
  if (error) throw error;
  return { saved: true };
}

export async function syncLocalMagazineBookmarks(
  items: Array<{ issueId: string; pageNumber: number | null }>
): Promise<{ synced: number }> {
  if (!Array.isArray(items) || items.length === 0) return { synced: 0 };
  const { user, supabase } = await requireAuthenticatedProfile();

  let synced = 0;
  for (const item of items.slice(0, 50)) {
    if (!isUuid(item.issueId)) continue;
    const normalizedPage = item.pageNumber && item.pageNumber >= 1 ? Math.floor(item.pageNumber) : null;
    const { error } = await supabase.from("magazine_bookmarks").insert({
      user_id: user.id,
      issue_id: item.issueId,
      page_number: normalizedPage,
    });
    if (!error) synced += 1;
  }
  return { synced };
}

/* -------------------------------------------------------------------------- */
/* SHARE EXCERPT / LINK TO CHAUPAL (AUTHENTICATED)                            */
/* -------------------------------------------------------------------------- */

export async function shareMagazineToChaupal(input: {
  issueId: string;
  pageNumber?: number | null;
  excerpt?: string | null;
  commentary?: string | null;
}): Promise<{ ok: boolean; postId?: string; error?: string }> {
  try {
    const { user } = await requireAuthenticatedProfile();
    if (!isUuid(input.issueId)) return { ok: false, error: "अमान्य पत्रिका अंक।" };

    const { data: issue } = await supabaseAdmin
      .from("magazine_issues")
      .select("id, slug, month, year, title, edition_label, status")
      .eq("id", input.issueId)
      .in("status", ["published", "Published"])
      .maybeSingle();

    if (!issue) return { ok: false, error: "यह पत्रिका अंक अभी उपलब्ध नहीं है।" };

    const label = formatEditionMonthYear(issue.month, issue.year, issue.title, issue.edition_label);
    const page = input.pageNumber && input.pageNumber > 1 ? Math.floor(input.pageNumber) : null;
    const url = new URL(`${CANONICAL_SITE_URL}/magazine/${encodeURIComponent(issue.slug || issue.id)}`);
    if (page) url.searchParams.set("page", String(page));

    const excerpt = (input.excerpt || "").replace(/\s+/g, " ").trim().slice(0, 420);
    const commentary = (input.commentary || "").trim().slice(0, 500);

    let mediaUrl: string | null = null;
    let content = "";

    if (excerpt) {
      url.searchParams.set("q", excerpt.slice(0, 260));
      const ogUrl = new URL(`${CANONICAL_SITE_URL}/api/magazine/og`);
      ogUrl.searchParams.set("type", "quote");
      ogUrl.searchParams.set("label", label);
      ogUrl.searchParams.set("page", String(page || 1));
      ogUrl.searchParams.set("q", excerpt.slice(0, 260));
      mediaUrl = safeUrl(ogUrl.toString()) || null;
      content = `${commentary ? `${commentary}\n\n` : ""}“${excerpt}”\n— युवाक्षर पत्रिका (${label}, पृष्ठ ${page || 1})\n${url.toString()}`;
    } else {
      content = `${commentary ? `${commentary}\n\n` : ""}${label}${page ? ` (पृष्ठ ${page})` : ""}\n${url.toString()}`;
    }

    const { data: post, error } = await supabaseAdmin
      .from("chaupal_posts")
      .insert({
        author_id: user.id,
        content,
        media_url: mediaUrl,
        is_draft: false,
        is_hidden: false,
      })
      .select("id")
      .single();

    if (error || !post) {
      return { ok: false, error: "चौपाल पर साझा करने में त्रुटि हुई।" };
    }

    revalidatePath("/community");
    return { ok: true, postId: post.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "चौपाल पर साझा करने में त्रुटि हुई।" };
  }
}

/* -------------------------------------------------------------------------- */
/* CONSOLIDATED AGGREGATED ANALYTICS (MANAGEMENT ROLES ONLY)                  */
/* -------------------------------------------------------------------------- */

export async function getMagazineAnalytics(input: {
  preset?: "today" | "7d" | "30d" | "90d" | "all" | "custom";
  from?: string;
  to?: string;
}): Promise<MagazineAnalyticsSummary> {
  const { profile } = await requireAuthenticatedProfile();
  if (!["founder", "admin"].includes(normalizeRoleSlug(profile.role) || "")) {
    throw new Error("एनालिटिक्स देखने की अनुमति केवल संस्थापक या प्रशासक को है।");
  }

  const now = new Date();
  const toIsoDate = (d: Date) => d.toISOString().slice(0, 10);
  const preset = input.preset || "30d";

  let from = "2020-01-01";
  let to = toIsoDate(now);
  if (preset === "today") {
    from = to;
  } else if (preset === "7d") {
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    from = toIsoDate(d);
  } else if (preset === "30d") {
    const d = new Date(now);
    d.setDate(d.getDate() - 29);
    from = toIsoDate(d);
  } else if (preset === "90d") {
    const d = new Date(now);
    d.setDate(d.getDate() - 89);
    from = toIsoDate(d);
  } else if (preset === "custom" && input.from && input.to) {
    from = input.from.slice(0, 10);
    to = input.to.slice(0, 10);
  }

  const [{ count: publishedEditions }, { count: totalBookmarks }, { data: events }] = await Promise.all([
    supabaseAdmin
      .from("magazine_issues")
      .select("id", { count: "exact", head: true })
      .in("status", ["published", "Published"]),
    supabaseAdmin.from("magazine_bookmarks").select("id", { count: "exact", head: true }),
    supabaseAdmin
      .from("magazine_analytics_events")
      .select("event_type, page_number, duration_seconds, session_hash, traffic_source, device_category, country_code, region_code, event_date")
      .gte("event_date", from)
      .lte("event_date", to)
      .limit(20000),
  ]);

  const rows = events || [];
  let totalViews = 0;
  let totalShares = 0;
  let completionCount = 0;
  let totalReadingSeconds = 0;
  const uniqueSessions = new Set<string>();
  const engagedSessions = new Set<string>();
  const srcMap = new Map<string, number>();
  const devMap = new Map<string, number>();
  const geoMap = new Map<string, number>();
  const pageMap = new Map<number, { views: number; duration: number; durationCount: number; completions: number }>();
  const trendMap = new Map<string, { views: number; sessions: Set<string> }>();

  for (const row of rows) {
    const d = String(row.event_date || "");
    if (!trendMap.has(d)) trendMap.set(d, { views: 0, sessions: new Set() });
    const trend = trendMap.get(d)!;

    if (row.session_hash) {
      uniqueSessions.add(row.session_hash);
      trend.sessions.add(row.session_hash);
    }

    if (row.event_type === "view") {
      totalViews += 1;
      trend.views += 1;
      const src = row.traffic_source || "direct";
      srcMap.set(src, (srcMap.get(src) || 0) + 1);
      const dev = row.device_category || "desktop";
      devMap.set(dev, (devMap.get(dev) || 0) + 1);
      if (row.country_code) {
        const key = `${row.country_code}|${row.region_code || "—"}`;
        geoMap.set(key, (geoMap.get(key) || 0) + 1);
      }
    } else if (row.event_type === "page_view" && row.page_number) {
      const p = pageMap.get(row.page_number) || { views: 0, duration: 0, durationCount: 0, completions: 0 };
      p.views += 1;
      pageMap.set(row.page_number, p);
      if (row.session_hash && row.page_number >= 2) engagedSessions.add(row.session_hash);
    } else if (row.event_type === "session_duration") {
      const sec = Math.max(0, Math.min(7200, Number(row.duration_seconds || 0)));
      totalReadingSeconds += sec;
      if (row.session_hash && sec >= 30) engagedSessions.add(row.session_hash);
      if (row.page_number) {
        const p = pageMap.get(row.page_number) || { views: 0, duration: 0, durationCount: 0, completions: 0 };
        p.duration += sec;
        p.durationCount += 1;
        pageMap.set(row.page_number, p);
      }
    } else if (row.event_type === "completion") {
      completionCount += 1;
      if (row.page_number) {
        const p = pageMap.get(row.page_number) || { views: 0, duration: 0, durationCount: 0, completions: 0 };
        p.completions += 1;
        pageMap.set(row.page_number, p);
      }
    } else if (row.event_type === "share") {
      totalShares += 1;
    }
  }

  const sessionCount = uniqueSessions.size;
  const avgReadingSeconds = sessionCount > 0 ? Math.round(totalReadingSeconds / sessionCount) : 0;
  const readingEngagementRate =
    sessionCount > 0 ? Math.round((engagedSessions.size / sessionCount) * 100) : 0;
  const completionRate =
    totalViews > 0 ? Math.min(100, Math.round((completionCount / totalViews) * 100)) : 0;

  const srcTotal = Array.from(srcMap.values()).reduce((a, b) => a + b, 0) || 1;
  const devTotal = Array.from(devMap.values()).reduce((a, b) => a + b, 0) || 1;

  // Suppress tiny geo groups (< 3) to protect reader privacy
  const geography = Array.from(geoMap.entries())
    .filter(([, count]) => count >= 3)
    .map(([k, count]) => {
      const [country, region] = k.split("|");
      return { country, region, count };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  return {
    dateRange: { from, to, preset },
    totals: {
      publishedEditions: publishedEditions || 0,
      totalViews,
      estimatedUniqueReaders: sessionCount,
      readingSessions: sessionCount,
      totalReadingSeconds,
      avgReadingSeconds,
      readingEngagementRate,
      completionCount,
      completionRate,
      totalShares,
      totalBookmarks: totalBookmarks || 0,
    },
    trafficSources: Array.from(srcMap.entries())
      .map(([source, count]) => ({ source, count, percent: Math.round((count / srcTotal) * 100) }))
      .sort((a, b) => b.count - a.count),
    devices: Array.from(devMap.entries())
      .map(([device, count]) => ({ device, count, percent: Math.round((count / devTotal) * 100) }))
      .sort((a, b) => b.count - a.count),
    geography,
    pages: Array.from(pageMap.entries())
      .map(([pageNumber, stats]) => ({
        pageNumber,
        views: stats.views,
        avgDurationSeconds: stats.durationCount > 0 ? Math.round(stats.duration / stats.durationCount) : 0,
        completions: stats.completions,
      }))
      .sort((a, b) => a.pageNumber - b.pageNumber)
      .slice(0, 100),
    dailyTrend: Array.from(trendMap.entries())
      .map(([date, v]) => ({ date, views: v.views, sessions: v.sessions.size }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}

/* -------------------------------------------------------------------------- */
/* LEGACY EXPORTS (Preserved for existing /admin/magazine/builder/[id])       */
/* -------------------------------------------------------------------------- */

export async function createMagazineIssue(data: { title: string; slug: string; volume: number; issue_number: number }) {
  if (!(await hasPermission("manage_system"))) throw new Error("Forbidden");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const title = typeof data?.title === "string" ? data.title.trim().slice(0, 200) : "";
  const slug = typeof data?.slug === "string" ? data.slug.trim().slice(0, 200) : "";
  const volume = Math.max(1, Math.floor(Number(data?.volume) || 1));
  const issue_number = Math.max(1, Math.floor(Number(data?.issue_number) || 1));
  if (!title || !slug) throw new Error("Title and slug are required");

  const { data: issue, error } = await supabase
    .from("magazine_issues")
    .insert({
      title,
      slug,
      volume,
      issue_number,
      status: "draft",
      created_by: userId,
      updated_by: userId,
    })
    .select()
    .single();

  if (error) throw error;

  await logGovernanceAction("CREATE_MAGAZINE_ISSUE", "magazine_issues", issue.id, { title: issue.title });
  notifyMagazineCreated(issue.id, issue.title).catch(() => {});
  invalidateMagazinePaths(issue.slug);

  return issue;
}

export async function getMagazineIssues() {
  const supabase = await createClient();
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);

  let query = supabase
    .from("magazine_issues")
    .select(EDITION_SELECT)
    .order("created_at", { ascending: false });

  if (!isStaff) {
    query = query.in("status", ["published", "Published"]);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function getMagazineIssueById(id: string) {
  if (!isUuid(id)) throw new Error("Invalid magazine issue ID");
  const supabase = await createClient();
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);

  let query = supabase
    .from("magazine_issues")
    .select(
      `
      id, title, slug, cover_image, volume, issue_number, month, year, editorial_note, status, published_at, created_at, updated_at,
      sections:magazine_sections(*),
      articles:magazine_issue_articles(
        *,
        article:articles(id, title, slug, status, profiles!articles_author_id_fkey(id, name, avatar_url, username))
      )
    `
    )
    .eq("id", id);

  if (!isStaff) {
    query = query.in("status", ["published", "Published"]);
  }

  const { data, error } = await query.single();
  if (error) throw error;
  return data;
}

export async function addSectionToIssue(issue_id: string, title: string) {
  if (!(await hasPermission("manage_system"))) throw new Error("Forbidden");
  if (!isUuid(issue_id)) throw new Error("Invalid issue ID");
  const cleanTitle = typeof title === "string" ? title.trim().slice(0, 150) : "";
  if (!cleanTitle) throw new Error("Section title is required");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("magazine_sections")
    .insert({ issue_id, title: cleanTitle })
    .select()
    .single();
  if (error) throw error;

  revalidatePath(`/admin/magazine/builder/${issue_id}`);
  return data;
}

export async function addArticleToIssue(issue_id: string, article_id: string, section_id?: string) {
  if (!(await hasPermission("manage_system"))) throw new Error("Forbidden");
  if (!isUuid(issue_id) || !isUuid(article_id)) throw new Error("Invalid ID");
  if (section_id && !isUuid(section_id)) throw new Error("Invalid section ID");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

  const { error } = await supabase.from("magazine_issue_articles").insert({
    issue_id,
    article_id,
    section_id: section_id || null,
    added_by: authData?.user?.id,
  });

  if (error) throw error;

  await logGovernanceAction("MAGAZINE_ARTICLE_ADDED", "magazine_issues", issue_id, { article_id, section_id });
  revalidatePath(`/admin/magazine/builder/${issue_id}`);
  return true;
}

export async function updateIssueStatus(issue_id: string, status: string) {
  if (!(await hasPermission("manage_system"))) throw new Error("Forbidden");
  if (!isUuid(issue_id)) throw new Error("Invalid issue ID");
  if (!ALLOWED_ISSUE_STATUSES.has(status)) throw new Error("Invalid issue status");

  const normalized = status.toLowerCase();
  if (normalized === "published") {
    await publishMagazineEdition(issue_id);
    return true;
  }
  if (normalized === "unpublished" || normalized === "archived") {
    await unpublishMagazineEdition(issue_id);
    return true;
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("magazine_issues")
    .update({ status: normalized, updated_at: new Date().toISOString() })
    .eq("id", issue_id);
  if (error) throw error;

  invalidateMagazinePaths();
  revalidatePath(`/admin/magazine/builder/${issue_id}`);
  return true;
}

/* -------------------------------------------------------------------------- */
/* FOUNDER-ONLY MAGAZINE PUBLISHER DELEGATION (SINGLE ACTIVE EDITOR)          */
/* -------------------------------------------------------------------------- */

export interface MagazineDelegationState {
  delegatedEditorId: string | null;
  reason: string | null;
  assignedAt: string | null;
  activeEditors: Array<{ id: string; name: string; username: string }>;
}

export async function getMagazineDelegationState(): Promise<MagazineDelegationState | null> {
  const { profile } = await requireAuthenticatedProfile();
  if (!canAssignMagazinePublisherRole(profile.role)) {
    return null;
  }

  const [{ data: delegation }, { data: editors }] = await Promise.all([
    supabaseAdmin
      .from("magazine_publisher_delegation")
      .select("editor_id, reason, assigned_at")
      .eq("id", 1)
      .maybeSingle(),
    supabaseAdmin
      .from("profiles")
      .select("id, name, username")
      .eq("role", "Editor")
      .eq("status", "active")
      .order("name", { ascending: true }),
  ]);

  return {
    delegatedEditorId: delegation?.editor_id || null,
    reason: delegation?.reason || null,
    assignedAt: delegation?.assigned_at || null,
    activeEditors: (editors || []).map((e) => ({
      id: e.id,
      name: e.name || "संपादक",
      username: e.username || "editor",
    })),
  };
}

export async function setMagazinePublisherDelegation(
  editorId: string | null,
  reason?: string
): Promise<{ ok: boolean; code?: "MFA_REQUIRED"; error?: string; errorEn?: string }> {
  try {
    const { profile, supabase } = await requireAuthenticatedProfile();
    if (!canAssignMagazinePublisherRole(profile.role)) {
      return {
        ok: false,
        error: "पत्रिका प्रकाशन अधिकार केवल सक्रिय संस्थापक (Founder) ही सौंप या हटा सकते हैं।",
        errorEn: "Only an active Founder can delegate or revoke magazine publishing authority.",
      };
    }

    const mfa = await requireStepUpMfaIfEnrolled();
    if (!mfa.ok) {
      return {
        ok: false,
        code: "MFA_REQUIRED",
        error: mfa.errorHi || "कृपया टू-फैक्टर ऑथेंटिकेशन (MFA) सत्यापित करें।",
        errorEn: mfa.errorEn || "Please verify your two-factor authentication (MFA) before continuing.",
      };
    }

    if (editorId !== null && !isUuid(editorId)) {
      return { ok: false, error: "अमान्य संपादक ID।" };
    }

    const { error } = await supabase.rpc("set_magazine_publisher_delegation", {
      p_editor_id: editorId,
      p_reason: reason?.trim().slice(0, 300) || null,
    });

    if (error) {
      return { ok: false, error: error.message || "पत्रिका प्रकाशन अधिकार अपडेट नहीं हो सका।" };
    }

    revalidatePath("/admin/magazine");
    revalidatePath("/workspace/magazine");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "पत्रिका प्रकाशन अधिकार अपडेट करने में त्रुटि हुई।",
    };
  }
}

