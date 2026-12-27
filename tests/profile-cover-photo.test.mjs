import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_PROFILE_COVER_URL,
  detectCoverImageFormat,
  isAllowedCoverMime,
  isDefaultCoverUrl,
  resolveSafeCoverUrl,
  extractOwnedCoverStoragePath,
  computeCoverCropGeometry,
} from "../src/lib/profile/coverPhoto.ts";

const ROOT = path.resolve(import.meta.dirname, "..");

function readRel(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

test("Default profile cover static asset exists, is optimized WebP, and uses /default-profile-cover.webp", () => {
  assert.equal(DEFAULT_PROFILE_COVER_URL, "/default-profile-cover.webp");
  const assetPath = path.join(ROOT, "public/default-profile-cover.webp");
  assert.ok(fs.existsSync(assetPath), "public/default-profile-cover.webp must exist");
  const buf = fs.readFileSync(assetPath);
  assert.ok(buf.length > 10_000 && buf.length < 250_000, `Unexpected asset size: ${buf.length}`);
  assert.equal(detectCoverImageFormat(new Uint8Array(buf)), "webp", "Default banner must be valid WebP");

  const gallery = readRel("src/lib/bannerGalleryService.ts");
  assert.ok(gallery.includes('"/default-profile-cover.webp"'), "DEFAULT_FALLBACK_BANNER must point to shared static asset");
});

test("detectCoverImageFormat validates genuine JPEG, PNG, and WebP magic bytes and blocks spoofs", () => {
  assert.equal(detectCoverImageFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), "jpeg");
  assert.equal(detectCoverImageFormat(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])), "png");
  assert.equal(detectCoverImageFormat(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), "webp");
  assert.equal(detectCoverImageFormat(new Uint8Array(Buffer.from("<svg onload=alert(1)>"))), null);
  assert.equal(detectCoverImageFormat(new Uint8Array([1, 2, 3])), null);
});

test("isAllowedCoverMime and resolveSafeCoverUrl handle safe & unsafe inputs", () => {
  assert.equal(isAllowedCoverMime("image/jpeg"), true);
  assert.equal(isAllowedCoverMime("image/png"), true);
  assert.equal(isAllowedCoverMime("image/webp"), true);
  assert.equal(isAllowedCoverMime("image/svg+xml"), false);
  assert.equal(isAllowedCoverMime("text/html"), false);

  assert.equal(isDefaultCoverUrl(null), true);
  assert.equal(isDefaultCoverUrl(""), true);
  assert.equal(isDefaultCoverUrl(DEFAULT_PROFILE_COVER_URL), true);
  assert.equal(isDefaultCoverUrl("https://example.com/custom.webp"), false);

  assert.equal(resolveSafeCoverUrl(null), DEFAULT_PROFILE_COVER_URL);
  assert.equal(resolveSafeCoverUrl("javascript:alert(1)"), DEFAULT_PROFILE_COVER_URL);
  assert.equal(resolveSafeCoverUrl("data:text/html,hi"), DEFAULT_PROFILE_COVER_URL);
  assert.equal(resolveSafeCoverUrl("//evil.com/x.png"), DEFAULT_PROFILE_COVER_URL);
  assert.equal(resolveSafeCoverUrl("/default-profile-cover.webp"), "/default-profile-cover.webp");
  assert.equal(resolveSafeCoverUrl("https://fbvffiotmlxypxmtlrsz.supabase.co/storage/v1/object/public/avatars/covers/u1/a.webp"), "https://fbvffiotmlxypxmtlrsz.supabase.co/storage/v1/object/public/avatars/covers/u1/a.webp");
});

test("extractOwnedCoverStoragePath isolates deletions strictly to owning user's covers/ prefix", () => {
  const uid = "11111111-1111-1111-1111-111111111111";
  const other = "22222222-2222-2222-2222-222222222222";
  assert.equal(
    extractOwnedCoverStoragePath(`https://fbvffiotmlxypxmtlrsz.supabase.co/storage/v1/object/public/avatars/covers/${uid}/123.webp`, uid),
    `covers/${uid}/123.webp`
  );
  assert.equal(
    extractOwnedCoverStoragePath(`https://fbvffiotmlxypxmtlrsz.supabase.co/storage/v1/object/public/avatars/covers/${other}/123.webp`, uid),
    null
  );
  assert.equal(extractOwnedCoverStoragePath(`covers/${uid}/../${other}/x.webp`, uid), null);
  assert.equal(extractOwnedCoverStoragePath("/default-profile-cover.webp", uid), null);
  assert.equal(extractOwnedCoverStoragePath("https://images.unsplash.com/photo.jpg", uid), null);
});

test("computeCoverCropGeometry clamps pan bounds to prevent blank edges", () => {
  const g = computeCoverCropGeometry(1500, 500, 600, 200, 1, 999, -999);
  assert.equal(g.drawWidth, 600);
  assert.equal(g.drawHeight, 200);
  assert.equal(g.clampedX, 0);
  assert.equal(g.clampedY, 0);

  const z = computeCoverCropGeometry(1500, 500, 600, 200, 2, 999, -999);
  assert.equal(z.maxOffsetX, 300);
  assert.equal(z.maxOffsetY, 100);
  assert.equal(z.clampedX, 300);
  assert.equal(z.clampedY, -100);
});

test("ProfileCover stays pure with zero quote/gradient overlays and server actions enforce ownership", () => {
  const cover = readRel("src/components/profile/ProfileCover.tsx");
  assert.ok(!cover.includes("bg-gradient-to-t"), "No bottom fade gradient overlay on banner");
  assert.ok(!cover.includes("Quote"), "No quote text overlay on banner");
  assert.ok(cover.includes("isOwner &&"), "Camera edit control must be owner-only");
  assert.ok(cover.includes("onError"), "Must fall back to default banner on broken custom cover");

  const actions = readRel("src/lib/actions/profileCoverActions.ts");
  assert.ok(actions.includes("auth.getUser()"), "Must authenticate via cookie-aware getUser()");
  assert.ok(actions.includes('.eq("id", user.id)'), "Must scope profile updates strictly to authenticated owner");
  assert.ok(actions.includes("detectCoverImageFormat"), "Must validate actual image magic bytes on server");
  assert.ok(actions.includes("extractOwnedCoverStoragePath"), "Must safely guard deleted storage objects");
});
