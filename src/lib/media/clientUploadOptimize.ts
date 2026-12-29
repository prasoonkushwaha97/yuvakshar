import type { MediaProfileId } from "./mediaOptimizer";

/**
 * Client-side helper that optimizes a raster image through the server-side Sharp pipeline
 * (/api/media/optimize) before uploading to Supabase Storage.
 * - Preserves GIF/SVG untouched.
 * - Falls back safely to the original File only if the optimizer endpoint is unreachable.
 */
export async function optimizeImageForUpload(
  file: File,
  profile: MediaProfileId
): Promise<File> {
  const mime = (file.type || "").toLowerCase();
  if (!mime.startsWith("image/") || mime === "image/svg+xml" || mime === "image/gif") {
    return file;
  }

  try {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("profile", profile);

    const res = await fetch("/api/media/optimize", {
      method: "POST",
      body: fd,
    });
    if (!res.ok) return file;

    const outMime = res.headers.get("Content-Type") || "image/webp";
    const outExt = res.headers.get("X-Output-Ext") || "webp";
    const blob = await res.blob();
    if (!blob || blob.size === 0) return file;

    // Never upload a larger file than the original if already tightly compressed
    if (blob.size >= file.size && outMime === file.type) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.${outExt}`, {
      type: outMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
