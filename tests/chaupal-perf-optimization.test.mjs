import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("ArticleActions removes duplicate Chaupal discussion button", () => {
  const src = fs.readFileSync(path.resolve("src/components/articles/ArticleActions.tsx"), "utf8");
  assert.doesNotMatch(src, /Repeat2/, "Unused Repeat2 icon import should be removed");
  assert.doesNotMatch(src, /handleRepostToChaupal/, "Duplicate Chaupal repost handler should be removed");
  assert.doesNotMatch(src, /चौपाल पर चर्चा करें/, "Single Chaupal CTA should live solely in RelatedChaupalDiscussions");
});

test("ChaupalPostCard is wrapped in React.memo with default export", () => {
  const src = fs.readFileSync(path.resolve("src/components/chaupal/v2/ChaupalPostCard.tsx"), "utf8");
  assert.match(src, /const ChaupalPostCard = React\.memo\(function ChaupalPostCard/);
  assert.match(src, /export default ChaupalPostCard;/);
});

test("chaupalFeedActions caches rooms, batches enrichment via Promise.all, and supports cursor pagination", () => {
  const src = fs.readFileSync(path.resolve("src/lib/actions/chaupalFeedActions.ts"), "utf8");
  assert.match(src, /ROOMS_CACHE_TTL_MS/, "Should define TTL cache for chaupal_rooms metadata");
  assert.match(src, /_cachedRooms/, "Should memoize rooms metadata in memory");
  assert.match(src, /Promise\.all/, "Should batch feed enrichment queries without N+1 round trips");
  assert.match(src, /lt\("created_at",\s*opts\.cursor\)/, "Should support cursor-based pagination");
});

test("CmsContext permanently disables writes to obsolete public.comments table", () => {
  const src = fs.readFileSync(path.resolve("src/store/CmsContext.tsx"), "utf8");
  assert.doesNotMatch(
    src,
    /\.from\("comments"\)\.(insert|update|delete)\(/,
    "CmsContext must not perform insert/update/delete on public.comments"
  );
  assert.match(
    src,
    /Standalone article comments are disabled\. Please discuss on Chaupal\./,
    "addComment must fail closed with clear message directing users to Chaupal"
  );
});
