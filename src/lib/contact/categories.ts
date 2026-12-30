/**
 * Shared configuration for Yuvakshar's Communication Centre (/contact & /admin/contact-messages).
 * Consolidated to exactly 6 official categories with full historical backwards compatibility
 * for legacy category labels stored in public.contact_messages (zero destructive rewrites).
 */

export const OFFICIAL_CONTACT_EMAIL = "yuvakshar.editor@gmail.com" as const;

export const MAX_CONTACT_NAME_LEN = 150;
export const MAX_CONTACT_EMAIL_LEN = 254;
export const MAX_CONTACT_SUBJECT_LEN = 200;
export const MAX_CONTACT_MESSAGE_LEN = 5000;
export const MAX_CONTACT_URL_LEN = 500;
export const MAX_CONTACT_ORG_LEN = 160;

export type ContactCategoryId =
  | "editorial_publishing"
  | "advertising_collaboration"
  | "technical"
  | "correction"
  | "privacy"
  | "other";

export interface ContactCategoryConfig {
  id: ContactCategoryId;
  labelHi: string;
  labelEn: string;
  /** Canonical value stored in public.contact_messages.category for new submissions */
  dbLabel: string;
  /** Historical category labels mapped into this consolidated group for CMS filtering & reporting */
  legacyDbLabels?: readonly string[];
  /** Redirect to dedicated existing workflow instead of duplicating forms */
  redirectTo?: string;
  /** Optional single contextual field shown only when relevant */
  extraField?: {
    kind: "url" | "org";
    labelHi: string;
    labelEn: string;
    placeholderHi: string;
    placeholderEn: string;
  };
}

export const CONTACT_CATEGORIES: readonly ContactCategoryConfig[] = [
  {
    id: "editorial_publishing",
    labelHi: "संपादकीय एवं प्रकाशन",
    labelEn: "Editorial & Publishing",
    dbLabel: "संपादकीय एवं प्रकाशन",
    legacyDbLabels: [
      "संपादकीय संवाद",
      "समाचार एवं सुझाव",
      "प्रकाशन संबंधी प्रश्न",
      "लेख एवं प्रकाशन",
      "संपादकीय",
    ],
    extraField: {
      kind: "url",
      labelHi: "संबंधित लेख का लिंक (वैकल्पिक)",
      labelEn: "Related article link (optional)",
      placeholderHi: "https://www.yuvakshar.tech/articles/...",
      placeholderEn: "https://www.yuvakshar.tech/articles/...",
    },
  },
  {
    id: "advertising_collaboration",
    labelHi: "विज्ञापन एवं सहयोग",
    labelEn: "Advertising & Collaboration",
    dbLabel: "विज्ञापन एवं सहयोग",
    legacyDbLabels: [
      "विज्ञापन एवं प्रायोजन",
      "संस्थागत सहयोग",
      "विज्ञापन",
      "सहयोग",
    ],
    extraField: {
      kind: "org",
      labelHi: "संस्था / ब्रांड नाम (वैकल्पिक)",
      labelEn: "Organization / brand name (optional)",
      placeholderHi: "संस्था का नाम",
      placeholderEn: "Organization name",
    },
  },
  {
    id: "technical",
    labelHi: "तकनीकी सहायता",
    labelEn: "Technical Support",
    dbLabel: "तकनीकी सहायता",
    legacyDbLabels: ["तकनीकी समस्या", "तकनीकी"],
    extraField: {
      kind: "url",
      labelHi: "प्रभावित पृष्ठ का लिंक (वैकल्पिक)",
      labelEn: "Affected page link (optional)",
      placeholderHi: "https://www.yuvakshar.tech/...",
      placeholderEn: "https://www.yuvakshar.tech/...",
    },
  },
  {
    id: "correction",
    labelHi: "शिकायत एवं सुधार",
    labelEn: "Complaints & Corrections",
    dbLabel: "शिकायत एवं सुधार",
    legacyDbLabels: ["सुधार", "शिकायत", "तथ्य सुधार"],
    extraField: {
      kind: "url",
      labelHi: "संबंधित लेख का लिंक (वैकल्पिक)",
      labelEn: "Related article link (optional)",
      placeholderHi: "https://www.yuvakshar.tech/articles/...",
      placeholderEn: "https://www.yuvakshar.tech/articles/...",
    },
  },
  {
    id: "privacy",
    labelHi: "गोपनीयता एवं डेटा अधिकार",
    labelEn: "Privacy & Data Rights",
    dbLabel: "गोपनीयता एवं डेटा अधिकार",
    legacyDbLabels: ["गोपनीयता", "डेटा अधिकार"],
    redirectTo: "/settings/privacy",
  },
  {
    id: "other",
    labelHi: "अन्य",
    labelEn: "Other",
    dbLabel: "अन्य",
    legacyDbLabels: ["सामान्य", "General"],
  },
] as const;

/** Maps legacy category IDs (from older clients/bookmarks) to the consolidated 6 IDs */
const LEGACY_ID_MAP: Record<string, ContactCategoryId> = {
  editorial: "editorial_publishing",
  news_tip: "editorial_publishing",
  publication: "editorial_publishing",
  advertising: "advertising_collaboration",
  collaboration: "advertising_collaboration",
};

export const ALLOWED_CONTACT_CATEGORY_IDS = new Set<string>(
  CONTACT_CATEGORIES.map((c) => c.id)
);

export function getContactCategoryById(id: string): ContactCategoryConfig | undefined {
  const normalized = (id || "").trim();
  const mappedId = LEGACY_ID_MAP[normalized] ?? normalized;
  return CONTACT_CATEGORIES.find((c) => c.id === mappedId);
}

/**
 * Returns the consolidated category config matching either a current dbLabel or legacy dbLabel.
 */
export function resolveConsolidatedCategory(rawLabelOrId?: string | null): ContactCategoryConfig | undefined {
  const val = (rawLabelOrId || "").trim();
  if (!val) return undefined;
  const byId = getContactCategoryById(val);
  if (byId) return byId;
  return CONTACT_CATEGORIES.find(
    (c) => c.dbLabel === val || c.legacyDbLabels?.includes(val)
  );
}

/**
 * Returns all DB category strings (canonical + legacy) for inclusive CMS filtering
 * without altering historical contact_messages records.
 */
export function getCategoryFilterLabels(rawLabelOrId: string): string[] {
  const cat = resolveConsolidatedCategory(rawLabelOrId);
  if (!cat) {
    const clean = rawLabelOrId.trim().slice(0, 100);
    return clean ? [clean] : [];
  }
  return Array.from(new Set([cat.dbLabel, ...(cat.legacyDbLabels ?? [])]));
}

/**
 * Generates a deterministic display reference ID from a real persisted UUID.
 * Never used alone to grant access to private message records.
 */
export function formatContactReference(id: string, createdAt?: string | null): string {
  const year = createdAt ? new Date(createdAt).getUTCFullYear() : new Date().getUTCFullYear();
  const safeYear = Number.isFinite(year) && year >= 2024 ? year : new Date().getUTCFullYear();
  const short = String(id || "").replace(/-/g, "").slice(0, 8).toUpperCase();
  return `YK-${safeYear}-${short || "MSG"}`;
}

export function validateOptionalSafeUrl(raw: string): { valid: boolean; normalized: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, normalized: "" };
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, normalized: "" };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, normalized: "" };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, normalized: "" };
  }
}

export interface ContactFaqItem {
  id: string;
  qHi: string;
  qEn: string;
  aHi: string;
  aEn: string;
  linkHref?: string;
  linkLabelHi?: string;
  linkLabelEn?: string;
  /** Optional contact category to select in the form when the FAQ action is clicked */
  targetCategoryId?: ContactCategoryId;
  actionLabelHi?: string;
  actionLabelEn?: string;
}

export const CONTACT_FAQS: readonly ContactFaqItem[] = [
  {
    id: "submit-article",
    qHi: "लेख कैसे भेजें?",
    qEn: "How can I submit an article?",
    aHi: "लेख प्रस्तुत करने के लिए लॉगिन करके लेखन कार्यक्षेत्र का उपयोग करें। आपकी प्रस्तुति संपादकीय समीक्षा के लिए भेजी जाती है।",
    aEn: "Sign in and use the Writing Studio to submit your article. Submissions enter our editorial review workflow.",
    linkHref: "/workspace/articles/new",
    linkLabelHi: "लेखन कार्यक्षेत्र खोलें",
    linkLabelEn: "Open Writing Studio",
  },
  {
    id: "report-correction",
    qHi: "किसी लेख में त्रुटि या सुधार की सूचना कैसे दें?",
    qEn: "How do I report an error or request a correction?",
    aHi: "'शिकायत एवं सुधार' श्रेणी चुनें और संबंधित लेख का लिंक व आवश्यक विवरण साझा करें।",
    aEn: "Select 'Complaints & Corrections' and include the relevant article link and supporting details.",
    targetCategoryId: "correction",
    actionLabelHi: "शिकायत एवं सुधार चुनें",
    actionLabelEn: "Select Complaints & Corrections",
  },
  {
    id: "advertising-collab",
    qHi: "विज्ञापन या सहयोग के लिए संपर्क कैसे करें?",
    qEn: "How can I enquire about advertising or collaboration?",
    aHi: "'विज्ञापन एवं सहयोग' श्रेणी चुनकर अपनी आवश्यकता साझा करें। सभी विज्ञापन हमारी विज्ञापन नीति के अधीन हैं।",
    aEn: "Select 'Advertising & Collaboration' to share your requirements. All placements follow our Advertising Policy.",
    targetCategoryId: "advertising_collaboration",
    actionLabelHi: "विज्ञापन एवं सहयोग चुनें",
    actionLabelEn: "Select Advertising & Collaboration",
  },
  {
    id: "data-rights",
    qHi: "व्यक्तिगत डेटा तक पहुँच या उसे हटाने का अनुरोध कैसे करें?",
    qEn: "How do I request access to or deletion of my personal data?",
    aHi: "खाता-संबंधी डेटा अधिकार अनुरोधों के लिए कृपया गोपनीयता एवं डेटा अधिकार केंद्र का उपयोग करें।",
    aEn: "For account-specific data rights requests, please use our dedicated Privacy & Data Rights Centre.",
    linkHref: "/settings/privacy",
    linkLabelHi: "डेटा अधिकार केंद्र",
    linkLabelEn: "Data Rights Centre",
  },
  {
    id: "direct-email",
    qHi: "क्या सीधे ईमेल से संपर्क किया जा सकता है?",
    qEn: "Can I contact the editorial desk directly by email?",
    aHi: `हाँ, आप सीधे ${OFFICIAL_CONTACT_EMAIL} पर ईमेल भेज सकते हैं।`,
    aEn: `Yes, you can email ${OFFICIAL_CONTACT_EMAIL} directly.`,
  },
] as const;
