import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

function extractKeys(sectionText) {
  const keys = [];
  for (const m of sectionText.matchAll(/"([a-zA-Z0-9_.]+)":\s*"/g)) {
    keys.push(m[1]);
  }
  return new Set(keys);
}

test("LanguageContext has exact 100% key parity between hi and en dictionaries", () => {
  const src = read("src/store/LanguageContext.tsx");
  const hiStart = src.indexOf("hi: {");
  const enStart = src.indexOf("en: {");
  const end = src.indexOf("const LanguageContext");
  assert.ok(hiStart > 0 && enStart > hiStart && end > enStart);

  const hiKeys = extractKeys(src.slice(hiStart, enStart));
  const enKeys = extractKeys(src.slice(enStart, end));

  const missingInEn = [...hiKeys].filter((k) => !enKeys.has(k));
  const missingInHi = [...enKeys].filter((k) => !hiKeys.has(k));

  assert.deepEqual(missingInEn, [], `Keys missing in en dictionary: ${missingInEn.join(", ")}`);
  assert.deepEqual(missingInHi, [], `Keys missing in hi dictionary: ${missingInHi.join(", ")}`);
  assert.ok(hiKeys.size >= 120, `Expected >=120 keys, found ${hiKeys.size}`);
});

test("AppHeader Write button, MobileBottomNav, Footer, and ProfileTabs use LanguageContext", () => {
  const header = read("src/components/layout/AppHeader.tsx");
  const footer = read("src/components/layout/Footer.tsx");
  const mobileNav = read("src/components/layout/MobileBottomNav.tsx");
  const profileTabs = read("src/components/profile/ProfileTabs.tsx");

  assert.match(header, /t\("header\.write"\)/);
  assert.doesNotMatch(header, /<span>✍️ लिखें<\/span>/);
  assert.match(header, /useAppearance\(\)/);
  assert.match(footer, /useLanguage\(\)/);
  assert.match(footer, /t\("footer\.copyright"\)/);
  assert.match(mobileNav, /t\("mobileNav\.aria"\)/);
  assert.match(profileTabs, /t\("profile\.tab\.drafts"\)/);
});

test("All 6 Settings pages use LanguageContext and contain zero redundant bilingual headers", () => {
  for (const rel of [
    "src/app/(public)/settings/layout.tsx",
    "src/app/(public)/settings/account/page.tsx",
    "src/app/(public)/settings/appearance/page.tsx",
    "src/app/(public)/settings/language/page.tsx",
    "src/app/(public)/settings/notifications/page.tsx",
    "src/app/(public)/settings/privacy/page.tsx",
    "src/app/(public)/settings/security/page.tsx",
  ]) {
    const src = read(rel);
    assert.match(src, /useLanguage\(\)/, `${rel} must use useLanguage()`);
    assert.doesNotMatch(src, /खाता सुरक्षा \(Account Security\)/, `${rel} has redundant bilingual header`);
    assert.doesNotMatch(src, /सक्रिय सत्र प्रबंधन \(Active Sessions\)/, `${rel} has redundant bilingual header`);
  }
});
