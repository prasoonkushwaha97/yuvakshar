/**
 * Shared configuration for Yuvakshar's Communication Centre (/contact & /admin/contact-messages).
 * Contains only verified institutional contact information (no fabricated phones, addresses,
 * departments, or unverified response-time promises).
 */

export const OFFICIAL_CONTACT_EMAIL = "yuvakshar.editor@gmail.com" as const;

export const MAX_CONTACT_NAME_LEN = 150;
export const MAX_CONTACT_EMAIL_LEN = 254;
export const MAX_CONTACT_SUBJECT_LEN = 200;
export const MAX_CONTACT_MESSAGE_LEN = 5000;
export const MAX_CONTACT_URL_LEN = 500;
export const MAX_CONTACT_ORG_LEN = 160;

export type ContactCategoryId =
  | "editorial"
  | "news_tip"
  | "publication"
  | "advertising"
  | "collaboration"
  | "technical"
  | "correction"
  | "privacy"
  | "other";

export interface ContactCategoryConfig {
  id: ContactCategoryId;
  labelHi: string;
  labelEn: string;
  /** Value stored in public.contact_messages.category */
  dbLabel: string;
  /** Redirect to dedicated existing workflow instead of duplicating forms */
  redirectTo?: string;
  /** Optional single contextual field for this communication purpose */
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
    id: "editorial",
    labelHi: "संपादकीय संवाद",
    labelEn: "Editorial Communication",
    dbLabel: "संपादकीय संवाद",
    extraField: {
      kind: "url",
      labelHi: "संबंधित लेख का लिंक (वैकल्पिक)",
      labelEn: "Related article URL (optional)",
      placeholderHi: "https://www.yuvakshar.tech/articles/...",
      placeholderEn: "https://www.yuvakshar.tech/articles/...",
    },
  },
  {
    id: "news_tip",
    labelHi: "समाचार एवं सुझाव",
    labelEn: "News & Suggestions",
    dbLabel: "समाचार एवं सुझाव",
    extraField: {
      kind: "url",
      labelHi: "सहायक स्रोत का लिंक (वैकल्पिक)",
      labelEn: "Supporting source URL (optional)",
      placeholderHi: "https://...",
      placeholderEn: "https://...",
    },
  },
  {
    id: "publication",
    labelHi: "प्रकाशन संबंधी प्रश्न",
    labelEn: "Publication Enquiries",
    dbLabel: "प्रकाशन संबंधी प्रश्न",
    extraField: {
      kind: "url",
      labelHi: "प्रकाशन का लिंक या संदर्भ (वैकल्पिक)",
      labelEn: "Publication URL or reference (optional)",
      placeholderHi: "https://www.yuvakshar.tech/publications/...",
      placeholderEn: "https://www.yuvakshar.tech/publications/...",
    },
  },
  {
    id: "advertising",
    labelHi: "विज्ञापन एवं प्रायोजन",
    labelEn: "Advertising & Sponsorship",
    dbLabel: "विज्ञापन एवं प्रायोजन",
    extraField: {
      kind: "org",
      labelHi: "संस्था / ब्रांड नाम (वैकल्पिक)",
      labelEn: "Organization / brand name (optional)",
      placeholderHi: "संस्था का नाम",
      placeholderEn: "Organization name",
    },
  },
  {
    id: "collaboration",
    labelHi: "संस्थागत सहयोग",
    labelEn: "Institutional Collaboration",
    dbLabel: "संस्थागत सहयोग",
    extraField: {
      kind: "org",
      labelHi: "संस्था का नाम (वैकल्पिक)",
      labelEn: "Organization name (optional)",
      placeholderHi: "विश्वविद्यालय, मंच या संस्था",
      placeholderEn: "University, platform or organization",
    },
  },
  {
    id: "technical",
    labelHi: "तकनीकी सहायता",
    labelEn: "Technical Support",
    dbLabel: "तकनीकी सहायता",
    extraField: {
      kind: "url",
      labelHi: "प्रभावित पृष्ठ का लिंक (वैकल्पिक)",
      labelEn: "Affected page URL (optional)",
      placeholderHi: "https://www.yuvakshar.tech/...",
      placeholderEn: "https://www.yuvakshar.tech/...",
    },
  },
  {
    id: "correction",
    labelHi: "शिकायत एवं सुधार",
    labelEn: "Complaints & Corrections",
    dbLabel: "शिकायत एवं सुधार",
    extraField: {
      kind: "url",
      labelHi: "संबंधित सामग्री का लिंक (वैकल्पिक)",
      labelEn: "Related content URL (optional)",
      placeholderHi: "https://www.yuvakshar.tech/...",
      placeholderEn: "https://www.yuvakshar.tech/...",
    },
  },
  {
    id: "privacy",
    labelHi: "गोपनीयता एवं डेटा अधिकार",
    labelEn: "Privacy & Data Rights",
    dbLabel: "गोपनीयता एवं डेटा अधिकार",
    redirectTo: "/settings/privacy",
  },
  {
    id: "other",
    labelHi: "अन्य",
    labelEn: "Other",
    dbLabel: "अन्य",
  },
] as const;

export const ALLOWED_CONTACT_CATEGORY_IDS = new Set<string>(
  CONTACT_CATEGORIES.map((c) => c.id)
);

export function getContactCategoryById(id: string): ContactCategoryConfig | undefined {
  return CONTACT_CATEGORIES.find((c) => c.id === id);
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
  qHi: string;
  qEn: string;
  aHi: string;
  aEn: string;
  linkHref?: string;
  linkLabelHi?: string;
  linkLabelEn?: string;
}

export const CONTACT_FAQS: readonly ContactFaqItem[] = [
  {
    qHi: "मैं युवाक्षर के लिए लेख कैसे भेज सकता हूँ?",
    qEn: "How can I submit an article to Yuvakshar?",
    aHi: "लेख प्रस्तुत करने के लिए लॉगिन करके लेखन कार्यक्षेत्र का उपयोग करें। आपकी प्रस्तुति संपादकीय समीक्षा के लिए भेजी जाती है।",
    aEn: "Sign in and use the Writing Studio to submit your article. Submissions enter our editorial review workflow.",
    linkHref: "/workspace/articles/new",
    linkLabelHi: "लेख लिखें",
    linkLabelEn: "Open Writing Studio",
  },
  {
    qHi: "किसी लेख में त्रुटि या सुधार की सूचना कैसे दें?",
    qEn: "How can I report an error or request a correction?",
    aHi: "ऊपर 'शिकायत एवं सुधार' विकल्प चुनें और संबंधित लेख का लिंक व आवश्यक विवरण साझा करें।",
    aEn: "Select 'Complaints & Corrections' above and include the relevant article link and supporting details.",
    linkHref: "/editorial-policy",
    linkLabelHi: "संपादकीय नीति देखें",
    linkLabelEn: "View Editorial Policy",
  },
  {
    qHi: "विज्ञापन या प्रायोजन के लिए कैसे संपर्क करें?",
    qEn: "How can I enquire about advertising or sponsorship?",
    aHi: "'विज्ञापन एवं प्रायोजन' श्रेणी चुनकर अपनी आवश्यकता साझा करें। सभी विज्ञापन हमारी विज्ञापन नीति के अधीन हैं।",
    aEn: "Select 'Advertising & Sponsorship' to share your requirements. All placements follow our Advertising Policy.",
    linkHref: "/advertising-policy",
    linkLabelHi: "विज्ञापन नीति देखें",
    linkLabelEn: "View Advertising Policy",
  },
  {
    qHi: "मैं अपने व्यक्तिगत डेटा तक पहुँच या हटाने का अनुरोध कैसे करूँ?",
    qEn: "How do I request access to or deletion of my personal data?",
    aHi: "खाता-संबंधी डेटा अधिकार अनुरोधों के लिए कृपया गोपनीयता एवं डेटा अधिकार केंद्र का उपयोग करें।",
    aEn: "For account-specific data rights requests, please use our dedicated Privacy & Data Rights Centre.",
    linkHref: "/settings/privacy",
    linkLabelHi: "डेटा अधिकार केंद्र",
    linkLabelEn: "Data Rights Centre",
  },
  {
    qHi: "क्या मैं सीधे ईमेल से संपर्क कर सकता हूँ?",
    qEn: "Can I contact the editorial desk directly by email?",
    aHi: `हाँ, आप सीधे ${OFFICIAL_CONTACT_EMAIL} पर ईमेल भेज सकते हैं।`,
    aEn: `Yes, you can email ${OFFICIAL_CONTACT_EMAIL} directly.`,
  },
] as const;
