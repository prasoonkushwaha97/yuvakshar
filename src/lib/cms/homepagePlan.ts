/**
 * Turns `homepage_sections` rows into the ordered render plan for the public homepage.
 * Framework-free so unit tests can import it directly.
 */
import { getSectionDefinition, type HomepageSectionType } from "./homepageRegistry.ts";

export interface HomepageSectionRow {
  id?: string | null;
  section_type?: string | null;
  title?: string | null;
  subtitle?: string | null;
  configuration?: unknown;
  sort_order?: number | null;
  is_active?: boolean | null;
}

export interface HomepagePlanSection {
  id: string;
  type: HomepageSectionType;
  title: string;
  subtitle: string;
  categoryId: string | null;
  articleCount: number;
}

export const DEFAULT_ARTICLE_COUNT = 8;
export const MAX_ARTICLE_COUNT = 24;

const DEFAULT_TYPES: HomepageSectionType[] = [
  "hero",
  "editorial_picks",
  "latest_articles",
  "magazine_spotlight",
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readSectionConfig(configuration: unknown): { categoryId: string | null; articleCount: number } {
  const cfg = (configuration && typeof configuration === "object" ? configuration : {}) as Record<string, unknown>;
  const rawId = typeof cfg.category_id === "string" ? cfg.category_id : "";
  const count = Math.floor(Number(cfg.article_count));
  return {
    categoryId: UUID.test(rawId) ? rawId : null,
    articleCount: count >= 1 ? Math.min(MAX_ARTICLE_COUNT, count) : DEFAULT_ARTICLE_COUNT,
  };
}

/** No rows (empty table or failed read) keeps the built-in layout. */
export function buildHomepagePlan(rows: HomepageSectionRow[] | null | undefined): HomepagePlanSection[] {
  const source: HomepageSectionRow[] = rows?.length
    ? rows
    : DEFAULT_TYPES.map((section_type, i) => ({ id: section_type, section_type, sort_order: i, is_active: true }));

  const seenSingletons = new Set<string>();
  const plan: HomepagePlanSection[] = [];

  for (const row of [...source].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))) {
    const def = getSectionDefinition(String(row.section_type || ""));
    if (!def || !row.is_active) continue;
    if (def.singleton) {
      if (seenSingletons.has(def.type)) continue;
      seenSingletons.add(def.type);
    }
    plan.push({
      id: String(row.id || `${def.type}-${plan.length}`),
      type: def.type,
      title: String(row.title || "").trim(),
      subtitle: String(row.subtitle || "").trim(),
      ...readSectionConfig(row.configuration),
    });
  }
  return plan;
}
