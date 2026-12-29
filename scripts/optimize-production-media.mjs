#!/usr/bin/env node
/**
 * Safe, resumable, non-destructive production media optimizer for Yuvakshar.
 *
 * Safeguards enforced:
 * - Defaults to --dry-run (never uploads or modifies DB unless --execute is passed).
 * - Excludes PDFs, SVGs, animated GIF/WebP, and exact-pixel ad creatives (ads/).
 * - Computes SHA-256 content hash before any deduplication decision (never trusts byte size alone).
 * - Preserves EVERY original object untouched.
 * - Supports incremental batches via --batch=N --offset=M.
 * - Writes a complete rollback mapping JSON recording originalBytes,
 *   totalVariantStorageBytes, and estimatedDeliveredNetworkBytes separately.
 *
 * Usage:
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/optimize-production-media.mjs --dry-run --batch=5 --offset=0
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/optimize-production-media.mjs --execute --batch=5 --offset=0
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const EXECUTE = args.includes("--execute");
const BATCH = Math.max(1, Number((args.find((a) => a.startsWith("--batch=")) || "--batch=5").split("=")[1]) || 5);
const OFFSET = Math.max(0, Number((args.find((a) => a.startsWith("--offset=")) || "--offset=0").split("=")[1]) || 0);
const OUTPUT_PATH = path.resolve(
  (args.find((a) => a.startsWith("--out=")) || "--out=./media-optimization-rollback.json").split("=")[1]
);

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("ERROR: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PROFILE_CONFIG = {
  avatar: { widths: [64, 128, 256], quality: 82 },
  profile_cover: { widths: [640, 960, 1280, 1500], quality: 82 },
  publication_cover: { widths: [320, 480, 640, 960], quality: 84 },
  article_cover: { widths: [480, 640, 960, 1280], quality: 82 },
};

function classifyProfile(bucketId, objectPath) {
  const lower = objectPath.toLowerCase();
  if (lower.endsWith(".pdf")) return "exclude_pdf";
  if (lower.startsWith("ads/") || lower.includes("/ads/")) return "exclude_ad";
  if (lower.endsWith(".svg")) return "exclude_svg";
  if (lower.startsWith("optimized/") || lower.startsWith("originals/")) return "exclude_already_managed";
  if (bucketId === "avatars" || lower.startsWith("avatars/")) {
    return lower.includes("covers/") ? "profile_cover" : "avatar";
  }
  if (bucketId === "magazine-published" || lower.startsWith("magazine/")) {
    return "publication_cover";
  }
  return "article_cover";
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

async function listAllObjects(bucketId, prefix = "") {
  const results = [];
  let offset = 0;
  while (true) {
    const { data, error } = await supabase.storage.from(bucketId).list(prefix, { limit: 100, offset });
    if (error || !data || data.length === 0) break;
    for (const item of data) {
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id) {
        const size = Number(item.metadata?.size || 0);
        if (size > 204800) {
          results.push({ bucketId, objectPath: fullPath, size, mime: item.metadata?.mimetype || "" });
        }
      } else {
        const nested = await listAllObjects(bucketId, fullPath);
        results.push(...nested);
      }
    }
    if (data.length < 100) break;
    offset += 100;
  }
  return results;
}

async function main() {
  console.log(`Mode: ${EXECUTE ? "EXECUTE (non-destructive, preserves originals)" : "DRY-RUN (read-only)"}`);
  console.log(`Batch: ${BATCH}, Offset: ${OFFSET}`);

  const buckets = ["avatars", "articles", "yuvakshar-media", "magazine-published", "chaupal-media"];
  let candidates = [];
  for (const b of buckets) {
    const found = await listAllObjects(b);
    candidates.push(...found);
  }

  // Priority order: avatars -> magazine covers -> articles -> misc
  const priority = (item) => {
    const p = classifyProfile(item.bucketId, item.objectPath);
    if (p === "avatar" || p === "profile_cover") return 1;
    if (p === "publication_cover") return 2;
    if (p === "article_cover") return 3;
    return 9;
  };

  candidates = candidates
    .map((c) => ({ ...c, profile: classifyProfile(c.bucketId, c.objectPath) }))
    .filter((c) => !c.profile.startsWith("exclude_"))
    .sort((a, b) => priority(a) - priority(b) || b.size - a.size);

  const slice = candidates.slice(OFFSET, OFFSET + BATCH);
  console.log(`Eligible >200KB raster images: ${candidates.length}. Processing slice: ${slice.length}.`);

  const hashSeen = new Map();
  const records = [];
  let sumOriginal = 0;
  let sumVariantStorage = 0;
  let sumDeliveredEstimate = 0;

  for (const item of slice) {
    const { data: blob, error: dlErr } = await supabase.storage.from(item.bucketId).download(item.objectPath);
    if (dlErr || !blob) {
      console.warn(`SKIP (download failed): ${item.bucketId}/${item.objectPath}`);
      continue;
    }
    const buf = Buffer.from(await blob.arrayBuffer());
    const hash = sha256(buf);
    const shortHash = hash.slice(0, 12);
    const duplicateOf = hashSeen.get(hash) || null;
    if (!duplicateOf) hashSeen.set(hash, `${item.bucketId}/${item.objectPath}`);

    let meta;
    try {
      meta = await sharp(buf, { failOn: "error" }).metadata();
    } catch {
      console.warn(`SKIP (invalid image): ${item.bucketId}/${item.objectPath}`);
      continue;
    }

    if ((meta.pages && meta.pages > 1) || meta.format === "gif" || meta.format === "svg") {
      console.log(`SKIP (animated/vector): ${item.bucketId}/${item.objectPath}`);
      continue;
    }

    const cfg = PROFILE_CONFIG[item.profile];
    const safeWidths = cfg.widths.filter((w) => w <= meta.width);
    if (safeWidths.length === 0) safeWidths.push(meta.width);

    const variants = [];
    let variantTotal = 0;
    for (const w of safeWidths) {
      const out = await sharp(buf)
        .rotate()
        .resize({ width: w, withoutEnlargement: true, fit: "inside" })
        .webp({ quality: cfg.quality, effort: 4 })
        .toBuffer({ resolveWithObject: true });
      const targetPath = `optimized/${item.profile}/${shortHash}-${w}w.webp`;
      variantTotal += out.data.byteLength;

      let publicUrl = supabase.storage.from("yuvakshar-media").getPublicUrl(targetPath).data.publicUrl;
      if (EXECUTE) {
        const { error: upErr } = await supabase.storage.from("yuvakshar-media").upload(targetPath, out.data, {
          contentType: "image/webp",
          cacheControl: "31536000",
          upsert: true,
        });
        if (upErr) {
          console.error(`UPLOAD FAILED ${targetPath}:`, upErr.message);
          continue;
        }
      }
      variants.push({
        width: out.info.width,
        height: out.info.height,
        bytes: out.data.byteLength,
        path: targetPath,
        publicUrl,
      });
    }

    const primaryDelivered = variants.length > 0 ? variants[Math.min(1, variants.length - 1)].bytes : buf.byteLength;
    sumOriginal += buf.byteLength;
    sumVariantStorage += variantTotal;
    sumDeliveredEstimate += primaryDelivered;

    records.push({
      bucketId: item.bucketId,
      originalPath: item.objectPath,
      originalBytes: buf.byteLength,
      originalWidth: meta.width,
      originalHeight: meta.height,
      originalFormat: meta.format,
      sha256: hash,
      verifiedDuplicateOf: duplicateOf,
      profile: item.profile,
      variants,
      totalVariantStorageBytes: variantTotal,
      estimatedDeliveredNetworkBytes: primaryDelivered,
      executed: EXECUTE,
    });

    console.log(
      `${EXECUTE ? "OPTIMIZED" : "DRY-RUN"} ${item.bucketId}/${item.objectPath} (${(buf.byteLength / 1024).toFixed(1)} KB) -> ${variants.length} WebP variants (storage: ${(variantTotal / 1024).toFixed(1)} KB, typical delivery: ${(primaryDelivered / 1024).toFixed(1)} KB)`
    );
  }

  const report = {
    generatedAt: new Date().toISOString(),
    mode: EXECUTE ? "execute" : "dry-run",
    batch: BATCH,
    offset: OFFSET,
    totals: {
      processedCount: records.length,
      originalBytes: sumOriginal,
      totalVariantStorageBytes: sumVariantStorage,
      estimatedDeliveredNetworkBytes: sumDeliveredEstimate,
      estimatedNetworkSavingsPercent:
        sumOriginal > 0 ? Math.round(((sumOriginal - sumDeliveredEstimate) / sumOriginal) * 100) : 0,
    },
    records,
  };

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(report, null, 2));
  console.log(`\nSaved rollback/audit report to: ${OUTPUT_PATH}`);
  console.log("Summary:", report.totals);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
