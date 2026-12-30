import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("/current-affairs uses compact editorial architecture without visible heading, legacy GlassCard, gold theme, or fake bookmarks", () => {
  const page = read("src/app/(public)/current-affairs/page.tsx");
  const layout = read("src/app/(public)/current-affairs/layout.tsx");

  // Removed legacy artifacts
  assert.equal(page.includes("GlassCard"), false);
  assert.equal(page.includes("yuvakshar-gold"), false);
  assert.equal(page.includes("const saved = null"), false);
  assert.equal(page.includes("ArrowRight"), false);
  assert.equal(page.includes("No analytical papers found"), false);

  // Accessible sr-only heading (no visible redundant heading)
  assert.match(page, /<h1 className="sr-only">/);
  assert.equal(page.includes("<header>"), false);
  assert.match(page, /समसामयिकी/);
  assert.match(page, /Current Affairs/);

  // Centralized category localization & locale-aware dates
  assert.match(page, /getCategoryLabel/);
  assert.match(page, /formatDisplayDate\(article\.date, locale\)/);

  // Required editorial structure & functionality
  assert.match(page, /toggleBookmark/);
  assert.match(page, /openAuthModal/);
  assert.match(page, /FeaturedEditorialCard/);
  assert.match(page, /EditorialArticleCard/);
  assert.match(page, /grid-cols-1 md:grid-cols-2 lg:grid-cols-3/);
  assert.match(page, /aspect-\[16\/9\]/);
  assert.match(page, /UserIdentity/);
  assert.match(page, /motion-reduce:transition-none/);
  assert.match(page, /और लेख लोड करें/);
  assert.match(page, /String\(art\.status\)\.toLowerCase\(\) !== "published"/);

  // SEO canonical metadata via centralized engine
  assert.match(layout, /buildSocialMetadata/);
  assert.match(layout, /canonicalPath: "\/current-affairs"/);
});

test("centralized category localization covers all required Hindi/English mappings and delegates through LanguageContext", () => {
  const catModule = read("src/lib/i18n/categories.ts");
  const langCtx = read("src/store/LanguageContext.tsx");
  const badge = read("src/components/homepage/shared/CategoryBadge.tsx");
  const dateUtil = read("src/utils/date.ts");

  const requiredPairs = [
    ["सभी", "All"],
    ["समाचार", "News"],
    ["राजनीति", "Politics"],
    ["पर्यावरण", "Environment"],
    ["विज्ञान", "Science"],
    ["तकनीक", "Technology"],
    ["इतिहास", "History"],
    ["साहित्य", "Literature"],
    ["संस्कृति", "Culture"],
    ["शिक्षा", "Education"],
    ["विशेष लेख", "Featured Articles"],
  ];

  for (const [hi, en] of requiredPairs) {
    assert.ok(catModule.includes(`hi: "${hi}"`), `Missing Hindi category label: ${hi}`);
    assert.ok(catModule.includes(`en: "${en}"`), `Missing English category label: ${en}`);
  }

  assert.match(langCtx, /CATEGORY_TRANSLATIONS_HI/);
  assert.match(langCtx, /CATEGORY_TRANSLATIONS_EN/);
  assert.match(langCtx, /getCategoryLabel/);

  // CategoryBadge must delegate to LanguageContext without duplicate inline map
  assert.match(badge, /getCategoryLabel/);
  assert.equal(badge.includes("categoryTranslations"), false);

  // formatDisplayDate supports locale switching
  assert.match(dateUtil, /locale: "hi" \| "en" = "hi"/);
  assert.match(dateUtil, /en-IN/);
  assert.match(dateUtil, /hi-IN/);
});
