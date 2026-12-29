"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser, hasAnyRole } from "@/lib/rbacService";
import { extractStorageObjectPath, isUuid, safeUrl } from "@/lib/security/safe";
import { logGovernanceAction } from "./governanceAuditActions";
import { processUploadedImage } from "@/lib/media/imageProcessor";
import { MEDIA_PROFILES, type MediaProfileId } from "@/lib/media/mediaOptimizer";

export interface MediaAssetItem {
  id: string;
  filename: string;
  url: string;
  thumbnail_url: string | null;
  type: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  alt_text: string;
  tags: string[];
  usage_count: number;
  bucket: string;
  uploaded_by: string | null;
  uploader_name: string;
  created_at: string;
  is_duplicate: boolean;
}

export interface MediaReference {
  entityType: "article" | "magazine" | "profile";
  id: string;
  title: string;
  status: string;
}

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]);
const ALLOWED_PDF_MIMES = new Set(["application/pdf"]);
const ALLOWED_EXTS = new Set(["jpg", "jpeg", "png", "webp", "gif", "pdf"]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB matching yuvakshar-media bucket
const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB matching magazine-private bucket

function sanitizeFileName(raw: string): string {
  const base = raw.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-").slice(0, 80);
  return base || "asset";
}

export async function getMediaAssets(options?: {
  search?: string;
  type?: "all" | "image" | "pdf";
  page?: number;
  pageSize?: number;
}): Promise<{
  items: MediaAssetItem[];
  total: number;
  totalBytes: number;
  duplicateCount: number;
}> {
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) throw new Error("Unauthorized");

  const page = Math.max(1, Math.floor(Number(options?.page) || 1));
  const pageSize = Math.min(60, Math.max(12, Math.floor(Number(options?.pageSize) || 24)));

  const { data, error } = await supabaseAdmin
    .from("media_assets")
    .select("id, filename, url, thumbnail_url, type, metadata, tags, usage_count, uploaded_by, created_at")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    throw new Error(error.message);
  }

  const rows = (data || []) as Array<Record<string, unknown>>;
  const uploaderIds = Array.from(
    new Set(rows.map((r) => (r.uploaded_by ? String(r.uploaded_by) : null)).filter((x): x is string => Boolean(x)))
  );
  const uploaderMap = new Map<string, string>();
  if (uploaderIds.length > 0) {
    const { data: profs } = await supabaseAdmin
      .from("profiles")
      .select("id, name, username")
      .in("id", uploaderIds);
    for (const p of profs || []) {
      uploaderMap.set(p.id, p.name || p.username || "Staff");
    }
  }

  // Detect duplicate signature (lowercase filename + size_bytes)
  const sigCount = new Map<string, number>();
  let totalBytes = 0;
  const normalizedAll: MediaAssetItem[] = rows.map((r) => {
    const meta = (r.metadata && typeof r.metadata === "object" ? r.metadata : {}) as Record<string, unknown>;
    const sizeBytes = Number(meta.size_bytes ?? meta.size ?? 0) || 0;
    totalBytes += sizeBytes;
    const filename = String(r.filename || "asset");
    const sig = `${filename.toLowerCase()}::${sizeBytes}`;
    sigCount.set(sig, (sigCount.get(sig) || 0) + 1);
    const url = safeUrl(String(r.url || ""), "");
    const typeRaw = String(r.type || (filename.toLowerCase().endsWith(".pdf") ? "pdf" : "image")).toLowerCase();
    return {
      id: String(r.id),
      filename,
      url,
      thumbnail_url: r.thumbnail_url ? safeUrl(String(r.thumbnail_url), "") || null : null,
      type: typeRaw,
      mime_type: String(meta.mime_type || (typeRaw === "pdf" ? "application/pdf" : "image/*")),
      size_bytes: sizeBytes,
      width: meta.width ? Number(meta.width) : null,
      height: meta.height ? Number(meta.height) : null,
      alt_text: String(meta.alt_text || ""),
      tags: Array.isArray(r.tags) ? r.tags.map((t) => String(t)) : [],
      usage_count: Number(r.usage_count || 0),
      bucket: String(meta.bucket || "yuvakshar-media"),
      uploaded_by: r.uploaded_by ? String(r.uploaded_by) : null,
      uploader_name: r.uploaded_by ? uploaderMap.get(String(r.uploaded_by)) || "Staff" : "System",
      created_at: String(r.created_at || ""),
      is_duplicate: false,
    };
  });

  let duplicateCount = 0;
  for (const item of normalizedAll) {
    const sig = `${item.filename.toLowerCase()}::${item.size_bytes}`;
    if ((sigCount.get(sig) || 0) > 1 && item.size_bytes > 0) {
      item.is_duplicate = true;
      duplicateCount += 1;
    }
  }

  let filtered = normalizedAll;
  if (options?.type === "image") {
    filtered = filtered.filter((i) => i.type.includes("image") || i.mime_type.startsWith("image/"));
  } else if (options?.type === "pdf") {
    filtered = filtered.filter((i) => i.type.includes("pdf") || i.mime_type === "application/pdf");
  }
  const q = (options?.search || "").trim().toLowerCase();
  if (q) {
    filtered = filtered.filter(
      (i) =>
        i.filename.toLowerCase().includes(q) ||
        i.alt_text.toLowerCase().includes(q) ||
        i.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  }

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    total,
    totalBytes,
    duplicateCount,
  };
}

/**
 * Server-validated media upload into existing Supabase Storage buckets.
 * PDFs go to PRIVATE `magazine-private` bucket; images go to public `yuvakshar-media`.
 */
export async function uploadMediaAsset(formData: FormData): Promise<{
  success: boolean;
  asset?: MediaAssetItem;
  error?: string;
}> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: "Unauthorized" };
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) return { success: false, error: "Forbidden" };

  const file = formData.get("file");
  const altText = String(formData.get("alt_text") || "").trim().slice(0, 300);
  if (!(file instanceof File)) {
    return { success: false, error: "No file provided" };
  }

  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!ALLOWED_EXTS.has(ext)) {
    return { success: false, error: `Unsupported file extension: .${ext}` };
  }

  const isPdf = ALLOWED_PDF_MIMES.has(file.type) || ext === "pdf";
  const isImage = ALLOWED_IMAGE_MIMES.has(file.type);
  if (!isPdf && !isImage) {
    return { success: false, error: `Unsupported MIME type: ${file.type || "unknown"}` };
  }
  if (isImage && file.size > MAX_IMAGE_BYTES) {
    return { success: false, error: "Image exceeds 10 MB limit" };
  }
  if (isPdf && file.size > MAX_PDF_BYTES) {
    return { success: false, error: "PDF exceeds 50 MB limit" };
  }

  const bucket = isPdf ? "magazine-private" : "yuvakshar-media";
  const safeName = sanitizeFileName(file.name);
  const stamp = Date.now();
  const baseNoExt = safeName.replace(/\.[^.]+$/, "") || "asset";
  const rawBuffer = Buffer.from(await file.arrayBuffer());

  if (isPdf) {
    const objectPath = `${user.id}/library/${stamp}-${safeName}`;
    const { error: uploadErr } = await supabaseAdmin.storage.from(bucket).upload(objectPath, rawBuffer, {
      contentType: "application/pdf",
      cacheControl: "3600",
      upsert: false,
    });
    if (uploadErr) {
      return { success: false, error: uploadErr.message };
    }
    const storedUrl = `storage://${bucket}/${objectPath}`;
    const { data: inserted, error: dbErr } = await supabaseAdmin
      .from("media_assets")
      .insert({
        filename: file.name.slice(0, 180),
        url: storedUrl,
        thumbnail_url: null,
        type: "pdf",
        metadata: {
          bucket,
          storage_path: objectPath,
          mime_type: "application/pdf",
          size_bytes: file.size,
          alt_text: altText,
        },
        tags: [],
        usage_count: 0,
        uploaded_by: user.id,
      })
      .select("id, filename, url, thumbnail_url, type, metadata, tags, usage_count, uploaded_by, created_at")
      .single();

    if (dbErr || !inserted) {
      await supabaseAdmin.storage.from(bucket).remove([objectPath]).catch(() => {});
      return { success: false, error: dbErr?.message || "Failed to save asset metadata" };
    }

    await logGovernanceAction("MEDIA_UPLOADED", "media_assets", inserted.id, {
      filename: file.name,
      bucket,
      size_bytes: file.size,
    });

    revalidatePath("/admin/media");
    revalidatePath("/admin/performance");
    return {
      success: true,
      asset: {
        id: inserted.id,
        filename: inserted.filename,
        url: inserted.url,
        thumbnail_url: null,
        type: inserted.type,
        mime_type: "application/pdf",
        size_bytes: file.size,
        width: null,
        height: null,
        alt_text: altText,
        tags: [],
        usage_count: 0,
        bucket,
        uploaded_by: user.id,
        uploader_name: "You",
        created_at: inserted.created_at,
        is_duplicate: false,
      },
    };
  }

  // Image upload: process through Sharp pipeline
  const requestedProfile = String(formData.get("profile") || "article_cover") as MediaProfileId;
  const profileId: MediaProfileId = Object.prototype.hasOwnProperty.call(MEDIA_PROFILES, requestedProfile)
    ? requestedProfile
    : "article_cover";

  let processed;
  try {
    processed = await processUploadedImage(rawBuffer, file.type, profileId);
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Invalid or corrupted image file",
    };
  }

  const uploadedPaths: string[] = [];
  const cleanup = async () => {
    if (uploadedPaths.length > 0) {
      await supabaseAdmin.storage.from(bucket).remove(uploadedPaths).catch(() => {});
    }
  };

  // Preserve original copy only when transformed
  let originalPath: string | null = null;
  let originalUrl: string | null = null;
  if (!processed.bypassed) {
    originalPath = `originals/${user.id}/library/${stamp}-${safeName}`;
    const { error: origErr } = await supabaseAdmin.storage.from(bucket).upload(originalPath, rawBuffer, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });
    if (!origErr) {
      uploadedPaths.push(originalPath);
      originalUrl = supabaseAdmin.storage.from(bucket).getPublicUrl(originalPath).data.publicUrl;
    } else {
      originalPath = null;
    }
  }

  // Upload primary optimized image
  const primaryPath = `${user.id}/library/${stamp}-${baseNoExt}.${processed.primary.ext}`;
  const { error: primaryErr } = await supabaseAdmin.storage.from(bucket).upload(primaryPath, processed.primary.buffer, {
    contentType: processed.primary.mimeType,
    cacheControl: "31536000",
    upsert: false,
  });
  if (primaryErr) {
    await cleanup();
    return { success: false, error: primaryErr.message };
  }
  uploadedPaths.push(primaryPath);
  const storedUrl = supabaseAdmin.storage.from(bucket).getPublicUrl(primaryPath).data.publicUrl;

  // Upload responsive smaller variants (non-fatal if an extra variant fails)
  const variantUrls: Record<string, string> = {};
  let thumbnailUrl = storedUrl;
  for (const v of processed.variants) {
    if (v.width === processed.primary.width && v.bytes === processed.primary.bytes) {
      variantUrls[String(v.width)] = storedUrl;
      continue;
    }
    const vPath = `${user.id}/library/${stamp}-${baseNoExt}-${v.width}w.${v.ext}`;
    const { error: vErr } = await supabaseAdmin.storage.from(bucket).upload(vPath, v.buffer, {
      contentType: v.mimeType,
      cacheControl: "31536000",
      upsert: false,
    });
    if (!vErr) {
      uploadedPaths.push(vPath);
      const vUrl = supabaseAdmin.storage.from(bucket).getPublicUrl(vPath).data.publicUrl;
      variantUrls[String(v.width)] = vUrl;
      // Pick the smallest variant >= 320px (or smallest available) for fast CMS thumbnails
      if (thumbnailUrl === storedUrl || v.width >= 320 && v.width <= 640) {
        thumbnailUrl = vUrl;
      }
    }
  }

  const { data: inserted, error: dbErr } = await supabaseAdmin
    .from("media_assets")
    .insert({
      filename: file.name.slice(0, 180),
      url: storedUrl,
      thumbnail_url: thumbnailUrl,
      type: "image",
      metadata: {
        bucket,
        storage_path: primaryPath,
        mime_type: processed.primary.mimeType,
        size_bytes: processed.primary.bytes,
        width: processed.primary.width || processed.originalWidth,
        height: processed.primary.height || processed.originalHeight,
        alt_text: altText,
        optimization: {
          profile_id: processed.profileId,
          bypassed: processed.bypassed,
          bypass_reason: processed.bypassReason || null,
          original_bytes: processed.originalBytes,
          optimized_bytes: processed.primary.bytes,
          savings_bytes: processed.savingsBytes,
          savings_percent: processed.savingsPercent,
          original_path: originalPath,
          original_url: originalUrl,
          variants: variantUrls,
          cache_control: "public, max-age=31536000, immutable",
        },
      },
      tags: [],
      usage_count: 0,
      uploaded_by: user.id,
    })
    .select("id, filename, url, thumbnail_url, type, metadata, tags, usage_count, uploaded_by, created_at")
    .single();

  if (dbErr || !inserted) {
    await cleanup();
    return { success: false, error: dbErr?.message || "Failed to save asset metadata" };
  }

  await logGovernanceAction("MEDIA_UPLOADED", "media_assets", inserted.id, {
    filename: file.name,
    bucket,
    profile: processed.profileId,
    original_bytes: processed.originalBytes,
    optimized_bytes: processed.primary.bytes,
    savings_percent: processed.savingsPercent,
  });

  revalidatePath("/admin/media");
  revalidatePath("/admin/performance");
  return {
    success: true,
    asset: {
      id: inserted.id,
      filename: inserted.filename,
      url: inserted.url,
      thumbnail_url: inserted.thumbnail_url,
      type: inserted.type,
      mime_type: processed.primary.mimeType,
      size_bytes: processed.primary.bytes,
      width: processed.primary.width || processed.originalWidth,
      height: processed.primary.height || processed.originalHeight,
      alt_text: altText,
      tags: [],
      usage_count: 0,
      bucket,
      uploaded_by: user.id,
      uploader_name: "You",
      created_at: inserted.created_at,
      is_duplicate: false,
    },
  };
}

export async function updateMediaMetadata(
  id: string,
  updates: { alt_text: string; tags: string[] }
): Promise<{ success: boolean; error?: string }> {
  if (!isUuid(id)) return { success: false, error: "Invalid asset ID" };
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) return { success: false, error: "Unauthorized" };

  const { data: existing } = await supabaseAdmin
    .from("media_assets")
    .select("metadata")
    .eq("id", id)
    .single();
  if (!existing) return { success: false, error: "Asset not found" };

  const mergedMeta = {
    ...(existing.metadata && typeof existing.metadata === "object" ? existing.metadata : {}),
    alt_text: String(updates.alt_text || "").trim().slice(0, 300),
  };
  const cleanTags = Array.isArray(updates.tags)
    ? updates.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
    : [];

  const { error } = await supabaseAdmin
    .from("media_assets")
    .update({ metadata: mergedMeta, tags: cleanTags, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/admin/media");
  return { success: true };
}

export async function checkMediaReferences(id: string): Promise<MediaReference[]> {
  if (!isUuid(id)) return [];
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) return [];

  const { data: asset } = await supabaseAdmin
    .from("media_assets")
    .select("url")
    .eq("id", id)
    .single();
  if (!asset?.url) return [];

  const url = String(asset.url);
  const [articlesRes, magsRes, profsRes] = await Promise.all([
    supabaseAdmin
      .from("articles")
      .select("id, title, status")
      .eq("cover_image", url)
      .limit(20),
    supabaseAdmin
      .from("magazine_issues")
      .select("id, title, status")
      .eq("cover_image", url)
      .limit(20),
    supabaseAdmin
      .from("profiles")
      .select("id, name, status")
      .eq("avatar_url", url)
      .limit(20),
  ]);

  const refs: MediaReference[] = [];
  for (const a of articlesRes.data || []) {
    refs.push({ entityType: "article", id: a.id, title: a.title || "Untitled", status: a.status || "Draft" });
  }
  for (const m of magsRes.data || []) {
    refs.push({ entityType: "magazine", id: m.id, title: m.title || "Issue", status: m.status || "draft" });
  }
  for (const p of profsRes.data || []) {
    refs.push({ entityType: "profile", id: p.id, title: p.name || "Profile", status: p.status || "active" });
  }
  return refs;
}

export async function deleteMediaAssetSafe(id: string): Promise<{
  success: boolean;
  error?: string;
  references?: MediaReference[];
}> {
  if (!isUuid(id)) return { success: false, error: "Invalid asset ID" };
  const isAdminOrFounder = await hasAnyRole(["founder", "admin"]);
  if (!isAdminOrFounder) {
    return { success: false, error: "Only Admin or Founder can delete media assets" };
  }

  const refs = await checkMediaReferences(id);
  if (refs.length > 0) {
    return {
      success: false,
      error: "Asset is currently referenced by content. Replace or unlink references before deleting.",
      references: refs,
    };
  }

  const { data: asset } = await supabaseAdmin
    .from("media_assets")
    .select("id, filename, url, metadata")
    .eq("id", id)
    .single();
  if (!asset) return { success: false, error: "Asset not found" };

  const meta = (asset.metadata && typeof asset.metadata === "object" ? asset.metadata : {}) as Record<string, unknown>;
  const bucket = String(meta.bucket || "yuvakshar-media");
  let storagePath = typeof meta.storage_path === "string" ? meta.storage_path : null;
  if (!storagePath && typeof asset.url === "string") {
    storagePath = extractStorageObjectPath(asset.url, bucket, process.env.NEXT_PUBLIC_SUPABASE_URL);
  }

  if (storagePath) {
    await supabaseAdmin.storage.from(bucket).remove([storagePath]).catch(() => {});
  }

  const { error } = await supabaseAdmin.from("media_assets").delete().eq("id", id);
  if (error) return { success: false, error: error.message };

  await logGovernanceAction("MEDIA_DELETED", "media_assets", id, {
    filename: asset.filename,
    bucket,
  });

  revalidatePath("/admin/media");
  return { success: true };
}
