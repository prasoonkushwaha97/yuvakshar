import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CONTACT_CATEGORIES,
  OFFICIAL_CONTACT_EMAIL,
  formatContactReference,
  getCategoryFilterLabels,
  getContactCategoryById,
  resolveConsolidatedCategory,
  validateOptionalSafeUrl,
} from "../src/lib/contact/categories.ts";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("CONTACT_CATEGORIES defines exactly 6 official purposes and routes privacy to /settings/privacy", () => {
  assert.equal(CONTACT_CATEGORIES.length, 6);
  const labelsHi = CONTACT_CATEGORIES.map((c) => c.labelHi);
  assert.deepEqual(labelsHi, [
    "संपादकीय एवं प्रकाशन",
    "विज्ञापन एवं सहयोग",
    "तकनीकी सहायता",
    "शिकायत एवं सुधार",
    "गोपनीयता एवं डेटा अधिकार",
    "अन्य",
  ]);
  const privacy = CONTACT_CATEGORIES.find((c) => c.id === "privacy");
  assert.ok(privacy);
  assert.equal(privacy.redirectTo, "/settings/privacy");
  assert.equal(OFFICIAL_CONTACT_EMAIL, "yuvakshar.editor@gmail.com");
});

test("Legacy categories map cleanly into consolidated 6 groups without rewriting DB rows", () => {
  assert.equal(getContactCategoryById("editorial")?.id, "editorial_publishing");
  assert.equal(getContactCategoryById("news_tip")?.id, "editorial_publishing");
  assert.equal(getContactCategoryById("publication")?.id, "editorial_publishing");
  assert.equal(getContactCategoryById("advertising")?.id, "advertising_collaboration");
  assert.equal(getContactCategoryById("collaboration")?.id, "advertising_collaboration");

  assert.equal(resolveConsolidatedCategory("संपादकीय संवाद")?.id, "editorial_publishing");
  assert.equal(resolveConsolidatedCategory("विज्ञापन एवं प्रायोजन")?.id, "advertising_collaboration");

  const edLabels = getCategoryFilterLabels("editorial_publishing");
  assert.ok(edLabels.includes("संपादकीय एवं प्रकाशन"));
  assert.ok(edLabels.includes("संपादकीय संवाद"));
  assert.ok(edLabels.includes("समाचार एवं सुझाव"));
  assert.ok(edLabels.includes("प्रकाशन संबंधी प्रश्न"));

  const adLabels = getCategoryFilterLabels("advertising_collaboration");
  assert.ok(adLabels.includes("विज्ञापन एवं सहयोग"));
  assert.ok(adLabels.includes("विज्ञापन एवं प्रायोजन"));
  assert.ok(adLabels.includes("संस्थागत सहयोग"));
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

test("Public /contact removes logo watermark, fabricated claims, and redundant eyebrows", () => {
  const page = read("src/app/(public)/contact/page.tsx");
  assert.equal(page.includes("yuvakshar_logo_header_dark.webp"), false);
  assert.equal(page.includes("yuvakshar_logo_header.webp"), false);
  assert.equal(page.includes("24–48 घंटे"), false);
  assert.equal(page.includes("अंजलि कॉम्प्लेक्स"), false);
  assert.equal(page.includes("Sparkles"), false);
  assert.equal(page.includes("GlassCard"), false);
  assert.equal(page.includes("setSubmittingStep"), false);
  assert.equal(page.includes("Yuvakshar Desk"), false);
  assert.equal(page.includes('"युवाक्षर संवाद"'), false);

  assert.match(page, /\/images\/contact-dialogue-sketch\.webp/);
  assert.match(page, /role="radiogroup"/);
  assert.match(page, /OFFICIAL_CONTACT_EMAIL/);
  assert.match(page, /GuestPrivacyComplaintCard/);
});

test("Public /contact implements final 40:60 Editorial Bento layout with left-column FAQ Explorer", () => {
  const page = read("src/app/(public)/contact/page.tsx");
  assert.match(page, /minmax\(360px,40%\)/);
  assert.match(page, /lg:grid-rows-\[auto_auto_1fr\]/);
  assert.match(page, /lg:col-start-1 lg:row-start-3/);
  assert.match(page, /grid-cols-2 sm:grid-cols-3 gap-2\.5/);
  assert.match(page, /"आइए,"/);
  assert.match(page, /"संवाद करें।"/);
  assert.match(page, /अक्सर पूछे जाने वाले प्रश्न/);
  assert.match(page, /openFaqId/);
  assert.match(page, /handleFaqCategoryAction/);
  assert.match(page, /motion-reduce:transition-none/);
  assert.equal(page.includes("INSTITUTIONAL_LINKS"), false);
  assert.equal(page.includes("/editorial-policy"), false);
  assert.equal(page.includes("/advertising-policy"), false);
  assert.equal(page.includes("Policies and institutional links"), false);
  assert.match(page, /href="\/privacy-policy"/);
});

test("contactActions enforces honeypot, rate limiting, URL validation, legacy filter mapping, and admin-only notes", () => {
  const actions = read("src/lib/actions/contactActions.ts");
  assert.match(actions, /honeypot/);
  assert.match(actions, /checkPublicRateLimit/);
  assert.match(actions, /validateOptionalSafeUrl/);
  assert.match(actions, /getCategoryFilterLabels/);
  assert.match(actions, /\.in\("category", labels\)/);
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
