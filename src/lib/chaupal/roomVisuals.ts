/**
 * Understated editorial visual identities for Chaupal Discussion Rooms.
 * Provides refined, typography-led fallbacks (zero generic emojis, zero hotlinked
 * third-party images) whenever a room does not have a CMS-uploaded cover photo.
 */

export interface RoomVisualIdentity {
  key: string;
  monogramHi: string;
  labelEn: string;
  bgClass: string;
  accentClass: string;
  motif:
    | "pillars"
    | "scale"
    | "grid"
    | "book"
    | "columns"
    | "quill"
    | "orbit"
    | "leaf"
    | "globe"
    | "arch"
    | "scroll"
    | "horizon";
}

export const ROOM_VISUAL_MAP: Record<string, RoomVisualIdentity> = {
  "politics-governance": {
    key: "politics-governance",
    monogramHi: "शासन",
    labelEn: "Governance",
    bgClass: "bg-[#F3EFE8] dark:bg-[#1B1D22]",
    accentClass: "text-[#8C3B1A] dark:text-[#E59872]",
    motif: "pillars",
  },
  "constitution-law": {
    key: "constitution-law",
    monogramHi: "विधि",
    labelEn: "Law",
    bgClass: "bg-[#EFECE6] dark:bg-[#1A1C21]",
    accentClass: "text-[#6D4C2F] dark:text-[#D9B596]",
    motif: "scale",
  },
  economy: {
    key: "economy",
    monogramHi: "अर्थ",
    labelEn: "Economy",
    bgClass: "bg-[#ECF0EE] dark:bg-[#171C1B]",
    accentClass: "text-[#2A5C4D] dark:text-[#86BFA9]",
    motif: "grid",
  },
  "education-research": {
    key: "education-research",
    monogramHi: "शोध",
    labelEn: "Research",
    bgClass: "bg-[#EFF0F3] dark:bg-[#1A1C21]",
    accentClass: "text-[#3D4B63] dark:text-[#9BB0D1]",
    motif: "book",
  },
  "journalism-media": {
    key: "journalism-media",
    monogramHi: "प्रेस",
    labelEn: "Media",
    bgClass: "bg-[#F4EEEA] dark:bg-[#1E1A18]",
    accentClass: "text-[#9A3412] dark:text-[#FDBA74]",
    motif: "columns",
  },
  "literature-culture": {
    key: "literature-culture",
    monogramHi: "साहित्य",
    labelEn: "Literature",
    bgClass: "bg-[#F4EFE9] dark:bg-[#1D1B1A]",
    accentClass: "text-[#7A3E3E] dark:text-[#D9A3A3]",
    motif: "quill",
  },
  "science-technology": {
    key: "science-technology",
    monogramHi: "विज्ञान",
    labelEn: "Science",
    bgClass: "bg-[#EDF1F2] dark:bg-[#181C1F]",
    accentClass: "text-[#2B5266] dark:text-[#88BBD4]",
    motif: "orbit",
  },
  environment: {
    key: "environment",
    monogramHi: "पर्यावरण",
    labelEn: "Ecology",
    bgClass: "bg-[#EDF2EE] dark:bg-[#181D19]",
    accentClass: "text-[#2F5E3D] dark:text-[#8CC29B]",
    motif: "leaf",
  },
  "international-relations": {
    key: "international-relations",
    monogramHi: "विश्व",
    labelEn: "Global",
    bgClass: "bg-[#EEF0F2] dark:bg-[#181B20]",
    accentClass: "text-[#354E5C] dark:text-[#92B1C4]",
    motif: "globe",
  },
  "society-development": {
    key: "society-development",
    monogramHi: "समाज",
    labelEn: "Society",
    bgClass: "bg-[#F4F0E9] dark:bg-[#1D1B18]",
    accentClass: "text-[#7C4B1D] dark:text-[#DEB183]",
    motif: "arch",
  },
  "history-philosophy": {
    key: "history-philosophy",
    monogramHi: "इतिहास",
    labelEn: "History",
    bgClass: "bg-[#F1EDE6] dark:bg-[#1C1B19]",
    accentClass: "text-[#5C4938] dark:text-[#C7B29E]",
    motif: "scroll",
  },
  "local-rural": {
    key: "local-rural",
    monogramHi: "ग्रामीण",
    labelEn: "Civic",
    bgClass: "bg-[#F2EFE7] dark:bg-[#1B1B18]",
    accentClass: "text-[#6B5427] dark:text-[#D4BE8A]",
    motif: "horizon",
  },
};

const DEFAULT_VISUAL: RoomVisualIdentity = {
  key: "default",
  monogramHi: "विमर्श",
  labelEn: "Dialogue",
  bgClass: "bg-[#F3F0EA] dark:bg-[#1C1E22]",
  accentClass: "text-[#9A3412] dark:text-[#FB923C]",
  motif: "columns",
};

export function getRoomVisualIdentity(slugOrTopicKey?: string | null): RoomVisualIdentity {
  if (!slugOrTopicKey) return DEFAULT_VISUAL;
  const key = slugOrTopicKey.trim().toLowerCase();
  return ROOM_VISUAL_MAP[key] || DEFAULT_VISUAL;
}
