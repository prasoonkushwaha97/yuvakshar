/**
 * Shared constants, validation, crop geometry, and storage ownership helpers
 * for Yuvakshar Public Profile Cover Photos.
 */

export const DEFAULT_PROFILE_COVER_URL = "/default-profile-cover.webp";

export const RECOMMENDED_COVER_WIDTH = 1500;
export const RECOMMENDED_COVER_HEIGHT = 500;
export const COVER_ASPECT_RATIO = 3; // 3:1 panoramic banner
export const MIN_COVER_WIDTH = 600;
export const MIN_COVER_HEIGHT = 200;
export const MAX_COVER_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_COVER_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedCoverMime = (typeof ALLOWED_COVER_MIMES)[number];

export function isAllowedCoverMime(mime: string | null | undefined): mime is AllowedCoverMime {
  if (!mime) return false;
  const normalized = mime.toLowerCase().trim();
  if (normalized === "image/jpg") return true;
  return (ALLOWED_COVER_MIMES as readonly string[]).includes(normalized);
}

/**
 * Inspect actual leading magic bytes to ensure uploaded file is genuinely JPEG, PNG, or WebP.
 * Prevents spoofed extensions, HTML, or SVG uploads.
 */
export function detectCoverImageFormat(bytes: Uint8Array): "jpeg" | "png" | "webp" | null {
  if (!bytes || bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }

  return null;
}

export function isDefaultCoverUrl(url: string | null | undefined): boolean {
  const trimmed = (url || "").trim();
  return !trimmed || trimmed === DEFAULT_PROFILE_COVER_URL;
}

/**
 * Resolve a safe display URL for a profile cover, automatically falling back to
 * the shared static default panoramic banner when empty or unsafe.
 */
export function resolveSafeCoverUrl(rawUrl: string | null | undefined): string {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return DEFAULT_PROFILE_COVER_URL;

  // Allow safe relative static paths (no protocol-relative //)
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return DEFAULT_PROFILE_COVER_URL;
  }

  return DEFAULT_PROFILE_COVER_URL;
}

/**
 * Extract storage object path inside `avatars` bucket strictly when it resides inside
 * the owning user's `covers/<userId>/` prefix. Never matches external or other users' objects.
 */
export function extractOwnedCoverStoragePath(
  urlOrPath: string | null | undefined,
  userId: string
): string | null {
  if (!urlOrPath || !userId || typeof userId !== "string") return null;
  const safePrefix = `covers/${userId}/`;
  const trimmed = urlOrPath.trim();

  if (trimmed.startsWith(safePrefix) && !trimmed.includes("..")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const marker = "/storage/v1/object/public/avatars/";
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    const objPath = decodeURIComponent(parsed.pathname.slice(idx + marker.length));
    if (objPath.startsWith(safePrefix) && !objPath.includes("..")) {
      return objPath;
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Compute clamped pan bounds so an image scaled to cover a 3:1 crop viewport never exposes blank edges.
 */
export function computeCoverCropGeometry(
  naturalWidth: number,
  naturalHeight: number,
  frameWidth: number,
  frameHeight: number,
  zoom: number,
  offsetX: number,
  offsetY: number
): {
  drawWidth: number;
  drawHeight: number;
  clampedX: number;
  clampedY: number;
  maxOffsetX: number;
  maxOffsetY: number;
} {
  const nw = Math.max(1, naturalWidth);
  const nh = Math.max(1, naturalHeight);
  const fw = Math.max(1, frameWidth);
  const fh = Math.max(1, frameHeight);
  const safeZoom = Math.max(1, Math.min(2.5, Number.isFinite(zoom) ? zoom : 1));

  const coverScale = Math.max(fw / nw, fh / nh);
  const drawWidth = nw * coverScale * safeZoom;
  const drawHeight = nh * coverScale * safeZoom;

  const maxOffsetX = Math.max(0, (drawWidth - fw) / 2);
  const maxOffsetY = Math.max(0, (drawHeight - fh) / 2);

  const clampedX = Math.max(-maxOffsetX, Math.min(maxOffsetX, Number.isFinite(offsetX) ? offsetX : 0)) || 0;
  const clampedY = Math.max(-maxOffsetY, Math.min(maxOffsetY, Number.isFinite(offsetY) ? offsetY : 0)) || 0;

  return { drawWidth, drawHeight, clampedX, clampedY, maxOffsetX, maxOffsetY };
}
