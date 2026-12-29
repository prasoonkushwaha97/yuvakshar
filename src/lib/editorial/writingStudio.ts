/**
 * Pure helpers and configuration for the Yuvakshar Editorial Writing Studio.
 * Safe for both server and client use, and free of external dependencies.
 */

export interface WritingStats {
  words: number;
  characters: number;
  readingMinutes: number;
}

export interface ArticleTypeOption {
  value: string;
  labelHi: string;
  labelEn: string;
}

export interface EditorialChecklistItem {
  id: string;
  labelHi: string;
  descriptionHi: string;
}

export const WRITING_STUDIO_PLACEHOLDERS = {
  coverAdd: "मुख्य तस्वीर जोड़ें",
  headline: "लेख का शीर्षक लिखें...",
  subtitle: "संक्षिप्त परिचय लिखें...",
  body: "अपना लेख यहाँ से लिखना शुरू करें...",
} as const;

export const AUTOSAVE_LABELS_HI = {
  idle: "स्वतः सहेजना चालू",
  unsaved: "असहेजे बदलाव",
  saving: "सहेजा जा रहा है...",
  saved: "सभी बदलाव सुरक्षित हैं",
  error: "बदलाव सुरक्षित नहीं हुए",
  retry: "दोबारा प्रयास करें",
  needsFields: "सहेजने के लिए शीर्षक व लेख लिखें",
} as const;

export const ARTICLE_TYPES: readonly ArticleTypeOption[] = [
  { value: "news", labelHi: "समाचार", labelEn: "News" },
  { value: "analysis", labelHi: "विश्लेषण", labelEn: "Analysis" },
  { value: "opinion", labelHi: "विचार", labelEn: "Opinion" },
  { value: "editorial", labelHi: "संपादकीय", labelEn: "Editorial" },
  { value: "feature", labelHi: "फ़ीचर", labelEn: "Feature" },
  { value: "interview", labelHi: "साक्षात्कार", labelEn: "Interview" },
  { value: "report", labelHi: "रिपोर्ट", labelEn: "Report" },
  { value: "fact_check", labelHi: "तथ्य जाँच", labelEn: "Fact Check" },
] as const;

/**
 * Lightweight 10-item pre-publication checklist.
 * All items default to unchecked and are never auto-checked by the app.
 */
export const EDITORIAL_CHECKLIST_ITEMS: readonly EditorialChecklistItem[] = [
  {
    id: "headline_accurate",
    labelHi: "शीर्षक स्पष्ट, सटीक और भ्रामक-रहित है",
    descriptionHi: "तथ्यों के अनुरूप और क्लिकबेट से मुक्त।",
  },
  {
    id: "summary_concise",
    labelHi: "संक्षिप्त परिचय मुख्य बात बताता है",
    descriptionHi: "पाठक को 1–2 वाक्यों में सार समझ आता है।",
  },
  {
    id: "facts_verified",
    labelHi: "मुख्य तथ्य, तिथियाँ और आँकड़े सत्यापित हैं",
    descriptionHi: "जहाँ आवश्यक हो वहाँ विश्वसनीय स्रोत जोड़े गए हैं।",
  },
  {
    id: "quotes_attributed",
    labelHi: "उद्धरण और दावों के स्रोत स्पष्ट हैं",
    descriptionHi: "व्यक्ति, संस्था या दस्तावेज़ का सही उल्लेख।",
  },
  {
    id: "language_checked",
    labelHi: "वर्तनी, व्याकरण और वाक्य-रचना की जाँच हो गई",
    descriptionHi: "देवनागरी/हिंदी और अंग्रेज़ी शब्दों की एकरूपता।",
  },
  {
    id: "category_selected",
    labelHi: "उपयुक्त श्रेणी और लेख का प्रकार चुना गया है",
    descriptionHi: "सही अनुभाग में प्रकाशन सुनिश्चित करें।",
  },
  {
    id: "cover_rights",
    labelHi: "मुख्य तस्वीर और उसका श्रेय/अधिकार सुरक्षित है",
    descriptionHi: "उचित Alt text और कैप्शन जोड़ा गया है।",
  },
  {
    id: "balance_tone",
    labelHi: "भाषा संतुलित, मर्यादित और संपादकीय मानकों के अनुरूप है",
    descriptionHi: "मानहानि या असत्यापित आरोपों से बचाव।",
  },
  {
    id: "formatting_clean",
    labelHi: "उपशीर्षक, अनुच्छेद और लिंक सही ढंग से व्यवस्थित हैं",
    descriptionHi: "मोबाइल और डेस्कटॉप पर पठनीयता की जाँच।",
  },
  {
    id: "seo_reviewed",
    labelHi: "SEO शीर्षक, विवरण और URL स्लग की समीक्षा हो गई",
    descriptionHi: "खोज व सोशल शेयर पूर्वावलोकन साफ़ दिखता है।",
  },
] as const;

export function createInitialChecklistState(): Record<string, boolean> {
  const state: Record<string, boolean> = {};
  for (const item of EDITORIAL_CHECKLIST_ITEMS) {
    state[item.id] = false;
  }
  return state;
}

/**
 * Strips HTML tags and common Markdown syntax so word/character counts reflect
 * visible editorial text across both Devanagari (Hindi) and Latin scripts.
 */
export function extractPlainEditorialText(input: string): string {
  if (!input) return "";
  return input
    // Remove HTML scripts/styles completely
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    // Remove HTML tags
    .replace(/<[^>]+>/g, " ")
    // Replace markdown images with their alt text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, " $1 ")
    // Replace markdown links with their label
    .replace(/\[([^\]]+)\]\([^)]*\)/g, " $1 ")
    // Strip markdown formatting markers without touching Devanagari matras
    .replace(/[`*_~>#]/g, " ")
    // Decode common HTML entities
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    // Normalize whitespace
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Unicode-aware word, character, and reading-time calculation for Hindi & English.
 * Uses ~180 words per minute (appropriate average for Devanagari long-form reading).
 */
export function computeWritingStats(input: string): WritingStats {
  const plain = extractPlainEditorialText(input);
  if (!plain) {
    return { words: 0, characters: 0, readingMinutes: 0 };
  }

  // Split on whitespace and strip standalone punctuation tokens (including Devanagari danda)
  const tokens = plain
    .split(/\s+/)
    .map((t) => t.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, ""))
    .filter((t) => t.length > 0 && /[\p{L}\p{N}\p{M}]/u.test(t));

  const words = tokens.length;
  const characters = [...plain].length;
  const readingMinutes = words > 0 ? Math.max(1, Math.ceil(words / 180)) : 0;

  return { words, characters, readingMinutes };
}

/**
 * Validates user-entered hyperlink URLs to prevent unsafe protocols (e.g. javascript:, data:).
 */
export function validateSafeEditorialUrl(raw: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: "", error: "कृपया URL दर्ज करें।" };
  }

  // Allow relative site paths
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return { valid: true, normalized: trimmed };
  }

  try {
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:" || parsed.protocol === "mailto:") {
      return { valid: true, normalized: parsed.toString() };
    }
    return {
      valid: false,
      normalized: "",
      error: "केवल सुरक्षित http, https या mailto लिंक स्वीकार हैं।",
    };
  } catch {
    return { valid: false, normalized: "", error: "कृपया एक मान्य URL दर्ज करें।" };
  }
}

/**
 * Validates YouTube URLs before embedding inside the editor.
 */
export function validateYoutubeEmbedUrl(raw: string): { valid: boolean; normalized: string; error?: string } {
  const result = validateSafeEditorialUrl(raw);
  if (!result.valid) return result;
  try {
    const parsed = new URL(result.normalized);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const allowed = host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com";
    if (!allowed) {
      return {
        valid: false,
        normalized: "",
        error: "कृपया मान्य YouTube वीडियो लिंक दर्ज करें।",
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, normalized: "", error: "कृपया मान्य YouTube वीडियो लिंक दर्ज करें।" };
  }
}
