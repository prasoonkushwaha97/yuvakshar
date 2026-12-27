"use server";

import { revalidatePath } from "next/cache";
import crypto from "node:crypto";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  MAX_COVER_UPLOAD_BYTES,
  RECOMMENDED_COVER_HEIGHT,
  RECOMMENDED_COVER_WIDTH,
  detectCoverImageFormat,
  extractOwnedCoverStoragePath,
  isAllowedCoverMime,
} from "@/lib/profile/coverPhoto";

const PROFILE_COVER_BUCKET = "avatars";

async function requireActiveOwnerSession() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser().catch(() => ({
    data: { user: null },
    error: new Error("auth"),
  }));

  if (error || !user) {
    return { ok: false as const, error: "कृपया पहले लॉगिन करें।" };
  }

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("id, username, slug, cover_url, status")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return { ok: false as const, error: "प्रोफ़ाइल नहीं मिली।" };
  }

  if (profile.status && String(profile.status).toLowerCase() !== "active") {
    return { ok: false as const, error: "आपका खाता सक्रिय नहीं है।" };
  }

  return { ok: true as const, user, profile };
}

/**
 * Uploads, validates, optimizes (metadata-stripped), and saves a custom profile cover photo
 * strictly for the currently authenticated user.
 */
export async function uploadProfileCoverAction(
  formData: FormData
): Promise<{ ok: boolean; coverUrl?: string; error?: string }> {
  try {
    const session = await requireActiveOwnerSession();
    if (!session.ok) return { ok: false, error: session.error };

    const { user, profile } = session;
    const rawFile = formData.get("file");
    if (!(rawFile instanceof File)) {
      return { ok: false, error: "कृपया एक मान्य छवि फ़ाइल चुनें।" };
    }

    if (rawFile.size <= 0) {
      return { ok: false, error: "चयनित फ़ाइल खाली है।" };
    }

    if (rawFile.size > MAX_COVER_UPLOAD_BYTES) {
      return { ok: false, error: "कवर फ़ोटो का आकार 5 MB से कम होना चाहिए।" };
    }

    if (!isAllowedCoverMime(rawFile.type)) {
      return { ok: false, error: "केवल JPEG, PNG या WebP छवियाँ स्वीकार्य हैं।" };
    }

    const inputBuffer = Buffer.from(await rawFile.arrayBuffer());
    const detectedFormat = detectCoverImageFormat(new Uint8Array(inputBuffer));
    if (!detectedFormat) {
      return { ok: false, error: "अमान्य छवि फ़ाइल। कृपया एक सही JPEG, PNG या WebP छवि अपलोड करें।" };
    }

    // Best-effort server-side optimization & EXIF/metadata stripping via sharp if available.
    // Client-side crop modal already exports a metadata-stripped 1500x500 WebP canvas image.
    let outputBuffer = inputBuffer;
    let contentType = detectedFormat === "jpeg" ? "image/jpeg" : `image/${detectedFormat}`;
    let extension = detectedFormat === "jpeg" ? "jpg" : detectedFormat;

    try {
      const sharpMod = await import("sharp");
      const sharpFn = sharpMod.default;
      const meta = await sharpFn(inputBuffer).metadata();
      if (meta.width && meta.height && (meta.width < 300 || meta.height < 100)) {
        return { ok: false, error: "छवि का रिज़ॉल्यूशन बहुत कम है। न्यूनतम 600 × 200 px उपयोग करें।" };
      }
      outputBuffer = await sharpFn(inputBuffer)
        .rotate()
        .resize(RECOMMENDED_COVER_WIDTH, RECOMMENDED_COVER_HEIGHT, { fit: "cover" })
        .webp({ quality: 84 })
        .toBuffer();
      contentType = "image/webp";
      extension = "webp";
    } catch {
      // If sharp is unavailable in a runtime, keep already-validated client-cropped buffer safely
    }

    const uniqueSuffix = crypto.randomBytes(6).toString("hex");
    const storagePath = `covers/${user.id}/${Date.now()}-${uniqueSuffix}.${extension}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from(PROFILE_COVER_BUCKET)
      .upload(storagePath, outputBuffer, {
        contentType,
        upsert: false,
        cacheControl: "31536000",
      });

    if (uploadError) {
      return { ok: false, error: "कवर फ़ोटो अपलोड नहीं हो सकी। कृपया पुनः प्रयास करें।" };
    }

    const { data: pubData } = supabaseAdmin.storage
      .from(PROFILE_COVER_BUCKET)
      .getPublicUrl(storagePath);

    const publicUrl = pubData.publicUrl;

    const { error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({
        cover_url: publicUrl,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      // Clean up newly uploaded orphaned object
      await supabaseAdmin.storage.from(PROFILE_COVER_BUCKET).remove([storagePath]).catch(() => null);
      return { ok: false, error: "प्रोफ़ाइल कवर सहेजा नहीं जा सका। कृपया पुनः प्रयास करें।" };
    }

    // Safely remove previous custom cover ONLY if it resides inside this user's own covers/ folder
    const previousOwnedPath = extractOwnedCoverStoragePath(profile.cover_url, user.id);
    if (previousOwnedPath && previousOwnedPath !== storagePath) {
      await supabaseAdmin.storage
        .from(PROFILE_COVER_BUCKET)
        .remove([previousOwnedPath])
        .catch(() => null);
    }

    if (profile.username) {
      revalidatePath(`/u/${profile.username}`);
    }
    if (profile.slug && profile.slug !== profile.username) {
      revalidatePath(`/u/${profile.slug}`);
    }

    return { ok: true, coverUrl: publicUrl };
  } catch {
    return { ok: false, error: "कवर फ़ोटो सहेजते समय त्रुटि हुई। कृपया पुनः प्रयास करें।" };
  }
}

/**
 * Removes the authenticated user's custom cover photo and restores the default shared banner.
 */
export async function removeProfileCoverAction(): Promise<{
  ok: boolean;
  coverUrl: null;
  error?: string;
}> {
  try {
    const session = await requireActiveOwnerSession();
    if (!session.ok) return { ok: false, coverUrl: null, error: session.error };

    const { user, profile } = session;

    const { error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({
        cover_url: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      return { ok: false, coverUrl: null, error: "डिफ़ॉल्ट कवर पुनर्स्थापित नहीं हो सका।" };
    }

    const previousOwnedPath = extractOwnedCoverStoragePath(profile.cover_url, user.id);
    if (previousOwnedPath) {
      await supabaseAdmin.storage
        .from(PROFILE_COVER_BUCKET)
        .remove([previousOwnedPath])
        .catch(() => null);
    }

    if (profile.username) {
      revalidatePath(`/u/${profile.username}`);
    }
    if (profile.slug && profile.slug !== profile.username) {
      revalidatePath(`/u/${profile.slug}`);
    }

    return { ok: true, coverUrl: null };
  } catch {
    return { ok: false, coverUrl: null, error: "कवर हटाते समय त्रुटि हुई। कृपया पुनः प्रयास करें।" };
  }
}
