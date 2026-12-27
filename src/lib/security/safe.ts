/**
 * Shared security and validation utilities for Yuvakshar.
 * Keep pure and zero-dependency so both Server and Client code can import safely.
 */

export const CANONICAL_SITE_URL = "https://www.yuvakshar.tech";

const ALLOWED_REDIRECT_HOSTS = new Set([
  "www.yuvakshar.tech",
  "yuvakshar.tech",
  "localhost:3000",
  "127.0.0.1:3000",
]);

const ALLOWED_EMBED_HOSTS = new Set([
  "www.youtube.com",
  "youtube.com",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
  "player.vimeo.com",
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Validates that a redirect target is a safe same-origin relative path.
 * Blocks protocol-relative URLs (//evil.com), backslashes (/\evil.com),
 * control characters, and absolute schemes.
 */
export function safeRelativeRedirect(raw: string | null | undefined, fallback = "/"): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;
  try {
    const parsed = new URL(trimmed, CANONICAL_SITE_URL);
    if (parsed.origin !== CANONICAL_SITE_URL) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Validates an x-forwarded-host value against a strict host allowlist.
 */
export function safeForwardedOrigin(forwardedHost: string | null | undefined, fallbackOrigin: string): string {
  if (!forwardedHost || typeof forwardedHost !== "string") return fallbackOrigin;
  const host = forwardedHost.split(",")[0].trim().toLowerCase();
  if (ALLOWED_REDIRECT_HOSTS.has(host)) {
    const proto = host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
    return `${proto}://${host}`;
  }
  return fallbackOrigin;
}

/**
 * Validates user-supplied URLs for href/src attributes.
 * Allows relative paths (single leading `/`) or `https:`/`http:` URLs.
 * Rejects `javascript:`, `data:`, `vbscript:`, `file:`, and protocol-relative URLs.
 */
export function safeUrl(raw: string | null | undefined, fallback = "#"): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Validates iframe embed URLs against an explicit host allowlist (YouTube/Vimeo)
 * and enforces HTTPS. Returns null for disallowed or malformed URLs.
 */
export function safeEmbedUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (!ALLOWED_EMBED_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Sanitizes user input before interpolation into PostgREST `.or()` / `.ilike()` filters.
 * Strips filter grammar delimiters (`,`, `(`, `)`, `*`, `\`) and escapes LIKE wildcards (`%`, `_`).
 * Also enforces Unicode NFC normalization for consistent Devanagari matching.
 */
export function sanitizePostgrestSearch(raw: string | null | undefined, maxLength = 100): string {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[,()"'\\:*]/g, " ")
    .replace(/%/g, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * Checks whether a value is a valid RFC-4122-shaped UUID string.
 */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Filters an arbitrary array down to valid UUID strings.
 */
export function filterUuids(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return values.filter(isUuid).map((v) => v.trim());
}

/**
 * Escapes HTML special characters to prevent XSS when serializing text/attributes.
 */
export function escapeHtml(raw: string | null | undefined): string {
  if (raw == null) return "";
  return String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Safely serializes JSON-LD payloads for insertion into `<script type="application/ld+json">`.
 * Escapes `<`, `>`, `&`, and line/paragraph separators to prevent script-tag breakout.
 */
export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * Extracts a validated Supabase Storage object path inside the expected bucket,
 * rejecting path traversal segments (`..`) and unexpected hosts.
 */
export function extractStorageObjectPath(
  fileUrl: string | null | undefined,
  bucketName: string,
  supabaseUrl?: string
): string | null {
  if (!fileUrl || typeof fileUrl !== "string" || !bucketName) return null;
  try {
    const parsed = new URL(fileUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (supabaseUrl) {
      const expectedHost = new URL(supabaseUrl).host;
      if (parsed.host !== expectedHost) return null;
    }
    const marker = `/storage/v1/object/public/${bucketName}/`;
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    const rawPath = decodeURIComponent(parsed.pathname.slice(idx + marker.length));
    if (!rawPath || rawPath.startsWith("/") || rawPath.includes("..") || rawPath.includes("\\")) {
      return null;
    }
    return rawPath;
  } catch {
    return null;
  }
}

/**
 * Canonical role rank hierarchy (lower number = higher privilege).
 * Unknown roles receive `null` and must be denied privileged actions.
 */
export const ROLE_RANKS: Record<string, number> = {
  founder: 0,
  admin: 1,
  editor: 2,
  member: 3,
};

export const VALID_ROLES = ["Founder", "Admin", "Editor", "Member"] as const;
export type CanonicalRole = (typeof VALID_ROLES)[number];

export const ROLE_LABELS_HI: Record<CanonicalRole, string> = {
  Founder: "संस्थापक",
  Admin: "प्रशासक",
  Editor: "संपादक",
  Member: "सदस्य",
};

export function normalizeRoleSlug(role: string | null | undefined): string | null {
  if (!role || typeof role !== "string") return null;
  const slug = role.trim().toLowerCase();
  // Temporary backwards compatibility: legacy Subscriber maps to Member with standard member rights only
  if (slug === "subscriber") return "member";
  return Object.prototype.hasOwnProperty.call(ROLE_RANKS, slug) ? slug : null;
}

export function getCanonicalRoleName(role: string | null | undefined): CanonicalRole | null {
  const slug = normalizeRoleSlug(role);
  if (!slug) return null;
  return VALID_ROLES.find((r) => r.toLowerCase() === slug) ?? null;
}

export function getRoleLabelHi(role: string | null | undefined): string {
  const canonical = getCanonicalRoleName(role);
  return canonical ? ROLE_LABELS_HI[canonical] : "सदस्य";
}

export function getRoleRank(role: string | null | undefined): number | null {
  const slug = normalizeRoleSlug(role);
  if (!slug) return null;
  return ROLE_RANKS[slug];
}

/**
 * Returns true strictly for canonical Newsroom CMS staff roles: Founder, Admin, or Editor.
 * Ordinary Members, legacy Subscribers, unknown roles, and unauthenticated users return false.
 */
export function canAccessNewsroomCms(role: string | null | undefined): boolean {
  const slug = normalizeRoleSlug(role);
  return slug === "founder" || slug === "admin" || slug === "editor";
}

/**
 * Returns true strictly when `actorRole` outranks `targetRole`.
 * Founders can manage lower ranks (and only another Founder via explicit DB safeguard).
 * Unknown roles always return false.
 */
export function canManageRole(actorRole: string | null | undefined, targetRole: string | null | undefined): boolean {
  const actorRank = getRoleRank(actorRole);
  const targetRank = getRoleRank(targetRole);
  if (actorRank === null || targetRank === null) return false;
  if (actorRank > ROLE_RANKS.admin) return false;
  return actorRank < targetRank;
}

/**
 * Validates that a CSS hex color matches #RGB or #RRGGBB.
 */
export function safeHexColor(raw: string | null | undefined, fallback: string): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed) ? trimmed : fallback;
}
