/**
 * Chaupal 2.0 Pure Codec, Sanitization, Thread Builder & Active Feed Ranking
 * Zero server/browser dependencies so both runtime and Node unit tests import it directly.
 */

import { safeEmbedUrl, safeUrl } from "../security/safe.ts";
import {
  VALID_POST_TYPES,
  type ChaupalAttachment,
  type ChaupalCommentNode,
  type ChaupalPollData,
  type ChaupalPollOption,
  type ChaupalPostEnvelope,
  type ChaupalPostItem,
  type ChaupalPostType,
  type ChaupalReference,
} from "./types.ts";

const ENVELOPE_START = "<!--yuvakshar:v2:";
const ENVELOPE_END = "-->";
const MAX_ENVELOPE_JSON_BYTES = 24_000;

export const DELETED_COMMENT_PLACEHOLDER = "[यह टिप्पणी हटा दी गई है।]";

/** Normalize a post type safely to one of the 7 approved types (defaults to "discussion"). */
export function normalizePostType(raw?: unknown): ChaupalPostType {
  if (typeof raw === "string") {
    const clean = raw.trim().toLowerCase() as ChaupalPostType;
    if (VALID_POST_TYPES.has(clean)) return clean;
  }
  return "discussion";
}

/**
 * Extract Unicode Devanagari + ASCII hashtags from text (deduplicated, lowercased).
 */
export function extractHashtags(text: string): string[] {
  if (!text || typeof text !== "string") return [];
  const matches = text.match(/#([\p{L}\p{M}\p{N}_-]{2,50})/gu) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const tag = raw.slice(1).normalize("NFC").toLowerCase();
    if (!seen.has(tag) && out.length < 20) {
      seen.add(tag);
      out.push(tag);
    }
  }
  return out;
}

/**
 * Extract @mentions (usernames) from text (deduplicated, max 20).
 */
export function extractMentions(text: string): string[] {
  if (!text || typeof text !== "string") return [];
  const matches = text.match(/@([a-zA-Z0-9_.-]{2,30})/g) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const handle = raw.slice(1).toLowerCase();
    if (!seen.has(handle) && out.length < 20) {
      seen.add(handle);
      out.push(handle);
    }
  }
  return out;
}

/**
 * Convert YouTube/Vimeo watch/share URLs into strict allowlisted HTTPS embed URLs.
 */
export function toSafeVideoEmbedUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    // Direct embed URLs
    const alreadySafe = safeEmbedUrl(trimmed);
    if (alreadySafe && (parsed.pathname.startsWith("/embed/") || host === "player.vimeo.com")) {
      return alreadySafe;
    }

    // YouTube watch / shorts / youtu.be
    if (host === "www.youtube.com" || host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname === "/watch") {
        const vid = parsed.searchParams.get("v");
        if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
          return `https://www.youtube-nocookie.com/embed/${vid}`;
        }
      }
      const shortsMatch = parsed.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]{6,20})$/);
      if (shortsMatch) {
        return `https://www.youtube-nocookie.com/embed/${shortsMatch[1]}`;
      }
    }
    if (host === "youtu.be") {
      const vid = parsed.pathname.replace(/^\//, "");
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
        return `https://www.youtube-nocookie.com/embed/${vid}`;
      }
    }

    // Vimeo standard video URL
    if (host === "vimeo.com" || host === "www.vimeo.com") {
      const match = parsed.pathname.match(/^\/(\d{5,15})/);
      if (match) {
        return `https://player.vimeo.com/video/${match[1]}`;
      }
    }

    return null;
  } catch {
    return null;
  }
}

/** Sanitize user-supplied HTML from TipTap by stripping executable tags, event handlers, and unsafe URLs. */
export function sanitizeChaupalHtml(raw: string | null | undefined): string {
  if (!raw || typeof raw !== "string") return "";
  let s = raw.replace(/\u0000/g, "");
  // Drop dangerous container tags completely
  s = s.replace(/<\s*(script|style|iframe|object|embed|form|input|button|select|textarea|meta|link|base|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "");
  s = s.replace(/<\s*(script|style|iframe|object|embed|form|input|button|select|textarea|meta|link|base|svg|math)[^>]*\/?\s*>/gi, "");
  // Strip inline event handlers (on*="...")
  s = s.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  // Strip style attributes containing expression/javascript/url(javascript:)
  s = s.replace(/\s+style\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (full, d, q) => {
    const val = String(d ?? q ?? "").toLowerCase();
    if (val.includes("javascript:") || val.includes("expression(") || val.includes("url(")) return "";
    return full;
  });
  // Validate href and src attributes
  s = s.replace(/\s+(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi, (_m, attr, d, q, u) => {
    const val = String(d ?? q ?? u ?? "");
    const cleaned = safeUrl(val, "");
    if (!cleaned) return "";
    const safeAttr = String(attr).toLowerCase();
    return ` ${safeAttr}="${cleaned.replace(/"/g, "&quot;")}"`;
  });
  return s.trim();
}

/** Sanitize reference links list. */
export function sanitizeReferences(refs: unknown): ChaupalReference[] {
  if (!Array.isArray(refs)) return [];
  const out: ChaupalReference[] = [];
  for (const r of refs.slice(0, 20)) {
    if (!r || typeof r !== "object") continue;
    const obj = r as Record<string, unknown>;
    const cleanUrl = safeUrl(typeof obj.url === "string" ? obj.url : "", "");
    const cleanTitle = typeof obj.title === "string" ? obj.title.trim().slice(0, 200) : "";
    if (!cleanUrl && !cleanTitle) continue;
    out.push({
      title: cleanTitle || cleanUrl,
      url: cleanUrl,
      source: typeof obj.source === "string" ? obj.source.trim().slice(0, 120) : undefined,
    });
  }
  return out;
}

/** Sanitize attachment metadata list. */
export function sanitizeAttachments(items: unknown): ChaupalAttachment[] {
  if (!Array.isArray(items)) return [];
  const out: ChaupalAttachment[] = [];
  for (const a of items.slice(0, 10)) {
    if (!a || typeof a !== "object") continue;
    const obj = a as Record<string, unknown>;
    const cleanUrl = safeUrl(typeof obj.url === "string" ? obj.url : "", "");
    if (!cleanUrl) continue;
    const kind =
      obj.kind === "image" || obj.kind === "document" || obj.kind === "video" ? obj.kind : "document";
    out.push({
      name: typeof obj.name === "string" ? obj.name.trim().slice(0, 160) : "attachment",
      url: cleanUrl,
      mimeType: typeof obj.mimeType === "string" ? obj.mimeType.trim().slice(0, 100) : "application/octet-stream",
      sizeBytes: typeof obj.sizeBytes === "number" && Number.isFinite(obj.sizeBytes) ? obj.sizeBytes : undefined,
      kind,
    });
  }
  return out;
}

/** Strip HTML tags to create a plain-text snippet for previews, notifications, and search. */
export function stripHtmlToText(raw: string | null | undefined, maxLen = 300): string {
  if (!raw || typeof raw !== "string") return "";
  const decoded = decodeChaupalContent(raw).body;
  const plain = decoded
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > maxLen ? `${plain.slice(0, maxLen).trim()}…` : plain;
}

/**
 * Encode v2 post metadata envelope + sanitized body into `chaupal_posts.content`
 * so all 7 post types, references, attachments, edit history, and editorial reposts
 * persist cleanly even before migration 052 adds dedicated columns.
 */
export function encodeChaupalContent(body: string, envelope?: Partial<ChaupalPostEnvelope> | null): string {
  const cleanBody = sanitizeChaupalHtml(body);
  if (!envelope) return cleanBody;

  const normalized: ChaupalPostEnvelope = {
    v: 2,
    postType: normalizePostType(envelope.postType),
    ...(envelope.title ? { title: String(envelope.title).trim().slice(0, 240) } : {}),
    ...(envelope.topic ? { topic: String(envelope.topic).trim().slice(0, 80) } : {}),
    ...(envelope.roomId ? { roomId: String(envelope.roomId).trim() } : {}),
    ...(envelope.hashtags?.length ? { hashtags: envelope.hashtags.slice(0, 20) } : {}),
    ...(envelope.references?.length ? { references: sanitizeReferences(envelope.references) } : {}),
    ...(envelope.attachments?.length ? { attachments: sanitizeAttachments(envelope.attachments) } : {}),
    ...(envelope.videoUrls?.length
      ? { videoUrls: envelope.videoUrls.map((u) => toSafeVideoEmbedUrl(u)).filter((u): u is string => Boolean(u)).slice(0, 5) }
      : {}),
    ...(envelope.editorialSource ? { editorialSource: envelope.editorialSource } : {}),
    ...(envelope.analysis ? { analysis: envelope.analysis } : {}),
    ...(envelope.debate ? { debate: envelope.debate } : {}),
    ...(envelope.experience ? { experience: envelope.experience } : {}),
    ...(envelope.resource ? { resource: envelope.resource } : {}),
    ...(envelope.pollMeta ? { pollMeta: envelope.pollMeta } : {}),
    ...(envelope.revisions?.length ? { revisions: envelope.revisions.slice(-15) } : {}),
    ...(envelope.editedAt ? { editedAt: envelope.editedAt } : {}),
    ...(envelope.archivedAt ? { archivedAt: envelope.archivedAt } : {}),
  };

  let encodedJson = JSON.stringify(normalized);
  // Protect HTML comment termination
  encodedJson = encodedJson.replace(/-->/g, "--\\u003e");
  if (encodedJson.length > MAX_ENVELOPE_JSON_BYTES) {
    // Trim revisions first if payload gets large
    const trimmed = { ...normalized, revisions: normalized.revisions?.slice(-5) };
    encodedJson = JSON.stringify(trimmed).replace(/-->/g, "--\\u003e");
  }

  return `${ENVELOPE_START}${encodedJson}${ENVELOPE_END}\n${cleanBody}`;
}

/** Decode v2 envelope (if present) and sanitized body from `chaupal_posts.content`. */
export function decodeChaupalContent(raw: string | null | undefined): {
  envelope: ChaupalPostEnvelope | null;
  body: string;
} {
  if (!raw || typeof raw !== "string") {
    return { envelope: null, body: "" };
  }
  if (!raw.startsWith(ENVELOPE_START)) {
    return { envelope: null, body: raw };
  }
  const endIdx = raw.indexOf(ENVELOPE_END, ENVELOPE_START.length);
  if (endIdx === -1) {
    return { envelope: null, body: raw };
  }
  const jsonPart = raw.slice(ENVELOPE_START.length, endIdx);
  const body = raw.slice(endIdx + ENVELOPE_END.length).replace(/^\r?\n/, "");
  try {
    const parsed = JSON.parse(jsonPart) as ChaupalPostEnvelope;
    if (parsed && typeof parsed === "object" && parsed.v === 2) {
      return {
        envelope: {
          ...parsed,
          postType: normalizePostType(parsed.postType),
          references: sanitizeReferences(parsed.references),
          attachments: sanitizeAttachments(parsed.attachments),
        },
        body,
      };
    }
  } catch {
    // Malformed envelope falls back to raw body safely
  }
  return { envelope: null, body };
}

/** Parse poll data cleanly without leaking voter IDs. */
export function parsePollData(
  pollQuestion: string | null | undefined,
  pollOptions: unknown,
  pollMeta?: ChaupalPostEnvelope["pollMeta"] | null,
  userVotedOptionId?: string | null
): ChaupalPollData | null {
  if (!pollQuestion || typeof pollQuestion !== "string" || !pollQuestion.trim()) return null;
  const rawArr = Array.isArray(pollOptions) ? pollOptions : [];
  const options: ChaupalPollOption[] = [];

  for (let i = 0; i < rawArr.length && i < 10; i++) {
    const entry = rawArr[i];
    if (typeof entry === "string") {
      options.push({ id: `opt-${i + 1}`, text: entry.trim().slice(0, 140), votes: 0 });
    } else if (entry && typeof entry === "object") {
      const obj = entry as Record<string, unknown>;
      const text = String(obj.text ?? obj.label ?? "").trim().slice(0, 140);
      if (!text) continue;
      const votes = typeof obj.votes === "number" && Number.isFinite(obj.votes) && obj.votes >= 0 ? Math.floor(obj.votes) : 0;
      options.push({
        id: typeof obj.id === "string" && obj.id ? obj.id.slice(0, 40) : `opt-${i + 1}`,
        text,
        votes,
      });
    }
  }

  if (options.length < 2) return null;
  const totalVotes = options.reduce((sum, o) => sum + o.votes, 0);
  const durationHours = pollMeta?.durationHours && pollMeta.durationHours > 0 ? pollMeta.durationHours : 72;
  const closesAt = pollMeta?.closesAt || new Date(Date.now() + durationHours * 3600_000).toISOString();

  return {
    question: pollQuestion.trim().slice(0, 300),
    options,
    durationHours,
    closesAt,
    closedAt: pollMeta?.closedAt ?? null,
    totalVotes,
    userVotedOptionId: userVotedOptionId ?? null,
    resultVisibility: pollMeta?.resultVisibility || "after_vote_or_close",
    allowVoteChange: false,
  };
}

/** Determine whether a poll has closed. */
export function isPollClosed(poll: Pick<ChaupalPollData, "closesAt" | "closedAt"> | null | undefined, nowMs = Date.now()): boolean {
  if (!poll) return true;
  if (poll.closedAt) return true;
  const closeMs = Date.parse(poll.closesAt);
  if (!Number.isFinite(closeMs)) return false;
  return nowMs >= closeMs;
}

/**
 * D-09: Active Discussion-Based Feed Ranking
 * Deterministic, transparent, zero popularity/likes/followers!
 *
 * Rules:
 * - Pinned posts remain at top (sorted by recency).
 * - New posts (< 24h old) receive an initial visibility boost so new ideas aren't buried.
 * - Recent valid unique discussion activity boosts score (capped to prevent spam/self-bumping).
 * - Older quiet discussions decay smoothly over time.
 */
export function computeActiveDiscussionScore(input: {
  createdAt: string;
  lastActivityAt?: string | null;
  commentsCount: number;
  uniqueCommentersCount?: number;
  isPinned?: boolean;
  nowMs?: number;
}): number {
  const now = input.nowMs ?? Date.now();
  const createdMs = Date.parse(input.createdAt) || now;
  const activityMs = Date.parse(input.lastActivityAt || input.createdAt) || createdMs;

  const ageHours = Math.max(0, (now - createdMs) / 3600_000);
  const idleHours = Math.max(0, (now - activityMs) / 3600_000);

  // Initial visibility window for newly published ideas (0–24h)
  const newPostBoost = ageHours <= 24 ? (24 - ageHours) * 2.0 : 0;

  // Unique participant signal (capped at 12 so no single viral thread dominates forever)
  const effectiveParticipants = Math.min(
    12,
    Math.max(0, input.uniqueCommentersCount ?? Math.min(input.commentsCount, 6))
  );
  const activitySignal = effectiveParticipants * 6 + Math.min(input.commentsCount, 20) * 1.2;

  // Time decay based on last valid activity (not creation) so active dialogue rises naturally
  const decayed = (activitySignal + newPostBoost) / Math.pow(idleHours + 2, 0.72);
  const pinnedBonus = input.isPinned ? 100000 : 0;

  return Number((pinnedBonus + decayed).toFixed(4));
}

export function sortPostsByActiveDiscussion(posts: ChaupalPostItem[]): ChaupalPostItem[] {
  return [...posts].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    if (b.activeScore !== a.activeScore) return b.activeScore - a.activeScore;
    return Date.parse(b.lastActivityAt || b.createdAt) - Date.parse(a.lastActivityAt || a.createdAt);
  });
}

/**
 * D-06: Build a cycle-safe threaded comment tree.
 * If a parent comment was soft-deleted (content === DELETED_COMMENT_PLACEHOLDER),
 * valid child replies are preserved intact under the placeholder node!
 */
export function buildCommentTree(
  rows: Array<{
    id: string;
    post_id: string;
    parent_id?: string | null;
    content: string;
    media_url?: string | null;
    created_at: string;
    updated_at?: string | null;
    author?: ChaupalCommentNode["author"] | ChaupalCommentNode["author"][] | null;
  }>
): ChaupalCommentNode[] {
  const byId = new Map<string, ChaupalCommentNode>();

  for (const row of rows) {
    const rawAuthor = Array.isArray(row.author) ? row.author[0] : row.author;
    const isDeleted = row.content === DELETED_COMMENT_PLACEHOLDER;
    const createdAt = row.created_at;
    const updatedAt = row.updated_at || row.created_at;

    byId.set(row.id, {
      id: row.id,
      postId: row.post_id,
      parentId: row.parent_id && row.parent_id !== row.id ? row.parent_id : null,
      content: row.content,
      mediaUrl: isDeleted ? null : row.media_url ?? null,
      isDeleted,
      isEdited: !isDeleted && updatedAt !== createdAt && Date.parse(updatedAt) - Date.parse(createdAt) > 2000,
      createdAt,
      updatedAt,
      author: isDeleted ? null : rawAuthor ?? null,
      replies: [],
    });
  }

  const roots: ChaupalCommentNode[] = [];

  // Cycle protection helper
  const createsCycle = (nodeId: string, targetParentId: string): boolean => {
    let cursor: string | null = targetParentId;
    const visited = new Set<string>([nodeId]);
    while (cursor) {
      if (visited.has(cursor)) return true;
      visited.add(cursor);
      const parent = byId.get(cursor);
      cursor = parent?.parentId ?? null;
    }
    return false;
  };

  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId) && !createsCycle(node.id, node.parentId)) {
      byId.get(node.parentId)!.replies.push(node);
    } else {
      roots.push(node);
    }
  }

  // Sort root comments chronologically; replies chronologically too for readable dialogue
  const sortAsc = (list: ChaupalCommentNode[]) => {
    list.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    for (const item of list) {
      if (item.replies.length > 0) sortAsc(item.replies);
    }
  };
  sortAsc(roots);
  return roots;
}

/** Validate a relative internal link destination so notifications never open arbitrary schemes. */
export function formatRelativeTimeHi(dateString: string): string {
  const ts = Date.parse(dateString);
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "अभी";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} मिनट पहले`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} घंटे पहले`;
  if (diffSec < 172800) return "कल";
  if (diffSec < 2592000) return `${Math.floor(diffSec / 86400)} दिन पहले`;
  return new Date(ts).toLocaleDateString("hi-IN", { day: "numeric", month: "short", year: "numeric" });
}
