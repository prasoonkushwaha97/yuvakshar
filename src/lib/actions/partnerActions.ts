"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid } from "@/lib/security/safe";
import { logGovernanceAction } from "./governanceAuditActions";
import {
  KAALCHAKRA_PARTNER_FALLBACK,
  normalizePartnerStatus,
  sanitizeSvgContent,
  slugifyPartnerName,
  validatePartnerLogoUrl,
  validatePartnerWebsiteUrl,
  type PartnerRecord,
  type PartnerStatus,
} from "@/lib/partners/types";

const PARTNER_LOGO_BUCKET = "yuvakshar-media";
const PARTNER_LOGO_PREFIX = "partners";
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_LOGO_MIMES = new Set(["image/svg+xml", "image/png", "image/webp"]);

function mapPartnerRow(row: Record<string, unknown>): PartnerRecord {
  const name = String(row.name || "").trim();
  const status = normalizePartnerStatus(row.status);
  const rawCollabs = Array.isArray(row.collaboration_types) ? row.collaboration_types : [];
  return {
    id: String(row.id),
    name,
    slug: String(row.slug || slugifyPartnerName(name)),
    tagline: typeof row.tagline === "string" && row.tagline.trim() ? row.tagline.trim() : null,
    descriptionHi:
      typeof row.description_hi === "string" && row.description_hi.trim()
        ? row.description_hi.trim()
        : null,
    descriptionEn:
      typeof row.description_en === "string" && row.description_en.trim()
        ? row.description_en.trim()
        : null,
    logoUrl: typeof row.logo_url === "string" && row.logo_url.trim() ? row.logo_url.trim() : null,
    logoDarkUrl:
      typeof row.logo_dark_url === "string" && row.logo_dark_url.trim()
        ? row.logo_dark_url.trim()
        : null,
    logoAlt:
      typeof row.logo_alt === "string" && row.logo_alt.trim()
        ? row.logo_alt.trim()
        : `${name} लोगो`,
    websiteUrl:
      typeof row.website_url === "string" && row.website_url.trim()
        ? row.website_url.trim()
        : null,
    collaborationTypes: rawCollabs.map((c) => String(c).trim()).filter(Boolean),
    displayOrder: typeof row.display_order === "number" ? row.display_order : 0,
    isActive: row.is_active !== false,
    status,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

/**
 * Public read: strictly published and active partners only.
 * Gracefully supports pre-Migration-071 production databases without duplicating records.
 */
export async function getPublicPartners(): Promise<PartnerRecord[]> {
  try {
    const supabase = await createClient();
    const extRes = await supabase
      .from("partners")
      .select(
        "id, name, slug, tagline, description_hi, description_en, logo_url, logo_dark_url, logo_alt, website_url, collaboration_types, display_order, is_active, status, created_at, updated_at"
      )
      .eq("is_active", true)
      .eq("status", "published")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (!extRes.error && Array.isArray(extRes.data)) {
      if (extRes.data.length > 0) {
        return extRes.data.map((r) => mapPartnerRow(r as Record<string, unknown>));
      }
      // 0 published rows after Migration 071 -> honest empty state (no fake partners)
      return [];
    }

    // Graceful fallback before Migration 071 is applied in production
    const baseRes = await supabase
      .from("partners")
      .select("id, name, logo_url, website_url, is_active, display_order, created_at, updated_at")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (!baseRes.error && Array.isArray(baseRes.data) && baseRes.data.length > 0) {
      return baseRes.data.map((r) => mapPartnerRow(r as Record<string, unknown>));
    }

    // Production pre-071 has 0 rows in public.partners -> preserve existing Kaalchakra record
    return [KAALCHAKRA_PARTNER_FALLBACK];
  } catch {
    return [KAALCHAKRA_PARTNER_FALLBACK];
  }
}

/** Founder/Admin read: lists all partners including drafts & archived records. */
export async function getAdminPartners(): Promise<{
  partners: PartnerRecord[];
  hasExtendedSchema: boolean;
}> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized");

  const extRes = await supabaseAdmin
    .from("partners")
    .select(
      "id, name, slug, tagline, description_hi, description_en, logo_url, logo_dark_url, logo_alt, website_url, collaboration_types, display_order, is_active, status, created_at, updated_at"
    )
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (!extRes.error && Array.isArray(extRes.data)) {
    return {
      partners: extRes.data.map((r) => mapPartnerRow(r as Record<string, unknown>)),
      hasExtendedSchema: true,
    };
  }

  const baseRes = await supabaseAdmin
    .from("partners")
    .select("id, name, logo_url, website_url, is_active, display_order, created_at, updated_at")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  return {
    partners: (baseRes.data || []).map((r) => mapPartnerRow(r as Record<string, unknown>)),
    hasExtendedSchema: false,
  };
}

export interface SavePartnerInput {
  id?: string;
  name: string;
  slug?: string;
  tagline?: string | null;
  descriptionHi?: string | null;
  descriptionEn?: string | null;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
  logoAlt?: string | null;
  websiteUrl?: string | null;
  collaborationTypes?: string[];
  displayOrder?: number;
  status?: PartnerStatus;
}

export async function savePartner(input: SavePartnerInput): Promise<{
  ok: boolean;
  partner?: PartnerRecord;
  migrationPending?: boolean;
  error?: string;
}> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { ok: false, error: "केवल संस्थापक या व्यवस्थापक सहयोगी प्रबंधित कर सकते हैं।" };

  const name = String(input.name || "").trim().slice(0, 140);
  if (name.length < 2) return { ok: false, error: "संस्थान का नाम आवश्यक है।" };

  const slug = slugifyPartnerName(input.slug?.trim() || name);
  const webCheck = validatePartnerWebsiteUrl(input.websiteUrl);
  if (!webCheck.valid) return { ok: false, error: "अमान्य आधिकारिक वेबसाइट URL (केवल http/https)।" };

  const logoCheck = validatePartnerLogoUrl(input.logoUrl);
  if (!logoCheck.valid) return { ok: false, error: "अमान्य लोगो URL।" };

  const darkLogoCheck = validatePartnerLogoUrl(input.logoDarkUrl);
  if (!darkLogoCheck.valid) return { ok: false, error: "अमान्य डार्क मोड लोगो URL।" };

  const status = normalizePartnerStatus(input.status || "draft");
  const isActive = status === "published";
  const displayOrder = Number.isFinite(Number(input.displayOrder))
    ? Math.max(0, Math.floor(Number(input.displayOrder)))
    : 0;
  const collaborationTypes = Array.isArray(input.collaborationTypes)
    ? Array.from(new Set(input.collaborationTypes.map((c) => String(c).trim()).filter(Boolean))).slice(0, 10)
    : [];

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const actorId = authData?.user?.id || null;
  const nowIso = new Date().toISOString();

  const extendedPayload: Record<string, unknown> = {
    name,
    slug,
    tagline: input.tagline ? String(input.tagline).trim().slice(0, 200) : null,
    description_hi: input.descriptionHi ? String(input.descriptionHi).trim().slice(0, 1600) : null,
    description_en: input.descriptionEn ? String(input.descriptionEn).trim().slice(0, 1600) : null,
    logo_url: logoCheck.url,
    logo_dark_url: darkLogoCheck.url,
    logo_alt: input.logoAlt ? String(input.logoAlt).trim().slice(0, 200) : `${name} लोगो`,
    website_url: webCheck.url,
    collaboration_types: collaborationTypes,
    display_order: displayOrder,
    is_active: isActive,
    status,
    updated_at: nowIso,
    updated_by: actorId,
  };

  if (input.id && isUuid(input.id)) {
    const extRes = await supabaseAdmin
      .from("partners")
      .update(extendedPayload)
      .eq("id", input.id)
      .select("*")
      .single();

    if (extRes.error) {
      // Base fallback if Migration 071 is pending
      const baseRes = await supabaseAdmin
        .from("partners")
        .update({
          name,
          logo_url: logoCheck.url,
          website_url: webCheck.url,
          display_order: displayOrder,
          is_active: isActive,
          updated_at: nowIso,
        })
        .eq("id", input.id)
        .select("*")
        .single();
      if (baseRes.error) return { ok: false, error: "सहयोगी अपडेट करने में त्रुटि हुई।" };
      revalidatePath("/partners");
      revalidatePath("/admin/cms/partners");
      return { ok: true, partner: mapPartnerRow(baseRes.data as Record<string, unknown>), migrationPending: true };
    }

    await logGovernanceAction("PARTNER_UPDATED", "partners", input.id, { name, slug, status }).catch(() => {});
    revalidatePath("/partners");
    revalidatePath("/");
    revalidatePath("/admin/cms/partners");
    return { ok: true, partner: mapPartnerRow(extRes.data as Record<string, unknown>), migrationPending: false };
  }

  // Create new partner record
  const createExt = await supabaseAdmin
    .from("partners")
    .insert({ ...extendedPayload, created_by: actorId })
    .select("*")
    .single();

  if (createExt.error) {
    if (createExt.error.code === "23505") {
      return { ok: false, error: "इस स्लग वाला सहयोगी पहले से मौजूद है।" };
    }
    const baseInsert = await supabaseAdmin
      .from("partners")
      .insert({
        name,
        logo_url: logoCheck.url,
        website_url: webCheck.url,
        display_order: displayOrder,
        is_active: isActive,
        updated_at: nowIso,
      })
      .select("*")
      .single();
    if (baseInsert.error) return { ok: false, error: "सहयोगी सहेजने में त्रुटि हुई।" };
    revalidatePath("/partners");
    revalidatePath("/admin/cms/partners");
    return { ok: true, partner: mapPartnerRow(baseInsert.data as Record<string, unknown>), migrationPending: true };
  }

  await logGovernanceAction("PARTNER_CREATED", "partners", String(createExt.data.id), { name, slug, status }).catch(() => {});
  revalidatePath("/partners");
  revalidatePath("/");
  revalidatePath("/admin/cms/partners");
  return { ok: true, partner: mapPartnerRow(createExt.data as Record<string, unknown>), migrationPending: false };
}

/** Recoverable lifecycle transition: draft / publish / unpublish / archive (no permanent delete). */
export async function setPartnerStatus(
  id: string,
  status: PartnerStatus
): Promise<{ ok: boolean; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { ok: false, error: "Unauthorized" };
  if (!isUuid(id)) return { ok: false, error: "अमान्य सहयोगी ID।" };

  const safeStatus = normalizePartnerStatus(status);
  const isActive = safeStatus === "published";

  const { error } = await supabaseAdmin
    .from("partners")
    .update({ status: safeStatus, is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    // Pre-071 fallback toggles is_active only
    const baseRes = await supabaseAdmin
      .from("partners")
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (baseRes.error) return { ok: false, error: "स्थिति अपडेट नहीं हो सकी।" };
  }

  await logGovernanceAction("PARTNER_STATUS_CHANGED", "partners", id, { status: safeStatus }).catch(() => {});
  revalidatePath("/partners");
  revalidatePath("/");
  revalidatePath("/admin/cms/partners");
  return { ok: true };
}

function detectBinaryImageFormat(bytes: Uint8Array): "png" | "webp" | null {
  if (bytes.length >= 8) {
    const isPng =
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    if (isPng) return "png";
  }
  if (bytes.length >= 12) {
    const isRiff =
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
    const isWebp =
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
    if (isRiff && isWebp) return "webp";
  }
  return null;
}

/**
 * Uploads an institutional partner logo (SVG, PNG, or WebP) into existing `yuvakshar-media` bucket.
 * Preserves transparency and exact aspect ratio (NEVER photo-crops logos).
 * Sanitizes SVGs server-side to strip scripts/event handlers/unsafe URIs.
 */
export async function uploadPartnerLogo(
  formData: FormData
): Promise<{ ok: boolean; publicUrl?: string; sizeBytes?: number; error?: string }> {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) return { ok: false, error: "केवल व्यवस्थापक लोगो अपलोड कर सकते हैं।" };

    const rawFile = formData.get("file");
    if (!(rawFile instanceof File) || rawFile.size <= 0) {
      return { ok: false, error: "कृपया एक मान्य लोगो फ़ाइल चुनें।" };
    }
    if (rawFile.size > MAX_LOGO_BYTES) {
      return { ok: false, error: "लोगो फ़ाइल का आकार 2 MB से कम होना चाहिए।" };
    }
    if (!ALLOWED_LOGO_MIMES.has(rawFile.type)) {
      return { ok: false, error: "केवल SVG, PNG या WebP लोगो स्वीकार्य हैं।" };
    }

    const rawSlug = String(formData.get("slug") || "partner");
    const safeSlug = slugifyPartnerName(rawSlug);
    const inputBuffer = Buffer.from(await rawFile.arrayBuffer());

    let outputBuffer: Buffer = inputBuffer;
    let contentType = rawFile.type;
    let ext = "png";

    if (rawFile.type === "image/svg+xml") {
      const sanitized = sanitizeSvgContent(inputBuffer.toString("utf8"));
      if (!sanitized.ok || !sanitized.svg) {
        return { ok: false, error: sanitized.error || "असुरक्षित SVG फ़ाइल।" };
      }
      outputBuffer = Buffer.from(sanitized.svg, "utf8");
      contentType = "image/svg+xml";
      ext = "svg";
    } else {
      const detected = detectBinaryImageFormat(new Uint8Array(inputBuffer));
      if (!detected) {
        return { ok: false, error: "अमान्य छवि फ़ाइल। कृपया सही PNG या WebP लोगो अपलोड करें।" };
      }
      ext = detected;
      contentType = `image/${detected}`;
    }

    const objectPath = `${PARTNER_LOGO_PREFIX}/${safeSlug}/${Date.now()}-${crypto.randomBytes(5).toString("hex")}.${ext}`;
    const { error: uploadErr } = await supabaseAdmin.storage
      .from(PARTNER_LOGO_BUCKET)
      .upload(objectPath, outputBuffer, {
        contentType,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadErr) {
      console.error("uploadPartnerLogo error:", uploadErr.message);
      return { ok: false, error: "लोगो अपलोड करने में त्रुटि हुई।" };
    }

    const { data: pub } = supabaseAdmin.storage.from(PARTNER_LOGO_BUCKET).getPublicUrl(objectPath);
    return {
      ok: true,
      publicUrl: pub.publicUrl,
      sizeBytes: outputBuffer.byteLength,
    };
  } catch (err) {
    console.error("uploadPartnerLogo exception:", err);
    return { ok: false, error: "लोगो संसाधित करने में त्रुटि हुई।" };
  }
}

/** Lists previously uploaded partner logos from existing `yuvakshar-media/partners` storage. */
export async function listUploadedPartnerLogos(): Promise<Array<{ name: string; url: string }>> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return [];

  const results: Array<{ name: string; url: string }> = [
    { name: "kaalchakra-logo.svg", url: "/images/partners/kaalchakra-logo.svg" },
    { name: "kaalchakra-logo.png", url: "/images/partners/kaalchakra-logo.png" },
  ];

  try {
    const { data: folders } = await supabaseAdmin.storage
      .from(PARTNER_LOGO_BUCKET)
      .list(PARTNER_LOGO_PREFIX, { limit: 50 });

    for (const item of folders || []) {
      if (!item.name || item.name.includes(".")) continue;
      const { data: files } = await supabaseAdmin.storage
        .from(PARTNER_LOGO_BUCKET)
        .list(`${PARTNER_LOGO_PREFIX}/${item.name}`, { limit: 20 });
      for (const f of files || []) {
        if (!f.name || !/\.(svg|png|webp)$/i.test(f.name)) continue;
        const path = `${PARTNER_LOGO_PREFIX}/${item.name}/${f.name}`;
        const { data: pub } = supabaseAdmin.storage.from(PARTNER_LOGO_BUCKET).getPublicUrl(path);
        results.push({ name: `${item.name}/${f.name}`, url: pub.publicUrl });
      }
    }
  } catch {
    // Non-blocking fallback to bundled authentic partner logos
  }

  return results;
}
