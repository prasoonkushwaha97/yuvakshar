import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("userPreferences normalizers enforce valid defaults and reject invalid values", async () => {
  const {
    DEFAULT_APPEARANCE,
    normalizeAppearance,
    normalizeLocale,
    normalizeTheme,
    normalizeFontSize,
    normalizeReadingWidth,
  } = await import("../src/lib/preferences/userPreferences.ts");

  assert.deepEqual(normalizeAppearance(null), DEFAULT_APPEARANCE);
  assert.deepEqual(normalizeAppearance({ theme: "invalid", fontSize: "huge", readingWidth: "ultra", reducedMotion: 1, highContrast: 0 }), {
    theme: "system",
    fontSize: "medium",
    readingWidth: "standard",
    reducedMotion: true,
    highContrast: false,
  });
  assert.equal(normalizeLocale("en"), "en");
  assert.equal(normalizeLocale("hi"), "hi");
  assert.equal(normalizeLocale("fr"), "hi");
  assert.equal(normalizeTheme("dark"), "dark");
  assert.equal(normalizeFontSize("large"), "large");
  assert.equal(normalizeReadingWidth("wide"), "wide");
});

test("LanguageContext persists locale, syncs document.lang, and removes hardcoded stub", () => {
  const src = read("src/store/LanguageContext.tsx");
  assert.doesNotMatch(src, /const savedLocale = "hi"/);
  assert.doesNotMatch(src, /एडमिन console/);
  assert.match(src, /readStoredLocale\(\)/);
  assert.match(src, /applyLocaleToDocument/);
  assert.match(src, /"settings\.nav\.account":\s*"खाता"/);
  assert.match(src, /"settings\.nav\.account":\s*"Account"/);
  assert.match(src, /"settings\.nav\.appearance":\s*"स्वरूप"/);
  assert.match(src, /"settings\.nav\.appearance":\s*"Appearance"/);
});

test("Settings layout, appearance, and language pages have no redundant bilingual labels", () => {
  const layout = read("src/app/(public)/settings/layout.tsx");
  const appearance = read("src/app/(public)/settings/appearance/page.tsx");
  const language = read("src/app/(public)/settings/language/page.tsx");

  for (const text of [layout, appearance, language]) {
    assert.doesNotMatch(text, /खाता \(Account\)/);
    assert.doesNotMatch(text, /स्वरूप \(Appearance\)/);
    assert.doesNotMatch(text, /सूचनाएं \(Notifications\)/);
    assert.doesNotMatch(text, /भाषा \(Language\)/);
    assert.doesNotMatch(text, /सुरक्षा \(Security\)/);
    assert.match(text, /useLanguage\(\)/);
  }
});

test("AppearanceProvider is mounted in root layout with anti-flash script and synced ThemeSwitcher", () => {
  const rootLayout = read("src/app/layout.tsx");
  const switcher = read("src/components/shared/ThemeSwitcher.tsx");
  const css = read("src/app/globals.css");
  const article = read("src/components/articles/ArticleContent.tsx");

  assert.match(rootLayout, /<AppearanceProvider>/);
  assert.match(rootLayout, /data-font-size/);
  assert.match(rootLayout, /data-reading-width/);
  assert.match(rootLayout, /data-reduced-motion/);
  assert.match(rootLayout, /data-high-contrast/);
  assert.match(switcher, /useAppearance\(\)/);
  assert.match(switcher, /useLanguage\(\)/);
  assert.match(css, /\.article-reading-surface/);
  assert.match(css, /data-reduced-motion="true"/);
  assert.match(css, /data-high-contrast="true"/);
  assert.match(article, /article-reading-surface/);
});
