import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  CHAUPAL_POST_TYPES,
  CHAUPAL_TOPICS,
} from "../src/lib/chaupal/types.ts";
import {
  DELETED_COMMENT_PLACEHOLDER,
  buildCommentTree,
  computeActiveDiscussionScore,
  decodeChaupalContent,
  encodeChaupalContent,
  extractHashtags,
  extractMentions,
  isPollClosed,
  normalizePostType,
  parsePollData,
  sanitizeChaupalHtml,
  stripHtmlToText,
  toSafeVideoEmbedUrl,
} from "../src/lib/chaupal/codec.ts";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_EVENT_REGISTRY,
  mapToLegacyCategory,
  mapToLegacyPriority,
  mapToPost046Category,
  normalizeUnifiedCategory,
  sanitizeNotificationPreferences,
  shouldDeliverNotification,
} from "../src/lib/notifications/registry.ts";

test("D-03: exactly seven approved Chaupal content types exist", () => {
  assert.equal(CHAUPAL_POST_TYPES.length, 7);
  const ids = CHAUPAL_POST_TYPES.map((t) => t.id);
  assert.deepEqual(ids, [
    "discussion",
    "question",
    "poll",
    "analysis",
    "resource",
    "experience",
    "debate",
  ]);
  assert.equal(normalizePostType("invalid-type"), "discussion");
  assert.equal(normalizePostType("DEBATE"), "debate");
});

test("D-07: twelve canonical initial discussion topics are defined", () => {
  assert.equal(CHAUPAL_TOPICS.length, 12);
  assert.ok(CHAUPAL_TOPICS.every((t) => t.key && t.labelHi && t.descriptionHi && t.rulesHi));
});

test("Chaupal v2 codec round-trips Hindi content, references, attachments, editorial repost, and edit history", () => {
  const html = `<h2>संवैधानिक विमर्श</h2><p>यह एक <strong>महत्वपूर्ण</strong> चर्चा है। #संविधान @prasoon</p>`;
  const encoded = encodeChaupalContent(html, {
    postType: "analysis",
    title: "लोकतंत्र और डिजिटल मीडिया",
    topic: "constitution-law",
    hashtags: ["संविधान", "मीडिया"],
    references: [{ title: "भारत का संविधान", url: "https://example.org/const" }],
    attachments: [{ name: "report.pdf", url: "https://example.org/report.pdf", mimeType: "application/pdf", kind: "document" }],
    editorialSource: { sourceType: "article", sourceId: "11111111-1111-4111-8111-111111111111", sourceSlug: "test-article" },
    revisions: [{ editedAt: "2026-12-25T10:00:00Z", editorId: "u1", previousContentSnippet: "पुराना मसौदा" }],
  });

  const decoded = decodeChaupalContent(encoded);
  assert.ok(decoded.envelope);
  assert.equal(decoded.envelope.postType, "analysis");
  assert.equal(decoded.envelope.title, "लोकतंत्र और डिजिटल मीडिया");
  assert.equal(decoded.envelope.topic, "constitution-law");
  assert.equal(decoded.envelope.references?.[0]?.url, "https://example.org/const");
  assert.equal(decoded.envelope.editorialSource?.sourceType, "article");
  assert.equal(decoded.envelope.revisions?.length, 1);
  assert.ok(decoded.body.includes("संवैधानिक विमर्श"));
  assert.ok(stripHtmlToText(encoded).includes("लोकतंत्र") === false); // strips envelope cleanly
  assert.ok(stripHtmlToText(encoded).includes("संवैधानिक विमर्श"));
});

test("XSS sanitization strips scripts, event handlers, iframes, and javascript URLs", () => {
  const dirty = `<p onclick="alert(1)">Hello</p><script>alert(2)</script><a href="javascript:alert(3)">bad</a><a href="https://yuvakshar.tech">good</a><iframe src="https://evil.com"></iframe><img src="x" onerror="alert(4)">`;
  const clean = sanitizeChaupalHtml(dirty);
  assert.equal(clean.includes("<script"), false);
  assert.equal(clean.includes("onclick="), false);
  assert.equal(clean.includes("onerror="), false);
  assert.equal(clean.includes("javascript:"), false);
  assert.equal(clean.includes("<iframe"), false);
  assert.ok(clean.includes('href="https://yuvakshar.tech/"'));
});

test("toSafeVideoEmbedUrl allows only HTTPS YouTube/Vimeo embeds", () => {
  assert.equal(
    toSafeVideoEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
  );
  assert.equal(
    toSafeVideoEmbedUrl("https://youtu.be/dQw4w9WgXcQ"),
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
  );
  assert.equal(
    toSafeVideoEmbedUrl("https://vimeo.com/12345678"),
    "https://player.vimeo.com/video/12345678"
  );
  assert.equal(toSafeVideoEmbedUrl("https://evil.example.com/embed/123"), null);
  assert.equal(toSafeVideoEmbedUrl("javascript:alert(1)"), null);
});

test("Unicode Devanagari hashtag and @mention extraction works cleanly", () => {
  assert.deepEqual(extractHashtags("विषय #साहित्य #लोकतंत्र #साहित्य #India2026"), [
    "साहित्य",
    "लोकतंत्र",
    "india2026",
  ]);
  assert.deepEqual(extractMentions("धन्यवाद @Prasoon और @editor_1 (@prasoon)"), [
    "prasoon",
    "editor_1",
  ]);
});

test("D-09 active discussion score prioritizes pinned and active threads without likes/followers", () => {
  const now = Date.parse("2026-12-25T12:00:00Z");
  const oldQuiet = computeActiveDiscussionScore({
    createdAt: "2026-12-10T12:00:00Z",
    lastActivityAt: "2026-12-10T12:00:00Z",
    commentsCount: 0,
    nowMs: now,
  });
  const freshPost = computeActiveDiscussionScore({
    createdAt: "2026-12-25T11:30:00Z",
    lastActivityAt: "2026-12-25T11:30:00Z",
    commentsCount: 0,
    nowMs: now,
  });
  const activeDebate = computeActiveDiscussionScore({
    createdAt: "2026-12-20T12:00:00Z",
    lastActivityAt: "2026-12-25T11:50:00Z",
    commentsCount: 10,
    uniqueCommentersCount: 8,
    nowMs: now,
  });
  const pinnedPost = computeActiveDiscussionScore({
    createdAt: "2026-12-01T12:00:00Z",
    commentsCount: 0,
    isPinned: true,
    nowMs: now,
  });

  assert.ok(freshPost > oldQuiet, "New post should outrank old quiet post");
  assert.ok(activeDebate > freshPost, "Active unique dialogue should rank above quiet post");
  assert.ok(pinnedPost > activeDebate, "Pinned post stays on top");
});

test("D-06 comment tree preserves valid child replies on deleted parent and blocks cycles", () => {
  const tree = buildCommentTree([
    { id: "c1", post_id: "p1", parent_id: null, content: DELETED_COMMENT_PLACEHOLDER, created_at: "2026-12-25T10:00:00Z" },
    { id: "c2", post_id: "p1", parent_id: "c1", content: "Valid reply", created_at: "2026-12-25T10:05:00Z" },
    { id: "c3", post_id: "p1", parent_id: "c4", content: "Cycle A", created_at: "2026-12-25T10:10:00Z" },
    { id: "c4", post_id: "p1", parent_id: "c3", content: "Cycle B", created_at: "2026-12-25T10:11:00Z" },
  ]);

  assert.equal(tree[0].id, "c1");
  assert.equal(tree[0].isDeleted, true);
  assert.equal(tree[0].replies.length, 1);
  assert.equal(tree[0].replies[0].content, "Valid reply");
  assert.ok(tree.length >= 2);
});

test("Poll parser validates options and enforces closing state", () => {
  const poll = parsePollData(
    "आपकी प्राथमिकता क्या है?",
    [{ id: "opt-1", text: "शिक्षा", votes: 4 }, { id: "opt-2", text: "स्वास्थ्य", votes: 6 }],
    { durationHours: 24, closesAt: "2026-12-20T00:00:00Z", resultVisibility: "after_vote_or_close" }
  );
  assert.ok(poll);
  assert.equal(poll.totalVotes, 10);
  assert.equal(isPollClosed(poll, Date.parse("2026-12-25T12:00:00Z")), true);
  assert.equal(isPollClosed(poll, Date.parse("2026-12-19T00:00:00Z")), false);
  assert.equal(parsePollData("Single option", ["Only one"]), null);
});

test("D-13 & EXT-01: all 9 Chaupal notification events exist and preferences are enforced", () => {
  const required9 = [
    "chaupal.comment",
    "chaupal.reply",
    "chaupal.mention",
    "chaupal.poll_final",
    "chaupal.room_proposal_status",
    "chaupal.moderation_status",
    "chaupal.announcement",
    "chaupal.active_discussion",
    "chaupal.bookmark_activity",
  ];
  for (const key of required9) {
    assert.ok(key in NOTIFICATION_EVENT_REGISTRY, `Missing required event: ${key}`);
  }

  // Conservative default: high-volume newsUpdates starts disabled
  assert.equal(DEFAULT_NOTIFICATION_PREFERENCES.newsUpdates, false);
  assert.equal(shouldDeliverNotification("news.important", DEFAULT_NOTIFICATION_PREFERENCES), false);

  // Essential security & moderation notices cannot be muted even when inApp is false
  const mutedAll = sanitizeNotificationPreferences({ inApp: false, chaupalActivity: false, mentions: false });
  assert.equal(shouldDeliverNotification("chaupal.comment", mutedAll), false);
  assert.equal(shouldDeliverNotification("chaupal.mention", mutedAll), false);
  assert.equal(shouldDeliverNotification("security.account_restricted", mutedAll), true);
  assert.equal(shouldDeliverNotification("chaupal.moderation_status", mutedAll), true);
  assert.equal(shouldDeliverNotification("chaupal.room_proposal_status", mutedAll), true);
});

test("Notification schema mappers match legacy pre-046 and post-046 CHECK constraints", () => {
  assert.equal(mapToLegacyCategory("chaupal"), "Community");
  assert.equal(mapToLegacyCategory("news"), "Editorial");
  assert.equal(mapToLegacyCategory("security"), "Security");
  assert.equal(mapToLegacyCategory("support"), "System");
  assert.equal(mapToLegacyPriority("critical"), "Urgent");
  assert.equal(mapToLegacyPriority("medium"), "Normal");
  assert.equal(mapToLegacyPriority("low"), "Low");
  assert.equal(mapToPost046Category("chaupal"), "community");
  assert.equal(mapToPost046Category("support"), "contact");
  assert.equal(normalizeUnifiedCategory("Community", "chaupal.comment"), "chaupal");
});

test("Static Chaupal checks: no browser supabaseClient in server actions and no legacy communityService in thread page", () => {
  const feedActions = fs.readFileSync(path.join(process.cwd(), "src/lib/actions/chaupalFeedActions.ts"), "utf8");
  assert.equal(feedActions.includes("@/lib/supabaseClient"), false);
  assert.ok(feedActions.includes("@/utils/supabase/server"));

  const threadPage = fs.readFileSync(path.join(process.cwd(), "src/app/(public)/community/discussion/thread/[id]/page.tsx"), "utf8");
  assert.equal(threadPage.includes("communityService"), false);
  assert.equal(threadPage.includes("toggleLikeComment"), false);
  assert.equal(threadPage.includes("creditReputationPoints"), false);
});
