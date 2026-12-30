/**
 * Canonical Institutional Partnership Domain Types, Validators & SVG Sanitizer.
 * Preserves the authentic Kaalchakra partner identity as fallback when
 * Migration 071 is pending or public.partners has zero seeded records.
 */

export type PartnerStatus = "draft" | "published" | "archived";

export interface CollaborationTypeOption {
  id: string;
  labelHi: string;
  labelEn: string;
}

export const COLLABORATION_TYPE_OPTIONS: readonly CollaborationTypeOption[] = [
  {
    id: "media_collaboration",
    labelHi: "मीडिया सहयोग",
    labelEn: "Media Collaboration",
  },
  {
    id: "content_collaboration",
    labelHi: "सामग्री सहयोग",
    labelEn: "Content Collaboration",
  },
  {
    id: "joint_editorial_projects",
    labelHi: "संयुक्त संपादकीय परियोजनाएँ",
    labelEn: "Joint Editorial Projects",
  },
  {
    id: "public_interest_dialogue",
    labelHi: "जनहित संवाद",
    labelEn: "Public Interest Dialogue",
  },
  {
    id: "research_education",
    labelHi: "शोध एवं शिक्षा सहयोग",
    labelEn: "Research & Education",
  },
  {
    id: "cultural_outreach",
    labelHi: "सांस्कृतिक सहभागिता",
    labelEn: "Cultural Outreach",
  },
] as const;

export const COLLABORATION_TYPE_MAP: Record<string, CollaborationTypeOption> =
  COLLABORATION_TYPE_OPTIONS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<string, CollaborationTypeOption>
  );

export function getCollaborationLabel(idOrLabel: string, locale: "hi" | "en"): string {
  const match = COLLABORATION_TYPE_MAP[idOrLabel];
  if (!match) return idOrLabel;
  return locale === "en" ? match.labelEn : match.labelHi;
}

export interface PartnerRecord {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  descriptionHi: string | null;
  descriptionEn: string | null;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  logoAlt: string;
  websiteUrl: string | null;
  collaborationTypes: string[];
  displayOrder: number;
  isActive: boolean;
  status: PartnerStatus;
  createdAt: string;
  updatedAt: string;
}

/** Authentic preserved record for Kaalchakra (used strictly as fallback if DB has 0 rows pre-071). */
export const KAALCHAKRA_PARTNER_FALLBACK: PartnerRecord = {
  id: "fallback-kaalchakra",
  name: "कालचक्र",
  slug: "kaalchakra",
  tagline: "खबर नहीं, हकीकत",
  descriptionHi:
    "कालचक्र एक प्रमुख डिजिटल मीडिया प्लेटफॉर्म है जो सत्यनिष्ठ पत्रकारिता और गहरी जांच रिपोर्टिंग के लिए जाना जाता है। यह मंच केवल सतही खबरों से आगे बढ़कर सामाजिक, राजनीतिक और आर्थिक वास्तविकताओं को सामने लाता है, ताकि समाज को एक निष्पक्ष और पारदर्शी दृष्टिकोण मिल सके।",
  descriptionEn:
    "Kaalchakra is a digital media platform known for principled journalism and in-depth investigative reporting. Moving beyond surface-level news, it highlights social, political, and economic realities to foster a fair and transparent public perspective.",
  logoUrl: "/images/partners/kaalchakra-logo.svg",
  logoDarkUrl: null,
  logoAlt: "कालचक्र लोगो",
  websiteUrl: "https://www.thekaalchakra.com/hindi",
  collaborationTypes: [
    "media_collaboration",
    "content_collaboration",
    "joint_editorial_projects",
    "public_interest_dialogue",
  ],
  displayOrder: 1,
  isActive: true,
  status: "published",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

export function slugifyPartnerName(raw: string): string {
  const ascii = raw
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  if (ascii.length >= 2) return ascii;
  return `partner-${Date.now().toString(36)}`;
}

export function validatePartnerWebsiteUrl(raw?: string | null): { valid: boolean; url: string | null } {
  const val = String(raw || "").trim();
  if (!val) return { valid: true, url: null };
  try {
    const parsed = new URL(val);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { valid: false, url: null };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, url: null };
  }
}

export function validatePartnerLogoUrl(raw?: string | null): { valid: boolean; url: string | null } {
  const val = String(raw || "").trim();
  if (!val) return { valid: true, url: null };
  if (val.startsWith("/") && !val.startsWith("//")) {
    return { valid: true, url: val.slice(0, 1000) };
  }
  return validatePartnerWebsiteUrl(val);
}

/**
 * Strict SVG sanitizer for uploaded partner logos:
 * Rejects DOCTYPE/ENTITY declarations, strips scripts, foreignObject, iframes,
 * inline event handlers (on*), and dangerous URI schemes (javascript:/data:/external refs).
 */
export function sanitizeSvgContent(rawSvg: string): { ok: boolean; svg?: string; error?: string } {
  if (!rawSvg || typeof rawSvg !== "string") {
    return { ok: false, error: "SVG फ़ाइल खाली है।" };
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(rawSvg)) {
    return { ok: false, error: "असुरक्षित SVG XML घोषणा (DOCTYPE/ENTITY) अस्वीकृत है।" };
  }
  if (!/<svg[\s>]/i.test(rawSvg) || !/<\/svg\s*>/i.test(rawSvg)) {
    return { ok: false, error: "अमान्य SVG संरचना।" };
  }

  let cleaned = rawSvg
    // Remove script, foreignObject, iframe, object, embed, style with imports
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<script[^>]*\/>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[^>]*\/?>/gi, "")
    // Remove inline event handlers (onclick, onload, onerror, etc.)
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    // Remove javascript:/vbscript:/data: in href / xlink:href / src
    .replace(/\s+(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript|vbscript|data|https?):[^"]*"|'\s*(?:javascript|vbscript|data|https?):[^']*')/gi, "")
    .replace(/\s+src\s*=\s*(?:"[^"]*"|'[^']*')/gi, "");

  // Reject any remaining <script or javascript: token
  if (/<script|javascript:|vbscript:/i.test(cleaned)) {
    return { ok: false, error: "असुरक्षित स्क्रिप्ट सामग्री के कारण SVG अस्वीकृत।" };
  }

  // Ensure trimmed output
  cleaned = cleaned.trim();
  return { ok: true, svg: cleaned };
}

export function normalizePartnerStatus(raw: unknown): PartnerStatus {
  const val = String(raw || "").trim().toLowerCase();
  if (val === "draft" || val === "archived" || val === "published") return val;
  return "published";
}
