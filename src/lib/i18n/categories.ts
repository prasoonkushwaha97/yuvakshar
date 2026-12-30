export type SupportedLocale = "hi" | "en";

export interface CategoryLabelEntry {
  key: string;
  hi: string;
  en: string;
  aliases: string[];
}

export interface CategoryLike {
  id?: string | null;
  slug?: string | null;
  name?: string | null;
  name_hi?: string | null;
  name_en?: string | null;
}

/**
 * Single source of truth for platform category localization.
 * Keys and aliases map stable slugs, Hindi names, and English names
 * back to the same canonical database category.
 */
export const CATEGORY_DEFINITIONS: readonly CategoryLabelEntry[] = [
  {
    key: "category.all",
    hi: "सभी",
    en: "All",
    aliases: ["all", "सभी", "सभी लेख", "सभी श्रेणियाँ", "सभी श्रेणियां"],
  },
  {
    key: "category.news",
    hi: "समाचार",
    en: "News",
    aliases: ["news", "samachar", "समाचार", "मुख्य समाचार"],
  },
  {
    key: "category.politics",
    hi: "राजनीति",
    en: "Politics",
    aliases: ["politics", "rajneeti", "rajniti", "राजनीति"],
  },
  {
    key: "category.environment",
    hi: "पर्यावरण",
    en: "Environment",
    aliases: ["environment", "paryavaran", "पर्यावरण"],
  },
  {
    key: "category.science",
    hi: "विज्ञान",
    en: "Science",
    aliases: ["science", "vigyan", "विज्ञान"],
  },
  {
    key: "category.technology",
    hi: "तकनीक",
    en: "Technology",
    aliases: ["technology", "tech", "taknik", "takneek", "तकनीक"],
  },
  {
    key: "category.history",
    hi: "इतिहास",
    en: "History",
    aliases: ["history", "itihas", "इतिहास"],
  },
  {
    key: "category.literature",
    hi: "साहित्य",
    en: "Literature",
    aliases: ["literature", "sahitya", "साहित्य"],
  },
  {
    key: "category.culture",
    hi: "संस्कृति",
    en: "Culture",
    aliases: ["culture", "sanskriti", "संस्कृति"],
  },
  {
    key: "category.education",
    hi: "शिक्षा",
    en: "Education",
    aliases: ["education", "shiksha", "शिक्षा"],
  },
  {
    key: "category.featured",
    hi: "विशेष लेख",
    en: "Featured Articles",
    aliases: [
      "featured",
      "featured-articles",
      "featured articles",
      "special",
      "special-article",
      "special article",
      "vishesh-lekh",
      "vishesh lekh",
      "विशेष लेख",
    ],
  },
  {
    key: "category.analysis",
    hi: "विश्लेषण",
    en: "Analysis",
    aliases: ["analysis", "vishleshan", "विश्लेषण"],
  },
  {
    key: "category.opinion",
    hi: "विचार",
    en: "Opinion",
    aliases: ["opinion", "vichar", "विचार"],
  },
  {
    key: "category.editorial",
    hi: "संपादकीय",
    en: "Editorial",
    aliases: ["editorial", "sampadkiya", "संपादकीय"],
  },
  {
    key: "category.economy",
    hi: "अर्थव्यवस्था",
    en: "Economy",
    aliases: ["economy", "arthvyavastha", "अर्थव्यवस्था"],
  },
  {
    key: "category.society",
    hi: "समाज",
    en: "Society",
    aliases: ["society", "samaj", "समाज"],
  },
  {
    key: "category.video",
    hi: "वीडियो",
    en: "Video",
    aliases: ["video", "वीडियो"],
  },
] as const;

const ALIAS_MAP = new Map<string, CategoryLabelEntry>();

for (const entry of CATEGORY_DEFINITIONS) {
  ALIAS_MAP.set(entry.key.toLowerCase(), entry);
  ALIAS_MAP.set(entry.hi.trim().toLowerCase(), entry);
  ALIAS_MAP.set(entry.en.trim().toLowerCase(), entry);
  for (const alias of entry.aliases) {
    ALIAS_MAP.set(alias.trim().toLowerCase(), entry);
  }
}

export const CATEGORY_TRANSLATIONS_HI: Record<string, string> = Object.fromEntries(
  CATEGORY_DEFINITIONS.map((entry) => [entry.key, entry.hi])
);

export const CATEGORY_TRANSLATIONS_EN: Record<string, string> = Object.fromEntries(
  CATEGORY_DEFINITIONS.map((entry) => [entry.key, entry.en])
);

function normalizeCategoryToken(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Resolve a localized display label for a category string or object.
 * Never mutates the underlying database name/slug; falls back gracefully
 * for future CMS-managed categories.
 */
export function getLocalizedCategoryLabel(
  input: string | CategoryLike | null | undefined,
  locale: SupportedLocale = "hi",
  fallback = ""
): string {
  if (!input) return fallback;

  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return fallback;
    const match = ALIAS_MAP.get(normalizeCategoryToken(trimmed));
    return match ? match[locale] : trimmed;
  }

  // Prefer explicit localized CMS fields if provided
  if (locale === "en" && input.name_en && input.name_en.trim()) {
    return input.name_en.trim();
  }
  if (locale === "hi" && input.name_hi && input.name_hi.trim()) {
    return input.name_hi.trim();
  }

  const candidates = [input.slug, input.name, input.name_hi, input.name_en].filter(
    (v): v is string => Boolean(v && v.trim())
  );

  for (const candidate of candidates) {
    const match = ALIAS_MAP.get(normalizeCategoryToken(candidate));
    if (match) return match[locale];
  }

  return input.name?.trim() || input.slug?.trim() || fallback;
}
