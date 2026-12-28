// Pure privacy domain logic — zero Next.js or path-alias imports for direct unit testability.

export const PRIVACY_POLICY_VERSION = "2026-12-28" as const;
export const PRIVACY_POLICY_DATE_HI = "28 दिसंबर 2026" as const;
export const PRIVACY_CONTACT_EMAIL = "yuvakshar.editor@gmail.com" as const;

export const PRIVACY_REQUEST_TYPES = [
  "data_access",
  "data_correction",
  "data_deletion",
  "account_deletion",
  "consent_withdrawal",
  "privacy_complaint",
  "nomination",
  "other_statutory_right",
] as const;

export type PrivacyRequestType = (typeof PRIVACY_REQUEST_TYPES)[number];

export const PRIVACY_REQUEST_STATUSES = [
  "submitted",
  "identity_verification_required",
  "under_review",
  "additional_info_required",
  "approved",
  "in_progress",
  "completed",
  "partially_completed",
  "rejected",
  "cancelled",
] as const;

export type PrivacyRequestStatus = (typeof PRIVACY_REQUEST_STATUSES)[number];

export const PRIVACY_COMPLAINT_CATEGORIES = [
  "unauthorized_disclosure",
  "incorrect_information",
  "account_security",
  "data_deletion",
  "consent_issue",
  "childrens_privacy",
  "data_processing",
  "other",
] as const;

export type PrivacyComplaintCategory = (typeof PRIVACY_COMPLAINT_CATEGORIES)[number];

export const CONSENT_PURPOSE_KEYS = [
  "optional_email",
  "newsletter",
  "browser_push",
  "promotional_comms",
  "non_essential_analytics",
] as const;

export type ConsentPurposeKey = (typeof CONSENT_PURPOSE_KEYS)[number];

export const PRIVACY_REQUEST_TYPE_LABELS: Record<PrivacyRequestType, { hi: string; en: string }> = {
  data_access: { hi: "व्यक्तिगत डेटा पहुँच व प्रति", en: "Personal Data Access & Copy" },
  data_correction: { hi: "व्यक्तिगत जानकारी सुधार", en: "Data Correction" },
  data_deletion: { hi: "विशिष्ट डेटा निष्कासन", en: "Specific Data Deletion" },
  account_deletion: { hi: "खाता समाप्ति अनुरोध", en: "Account Deletion" },
  consent_withdrawal: { hi: "सहमति वापसी", en: "Consent Withdrawal" },
  privacy_complaint: { hi: "गोपनीयता शिकायत", en: "Privacy Complaint" },
  nomination: { hi: "नामांकन अधिकार", en: "Nomination Right" },
  other_statutory_right: { hi: "अन्य वैधानिक अधिकार", en: "Other Statutory Right" },
};

export const PRIVACY_STATUS_LABELS: Record<PrivacyRequestStatus, { hi: string; en: string }> = {
  submitted: { hi: "प्रस्तुत", en: "Submitted" },
  identity_verification_required: { hi: "पहचान सत्यापन आवश्यक", en: "Identity Verification Required" },
  under_review: { hi: "समीक्षाधीन", en: "Under Review" },
  additional_info_required: { hi: "अतिरिक्त जानकारी आवश्यक", en: "Additional Info Required" },
  approved: { hi: "स्वीकृत", en: "Approved" },
  in_progress: { hi: "प्रक्रियाधीन", en: "In Progress" },
  completed: { hi: "पूर्ण", en: "Completed" },
  partially_completed: { hi: "आंशिक रूप से पूर्ण", en: "Partially Completed" },
  rejected: { hi: "अस्वीकृत", en: "Rejected" },
  cancelled: { hi: "निरस्त", en: "Cancelled" },
};

export const PRIVACY_COMPLAINT_CATEGORY_LABELS: Record<PrivacyComplaintCategory, { hi: string; en: string }> = {
  unauthorized_disclosure: { hi: "अनधिकृत प्रकटीकरण", en: "Unauthorized Disclosure" },
  incorrect_information: { hi: "त्रुटिपूर्ण व्यक्तिगत जानकारी", en: "Incorrect Information" },
  account_security: { hi: "खाता सुरक्षा चिंता", en: "Account Security Concern" },
  data_deletion: { hi: "डेटा हटाने संबंधी शिकायत", en: "Data Deletion Concern" },
  consent_issue: { hi: "सहमति संबंधी समस्या", en: "Consent Issue" },
  childrens_privacy: { hi: "बच्चों की निजता", en: "Children's Privacy" },
  data_processing: { hi: "डेटा संसाधन संबंधी शिकायत", en: "Data Processing Concern" },
  other: { hi: "अन्य गोपनीयता शिकायत", en: "Other Privacy Complaint" },
};

export const CONSENT_PURPOSE_LABELS: Record<
  ConsentPurposeKey,
  { hi: string; en: string; descHi: string; descEn: string; available: boolean }
> = {
  optional_email: {
    hi: "वैकल्पिक ईमेल सूचनाएँ",
    en: "Optional Email Communications",
    descHi: "नए लेख, संपादकीय अपडेट एवं प्लेटफ़ॉर्म से जुड़े वैकल्पिक ईमेल संदेश। आवश्यक खाता सुरक्षा संदेश इस विकल्प से बंद नहीं होते।",
    descEn: "Optional updates and editorial highlights by email. Essential security alerts remain active.",
    available: true,
  },
  newsletter: {
    hi: "समाचारपत्रिका (न्यूज़लेटर)",
    en: "Newsletter Updates",
    descHi: "समय-समय पर विशेष अंक व चयनित रचनाओं का संकलन (सेवा उपलब्ध होने पर)।",
    descEn: "Periodic digest of selected articles and magazine editions when available.",
    available: true,
  },
  browser_push: {
    hi: "ब्राउज़र पुश सूचनाएँ",
    en: "Browser Push Notifications",
    descHi: "ब्रेकिंग समाचार, नए अंक एवं चौपाल गतिविधियों की वैकल्पिक डिवाइस सूचनाएँ।",
    descEn: "Optional browser notifications for news, magazine issues, and Chaupal activity.",
    available: true,
  },
  promotional_comms: {
    hi: "प्रचारात्मक संचार",
    en: "Promotional Communications",
    descHi: "विशेष आयोजनों, साझेदार अभियानों या घोषणाओं से संबंधित वैकल्पिक संदेश।",
    descEn: "Optional messages regarding events, announcements, or special campaigns.",
    available: true,
  },
  non_essential_analytics: {
    hi: "गैर-आवश्यक विश्लेषण व अनुभव सुधार",
    en: "Non-Essential Analytics",
    descHi: "युवाक्षर तृतीय-पक्ष व्यवहार आधारित ट्रैकिंग का उपयोग नहीं करता। यह विकल्प भविष्य के वैकल्पिक विश्लेषण पर आपकी सहमति दर्ज रखता है।",
    descEn: "Yuvakshar does not run third-party behavioral tracking. This records your preference for optional analytics.",
    available: true,
  },
};

const VALID_TRANSITIONS: Record<PrivacyRequestStatus, readonly PrivacyRequestStatus[]> = {
  submitted: [
    "identity_verification_required",
    "under_review",
    "additional_info_required",
    "approved",
    "in_progress",
    "completed",
    "partially_completed",
    "rejected",
    "cancelled",
  ],
  identity_verification_required: [
    "under_review",
    "additional_info_required",
    "approved",
    "in_progress",
    "rejected",
    "cancelled",
  ],
  under_review: [
    "identity_verification_required",
    "additional_info_required",
    "approved",
    "in_progress",
    "completed",
    "partially_completed",
    "rejected",
    "cancelled",
  ],
  additional_info_required: [
    "under_review",
    "approved",
    "in_progress",
    "completed",
    "partially_completed",
    "rejected",
    "cancelled",
  ],
  approved: ["in_progress", "completed", "partially_completed", "rejected", "cancelled"],
  in_progress: ["completed", "partially_completed", "additional_info_required", "rejected", "cancelled"],
  completed: [],
  partially_completed: ["completed"],
  rejected: [],
  cancelled: [],
};

export function canTransitionPrivacyStatus(
  from: PrivacyRequestStatus,
  to: PrivacyRequestStatus
): boolean {
  if (from === to) return true;
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isCancellableByUser(status: PrivacyRequestStatus): boolean {
  return (
    status === "submitted" ||
    status === "identity_verification_required" ||
    status === "under_review" ||
    status === "additional_info_required"
  );
}

export function generatePrivacyReferenceCode(randomBytesHex?: string): string {
  const hex = (randomBytesHex || Math.random().toString(16).slice(2) + Date.now().toString(16))
    .replace(/[^a-f0-9]/gi, "")
    .toUpperCase()
    .slice(0, 8)
    .padEnd(8, "0");
  return `YVX-PRV-${hex}`;
}

const FORBIDDEN_EXPORT_KEYS = new Set([
  "password",
  "password_hash",
  "encrypted_password",
  "access_token",
  "refresh_token",
  "provider_token",
  "provider_refresh_token",
  "secret",
  "mfa_secret",
  "totp_secret",
  "recovery_codes",
  "service_role_key",
  "internal_notes",
  "review_notes",
  "api_key",
  "api_secret",
  "confirmation_token",
  "recovery_token",
]);

/**
 * Recursively strips forbidden sensitive/internal fields from personal data exports.
 * Guarantees passwords, tokens, MFA secrets, recovery codes, and internal notes are NEVER exported.
 */
export function sanitizePrivacyExportPayload<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePrivacyExportPayload(item)) as unknown as T;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_EXPORT_KEYS.has(k.toLowerCase())) continue;
      if (/^(.*_)?(password|secret|token|recovery_code|internal_note|service_role)/i.test(k)) continue;
      out[k] = sanitizePrivacyExportPayload(v);
    }
    return out as T;
  }
  return value;
}

function escapeCsvCell(raw: unknown): string {
  const str = raw === null || raw === undefined ? "" : typeof raw === "object" ? JSON.stringify(raw) : String(raw);
  // Neutralize CSV formula injection (Excel / Sheets)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Flattens sanitized export payload sections into a safe CSV table (section, key_or_index, value).
 */
export function exportPayloadToCsv(payload: Record<string, unknown>): string {
  const sanitized = sanitizePrivacyExportPayload(payload);
  const rows: string[] = ["section,item,field,value"];

  for (const [section, sectionValue] of Object.entries(sanitized)) {
    if (Array.isArray(sectionValue)) {
      sectionValue.forEach((entry, idx) => {
        if (entry && typeof entry === "object") {
          for (const [k, v] of Object.entries(entry as Record<string, unknown>)) {
            rows.push(
              [escapeCsvCell(section), escapeCsvCell(idx + 1), escapeCsvCell(k), escapeCsvCell(v)].join(",")
            );
          }
        } else {
          rows.push([escapeCsvCell(section), escapeCsvCell(idx + 1), escapeCsvCell("value"), escapeCsvCell(entry)].join(","));
        }
      });
    } else if (sectionValue && typeof sectionValue === "object") {
      for (const [k, v] of Object.entries(sectionValue as Record<string, unknown>)) {
        rows.push([escapeCsvCell(section), escapeCsvCell(1), escapeCsvCell(k), escapeCsvCell(v)].join(","));
      }
    } else {
      rows.push([escapeCsvCell(section), escapeCsvCell(1), escapeCsvCell("value"), escapeCsvCell(sectionValue)].join(","));
    }
  }

  return rows.join("\n");
}

export function isValidPrivacyEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.trim().length <= 254;
}

export function getPrivacyRequestMigrationMissingMessage(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = String((err as { code?: unknown }).code || "");
  const msg = String((err as { message?: unknown }).message || "").toLowerCase();
  return code === "42P01" || code === "PGRST205" || msg.includes("does not exist") || msg.includes("schema cache");
}
