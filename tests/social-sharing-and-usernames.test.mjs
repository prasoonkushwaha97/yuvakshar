import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildSocialMetadata,
  cleanMetaText,
  DEFAULT_SOCIAL_IMAGE_URL,
  normalizeAbsoluteImageUrl,
} from "../src/lib/seo/socialMetadata.ts";
import {
  isUsernameReservedForUser,
  OFFICIAL_YUVAKSHAR_USER_ID,
  RESERVED_USERNAMES,
  validateUsername,
} from "../src/utils/username.ts";

const ROOT = path.resolve(import.meta.dirname, "..");

function readRel(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

test("Compact account panel uses floating popover on desktop, bottom sheet on mobile, and removes copyright footer", () => {
  const drawer = readRel("src/components/layout/AppDrawer.tsx");
  assert.ok(drawer.includes("sm:w-[304px] h-auto max-h-[82vh] sm:max-h-[calc(100vh-5.5rem)]"), "Profile panel must be content-sized with viewport max-height");
  assert.ok(drawer.includes("bottom-0") && drawer.includes("rounded-t-2xl"), "Mobile profile menu must be a bottom sheet");
  assert.ok(drawer.includes("sm:rounded-2xl"), "Desktop profile menu must be a rounded floating panel");
  assert.ok(!drawer.includes("© 2026 युवाक्षर"), "Copyright footer must be removed from account menu");
  assert.ok(drawer.includes("canAccessNewsroomCms"), "Newsroom CMS entry must remain staff-gated");
  assert.ok(drawer.includes("unreadCount"), "Unread notification badge must be preserved");
  assert.ok(drawer.includes("useReducedMotion"), "Reduced motion must be respected");
});

test("Official 1200x630 /og-default.png exists and replaces favicon in root layout metadata", () => {
  const ogPath = path.join(ROOT, "public/og-default.png");
  assert.ok(fs.existsSync(ogPath), "public/og-default.png must exist");
  const buf = fs.readFileSync(ogPath);
  // PNG magic bytes
  assert.equal(buf[0], 0x89);
  assert.equal(buf[1], 0x50);
  assert.equal(buf[2], 0x4e);
  assert.equal(buf[3], 0x47);
  // PNG IHDR width & height (big-endian uint32 at offsets 16 and 20)
  assert.equal(buf.readUInt32BE(16), 1200);
  assert.equal(buf.readUInt32BE(20), 630);

  const rootLayout = readRel("src/app/layout.tsx");
  assert.ok(rootLayout.includes("/og-default.png"), "Root layout must use /og-default.png");
  const ogSection = rootLayout.slice(rootLayout.indexOf("openGraph:"), rootLayout.indexOf("export default async function RootLayout"));
  assert.ok(!ogSection.includes("favicon-512x512.png"), "Root layout OG/Twitter must NOT use favicon");
});

test("socialMetadata normalizes URLs, blocks unsafe/private images, and builds full OG/Twitter/canonical tags", () => {
  assert.equal(normalizeAbsoluteImageUrl(null), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(normalizeAbsoluteImageUrl("javascript:alert(1)"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(normalizeAbsoluteImageUrl("data:image/png;base64,abc"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(
    normalizeAbsoluteImageUrl("https://fbvffiotmlxypxmtlrsz.supabase.co/storage/v1/object/sign/magazine-private/draft.png"),
    DEFAULT_SOCIAL_IMAGE_URL
  );
  assert.equal(
    normalizeAbsoluteImageUrl("https://fbvffiotmlxypxmtlrsz.supabase.co/storage/v1/object/authenticated/avatars/u.png"),
    DEFAULT_SOCIAL_IMAGE_URL
  );
  assert.equal(normalizeAbsoluteImageUrl("/default-profile-cover.webp"), "https://www.yuvakshar.tech/default-profile-cover.webp");
  assert.equal(cleanMetaText("**Bold** [Link](https://a.com) <script>x</script>", "fallback"), "Bold Link x");

  const meta = buildSocialMetadata({
    title: "Test Article",
    description: "Short **excerpt** here",
    canonicalPath: "/articles/test-slug",
    imageUrl: "https://fbvffiotmlxypxmtlrsz.supabase.co/storage/v1/object/public/articles/pic.webp",
    type: "article",
    authors: ["युवाक्षर लेखक"],
  });

  assert.equal(meta.alternates?.canonical, "https://www.yuvakshar.tech/articles/test-slug");
  assert.equal(meta.openGraph?.type, "article");
  assert.equal(meta.openGraph?.siteName, "युवाक्षर");
  assert.equal(meta.twitter?.card, "summary_large_image");
  assert.deepEqual(meta.twitter?.images, ["https://fbvffiotmlxypxmtlrsz.supabase.co/storage/v1/object/public/articles/pic.webp"]);
});

test("Public profile metadata never selects private email or phone fields", () => {
  const layout = readRel("src/app/(public)/u/[username]/layout.tsx");
  assert.ok(layout.includes("buildSocialMetadata"), "Profile layout must use buildSocialMetadata");
  const match = layout.match(/const selectCols = "([^"]+)"/);
  assert.ok(match, "selectCols must be defined");
  assert.ok(!match[1].includes("email"), "selectCols must never include email");
  assert.ok(!match[1].includes("phone"), "selectCols must never include phone");
  assert.ok(!layout.includes('.select("*")'), "Profile metadata must never select *");
});

test("Reserved usernames protect brand/admin/system/routes and allow @yuvakshar strictly for official UUID", () => {
  assert.equal(OFFICIAL_YUVAKSHAR_USER_ID, "2ffe02cb-b76e-4b4b-a1ba-65b5f3529c46");
  for (const name of [
    "yuvakshar",
    "admin",
    "administrator",
    "founder",
    "editor",
    "editorial",
    "newsroom",
    "support",
    "official",
    "system",
    "moderator",
    "magazine",
    "chaupal",
    "root",
    "security",
    "api",
    "login",
    "signup",
    "settings",
    "account",
    "profile",
    "notifications",
    "help",
    "contact",
  ]) {
    assert.ok(RESERVED_USERNAMES.includes(name), `Expected reserved username: ${name}`);
  }

  // Other users & unauthenticated callers are strictly blocked (including case & whitespace variations)
  assert.equal(validateUsername("yuvakshar").valid, false);
  assert.equal(validateUsername("YUVAKSHAR").valid, false);
  assert.equal(validateUsername("  YuVaKsHaR  ", "other-user-id").valid, false);
  assert.equal(isUsernameReservedForUser("yuvakshar", "other-user-id"), true);

  // Official Yuvakshar account UUID is authorized to retain @yuvakshar ONLY
  assert.equal(isUsernameReservedForUser("yuvakshar", OFFICIAL_YUVAKSHAR_USER_ID), false);
  assert.equal(validateUsername("yuvakshar", OFFICIAL_YUVAKSHAR_USER_ID).valid, true);
  assert.equal(validateUsername("admin", OFFICIAL_YUVAKSHAR_USER_ID).valid, false);

  // Server action uses actor-aware validation
  const settings = readRel("src/lib/actions/settingsActions.ts");
  assert.ok(settings.includes("validateUsername(rawUsername, user.id)"), "Server action must validate username with authenticated user.id");
});
