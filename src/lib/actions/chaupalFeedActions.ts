"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid, safeUrl } from "@/lib/security/safe";
import { checkPublicRateLimit } from "@/lib/security/rateLimit";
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
  sanitizeAttachments,
  sanitizeChaupalHtml,
  sanitizeReferences,
  sortPostsByActiveDiscussion,
  stripHtmlToText,
  toSafeVideoEmbedUrl,
} from "@/lib/chaupal/codec";
import {
  CHAUPAL_TOPICS,
  resolveChaupalTopicFromCategory,
  type ChaupalAnalysisFields,
  type ChaupalAttachment,
  type ChaupalCommentNode,
  type ChaupalDebateFields,
  type ChaupalEditRevision,
  type ChaupalExperienceFields,
  type ChaupalPostEnvelope,
  type ChaupalPostItem,
  type ChaupalPostType,
  type ChaupalReference,
  type ChaupalResourceFields,
  type ChaupalRoomItem,
  type EditorialSourceType,
} from "@/lib/chaupal/types";
import { batchResolveEditorialSources, resolveEditorialSource } from "./editorialSourceActions";
import { emitNotificationEvent, emitRoleNotification } from "@/lib/server/notificationEmitter";
import { getRoomPhotoCover } from "@/lib/chaupal/roomVisuals";

/** Schema capability cache so code works cleanly on BOTH pre-052 production and post-052 staging. */
let cachedHas052Posts: boolean | null = null;
let cachedHas052PollVotes: boolean | null = null;

async function has052PostColumns(): Promise<boolean> {
  if (cachedHas052Posts !== null) return cachedHas052Posts;
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("chaupal_posts").select("id, post_type, room_id").limit(1);
    cachedHas052Posts = !error;
  } catch {
    cachedHas052Posts = false;
  }
  return cachedHas052Posts;
}

async function has052PollVotesTable(): Promise<boolean> {
  if (cachedHas052PollVotes !== null) return cachedHas052PollVotes;
  try {
    const { error } = await supabaseAdmin.from("chaupal_poll_votes").select("id").limit(1);
    cachedHas052PollVotes = !error;
  } catch {
    cachedHas052PollVotes = false;
  }
  return cachedHas052PollVotes;
}

/** Verify authenticated active member (blocks suspended/banned/deleted accounts). */
async function requireActiveMember() {
  const supabase = await createClient();
  const { data: authData, error: authErr } = await supabase.auth.getUser().catch(() => ({
    data: { user: null },
    error: { message: "Auth error" },
  }));
  const userId = authData?.user?.id;
  if (authErr || !userId) {
    throw new Error("कृपया पहले लॉगिन करें।");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, name, username, status, role, avatar_url, verified")
    .eq("id", userId)
    .maybeSingle();

  const status = String(profile?.status || "active").trim().toLowerCase();
  if (status === "suspended" || status === "banned" || status === "deleted") {
    throw new Error("आपका खाता वर्तमान में प्रतिबंधित है। सहायता हेतु प्रशासन से संपर्क करें।");
  }

  return { supabase, userId, profile };
}

/** Normalize raw DB row into a rich ChaupalPostItem (zero likes/followers/popularity). */
function hydrateRawPost(
  row: Record<string, unknown>,
  commentMeta: { count: number; uniqueUsers: number; lastAt: string | null },
  isSaved: boolean,
  userVotedOptionId: string | null,
  roomTitleMap: Map<string, string>
): ChaupalPostItem {
  const decoded = decodeChaupalContent(String(row.content || ""));
  const env = decoded.envelope;
  const authorRaw = Array.isArray(row.author) ? row.author[0] : (row.author as Record<string, unknown> | null);

  const postType = normalizePostType(row.post_type ?? env?.postType);
  const title = (typeof row.title === "string" && row.title.trim()) || env?.title || null;
  const topic = (typeof row.topic === "string" && row.topic.trim()) || env?.topic || null;
  const roomId = (typeof row.room_id === "string" && row.room_id) || env?.roomId || null;

  const hashtags = Array.isArray(row.hashtags) && row.hashtags.length > 0
    ? (row.hashtags as string[])
    : env?.hashtags && env.hashtags.length > 0
      ? env.hashtags
      : extractHashtags(`${title || ""} ${stripHtmlToText(decoded.body, 2000)}`);

  const references =
    Array.isArray(row.references_json) && row.references_json.length > 0
      ? sanitizeReferences(row.references_json)
      : env?.references || [];

  const attachments =
    Array.isArray(row.attachments_json) && row.attachments_json.length > 0
      ? sanitizeAttachments(row.attachments_json)
      : env?.attachments || [];

  const videoUrls = (env?.videoUrls || [])
    .map((u) => toSafeVideoEmbedUrl(u))
    .filter((u): u is string => Boolean(u));

  const sourceRef =
    row.source_type && row.source_id
      ? {
          sourceType: row.source_type as EditorialSourceType,
          sourceId: String(row.source_id),
          sourceSlug: typeof row.source_slug === "string" ? row.source_slug : null,
        }
      : env?.editorialSource || null;

  const poll = parsePollData(
    typeof row.poll_question === "string" ? row.poll_question : null,
    row.poll_options,
    env?.pollMeta || (row.poll_closes_at ? { durationHours: 72, closesAt: String(row.poll_closes_at), closedAt: row.poll_closed_at ? String(row.poll_closed_at) : null, resultVisibility: "after_vote_or_close" } : null),
    userVotedOptionId
  );

  const createdAt = String(row.created_at || new Date().toISOString());
  const updatedAt = String(row.updated_at || createdAt);
  const lastActivityAt = String(commentMeta.lastAt || row.last_activity_at || createdAt);
  const isPinned = Boolean(row.is_pinned);

  const activeScore = computeActiveDiscussionScore({
    createdAt,
    lastActivityAt,
    commentsCount: commentMeta.count,
    uniqueCommentersCount: commentMeta.uniqueUsers,
    isPinned,
  });

  return {
    id: String(row.id),
    postType,
    title,
    body: sanitizeChaupalHtml(decoded.body),
    rawContent: String(row.content || ""),
    topic,
    roomId,
    roomTitle: roomId ? roomTitleMap.get(roomId) || null : null,
    hashtags,
    references,
    attachments,
    videoUrls,
    mediaUrl: typeof row.media_url === "string" ? safeUrl(row.media_url, "") || null : null,
    editorialSource: sourceRef ? { ...sourceRef, status: "available" } : null,
    analysis: env?.analysis || null,
    debate: env?.debate || null,
    experience: env?.experience || null,
    resource: env?.resource || null,
    poll,
    revisions: env?.revisions || [],
    author: authorRaw
      ? {
          id: String(authorRaw.id),
          name: String(authorRaw.name || "सदस्य"),
          username: typeof authorRaw.username === "string" ? authorRaw.username : null,
          avatar_url: typeof authorRaw.avatar_url === "string" ? authorRaw.avatar_url : null,
          verified: Boolean(authorRaw.verified),
          role: typeof authorRaw.role === "string" ? authorRaw.role : null,
        }
      : null,
    commentsCount: commentMeta.count,
    uniqueCommentersCount: commentMeta.uniqueUsers,
    isSaved,
    isPinned,
    isLocked: Boolean(row.is_locked),
    isDraft: Boolean(row.is_draft),
    isHidden: Boolean(row.is_hidden),
    createdAt,
    updatedAt,
    editedAt: env?.editedAt || (Date.parse(updatedAt) - Date.parse(createdAt) > 5000 ? updatedAt : null),
    lastActivityAt,
    activeScore,
  };
}

/** Hydrate a batch of raw posts with comments metadata, bookmarks, user votes, rooms, and editorial source cards. */
let _cachedRooms: { at: number; data: Array<{ id: string; title: string }> } | null = null;
const ROOMS_CACHE_TTL_MS = 60_000;

async function enrichPostsBatch(
  rows: Record<string, unknown>[],
  userId: string | null
): Promise<ChaupalPostItem[]> {
  if (!rows || rows.length === 0) return [];
  const supabase = await createClient();
  const postIds = rows.map((r) => String(r.id));
  const hasVotesTable = await has052PollVotesTable();
  const useCachedRooms = _cachedRooms && Date.now() - _cachedRooms.at < ROOMS_CACHE_TTL_MS;

  const [commentsRes, savesRes, votesRes, roomsRes] = await Promise.all([
    supabase
      .from("chaupal_post_comments")
      .select("post_id, author_id, created_at, content")
      .in("post_id", postIds)
      .limit(1000),
    userId
      ? supabase
          .from("bookmarks")
          .select("chaupal_post_id")
          .eq("user_id", userId)
          .in("chaupal_post_id", postIds)
      : Promise.resolve({ data: [] as { chaupal_post_id: string | null }[] }),
    userId && hasVotesTable
      ? supabaseAdmin
          .from("chaupal_poll_votes")
          .select("post_id, option_id")
          .eq("user_id", userId)
          .in("post_id", postIds)
      : Promise.resolve({ data: [] as { post_id: string; option_id: string }[] }),
    useCachedRooms
      ? Promise.resolve({ data: _cachedRooms!.data })
      : supabase.from("chaupal_rooms").select("id, title").neq("type", "group"),
  ]);

  if (!useCachedRooms && Array.isArray(roomsRes.data)) {
    _cachedRooms = { at: Date.now(), data: roomsRes.data as Array<{ id: string; title: string }> };
  }

  const commentStats = new Map<string, { count: number; users: Set<string>; lastAt: string | null }>();
  for (const c of commentsRes.data || []) {
    if (c.content === DELETED_COMMENT_PLACEHOLDER) continue;
    const pid = String(c.post_id);
    const entry = commentStats.get(pid) || { count: 0, users: new Set<string>(), lastAt: null };
    entry.count += 1;
    if (c.author_id) entry.users.add(String(c.author_id));
    if (!entry.lastAt || String(c.created_at) > entry.lastAt) {
      entry.lastAt = String(c.created_at);
    }
    commentStats.set(pid, entry);
  }

  const savedSet = new Set<string>();
  for (const s of savesRes.data || []) {
    if (s.chaupal_post_id) savedSet.add(String(s.chaupal_post_id));
  }

  const voteMap = new Map<string, string>();
  for (const v of votesRes.data || []) {
    voteMap.set(String(v.post_id), String(v.option_id));
  }

  const roomTitleMap = new Map<string, string>();
  for (const rm of roomsRes.data || []) {
    roomTitleMap.set(String(rm.id), String(rm.title));
  }

  const items = rows.map((row) => {
    const pid = String(row.id);
    const stat = commentStats.get(pid);
    return hydrateRawPost(
      row,
      {
        count: stat?.count ?? 0,
        uniqueUsers: stat?.users.size ?? 0,
        lastAt: stat?.lastAt ?? null,
      },
      savedSet.has(pid),
      voteMap.get(pid) ?? null,
      roomTitleMap
    );
  });

  // Batch-resolve editorial source references dynamically (never exposes unpublished sources!)
  const sourceRefs = items
    .filter((i) => i.editorialSource && isUuid(i.editorialSource.sourceId))
    .map((i) => ({
      sourceType: i.editorialSource!.sourceType,
      sourceId: i.editorialSource!.sourceId,
      sourceSlug: i.editorialSource!.sourceSlug,
    }));

  if (sourceRefs.length > 0) {
    const resolvedMap = await batchResolveEditorialSources(sourceRefs);
    for (const item of items) {
      if (item.editorialSource) {
        const key = `${item.editorialSource.sourceType}:${item.editorialSource.sourceId}`;
        const resolved = resolvedMap.get(key);
        if (resolved) {
          item.editorialSource = resolved;
        }
      }
    }
  }

  return items;
}

/**
 * D-09: Main Chaupal Feed (Active discussion ranking + filters by postType, topic, roomId, editorial source).
 * No groups, no following, no likes/popularity!
 */
export async function getFeedPosts(
  options?: {
    cursor?: string;
    limit?: number;
    sort?: "active" | "latest";
    postType?: ChaupalPostType | "all";
    topic?: string | "all";
    roomId?: string;
    sourceType?: EditorialSourceType;
    sourceId?: string;
    hashtag?: string;
    offset?: number;
  } | string,
  legacyLimit = 20
): Promise<ChaupalPostItem[]> {
  const opts = typeof options === "string" || options === undefined ? { cursor: options, limit: legacyLimit } : options;
  const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(opts.limit) || 20)));
  const sort = opts.sort || "active";

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const userId = authData?.user?.id ?? null;

  // Fetch a slightly wider public window when filtering client-decoded envelope metadata on pre-052 DB
  const needsMemoryFilter =
    (opts.postType && opts.postType !== "all") ||
    (opts.topic && opts.topic !== "all") ||
    Boolean(opts.roomId) ||
    Boolean(opts.sourceId) ||
    Boolean(opts.hashtag);

  const queryLimit = needsMemoryFilter ? 100 : safeLimit;

  let query = supabase
    .from("chaupal_posts")
    .select(
      `
      id, author_id, content, media_url, poll_question, poll_options,
      created_at, updated_at, is_pinned, is_locked, is_hidden, is_draft, group_id,
      author:profiles!chaupal_posts_author_id_fkey(id, name, username, avatar_url, verified, role)
    `
    )
    .eq("is_draft", false)
    .eq("is_hidden", false)
    .is("group_id", null)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(queryLimit);

  if (opts.cursor) {
    query = query.lt("created_at", opts.cursor);
  }

  const { data: rows, error } = await query;
  if (error || !rows) {
    console.error("getFeedPosts error:", error?.code || error?.message);
    return [];
  }

  let items = await enrichPostsBatch(rows as Record<string, unknown>[], userId);

  if (opts.postType && opts.postType !== "all") {
    items = items.filter((i) => i.postType === opts.postType);
  }
  if (opts.topic && opts.topic !== "all") {
    items = items.filter((i) => i.topic === opts.topic);
  }
  if (opts.roomId && isUuid(opts.roomId)) {
    items = items.filter((i) => i.roomId === opts.roomId);
  }
  if (opts.sourceType && opts.sourceId) {
    items = items.filter(
      (i) => i.editorialSource?.sourceType === opts.sourceType && i.editorialSource?.sourceId === opts.sourceId
    );
  }
  if (opts.hashtag) {
    const cleanTag = opts.hashtag.replace(/^#/, "").normalize("NFC").toLowerCase();
    items = items.filter((i) => i.hashtags.includes(cleanTag));
  }

  if (sort === "active") {
    items = sortPostsByActiveDiscussion(items);
  }

  const offset = Math.max(0, Math.floor(Number(opts.offset) || 0));
  return items.slice(offset, offset + safeLimit);
}

/** Get a single public Chaupal post (or author/admin viewing draft/hidden) + threaded comments. */
export async function getChaupalPostById(postId: string): Promise<{
  post: ChaupalPostItem | null;
  comments: ChaupalCommentNode[];
}> {
  if (!isUuid(postId)) return { post: null, comments: [] };

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const userId = authData?.user?.id ?? null;

  const { data: row, error } = await supabase
    .from("chaupal_posts")
    .select(
      `
      id, author_id, content, media_url, poll_question, poll_options,
      created_at, updated_at, is_pinned, is_locked, is_hidden, is_draft, group_id,
      author:profiles!chaupal_posts_author_id_fkey(id, name, username, avatar_url, verified, role)
    `
    )
    .eq("id", postId)
    .maybeSingle();

  if (error || !row) return { post: null, comments: [] };

  // Never expose legacy private group posts publicly
  if (row.group_id) return { post: null, comments: [] };

  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if ((row.is_draft || row.is_hidden) && row.author_id !== userId && !isStaff) {
    return { post: null, comments: [] };
  }

  const [enriched] = await enrichPostsBatch([row as Record<string, unknown>], userId);

  const { data: commentRows } = await supabase
    .from("chaupal_post_comments")
    .select(
      `
      id, post_id, parent_id, content, media_url, created_at, updated_at,
      author:profiles!chaupal_post_comments_author_id_fkey(id, name, username, avatar_url, verified, role)
    `
    )
    .eq("post_id", postId)
    .order("created_at", { ascending: true })
    .limit(500);

  const tree = buildCommentTree((commentRows || []) as Parameters<typeof buildCommentTree>[0]);

  return { post: enriched || null, comments: tree };
}

export interface CreateChaupalPostInput {
  postType?: ChaupalPostType;
  title?: string;
  content: string;
  topic?: string | null;
  roomId?: string | null;
  mediaUrl?: string | null;
  isDraft?: boolean;
  references?: ChaupalReference[];
  attachments?: ChaupalAttachment[];
  videoUrls?: string[];
  hashtags?: string[];
  analysis?: ChaupalAnalysisFields | null;
  debate?: ChaupalDebateFields | null;
  experience?: ChaupalExperienceFields | null;
  resource?: ChaupalResourceFields | null;
  pollQuestion?: string | null;
  pollOptions?: string[];
  pollDurationHours?: number;
  pollResultVisibility?: "after_vote_or_close" | "always";
  editorialSource?: {
    sourceType: EditorialSourceType;
    sourceId: string;
    sourceSlug?: string | null;
  } | null;
  /** Context-aware mode: repost allows empty commentary; discussion requires commentary. */
  composerMode?: "repost" | "discussion";
  /** Legacy compatibility */
  groupId?: string | null;
}

/**
 * D-04: Immediate publishing workflow for all 7 content types + cross-cutting editorial reposts.
 * Compose -> Validate -> Authenticate -> Active Status Check -> Rate Limit -> Source Validation
 * -> Persist -> Notify (non-blocking) -> Revalidate.
 */
export async function createPost(input: CreateChaupalPostInput) {
  const { supabase, userId, profile } = await requireActiveMember();
  const isDraft = Boolean(input.isDraft);
  const isRepostMode = input.composerMode === "repost";
  const isDiscussionMode = input.composerMode === "discussion";
  const postType: ChaupalPostType =
    isRepostMode || isDiscussionMode ? "discussion" : normalizePostType(input.postType);

  if (!isDraft) {
    const rate = await checkPublicRateLimit("chaupal_post", userId, 15, 10 * 60 * 1000);
    if (!rate.allowed) {
      throw new Error("कृपया कुछ समय प्रतीक्षा करें। आपने बहुत जल्दी कई पोस्ट भेजे हैं।");
    }
  }

  const cleanTitle =
    isRepostMode || isDiscussionMode
      ? ""
      : typeof input.title === "string"
        ? input.title.trim().slice(0, 240)
        : "";
  const cleanBody = sanitizeChaupalHtml(input.content || "");
  const plainBody = stripHtmlToText(cleanBody, 10000);

  // EXT-02 / EXT-03: Strict server-side editorial/community source verification BEFORE content validation
  let verifiedSource: { sourceType: EditorialSourceType; sourceId: string; sourceSlug?: string | null } | null = null;
  let resolvedSourceForNotify: Awaited<ReturnType<typeof resolveEditorialSource>> = null;
  if (input.editorialSource?.sourceType && input.editorialSource?.sourceId) {
    const resolved = await resolveEditorialSource(
      input.editorialSource.sourceType,
      input.editorialSource.sourceSlug || input.editorialSource.sourceId
    );
    if (!resolved || resolved.status !== "available" || !isUuid(resolved.sourceId)) {
      throw new Error("चयनित मूल सामग्री सार्वजनिक रूप से उपलब्ध नहीं है।");
    }
    verifiedSource = {
      sourceType: resolved.sourceType,
      sourceId: resolved.sourceId,
      sourceSlug: resolved.sourceSlug,
    };
    resolvedSourceForNotify = resolved;
  }

  if (isRepostMode) {
    if (!verifiedSource) {
      throw new Error("रीपोस्ट करने के लिए मान्य मूल सामग्री आवश्यक है।");
    }
    // Commentary is intentionally OPTIONAL in repost mode.
  } else if (isDiscussionMode) {
    if (!verifiedSource) {
      throw new Error("चर्चा प्रारंभ करने के लिए मान्य मूल सामग्री आवश्यक है।");
    }
    if (!plainBody) {
      throw new Error("कृपया इस लेख पर अपने विचार लिखें।");
    }
  } else {
    if (!plainBody && !input.mediaUrl && postType !== "poll" && postType !== "debate") {
      throw new Error("कृपया अपनी चर्चा की सामग्री लिखें।");
    }
  }

  if (postType === "debate" && !input.debate?.proposition?.trim() && !cleanTitle) {
    throw new Error("वाद-विवाद के लिए केंद्रीय प्रस्ताव लिखना आवश्यक है।");
  }
  if (postType === "poll") {
    const q = (input.pollQuestion || cleanTitle || "").trim();
    const opts = (input.pollOptions || []).map((o) => String(o).trim()).filter(Boolean);
    if (!q || opts.length < 2) {
      throw new Error("मतदान के लिए प्रश्न और कम से कम 2 विकल्प आवश्यक हैं।");
    }
  }

  // Server-side duplicate-submission protection (10s window for same author + source + commentary)
  if (!isDraft && (isRepostMode || isDiscussionMode) && verifiedSource) {
    const sinceIso = new Date(Date.now() - 10_000).toISOString();
    const { data: recentRows } = await supabase
      .from("chaupal_posts")
      .select("id, content, created_at")
      .eq("author_id", userId)
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .limit(5);
    const dup = (recentRows || []).find((r) => {
      const dec = decodeChaupalContent(String(r.content || ""));
      return (
        dec.envelope?.editorialSource?.sourceId === verifiedSource!.sourceId &&
        stripHtmlToText(dec.body, 10000) === plainBody
      );
    });
    if (dup) {
      const existing = await getChaupalPostById(String(dup.id));
      if (existing.post) {
        return existing.post;
      }
    }
  }

  // Automatically inherit source category into canonical Chaupal topic without duplicating categories
  const inheritedTopic =
    (isRepostMode || isDiscussionMode) && resolvedSourceForNotify?.categoryName
      ? resolveChaupalTopicFromCategory(resolvedSourceForNotify.categoryName)
      : null;
  const resolvedTopic =
    isRepostMode || isDiscussionMode ? inheritedTopic : input.topic || inheritedTopic || null;

  // Simplified repost/discussion always targets main Chaupal public feed
  const safeRoomId =
    isRepostMode || isDiscussionMode
      ? null
      : input.roomId && isUuid(input.roomId)
        ? input.roomId
        : null;
  const safeMedia =
    isRepostMode || isDiscussionMode
      ? null
      : input.mediaUrl
        ? safeUrl(input.mediaUrl, "") || null
        : null;
  const safeRefs = isRepostMode || isDiscussionMode ? [] : sanitizeReferences(input.references);
  const safeAttachments =
    isRepostMode || isDiscussionMode ? [] : sanitizeAttachments(input.attachments);
  const safeVideos =
    isRepostMode || isDiscussionMode
      ? []
      : (input.videoUrls || [])
          .map((u) => toSafeVideoEmbedUrl(u))
          .filter((u): u is string => Boolean(u))
          .slice(0, 5);

  const combinedTags =
    isRepostMode || isDiscussionMode
      ? extractHashtags(plainBody).slice(0, 20)
      : Array.from(
          new Set([
            ...(input.hashtags || []).map((t) => String(t).replace(/^#/, "").normalize("NFC").toLowerCase()),
            ...extractHashtags(`${cleanTitle} ${plainBody}`),
          ])
        ).slice(0, 20);

  // Poll structure
  let pollQuestion: string | null = null;
  let pollOptionsJson: { id: string; text: string; votes: number }[] | null = null;
  let pollMeta: ChaupalPostEnvelope["pollMeta"] = null;

  if (postType === "poll") {
    pollQuestion = (input.pollQuestion || cleanTitle).trim().slice(0, 300);
    const cleanedOpts = (input.pollOptions || [])
      .map((o) => String(o).trim().slice(0, 140))
      .filter(Boolean)
      .slice(0, 10);
    pollOptionsJson = cleanedOpts.map((text, idx) => ({ id: `opt-${idx + 1}`, text, votes: 0 }));
    const durationHours = Math.min(720, Math.max(1, Math.floor(Number(input.pollDurationHours) || 72)));
    pollMeta = {
      durationHours,
      closesAt: new Date(Date.now() + durationHours * 3600_000).toISOString(),
      closedAt: null,
      resultVisibility: input.pollResultVisibility === "always" ? "always" : "after_vote_or_close",
    };
  }

  const envelope: Partial<ChaupalPostEnvelope> = {
    postType,
    title: cleanTitle || (postType === "poll" ? pollQuestion : null),
    topic: resolvedTopic,
    roomId: safeRoomId,
    hashtags: combinedTags,
    references: safeRefs,
    attachments: safeAttachments,
    videoUrls: safeVideos,
    editorialSource: verifiedSource,
    analysis: postType === "analysis" ? input.analysis || null : null,
    debate: postType === "debate" ? input.debate || null : null,
    experience: postType === "experience" ? input.experience || null : null,
    resource: postType === "resource" ? input.resource || null : null,
    pollMeta,
  };

  const encodedContent = encodeChaupalContent(cleanBody || (postType === "poll" ? pollQuestion || "" : ""), envelope);
  const has052 = await has052PostColumns();

  const insertPayload: Record<string, unknown> = {
    author_id: userId,
    content: encodedContent,
    media_url: safeMedia,
    poll_question: pollQuestion,
    poll_options: pollOptionsJson,
    is_draft: isDraft,
    group_id: null, // D-08: No Groups module
  };

  if (has052) {
    insertPayload.title = envelope.title || null;
    insertPayload.post_type = postType;
    insertPayload.topic = resolvedTopic;
    insertPayload.room_id = safeRoomId;
    insertPayload.source_type = verifiedSource?.sourceType || null;
    insertPayload.source_id = verifiedSource?.sourceId || null;
    insertPayload.source_slug = verifiedSource?.sourceSlug || null;
    insertPayload.references_json = safeRefs;
    insertPayload.attachments_json = safeAttachments;
    insertPayload.hashtags = combinedTags;
    insertPayload.poll_closes_at = pollMeta?.closesAt || null;
    insertPayload.last_activity_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from("chaupal_posts")
    .insert([insertPayload])
    .select(
      `
      id, author_id, content, media_url, poll_question, poll_options,
      created_at, updated_at, is_pinned, is_locked, is_hidden, is_draft, group_id,
      author:profiles!chaupal_posts_author_id_fkey(id, name, username, avatar_url, verified, role)
    `
    )
    .single();

  if (error || !data) {
    console.error("createPost DB error:", error?.code || error?.message);
    throw new Error("पोस्ट सुरक्षित करने में त्रुटि हुई। कृपया पुनः प्रयास करें।");
  }

  // Non-blocking notifications (failures NEVER fail an already succeeded post!)
  if (!isDraft) {
    const actorName = profile?.name || "एक सदस्य";
    const postUrl = `/community/discussion/thread/${data.id}`;

    // 1. Mentions (@username)
    const mentions = extractMentions(`${cleanTitle} ${plainBody}`);
    if (mentions.length > 0) {
      Promise.resolve(
        supabase.from("profiles").select("id, username").in("username", mentions)
      )
        .then(({ data: mentioned }) => {
          if (!mentioned) return;
          return Promise.all(
            mentioned
              .filter((m) => m.id !== userId)
              .map((m) =>
                emitNotificationEvent({
                  eventKey: "chaupal.mention",
                  recipientId: m.id,
                  actorId: userId,
                  title: "आपका उल्लेख किया गया",
                  message: `${actorName} ने एक चर्चा में आपका उल्लेख किया है।`,
                  actionUrl: postUrl,
                  entityType: "chaupal_post",
                  entityId: data.id,
                  dedupKey: `chaupal.mention:${data.id}:${m.id}`,
                })
              )
          );
        })
        .catch(() => {});
    }

    // 2. Editorial repost / related discussion notifications
    if (verifiedSource && resolvedSourceForNotify?.status === "available") {
      if (verifiedSource.sourceType === "article" || verifiedSource.sourceType === "magazine_article") {
        // Notify article author if distinct from reposter
        Promise.resolve(
          supabase.from("articles").select("author_id").eq("id", verifiedSource.sourceId).maybeSingle()
        )
          .then(async ({ data: art }) => {
            if (art?.author_id && art.author_id !== userId) {
              await emitNotificationEvent({
                eventKey: "author.content_discussion",
                recipientId: art.author_id,
                actorId: userId,
                title: "आपके लेख पर नई चौपाल चर्चा",
                message: `${actorName} ने "${resolvedSourceForNotify?.title || "आपके लेख"}" को चौपाल में साझा किया है।`,
                actionUrl: postUrl,
                entityType: "article",
                entityId: verifiedSource!.sourceId,
                dedupKey: `author.content_discussion:${data.id}:${art.author_id}`,
              });
            }
          })
          .catch(() => {});
      }

      // Notify members who bookmarked this article (capped to avoid fan-out spikes)
      if (verifiedSource.sourceType === "article") {
        Promise.resolve(
          supabaseAdmin
            .from("bookmarks")
            .select("user_id")
            .eq("article_id", verifiedSource.sourceId)
            .neq("user_id", userId)
            .limit(30)
        )
          .then(({ data: savers }) => {
            if (!savers?.length) return;
            return Promise.all(
              savers.map((s) =>
                emitNotificationEvent({
                  eventKey: "news.repost_discussion",
                  recipientId: s.user_id,
                  actorId: userId,
                  title: "बुकमार्क लेख पर नई चर्चा",
                  message: `"${resolvedSourceForNotify?.title || "एक लेख"}" पर चौपाल में नई चर्चा शुरू हुई है।`,
                  actionUrl: postUrl,
                  entityType: "article",
                  entityId: verifiedSource!.sourceId,
                  dedupKey: `news.repost_discussion:${data.id}:${s.user_id}`,
                })
              )
            );
          })
          .catch(() => {});
      }
    }
  }

  try {
    revalidatePath("/community");
    revalidatePath("/community/my-posts");
    if (safeRoomId) revalidatePath(`/community/discussion/${safeRoomId}`);
    if (verifiedSource?.sourceSlug && verifiedSource.sourceType === "article") {
      revalidatePath(`/articles/${verifiedSource.sourceSlug}`);
    }
    if (verifiedSource?.sourceSlug && verifiedSource.sourceType === "magazine_issue") {
      revalidatePath(`/magazine/${verifiedSource.sourceSlug}`);
    }
  } catch {
    // Non-blocking
  }

  const [enriched] = await enrichPostsBatch([data as Record<string, unknown>], userId);
  return enriched;
}

/** Edit own post with automatic edit history snapshot (D-14 feature #12). */
export async function editPost(
  postId: string,
  updates: { title?: string; content: string; summary?: string; references?: ChaupalReference[]; isDraft?: boolean }
) {
  if (!isUuid(postId)) throw new Error("अमान्य पोस्ट ID।");
  const { supabase, userId } = await requireActiveMember();

  const { data: existing, error: fetchErr } = await supabase
    .from("chaupal_posts")
    .select("id, author_id, content, poll_question, poll_options, is_draft")
    .eq("id", postId)
    .single();

  if (fetchErr || !existing) throw new Error("पोस्ट नहीं मिला।");
  if (existing.author_id !== userId) throw new Error("आप केवल अपनी पोस्ट संपादित कर सकते हैं।");

  const prev = decodeChaupalContent(String(existing.content || ""));
  const cleanBody = sanitizeChaupalHtml(updates.content || "");
  if (!stripHtmlToText(cleanBody, 10000)) {
    throw new Error("सामग्री खाली नहीं हो सकती।");
  }

  const newRevision: ChaupalEditRevision = {
    editedAt: new Date().toISOString(),
    editorId: userId,
    previousTitle: prev.envelope?.title ?? null,
    previousContentSnippet: stripHtmlToText(prev.body, 400),
    summary: updates.summary ? String(updates.summary).trim().slice(0, 120) : "संपादन किया गया",
  };

  const nextEnvelope: Partial<ChaupalPostEnvelope> = {
    ...(prev.envelope || { v: 2, postType: "discussion" }),
    title: updates.title !== undefined ? updates.title.trim().slice(0, 240) : prev.envelope?.title,
    references: updates.references ? sanitizeReferences(updates.references) : prev.envelope?.references,
    hashtags: extractHashtags(`${updates.title || prev.envelope?.title || ""} ${stripHtmlToText(cleanBody, 2000)}`),
    revisions: [...(prev.envelope?.revisions || []), newRevision].slice(-15),
    editedAt: new Date().toISOString(),
  };

  const encoded = encodeChaupalContent(cleanBody, nextEnvelope);
  const updatePayload: Record<string, unknown> = {
    content: encoded,
    updated_at: new Date().toISOString(),
  };
  if (typeof updates.isDraft === "boolean") {
    updatePayload.is_draft = updates.isDraft;
  }

  const { data: updated, error } = await supabase
    .from("chaupal_posts")
    .update(updatePayload)
    .eq("id", postId)
    .eq("author_id", userId)
    .select(
      `
      id, author_id, content, media_url, poll_question, poll_options,
      created_at, updated_at, is_pinned, is_locked, is_hidden, is_draft, group_id,
      author:profiles!chaupal_posts_author_id_fkey(id, name, username, avatar_url, verified, role)
    `
    )
    .single();

  if (error || !updated) throw new Error("पोस्ट अपडेट करने में त्रुटि हुई।");

  revalidatePath("/community");
  revalidatePath(`/community/discussion/thread/${postId}`);
  const [enriched] = await enrichPostsBatch([updated as Record<string, unknown>], userId);
  return enriched;
}

export async function deletePost(postId: string) {
  if (!isUuid(postId)) throw new Error("अमान्य पोस्ट ID।");
  const { supabase, userId } = await requireActiveMember();
  const isStaff = await hasAnyRole(["founder", "admin"]);

  let delQuery = supabase.from("chaupal_posts").delete().eq("id", postId);
  if (!isStaff) {
    delQuery = delQuery.eq("author_id", userId);
  }
  const { error } = await delQuery;
  if (error) throw new Error("पोस्ट हटाने में त्रुटि हुई।");
  revalidatePath("/community");
  revalidatePath("/community/my-posts");
  return true;
}

/** D-05: Bookmark a Chaupal post (retained interaction). */
export async function toggleBookmarkPost(postId: string) {
  if (!isUuid(postId)) throw new Error("अमान्य पोस्ट ID।");
  const { supabase, userId } = await requireActiveMember();

  const { data: existing } = await supabase
    .from("bookmarks")
    .select("id")
    .eq("chaupal_post_id", postId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) {
    await supabase.from("bookmarks").delete().eq("id", existing.id);
    revalidatePath("/community/bookmarks");
    return false;
  } else {
    const { error } = await supabase.from("bookmarks").insert([{ chaupal_post_id: postId, user_id: userId }]);
    if (error) throw new Error("बुकमार्क सहेजा नहीं जा सका।");
    revalidatePath("/community/bookmarks");
    return true;
  }
}

/**
 * D-03 Poll Voting — One counted vote per authorized member, individual vote records private!
 * Requires migration 052 `chaupal_poll_votes` table for strict privacy & duplicate prevention;
 * fails closed with an honest message if the schema migration is not yet applied on production.
 */
export async function castPollVote(postId: string, optionId: string) {
  if (!isUuid(postId)) throw new Error("अमान्य मतदान ID।");
  if (!optionId || typeof optionId !== "string") throw new Error("कृपया एक विकल्प चुनें।");

  const { supabase, userId } = await requireActiveMember();
  const hasVotesTable = await has052PollVotesTable();
  if (!hasVotesTable) {
    throw new Error("गोपनीय मतदान सुविधा के लिए डेटाबेस माइग्रेशन 052 की स्वीकृति लंबित है।");
  }

  const { data: post } = await supabase
    .from("chaupal_posts")
    .select("id, author_id, content, poll_question, poll_options, is_locked, is_hidden, is_draft")
    .eq("id", postId)
    .single();

  if (!post || post.is_hidden || post.is_draft) throw new Error("यह मतदान उपलब्ध नहीं है।");
  if (post.is_locked) throw new Error("यह चर्चा लॉक की जा चुकी है।");

  const decoded = decodeChaupalContent(String(post.content || ""));
  const poll = parsePollData(post.poll_question, post.poll_options, decoded.envelope?.pollMeta);
  if (!poll) throw new Error("मतदान डेटा अमान्य है।");
  if (isPollClosed(poll)) throw new Error("यह मतदान समाप्त हो चुका है।");

  const targetOpt = poll.options.find((o) => o.id === optionId);
  if (!targetOpt) throw new Error("अमान्य विकल्प।");

  // Insert private vote record (UNIQUE (post_id, user_id) enforces 1 vote per member at DB level!)
  const { error: voteErr } = await supabaseAdmin
    .from("chaupal_poll_votes")
    .insert({ post_id: postId, user_id: userId, option_id: optionId });

  if (voteErr) {
    if (voteErr.code === "23505") {
      throw new Error("आप इस मतदान में पहले ही अपना मत दे चुके हैं।");
    }
    throw new Error("मत दर्ज करने में त्रुटि हुई।");
  }

  // Recompute aggregate counts server-side (never exposes voter IDs!)
  const { data: allVotes } = await supabaseAdmin
    .from("chaupal_poll_votes")
    .select("option_id")
    .eq("post_id", postId);

  const counts = new Map<string, number>();
  for (const v of allVotes || []) {
    counts.set(v.option_id, (counts.get(v.option_id) || 0) + 1);
  }

  const updatedOptions = poll.options.map((o) => ({
    id: o.id,
    text: o.text,
    votes: counts.get(o.id) || 0,
  }));

  await supabaseAdmin
    .from("chaupal_posts")
    .update({ poll_options: updatedOptions })
    .eq("id", postId);

  revalidatePath(`/community/discussion/thread/${postId}`);
  return {
    ...poll,
    options: updatedOptions,
    totalVotes: updatedOptions.reduce((s, o) => s + o.votes, 0),
    userVotedOptionId: optionId,
  };
}

/** D-06: Threaded comments & replies with mention, reply, and bookmark-activity notifications. */
export async function addComment(postId: string, content: string, parentId?: string | null, mediaUrl?: string | null) {
  if (!isUuid(postId)) throw new Error("अमान्य पोस्ट ID।");
  if (parentId && !isUuid(parentId)) throw new Error("अमान्य मूल टिप्पणी ID।");
  const cleanContent = typeof content === "string" ? content.trim().slice(0, 3000) : "";
  if (!cleanContent) throw new Error("टिप्पणी खाली नहीं हो सकती।");

  const { supabase, userId, profile } = await requireActiveMember();
  const rate = await checkPublicRateLimit("chaupal_comment", userId, 30, 10 * 60 * 1000);
  if (!rate.allowed) {
    throw new Error("कृपया कुछ क्षण प्रतीक्षा करके टिप्पणी करें।");
  }

  const { data: targetPost } = await supabase
    .from("chaupal_posts")
    .select("id, author_id, is_locked, is_hidden, is_draft")
    .eq("id", postId)
    .single();

  if (!targetPost || targetPost.is_hidden || targetPost.is_draft) throw new Error("पोस्ट उपलब्ध नहीं है।");
  if (targetPost.is_locked) throw new Error("यह चर्चा बंद (लॉक) की जा चुकी है।");

  let parentAuthorId: string | null = null;
  if (parentId) {
    const { data: parent } = await supabase
      .from("chaupal_post_comments")
      .select("id, post_id, author_id")
      .eq("id", parentId)
      .single();
    if (!parent || parent.post_id !== postId) throw new Error("मूल टिप्पणी इस चर्चा में मौजूद नहीं है।");
    parentAuthorId = parent.author_id;
  }

  const safeMedia = mediaUrl ? safeUrl(mediaUrl, "") || null : null;
  const { data, error } = await supabase
    .from("chaupal_post_comments")
    .insert([
      {
        post_id: postId,
        author_id: userId,
        content: cleanContent,
        parent_id: parentId || null,
        media_url: safeMedia,
      },
    ])
    .select(
      `
      id, post_id, parent_id, content, media_url, created_at, updated_at,
      author:profiles!chaupal_post_comments_author_id_fkey(id, name, username, avatar_url, verified, role)
    `
    )
    .single();

  if (error || !data) throw new Error("टिप्पणी दर्ज करने में त्रुटि हुई।");

  // Non-blocking centralized notifications (all D-13 events deduplicated!)
  const actorName = profile?.name || "एक सदस्य";
  const threadUrl = `/community/discussion/thread/${postId}`;
  const notified = new Set<string>([userId]);

  if (parentAuthorId && !notified.has(parentAuthorId)) {
    notified.add(parentAuthorId);
    emitNotificationEvent({
      eventKey: "chaupal.reply",
      recipientId: parentAuthorId,
      actorId: userId,
      title: "आपकी टिप्पणी पर नया उत्तर",
      message: `${actorName} ने आपकी टिप्पणी का उत्तर दिया है।`,
      actionUrl: threadUrl,
      entityType: "chaupal_comment",
      entityId: data.id,
      dedupKey: `chaupal.reply:${data.id}:${parentAuthorId}`,
    }).catch(() => {});
  }

  if (targetPost.author_id && !notified.has(targetPost.author_id)) {
    notified.add(targetPost.author_id);
    emitNotificationEvent({
      eventKey: "chaupal.comment",
      recipientId: targetPost.author_id,
      actorId: userId,
      title: "आपकी चर्चा पर नई टिप्पणी",
      message: `${actorName} ने आपकी चर्चा पर टिप्पणी की है।`,
      actionUrl: threadUrl,
      entityType: "chaupal_comment",
      entityId: data.id,
      dedupKey: `chaupal.comment:${data.id}:${targetPost.author_id}`,
    }).catch(() => {});
  }

  // @Mention notifications
  const mentions = extractMentions(cleanContent);
  if (mentions.length > 0) {
    Promise.resolve(supabase.from("profiles").select("id, username").in("username", mentions))
      .then(({ data: mentioned }) => {
        if (!mentioned) return;
        return Promise.all(
          mentioned
            .filter((m) => !notified.has(m.id))
            .map((m) => {
              notified.add(m.id);
              return emitNotificationEvent({
                eventKey: "chaupal.mention",
                recipientId: m.id,
                actorId: userId,
                title: "टिप्पणी में आपका उल्लेख",
                message: `${actorName} ने एक टिप्पणी में आपका उल्लेख किया है।`,
                actionUrl: threadUrl,
                entityType: "chaupal_comment",
                entityId: data.id,
                dedupKey: `chaupal.mention:${data.id}:${m.id}`,
              });
            })
        );
      })
      .catch(() => {});
  }

  // Bookmarked post activity notifications
  Promise.resolve(
    supabaseAdmin
      .from("bookmarks")
      .select("user_id")
      .eq("chaupal_post_id", postId)
      .limit(25)
  )
    .then(({ data: savers }) => {
      if (!savers?.length) return;
      return Promise.all(
        savers
          .filter((s) => !notified.has(s.user_id))
          .map((s) =>
            emitNotificationEvent({
              eventKey: "chaupal.bookmark_activity",
              recipientId: s.user_id,
              actorId: userId,
              title: "बुकमार्क चर्चा में नई गतिविधि",
              message: `${actorName} ने आपकी बुकमार्क की गई चर्चा में भाग लिया है।`,
              actionUrl: threadUrl,
              entityType: "chaupal_post",
              entityId: postId,
              dedupKey: `chaupal.bookmark_activity:${data.id}:${s.user_id}`,
            })
          )
      );
    })
    .catch(() => {});

  revalidatePath(`/community/discussion/thread/${postId}`);
  const authorRaw = Array.isArray(data.author) ? data.author[0] : data.author;
  return {
    id: data.id,
    postId: data.post_id,
    parentId: data.parent_id,
    content: data.content,
    mediaUrl: data.media_url,
    isDeleted: false,
    isEdited: false,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    author: authorRaw || null,
    replies: [],
  } as ChaupalCommentNode;
}

/** Edit own comment. */
export async function editComment(commentId: string, newContent: string) {
  if (!isUuid(commentId)) throw new Error("अमान्य टिप्पणी ID।");
  const clean = typeof newContent === "string" ? newContent.trim().slice(0, 3000) : "";
  if (!clean) throw new Error("टिप्पणी खाली नहीं हो सकती।");

  const { supabase, userId } = await requireActiveMember();
  const { data, error } = await supabase
    .from("chaupal_post_comments")
    .update({ content: clean, updated_at: new Date().toISOString() })
    .eq("id", commentId)
    .eq("author_id", userId)
    .select("id, post_id, content, updated_at")
    .single();

  if (error || !data) throw new Error("टिप्पणी संपादित नहीं हो सकी।");
  revalidatePath(`/community/discussion/thread/${data.post_id}`);
  return data;
}

/**
 * D-06: Safe comment deletion — if the comment has replies, replaces its text
 * with a placeholder so valid child discussions are preserved intact!
 */
export async function deleteComment(commentId: string) {
  if (!isUuid(commentId)) throw new Error("अमान्य टिप्पणी ID।");
  const { supabase, userId } = await requireActiveMember();
  const isStaff = await hasAnyRole(["founder", "admin"]);

  const { data: existing } = await supabase
    .from("chaupal_post_comments")
    .select("id, post_id, author_id")
    .eq("id", commentId)
    .single();
  if (!existing) throw new Error("टिप्पणी नहीं मिली।");
  if (existing.author_id !== userId && !isStaff) {
    throw new Error("आप केवल अपनी टिप्पणी हटा सकते हैं।");
  }

  const { count } = await supabase
    .from("chaupal_post_comments")
    .select("id", { count: "exact", head: true })
    .eq("parent_id", commentId);

  if ((count ?? 0) > 0) {
    // Preserve child replies using safe placeholder
    const { error } = await supabaseAdmin
      .from("chaupal_post_comments")
      .update({ content: DELETED_COMMENT_PLACEHOLDER, media_url: null, updated_at: new Date().toISOString() })
      .eq("id", commentId);
    if (error) throw new Error("टिप्पणी हटाई नहीं जा सकी।");
    revalidatePath(`/community/discussion/thread/${existing.post_id}`);
    return { softDeleted: true };
  }

  const { error } = await supabaseAdmin.from("chaupal_post_comments").delete().eq("id", commentId);
  if (error) throw new Error("टिप्पणी हटाई नहीं जा सकी।");
  revalidatePath(`/community/discussion/thread/${existing.post_id}`);
  return { softDeleted: false };
}

/** D-10: Report post or comment into `moderation_reports` and notify admins. */
export async function reportPost(postId: string, reason: string, targetType: "chaupal_post" | "chaupal_comment" = "chaupal_post") {
  if (!isUuid(postId)) throw new Error("अमान्य ID।");
  const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 800) : "";
  if (cleanReason.length < 5) throw new Error("कृपया रिपोर्ट का कारण स्पष्ट लिखें।");

  const { supabase, userId } = await requireActiveMember();
  const { data: inserted, error } = await supabase
    .from("moderation_reports")
    .insert([
      {
        content_type: targetType,
        content_id: postId,
        reporter_id: userId,
        reason: cleanReason,
        status: "pending",
      },
    ])
    .select("id")
    .single();

  if (error) {
    console.error("reportPost error:", error.code || error.message);
    throw new Error("रिपोर्ट दर्ज करने में त्रुटि हुई।");
  }

  emitRoleNotification(["founder", "admin"], {
    eventKey: "admin.new_report",
    actorId: userId,
    title: "नई चौपाल रिपोर्ट",
    message: `समुदाय द्वारा एक ${targetType === "chaupal_comment" ? "टिप्पणी" : "पोस्ट"} पर रिपोर्ट दर्ज की गई है।`,
    actionUrl: "/admin/community",
    entityType: targetType,
    entityId: postId,
    dedupPrefix: `admin.new_report:${inserted?.id || postId}`,
  }).catch(() => {});

  return true;
}

/** My Posts & Drafts (secondary Chaupal view). */
export async function getMyChaupalPosts(filter: "published" | "drafts" = "published"): Promise<ChaupalPostItem[]> {
  const { supabase, userId } = await requireActiveMember();
  const { data: rows, error } = await supabase
    .from("chaupal_posts")
    .select(
      `
      id, author_id, content, media_url, poll_question, poll_options,
      created_at, updated_at, is_pinned, is_locked, is_hidden, is_draft, group_id,
      author:profiles!chaupal_posts_author_id_fkey(id, name, username, avatar_url, verified, role)
    `
    )
    .eq("author_id", userId)
    .eq("is_draft", filter === "drafts")
    .order("updated_at", { ascending: false })
    .limit(50);

  if (error || !rows) return [];
  return enrichPostsBatch(rows as Record<string, unknown>[], userId);
}

/** My Bookmarked Chaupal posts. */
export async function getMyBookmarkedChaupalPosts(): Promise<ChaupalPostItem[]> {
  const { supabase, userId } = await requireActiveMember();
  const { data: bookmarks } = await supabase
    .from("bookmarks")
    .select("chaupal_post_id")
    .eq("user_id", userId)
    .not("chaupal_post_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(50);

  const ids = (bookmarks || []).map((b) => b.chaupal_post_id).filter((id): id is string => Boolean(id));
  if (ids.length === 0) return [];

  const { data: rows } = await supabase
    .from("chaupal_posts")
    .select(
      `
      id, author_id, content, media_url, poll_question, poll_options,
      created_at, updated_at, is_pinned, is_locked, is_hidden, is_draft, group_id,
      author:profiles!chaupal_posts_author_id_fkey(id, name, username, avatar_url, verified, role)
    `
    )
    .in("id", ids)
    .eq("is_hidden", false)
    .eq("is_draft", false);

  if (!rows) return [];
  return enrichPostsBatch(rows as Record<string, unknown>[], userId);
}

/** Fetch public discussion rooms (falls back cleanly to canonical 12-topic virtual taxonomy if DB has 0 seeded rooms). */
export async function getDiscussionRooms(): Promise<ChaupalRoomItem[]> {
  const supabase = await createClient();

  let data: Record<string, any>[] | null = null;
  const extendedRes = await supabase
    .from("chaupal_rooms")
    .select(
      "id, title, slug, description, rules, type, cover_image_url, cover_alt, cover_credit, cover_source, display_order, is_active, created_at"
    )
    .neq("type", "group")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (!extendedRes.error && Array.isArray(extendedRes.data)) {
    data = extendedRes.data.filter((r) => r.is_active !== false);
  } else {
    // Graceful fallback before Migration 070 is applied in production
    const baseRes = await supabase
      .from("chaupal_rooms")
      .select("id, title, description, type, created_at")
      .neq("type", "group")
      .order("created_at", { ascending: true });
    data = Array.isArray(baseRes.data) ? baseRes.data : null;
  }

  // Single lightweight aggregate query for real visible post counts (never N+1, never hidden/draft)
  const countsByGroupId = new Map<string, { count: number; latestAt: string | null }>();
  const { data: postMeta } = await supabase
    .from("chaupal_posts")
    .select("group_id, created_at")
    .eq("is_hidden", false)
    .eq("is_draft", false)
    .not("group_id", "is", null);

  if (Array.isArray(postMeta)) {
    for (const row of postMeta) {
      const gid = row.group_id as string | null;
      if (!gid) continue;
      const existing = countsByGroupId.get(gid) || { count: 0, latestAt: null };
      existing.count += 1;
      if (!existing.latestAt || String(row.created_at) > existing.latestAt) {
        existing.latestAt = String(row.created_at);
      }
      countsByGroupId.set(gid, existing);
    }
  }

  if (data && data.length > 0) {
    return data.map((r) => {
      const matched = CHAUPAL_TOPICS.find(
        (t) => t.key === r.slug || t.labelHi === r.title || t.labelEn === r.title
      );
      const stats = countsByGroupId.get(r.id);
      const photo = getRoomPhotoCover(r.slug || matched?.key || r.id);
      const dbCover = typeof r.cover_image_url === "string" && r.cover_image_url.trim() ? r.cover_image_url.trim() : null;
      return {
        id: r.id,
        title: r.title,
        slug: r.slug || matched?.key || null,
        description: r.description,
        rules: r.rules ?? matched?.rulesHi ?? null,
        topicKey: matched?.key || null,
        type: r.type,
        createdAt: r.created_at,
        coverImageUrl: dbCover || photo?.src || null,
        coverAlt: r.cover_alt || photo?.altHi || null,
        coverCredit: r.cover_credit || (dbCover ? null : photo ? `${photo.credit} (${photo.license})` : null),
        coverSource: r.cover_source || (dbCover ? null : photo?.source || null),
        displayOrder: typeof r.display_order === "number" ? r.display_order : 0,
        isActive: r.is_active !== false,
        postCount: stats?.count || 0,
        latestPostAt: stats?.latestAt || null,
      };
    });
  }

  // Honest fallback using approved initial 12 taxonomy topics (topic-filtered rooms)
  return CHAUPAL_TOPICS.map((t, index) => {
    const photo = getRoomPhotoCover(t.key);
    return {
      id: `topic:${t.key}`,
      title: t.labelHi,
      slug: t.key,
      description: t.descriptionHi,
      rules: t.rulesHi,
      topicKey: t.key,
      type: "topic",
      createdAt: new Date(0).toISOString(),
      coverImageUrl: photo?.src || null,
      coverAlt: photo?.altHi || null,
      coverCredit: photo ? `${photo.credit} (${photo.license})` : null,
      coverSource: photo?.source || null,
      displayOrder: index,
      isActive: true,
      postCount: 0,
      latestPostAt: null,
    };
  });
}

export async function pinPost(postId: string, isPinned: boolean) {
  if (!isUuid(postId)) throw new Error("अमान्य पोस्ट ID।");
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) throw new Error("केवल अधिकृत संपादक/व्यवस्थापक पोस्ट पिन कर सकते हैं।");

  const { error } = await supabaseAdmin
    .from("chaupal_posts")
    .update({ is_pinned: Boolean(isPinned) })
    .eq("id", postId);
  if (error) throw new Error(error.message);
  revalidatePath("/community");
  return true;
}

export async function hidePost(postId: string, isHidden: boolean) {
  if (!isUuid(postId)) throw new Error("अमान्य पोस्ट ID।");
  const isStaff = await hasAnyRole(["founder", "admin"]);
  if (!isStaff) throw new Error("केवल व्यवस्थापक पोस्ट छुपा सकते हैं।");

  const { error } = await supabaseAdmin
    .from("chaupal_posts")
    .update({ is_hidden: Boolean(isHidden) })
    .eq("id", postId);
  if (error) throw new Error(error.message);
  revalidatePath("/community");
  return true;
}

export async function lockPost(postId: string, isLocked: boolean) {
  if (!isUuid(postId)) throw new Error("अमान्य पोस्ट ID।");
  const isStaff = await hasAnyRole(["founder", "admin"]);
  if (!isStaff) throw new Error("केवल व्यवस्थापक चर्चा लॉक कर सकते हैं।");

  const { error } = await supabaseAdmin
    .from("chaupal_posts")
    .update({ is_locked: Boolean(isLocked) })
    .eq("id", postId);
  if (error) throw new Error(error.message);
  revalidatePath(`/community/discussion/thread/${postId}`);
  return true;
}
