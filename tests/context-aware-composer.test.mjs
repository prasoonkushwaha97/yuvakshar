import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resolveChaupalTopicFromCategory } from "../src/lib/chaupal/types.ts";

const FORBIDDEN_STRINGS = [
  "सार्वजनिक · मुख्य चौपाल",
  "मूल लेख पढ़ें",
  "अपने विचार जोड़ना वैकल्पिक है।",
  "संदर्भित मूल सामग्री (रीपोस्ट)",
  "प्रस्तुति का प्रकार चुनें",
  "विषय चुनें",
  "शीर्षक लिखें",
  "मुख्य चौपाल (सार्वजनिक फ़ीड)",
  "पूर्वावलोकन",
];

test("ChaupalQuickComposer contains exact required strings, zero forbidden strings, and zero TipTap dependencies", () => {
  const src = fs.readFileSync(path.resolve("src/components/chaupal/v2/ChaupalQuickComposer.tsx"), "utf8");

  // Required repost & discussion strings
  assert.match(src, /चौपाल पर साझा करें/);
  assert.match(src, /अपने विचार लिखें\.\.\./);
  assert.match(src, /रीपोस्ट करें/);
  assert.match(src, /चौपाल पर चर्चा करें/);
  assert.match(src, /इस लेख पर अपने विचार लिखें\.\.\./);
  assert.match(src, /चर्चा प्रकाशित करें/);

  // Zero forbidden strings
  for (const forbidden of FORBIDDEN_STRINGS) {
    assert.equal(src.includes(forbidden), false, `ChaupalQuickComposer must not contain "${forbidden}"`);
  }

  // Zero heavy editor dependencies
  assert.doesNotMatch(src, /@tiptap/);
  assert.doesNotMatch(src, /StarterKit/);
  assert.doesNotMatch(src, /Table2/);

  // Draft preservation, duplicate-submit guard, opaque modal + mobile bottom sheet
  assert.match(src, /sessionStorage/);
  assert.match(src, /submitLockRef/);
  assert.match(src, /rounded-t-2xl/);
  assert.match(src, /safe-area-inset-bottom/);
  assert.match(src, /bg-white dark:bg-\[#1C1E22\]/);
});

test("ChaupalMinimalSourceCard is fully clickable, saves draft before navigate, and hides redundant metadata", () => {
  const src = fs.readFileSync(path.resolve("src/components/chaupal/v2/ChaupalMinimalSourceCard.tsx"), "utf8");

  assert.match(src, /<Link[\s\S]*href=\{source\.canonicalUrl\}/);
  assert.match(src, /onBeforeNavigate\?\.\(\)/);
  assert.match(src, /source\.categoryName/);
  assert.match(src, /source\.title/);
  assert.match(src, /source\.coverImage/);

  // Must not render author name, excerpt, publication date, or raw URL
  assert.doesNotMatch(src, /source\.authorName/);
  assert.doesNotMatch(src, /source\.excerpt/);
  assert.doesNotMatch(src, /source\.publishedAt/);
  assert.doesNotMatch(src, /ExternalLink/);

  for (const forbidden of FORBIDDEN_STRINGS) {
    assert.equal(src.includes(forbidden), false, `ChaupalMinimalSourceCard must not contain "${forbidden}"`);
  }
});

test("Server actions enforce repost/discussion rules, category inheritance, and chaupal_post resolution", () => {
  const feedSrc = fs.readFileSync(path.resolve("src/lib/actions/chaupalFeedActions.ts"), "utf8");
  assert.match(feedSrc, /composerMode\?:\s*"repost"\s*\|\s*"discussion"/);
  assert.match(feedSrc, /resolveChaupalTopicFromCategory/);
  assert.match(feedSrc, /return existing\.post;/);

  const sourceSrc = fs.readFileSync(path.resolve("src/lib/actions/editorialSourceActions.ts"), "utf8");
  assert.match(sourceSrc, /sourceType === "chaupal_post"/);
  assert.match(sourceSrc, /is_draft \|\| data\.is_hidden \|\| data\.group_id/);
});

test("resolveChaupalTopicFromCategory maps Hindi and English categories deterministically", () => {
  assert.equal(resolveChaupalTopicFromCategory("राजनीति और शासन"), "politics-governance");
  assert.equal(resolveChaupalTopicFromCategory("Technology"), "science-technology");
  assert.equal(resolveChaupalTopicFromCategory("साहित्य"), "literature-culture");
  assert.equal(resolveChaupalTopicFromCategory("Economy"), "economy");
  assert.equal(resolveChaupalTopicFromCategory(""), null);
  assert.equal(resolveChaupalTopicFromCategory(null), null);
});

test("Routes, article bar, post card, and independent composer are wired correctly", () => {
  const composePage = fs.readFileSync(path.resolve("src/app/(public)/community/compose/page.tsx"), "utf8");
  assert.match(composePage, /ChaupalQuickComposer/);
  assert.match(composePage, /ChaupalComposer/);
  assert.match(composePage, /chaupal_post/);

  const relatedBar = fs.readFileSync(path.resolve("src/components/chaupal/v2/RelatedChaupalDiscussions.tsx"), "utf8");
  assert.match(relatedBar, /dynamic\(\(\) => import\("\.\/ChaupalQuickComposer"\)/);
  assert.match(relatedBar, /\/login\?redirect_to=/);
  assert.match(relatedBar, /openContextualComposer\("repost"\)/);
  assert.match(relatedBar, /openContextualComposer\("discussion"\)/);

  const postCard = fs.readFileSync(path.resolve("src/components/chaupal/v2/ChaupalPostCard.tsx"), "utf8");
  assert.match(postCard, /Repeat2/);
  assert.match(postCard, /sourceType:\s*"chaupal_post"/);

  // Full independent composer remains preserved
  const fullComposer = fs.readFileSync(path.resolve("src/components/chaupal/v2/ChaupalComposer.tsx"), "utf8");
  assert.match(fullComposer, /@tiptap\/react/);
});
