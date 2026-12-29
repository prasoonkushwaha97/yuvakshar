import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/rbacService";
import { processUploadedImage } from "@/lib/media/imageProcessor";
import { MEDIA_PROFILES, type MediaProfileId } from "@/lib/media/mediaOptimizer";

export const runtime = "nodejs";

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Authenticated server-side Sharp optimization endpoint.
 * Reuses src/lib/media/imageProcessor.ts without modifying storage permissions.
 * Returns optimized WebP bytes with X-Original-Bytes / X-Optimized-Bytes / X-Savings-Percent headers.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing image file" }, { status: 400 });
  }

  const mime = (file.type || "").toLowerCase();
  if (!ALLOWED_MIMES.has(mime)) {
    return NextResponse.json({ error: "Unsupported image MIME type" }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Image must be between 1 byte and 10 MB" }, { status: 400 });
  }

  const requestedProfile = String(formData.get("profile") || "article_cover") as MediaProfileId;
  const profileId: MediaProfileId = Object.prototype.hasOwnProperty.call(MEDIA_PROFILES, requestedProfile)
    ? requestedProfile
    : "article_cover";

  try {
    const inputBuffer = Buffer.from(await file.arrayBuffer());
    const processed = await processUploadedImage(inputBuffer, mime, profileId);
    const outBuffer = new Uint8Array(processed.primary.buffer);

    return new NextResponse(outBuffer, {
      status: 200,
      headers: {
        "Content-Type": processed.primary.mimeType,
        "Cache-Control": "no-store",
        "X-Bypassed": String(processed.bypassed),
        "X-Original-Bytes": String(processed.originalBytes),
        "X-Optimized-Bytes": String(processed.primary.bytes),
        "X-Savings-Percent": String(processed.savingsPercent),
        "X-Output-Ext": processed.primary.ext,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Image processing failed" },
      { status: 422 }
    );
  }
}
