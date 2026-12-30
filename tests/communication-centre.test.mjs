import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CONTACT_CATEGORIES,
  OFFICIAL_CONTACT_EMAIL,
  formatContactReference,
  validateOptionalSafeUrl,
} from "../src/lib/contact/categories.ts";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("CONTACT_CATEGORIES defines all 9 official purposes and routes privacy to /settings/privacy", () => {
  assert.equal(CONTACT_CATEGORIES.length, 9);
  const privacy = CONTACT_CATEGORIES.find((c) => c.id === "privacy");
  assert.ok(privacy);
  assert.equal(privacy.redirectTo, "/settings/privacy");
  assert.equal(OFFICIAL_CONTACT_EMAIL, "yuvakshar.editor@gmail.com");
});

test("formatContactReference creates stable YK-YYYY-XXXXXXXX format from UUID", () => {
  const ref = formatContactReference("3fa85f64-5717-4562-b3fc-2c963f66afa6", "2026-12-30T00:00:00Z");
  assert.equal(ref, "YK-2026-3FA85F64");
});

test("validateOptionalSafeUrl allows empty or http/https and rejects dangerous protocols", () => {
  assert.equal(validateOptionalSafeUrl("").valid, true);
  assert.equal(validateOptionalSafeUrl("https://www.yuvakshar.tech/articles/test").valid, true);
  assert.equal(validateOptionalSafeUrl("javascript:alert(1)").valid, false);
  assert.equal(validateOptionalSafeUrl("data:text/html,hi").valid, false);
  assert.equal(validateOptionalSafeUrl("vbscript:msgbox(1)").valid, false);
});

test("Public /contact removes fabricated response times, fake delays, and office duplication", () => {
  const page = read("src/app/(public)/contact/page.tsx");
  assert.equal(page.includes("24–48 घंटे"), false);
  assert.equal(page.includes("अंजलि कॉम्प्लेक्स"), false);
  assert.equal(page.includes("Sparkles"), false);
  assert.equal(page.includes("GlassCard"), false);
  assert.equal(page.includes("setSubmittingStep"), false);
  assert.match(page, /role="radiogroup"/);
  assert.match(page, /OFFICIAL_CONTACT_EMAIL/);
  assert.match(page, /GuestPrivacyComplaintCard/);
});

test("contactActions enforces honeypot, rate limiting, URL validation, and admin-only internal notes", () => {
  const actions = read("src/lib/actions/contactActions.ts");
  assert.match(actions, /honeypot/);
  assert.match(actions, /checkPublicRateLimit/);
  assert.match(actions, /validateOptionalSafeUrl/);
  assert.match(actions, /export async function addContactInternalNote/);
  assert.match(actions, /hasAnyRole\(\["founder", "admin"\]\)/);
  assert.match(actions, /formatContactReference/);
});

test("Admin Communication Centre uses real stats, category filter, manual mailto, and internal notes", () => {
  const adminPage = read("src/app/admin/contact-messages/page.tsx");
  assert.match(adminPage, /संवाद केंद्र/);
  assert.match(adminPage, /Communication Centre/);
  assert.match(adminPage, /getContactStats/);
  assert.match(adminPage, /addContactInternalNote/);
  assert.match(adminPage, /mailto:/);
  assert.match(adminPage, /formatContactReference/);
});

test("Public /contact implements Signature Contact Experience, watermark, and Hybrid Editorial Answer Explorer", () => {
  const page = read("src/app/(public)/contact/page.tsx");
  const categories = read("src/lib/contact/categories.ts");
  // Asymmetrical 38%/62% desktop Bento grid with natural row sizing
  assert.match(page, /minmax\(320px,38%\)/);
  assert.match(page, /lg:grid-rows-\[auto_1fr\]/);
  // Charcoal signature card with official brand watermark (no redundant eyebrow)
  assert.match(page, /bg-\[#1A1A1D\]/);
  assert.match(page, /\/yuvakshar_logo_header_dark\.webp/);
  assert.equal(page.includes("Yuvakshar Desk"), false);
  assert.equal(page.includes('"युवाक्षर संवाद"'), false);
  assert.match(page, /"आइए,"/);
  assert.match(page, /"संवाद करें।"/);
  // Equal-width 3x3 desktop / 2-col mobile topic selector with keyboard arrow navigation
  assert.match(page, /grid-cols-2 sm:grid-cols-3 gap-2/);
  assert.match(page, /handleChipKeyDown/);
  // Friendly Hindi label refinement
  assert.match(categories, /संबंधित लेख का लिंक/);
  // Animated SVG checkmark draw reusing globals.css drawStroke keyframe
  assert.match(page, /drawStroke 320ms/);
  // Hybrid Editorial Answer Explorer (4 text-led topic cards + dynamic answer panel)
  assert.match(page, /आपके प्रश्न, हमारे उत्तर।/);
  assert.match(page, /role="tablist"/);
  assert.match(page, /role="tabpanel"/);
  assert.match(page, /handleAnswerKeyDown/);
  assert.match(page, /handleJumpToCategory/);
  assert.match(page, /लेखन एवं प्रकाशन/);
  assert.match(page, /सुधार एवं शिकायत/);
  assert.match(page, /विज्ञापन एवं सहयोग/);
  assert.match(page, /गोपनीयता एवं अधिकार/);
  // Motion reduction support
  assert.match(page, /motion-reduce:transition-none/);
});

