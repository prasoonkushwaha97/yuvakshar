import type { Profile } from "@/store/types";

/**
 * Immutable account ID of the official Yuvakshar institutional profile (@yuvakshar).
 * Only this account ID may own or retain the reserved `yuvakshar` username.
 */
export const OFFICIAL_YUVAKSHAR_USER_ID = "2ffe02cb-b76e-4b4b-a1ba-65b5f3529c46";

export const RESERVED_USERNAME_CATEGORIES = {
  brand: ["yuvakshar", "official"],
  administrative: [
    "admin",
    "administrator",
    "founder",
    "editor",
    "editorial",
    "newsroom",
    "moderator",
    "staff",
    "team",
    "security",
  ],
  system: [
    "root",
    "system",
    "support",
    "help",
    "api",
    "dashboard",
    "cms",
    "user",
    "users",
    "profile",
    "profiles",
    "account",
  ],
  publicRoutes: [
    "login",
    "logout",
    "signup",
    "register",
    "settings",
    "notifications",
    "home",
    "about",
    "contact",
    "privacy",
    "terms",
    "search",
    "news",
    "article",
    "articles",
    "magazine",
    "chaupal",
    "community",
  ],
} as const;

export const RESERVED_USERNAMES: readonly string[] = Array.from(
  new Set([
    ...RESERVED_USERNAME_CATEGORIES.brand,
    ...RESERVED_USERNAME_CATEGORIES.administrative,
    ...RESERVED_USERNAME_CATEGORIES.system,
    ...RESERVED_USERNAME_CATEGORIES.publicRoutes,
  ])
);

export function normalizeUsernameInput(raw: string | null | undefined): string {
  return (raw || "").trim().toLowerCase();
}

export function isUsernameReservedForUser(
  rawUsername: string | null | undefined,
  actorUserId?: string | null
): boolean {
  const lower = normalizeUsernameInput(rawUsername);
  if (!lower) return false;
  if (lower === "yuvakshar" && actorUserId && actorUserId === OFFICIAL_YUVAKSHAR_USER_ID) {
    return false;
  }
  return RESERVED_USERNAMES.includes(lower);
}

export function validateUsername(
  username: string,
  actorUserId?: string | null
): { valid: boolean; error?: string } {
  const trimmed = (username || "").trim();
  if (!trimmed) return { valid: false, error: "उपयोगकर्ता नाम आवश्यक है (Username is required)." };

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      error: "उपयोगकर्ता नाम में रिक्त स्थान नहीं हो सकता (Spaces are not allowed).",
    };
  }

  const lower = trimmed.toLowerCase();

  if (lower.length < 3 || lower.length > 30) {
    return {
      valid: false,
      error: "उपयोगकर्ता नाम 3 से 30 वर्णों के बीच होना चाहिए (Must be 3–30 characters).",
    };
  }

  if (!/^[a-z0-9_.-]+$/.test(lower)) {
    return {
      valid: false,
      error:
        "केवल अंग्रेज़ी अक्षर, अंक, अंडरस्कोर (_), बिंदु (.) और हाइफ़न (-) अनुमत हैं।",
    };
  }

  if (isUsernameReservedForUser(lower, actorUserId)) {
    return {
      valid: false,
      error: "यह उपयोगकर्ता नाम आरक्षित है (This username is reserved).",
    };
  }

  return { valid: true };
}

export function generateDeterministicUsername(email: string, existingUsernames: Set<string>): string {
  let base = email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '');
  
  if (base.length < 3) base = base.padEnd(3, '0');
  if (base.length > 30) base = base.substring(0, 30);
  
  base = base.replace(/_+/g, '_').replace(/^_/, '').replace(/_$/, '');
  if (base.length < 3) base = base.padEnd(3, '0'); // ensure still >= 3 after trimming
  
  let test = base;
  let counter = 1;
  
  while (existingUsernames.has(test.toLowerCase()) || RESERVED_USERNAMES.includes(test.toLowerCase())) {
    const counterStr = counter.toString();
    const allowedLength = 30 - counterStr.length;
    const truncatedBase = base.substring(0, allowedLength).replace(/_$/, '');
    test = `${truncatedBase}${counterStr}`;
    counter++;
  }
  
  return test;
}

export function generateFallbackUsername(email: string | undefined): string {
  if (!email) {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    return `user_${randomNum}`;
  }
  
  let base = email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '');
  
  if (base.length < 3) base = base.padEnd(3, '0');
  if (base.length > 25) base = base.substring(0, 25);
  
  base = base.replace(/_+/g, '_').replace(/^_/, '').replace(/_$/, '');
  if (base.length < 3) base = base.padEnd(3, '0'); 
  
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `${base}${randomNum}`;
}

export function getCanonicalProfileUrl(profile: Partial<Profile> | string | null | undefined): string {
  if (!profile) {
    return "#";
  }
  
  if (typeof profile === "string") {
    const trimmed = profile.trim();
    if (trimmed.length >= 2) {
      return `/u/${trimmed.toLowerCase()}`;
    }
    return "#";
  }
  
  // Extract slug from the profile object
  const slug = profile.slug
    || profile.username
    || profile.id
    || (profile as Record<string, unknown>).author_username as string | undefined;

  if (
    slug &&
    typeof slug === "string" &&
    slug.trim().length >= 2 &&
    slug !== "unknown" &&
    slug !== "null" &&
    slug !== "undefined"
  ) {
    return `/u/${slug.toLowerCase()}`;
  }
  
  return "#";
}

/**
 * Resolves an incoming identifier (slug, name, or ID) to a canonical profile.
 * Returns the matched profile and a boolean indicating if a redirect is needed.
 */
export function resolveProfileIdentifier(identifier: string, users: Partial<Profile>[]): { profile: Partial<Profile> | null, needsRedirect: boolean } {
  if (!identifier || !users || users.length === 0) {
    return { profile: null, needsRedirect: false };
  }

  const lowerIdentifier = identifier.toLowerCase();
  const normalizedIdentifier = lowerIdentifier.replace(/[-_]/g, "").replace(/\.+$/, "");

  // 1. Priority: Direct slug match
  const matchBySlug = users.find(u => {
    const s = u.slug?.toLowerCase();
    return s === lowerIdentifier || (s && s.replace(/[-_]/g, "") === normalizedIdentifier);
  });
  if (matchBySlug) {
    const needsRedirect = matchBySlug.slug ? matchBySlug.slug !== identifier : false;
    return { profile: matchBySlug, needsRedirect };
  }

  // 2. Priority: Match by username (legacy fallback)
  const matchByUsername = users.find(u => u.username?.toLowerCase() === lowerIdentifier);
  if (matchByUsername) {
    return { profile: matchByUsername, needsRedirect: true };
  }

  // 3. Priority: Name match (e.g. searching "Prasoon Kushwaha")
  const matchByName = users.find(u => {
    const nameSlug = u.name?.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    const nameClean = u.name?.toLowerCase().replace(/[\s-_]/g, "");
    return (nameSlug && nameSlug === lowerIdentifier) || (nameClean && nameClean === normalizedIdentifier) || (u.name && u.name.toLowerCase() === lowerIdentifier);
  });
  if (matchByName) {
    return { profile: matchByName, needsRedirect: true };
  }

  // 4. Last Resort: Internal ID match (UUID)
  const matchById = users.find(u => u.id === identifier);
  if (matchById) {
    return { 
      profile: matchById, 
      needsRedirect: true 
    };
  }

  return { profile: null, needsRedirect: false };
}
