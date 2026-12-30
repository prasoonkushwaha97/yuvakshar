/**
 * Single authoritative section registry for Yuvakshar Visual Homepage Builder V2.0.
 * Framework-free so unit tests can import it directly.
 */

export type HomepageSectionType =
  | "hero"
  | "editorial_picks"
  | "latest_articles"
  | "featured_grid"
  | "magazine_spotlight"
  | "category_strip";

export interface HomepageSectionDefinition {
  type: HomepageSectionType;
  labelHi: string;
  labelEn: string;
  descriptionHi: string;
  descriptionEn: string;
  singleton?: boolean;
  protected?: boolean;
  manageHref?: string;
  manageLabelHi?: string;
  manageLabelEn?: string;
}

export const HOMEPAGE_SECTION_REGISTRY: readonly HomepageSectionDefinition[] = [
  {
    type: "hero",
    labelHi: "मुख्य समाचार (Hero)",
    labelEn: "Hero Lead",
    descriptionHi: "शीर्ष प्रमुख आलेख और संपादकीय स्टैक",
    descriptionEn: "Lead story and headline feature stack",
    singleton: true,
    protected: true,
  },
  {
    type: "editorial_picks",
    labelHi: "संपादकीय चयन",
    labelEn: "Editorial Picks",
    descriptionHi: "संपादकों द्वारा चुने गए प्रमुख लेख",
    descriptionEn: "Curated stories from Editorial Picks",
    singleton: true,
    manageHref: "/admin/articles/editorial-picks",
    manageLabelHi: "चयन प्रबंधित करें",
    manageLabelEn: "Manage Picks",
  },
  {
    type: "latest_articles",
    labelHi: "ताज़ा लेख",
    labelEn: "Latest Articles",
    descriptionHi: "हाल ही में प्रकाशित लेखों की सूची",
    descriptionEn: "Chronological feed of published stories",
  },
  {
    type: "featured_grid",
    labelHi: "प्रमुख ग्रिड",
    labelEn: "Featured Grid",
    descriptionHi: "बहु-स्तंभ प्रमुख समाचार ग्रिड",
    descriptionEn: "Multi-column highlight grid",
  },
  {
    type: "magazine_spotlight",
    labelHi: "प्रकाशन विशेषांक",
    labelEn: "Publications Spotlight",
    descriptionHi: "नवीनतम डिजिटल पत्रिका व प्रकाशन",
    descriptionEn: "Latest published digital publications",
    singleton: true,
    manageHref: "/admin/magazine",
    manageLabelHi: "प्रकाशन खोलें",
    manageLabelEn: "Open Publications",
  },
  {
    type: "category_strip",
    labelHi: "श्रेणी खंड",
    labelEn: "Category Strip",
    descriptionHi: "चयनित श्रेणी के प्रकाशित लेख",
    descriptionEn: "Category-filtered article strip",
    manageHref: "/admin/categories",
    manageLabelHi: "श्रेणियाँ देखें",
    manageLabelEn: "View Categories",
  },
] as const;

export const HOMEPAGE_SECTION_MAP = new Map<string, HomepageSectionDefinition>(
  HOMEPAGE_SECTION_REGISTRY.map((d) => [d.type, d])
);

export function getSectionDefinition(type: string): HomepageSectionDefinition | undefined {
  return HOMEPAGE_SECTION_MAP.get(type);
}

export function isSingletonSectionBlocked(
  type: string,
  existingTypes: string[],
  editingType?: string | null
): boolean {
  const def = getSectionDefinition(type);
  if (!def?.singleton) return false;
  if (editingType && editingType === type) return false;
  return existingTypes.includes(type);
}

export function reorderListByIds<T extends { id: string }>(
  items: T[],
  activeId: string,
  overId: string
): T[] {
  const oldIndex = items.findIndex((i) => i.id === activeId);
  const newIndex = items.findIndex((i) => i.id === overId);
  if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return items;
  const next = [...items];
  const [moved] = next.splice(oldIndex, 1);
  next.splice(newIndex, 0, moved);
  return next;
}
