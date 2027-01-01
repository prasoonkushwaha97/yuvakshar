import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (p) => fs.readFileSync(path.resolve(p), "utf8");

test("SectionTitle provides unified editorial hierarchy and HI/EN localization", () => {
  const src = read("src/components/homepage/shared/SectionTitle.tsx");
  assert.match(src, /titleEn\?: string;/);
  assert.match(src, /useLanguage/);
  assert.match(src, /border-b border-stone-200 dark:border-\[#303238\]/);
  assert.match(src, /bg-\[#F97316\]/);
  assert.match(src, /सभी देखें/);
  assert.match(src, /View All/);
});

test("EditorialPicksCarousel enforces mobile margins, peek width, natural height, and keyboard nav", () => {
  const src = read("src/components/homepage/blocks/EditorialPicksCarousel.tsx");
  assert.match(src, /scroll-px-4/);
  assert.match(src, /max-\[359px\]:scroll-px-3/);
  assert.match(src, /w-\[84vw\]/);
  assert.match(src, /items-start sm:items-stretch/);
  assert.match(src, /mt-3 sm:mt-auto/);
  assert.match(src, /snap-x snap-mandatory/);
  assert.match(src, /ArrowRight/);
  assert.match(src, /ArrowLeft/);
  assert.match(src, /isSingle/);
  assert.doesNotMatch(src, /setInterval/);
  assert.match(src, /SectionTitle/);
});

test("Public homepage uses shared EditorialPicksCarousel, SectionTitle, and ArticleCardMedium", () => {
  const src = read("src/app/(public)/page.tsx");
  assert.match(src, /<EditorialPicksCarousel picks=\{picks\} \/>/);
  assert.match(src, /<SectionTitle/);
  assert.match(src, /<ArticleCardMedium key=\{art\.id\} article=\{art\} \/>/);
  assert.match(src, /overflow-x-clip/);
  assert.match(src, /getCachedEditorialPicks\(8\)/);
  assert.match(src, /lg:grid-cols-4/);
});

test("HomepagePublicationsSection and InfiniteArticleFeed reuse unified SectionTitle and rounded-2xl cards", () => {
  const pubs = read("src/components/homepage/blocks/HomepagePublicationsSection.tsx");
  assert.match(pubs, /<SectionTitle/);
  assert.match(pubs, /rounded-2xl/);

  const feed = read("src/components/homepage/blocks/InfiniteArticleFeed.tsx");
  assert.match(feed, /titleEn="More to Read"/);
  assert.match(feed, /gap-3\.5 sm:gap-4 lg:gap-5/);
});

test("ArticleCardMedium and MetaInfo enforce Devanagari-safe leading and localized date fallback", () => {
  const card = read("src/components/homepage/cards/ArticleCardMedium.tsx");
  assert.match(card, /leading-\[1\.48\]/);
  assert.match(card, /published_at \|\| article\.created_at \|\| article\.date/);
  assert.match(card, /mt-3 sm:mt-auto/);

  const meta = read("src/components/homepage/shared/MetaInfo.tsx");
  assert.match(meta, /useLanguage/);
  assert.match(meta, /formatDisplayDate\(date, locale === "en" \? "en" : "hi"\)/);
});
