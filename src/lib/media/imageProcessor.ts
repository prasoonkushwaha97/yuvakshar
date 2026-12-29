// Server-side image processing pipeline backed by Sharp.
// Validates actual image bytes, normalizes EXIF orientation, strips metadata,
// prevents upscaling, bypasses SVG/GIF, and produces WebP primary + responsive variants.

import sharp, { type OutputInfo } from "sharp";
import {
  MEDIA_PROFILES,
  selectSafeVariantWidths,
  shouldBypassRasterConversion,
  type MediaProfileId,
} from "./mediaOptimizer";

export interface ProcessedVariant {
  width: number;
  height: number;
  mimeType: string;
  ext: string;
  bytes: number;
  buffer: Buffer;
}

export interface ProcessedImageResult {
  bypassed: boolean;
  bypassReason?: string;
  profileId: MediaProfileId;
  originalBytes: number;
  originalWidth: number | null;
  originalHeight: number | null;
  originalFormat: string | null;
  primary: ProcessedVariant;
  variants: ProcessedVariant[];
  savingsBytes: number;
  savingsPercent: number;
}

const MAX_DIMENSION_PX = 12000;

/**
 * Process an uploaded image buffer according to a Yuvakshar media profile.
 * - Rejects corrupt or non-image buffers by inspecting actual decoded metadata.
 * - Bypasses SVG and GIF (and multi-page animated WebP) without raster corruption.
 * - Never upscales small source images.
 * - Outputs WebP primary (largest safe width) plus smaller responsive variants.
 */
export async function processUploadedImage(
  inputBuffer: Buffer,
  declaredMimeType: string,
  profileId: MediaProfileId = "article_cover"
): Promise<ProcessedImageResult> {
  const originalBytes = inputBuffer.byteLength;
  const profile = MEDIA_PROFILES[profileId] || MEDIA_PROFILES.article_cover;

  if (!originalBytes || originalBytes === 0) {
    throw new Error("Empty image buffer");
  }

  // Bypass vector / GIF directly without touching bytes
  if (shouldBypassRasterConversion(declaredMimeType)) {
    return {
      bypassed: true,
      bypassReason: `Bypassed ${declaredMimeType} to preserve vector/animation fidelity`,
      profileId: profile.id,
      originalBytes,
      originalWidth: null,
      originalHeight: null,
      originalFormat: declaredMimeType,
      primary: {
        width: 0,
        height: 0,
        mimeType: declaredMimeType,
        ext: declaredMimeType.toLowerCase().includes("svg") ? "svg" : "gif",
        bytes: originalBytes,
        buffer: inputBuffer,
      },
      variants: [],
      savingsBytes: 0,
      savingsPercent: 0,
    };
  }

  // Inspect actual bytes with Sharp
  const meta = await sharp(inputBuffer, { failOn: "error" }).metadata();
  if (!meta.width || !meta.height || !meta.format) {
    throw new Error("Invalid or unreadable image file");
  }
  if (meta.width > MAX_DIMENSION_PX || meta.height > MAX_DIMENSION_PX) {
    throw new Error(`Image dimensions exceed safe limit (${MAX_DIMENSION_PX}px)`);
  }

  // Preserve animated images (e.g., animated WebP / GIF disguised with another MIME)
  if ((meta.pages && meta.pages > 1) || meta.format === "gif" || meta.format === "svg") {
    const mime = `image/${meta.format === "svg" ? "svg+xml" : meta.format}`;
    return {
      bypassed: true,
      bypassReason: `Preserved animated/vector format (${meta.format})`,
      profileId: profile.id,
      originalBytes,
      originalWidth: meta.width,
      originalHeight: meta.height,
      originalFormat: meta.format,
      primary: {
        width: meta.width,
        height: meta.height,
        mimeType: mime,
        ext: meta.format === "jpeg" ? "jpg" : meta.format,
        bytes: originalBytes,
        buffer: inputBuffer,
      },
      variants: [],
      savingsBytes: 0,
      savingsPercent: 0,
    };
  }

  const targetWidths = selectSafeVariantWidths(profile.id, meta.width);
  // Deduplicate and sort ascending
  const uniqueWidths = Array.from(new Set(targetWidths)).sort((a, b) => a - b);

  const variants: ProcessedVariant[] = [];
  for (const w of uniqueWidths) {
    const pipeline = sharp(inputBuffer)
      .rotate() // Apply EXIF orientation and strip EXIF metadata by default
      .resize({
        width: w,
        withoutEnlargement: true,
        fit: "inside",
      });

    const outFormat = profile.preferredFormat === "preserve" ? meta.format : "webp";
    let buffer: Buffer;
    let info: OutputInfo;
    let mimeType: string;
    let ext: string;

    if (outFormat === "jpeg") {
      const res = await pipeline
        .jpeg({ quality: profile.quality, mozjpeg: true })
        .toBuffer({ resolveWithObject: true });
      buffer = res.data;
      info = res.info;
      mimeType = "image/jpeg";
      ext = "jpg";
    } else if (outFormat === "png") {
      const res = await pipeline
        .png({ compressionLevel: 9, palette: true })
        .toBuffer({ resolveWithObject: true });
      buffer = res.data;
      info = res.info;
      mimeType = "image/png";
      ext = "png";
    } else {
      const res = await pipeline
        .webp({ quality: profile.quality, effort: 4 })
        .toBuffer({ resolveWithObject: true });
      buffer = res.data;
      info = res.info;
      mimeType = "image/webp";
      ext = "webp";
    }

    variants.push({
      width: info.width,
      height: info.height,
      mimeType,
      ext,
      bytes: buffer.byteLength,
      buffer,
    });
  }

  // Primary is the largest safe generated variant
  const primary = variants[variants.length - 1];
  const savingsBytes = Math.max(0, originalBytes - primary.bytes);
  const savingsPercent =
    originalBytes > 0 ? Math.round((savingsBytes / originalBytes) * 100) : 0;

  return {
    bypassed: false,
    profileId: profile.id,
    originalBytes,
    originalWidth: meta.width,
    originalHeight: meta.height,
    originalFormat: meta.format,
    primary,
    variants,
    savingsBytes,
    savingsPercent,
  };
}
