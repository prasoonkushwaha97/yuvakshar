import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import {
  DEFAULT_SOCIAL_IMAGE_PATH,
  DEFAULT_SOCIAL_IMAGE_URL,
  DEFAULT_SOCIAL_SQUARE_IMAGE_URL,
  buildSocialMetadata,
  cleanMetaText,
  inferImageMimeType,
  normalizeAbsoluteImageUrl,
} from "../src/lib/seo/socialMetadata.ts";

test("default OG images exist with exact dimensions and WhatsApp-friendly sizes", async () => {
  const landscapePath = path.resolve("public/og-default-v2.png");
  const legacyPath = path.resolve("public/og-default.png");
  const squarePath = path.resolve("public/og-square-v2.png");

  for (const p of [landscapePath, legacyPath]) {
    const meta = await sharp(p).metadata();
    assert.equal(meta.width, 1200);
    assert.equal(meta.height, 630);
    assert.equal(meta.format, "png");
    const size = fs.statSync(p).size;
    assert.ok(size < 250_000, `OG image ${p} should be compact (<250KB), got ${size}`);
  }

  const sqMeta = await sharp(squarePath).metadata();
  assert.equal(sqMeta.width, 1200);
  assert.equal(sqMeta.height, 1200);
  assert.equal(sqMeta.format, "png");
  assert.ok(DEFAULT_SOCIAL_IMAGE_PATH.includes("v2"));
  assert.ok(DEFAULT_SOCIAL_SQUARE_IMAGE_URL.startsWith("https://www.yuvakshar.tech/"));
});

test("normalizeAbsoluteImageUrl rejects unsafe/private URLs and upgrades canonical HTTP to HTTPS", () => {
  assert.equal(normalizeAbsoluteImageUrl(""), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(normalizeAbsoluteImageUrl("javascript:alert(1)"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(normalizeAbsoluteImageUrl("data:image/png;base64,abc"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(
    normalizeAbsoluteImageUrl("https://fbvffiotmlxypxmtlrsz.supabase.co/storage/v1/object/sign/bucket/a.png"),
    DEFAULT_SOCIAL_IMAGE_URL
  );
  assert.equal(
    normalizeAbsoluteImageUrl("https://fbvffiotmlxypxmtlrsz.supabase.co/storage/v1/object/authenticated/bucket/a.png"),
    DEFAULT_SOCIAL_IMAGE_URL
  );
  assert.equal(
    normalizeAbsoluteImageUrl("/images/cover.webp"),
    "https://www.yuvakshar.tech/images/cover.webp"
  );
  assert.equal(
    normalizeAbsoluteImageUrl("http://www.yuvakshar.tech/og-default-v2.png"),
    "https://www.yuvakshar.tech/og-default-v2.png"
  );
});

test("inferImageMimeType resolves PNG, JPEG, WebP accurately", () => {
  assert.equal(inferImageMimeType("https://www.yuvakshar.tech/og-default-v2.png"), "image/png");
  assert.equal(inferImageMimeType("https://example.com/a.jpg?v=1"), "image/jpeg");
  assert.equal(inferImageMimeType("https://example.com/a.jpeg"), "image/jpeg");
  assert.equal(inferImageMimeType("https://example.com/a.webp#hash"), "image/webp");
  assert.equal(inferImageMimeType("https://example.com/noext"), undefined);
});

test("cleanMetaText strips markdown/HTML and truncates safely for Hindi headlines", () => {
  const cleaned = cleanMetaText("## **युवाक्षर** <script>x</script> [लेख](https://x.com)", "fallback", 80);
  assert.equal(cleaned.includes("<script>"), false);
  assert.equal(cleaned.includes("##"), false);
  assert.ok(cleaned.includes("युवाक्षर"));
  assert.ok(cleaned.includes("लेख"));
});

test("buildSocialMetadata emits complete OG, secureUrl, type, Twitter alt, canonical, and article fields", () => {
  const meta = buildSocialMetadata({
    title: "एक साल, अनगिनत कहानियाँ",
    description: "विश्वविद्यालय में सीख, संघर्ष और सपनों की पहली उड़ान।",
    canonicalPath: "/articles/ek-saal-anginat-kahaniyan",
    imageUrl: "https://fbvffiotmlxypxmtlrsz.supabase.co/storage/v1/object/public/yuvakshar-media/cover.webp",
    type: "article",
    publishedTime: "2026-10-19T10:00:00Z",
    authors: ["युवाक्षर"],
  });

  assert.equal(meta.alternates?.canonical, "https://www.yuvakshar.tech/articles/ek-saal-anginat-kahaniyan");
  const ogImages = Array.isArray(meta.openGraph?.images) ? meta.openGraph.images : [];
  assert.equal(ogImages.length, 1);
  assert.equal(ogImages[0].type, "image/webp");
  assert.equal(ogImages[0].secureUrl, ogImages[0].url);
  assert.equal(meta.openGraph?.type, "article");
  assert.equal(meta.twitter?.card, "summary_large_image");
  const twImages = Array.isArray(meta.twitter?.images) ? meta.twitter.images : [];
  assert.equal(twImages[0].alt, "एक साल, अनगिनत कहानियाँ");

  // Private page sets noIndex
  const privateMeta = buildSocialMetadata({
    title: "Admin",
    description: "Private",
    canonicalPath: "/admin",
    noIndex: true,
  });
  assert.deepEqual(privateMeta.robots, { index: false, follow: false });

  // Missing image falls back to branded v2 OG image
  const fallbackMeta = buildSocialMetadata({
    title: "Fallback Test",
    description: "Test",
    canonicalPath: "/test",
    imageUrl: null,
  });
  const fbImg = Array.isArray(fallbackMeta.openGraph?.images) ? fallbackMeta.openGraph.images[0] : null;
  assert.equal(fbImg?.url, DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(fbImg?.type, "image/png");
});
