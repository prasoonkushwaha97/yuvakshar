import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

// Note: Node strip-types runs .ts without path aliases; test Sharp behavior directly
// and verify module contract matches MEDIA_PROFILES.
import { MEDIA_PROFILES, selectSafeVariantWidths, shouldBypassRasterConversion } from "../src/lib/media/mediaOptimizer.ts";

test("selectSafeVariantWidths never upscales small source images", () => {
  const widths = selectSafeVariantWidths("article_cover", 600);
  assert.deepEqual(widths, [480]);
  const tiny = selectSafeVariantWidths("hero", 300);
  assert.deepEqual(tiny, [300]);
});

test("shouldBypassRasterConversion preserves SVG and GIF", () => {
  assert.equal(shouldBypassRasterConversion("image/svg+xml"), true);
  assert.equal(shouldBypassRasterConversion("image/gif"), true);
  assert.equal(shouldBypassRasterConversion("image/png"), false);
  assert.equal(shouldBypassRasterConversion("image/jpeg"), false);
});

test("Sharp converts oversized synthetic PNG to right-sized WebP with major byte savings", async () => {
  const raw = await sharp({
    create: {
      width: 1600,
      height: 900,
      channels: 4,
      background: { r: 220, g: 120, b: 40, alpha: 1 },
    },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();

  const profile = MEDIA_PROFILES.article_cover;
  const targetWidths = selectSafeVariantWidths(profile.id, 1600);
  assert.deepEqual(targetWidths, [480, 640, 960, 1280]);

  const primary = await sharp(raw)
    .rotate()
    .resize({ width: 1280, withoutEnlargement: true, fit: "inside" })
    .webp({ quality: profile.quality, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  assert.equal(primary.info.format, "webp");
  assert.equal(primary.info.width, 1280);
  assert.ok(primary.data.byteLength < raw.byteLength * 0.2, "Expected >80% byte reduction on uncompressed PNG");
});

test("Sharp rejects invalid non-image buffer", async () => {
  await assert.rejects(
    async () => {
      await sharp(Buffer.from("not an image at all"), { failOn: "error" }).metadata();
    },
    /unsupported image format|Input buffer/i
  );
});
