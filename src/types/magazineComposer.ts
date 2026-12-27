export type ComposerBlockType =
  | "section"
  | "article"
  | "featured_article"
  | "cover_story"
  | "editorial_note"
  | "quote"
  | "gallery"
  | "image"
  | "video"
  | "embed"
  | "advertisement"
  | "divider"
  | "pdf"
  | "author_spotlight"
  | "credits";

export interface ComposerBlock {
  id: string;
  issue_id: string;
  parent_id?: string | null;
  section_id?: string | null;
  article_id?: string | null;
  type: ComposerBlockType;
  order_index: number;
  page_number?: number;
  is_visible: boolean;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
  zIndex?: number;
  isLocked?: boolean;
  isHidden?: boolean;
  styles?: {
    padding?: string;
    backgroundColor?: string;
    textColor?: string;
    accentColor?: string;
    borderRadius?: string;
    borderWidth?: string;
    borderColor?: string;
    alignment?: "left" | "center" | "right" | "justify";
    columnCount?: number;
    columnGap?: number;
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: number;
    fontStyle?: "normal" | "italic";
    lineHeight?: number;
    letterSpacing?: number;
    underline?: boolean;
    strikethrough?: boolean;
    uppercase?: boolean;
    dropCap?: boolean;
    paragraphSpacing?: number;
  };
  settings?: {
    title?: string;
    subtitle?: string;
    content?: string;
    authorName?: string;
    authorRole?: string;
    authorAvatar?: string;
    mediaUrl?: string;
    altText?: string;
    caption?: string;
    galleryUrls?: string[];
    quoteAuthor?: string;
    videoUrl?: string;
    embedCode?: string;
    adClient?: string;
    adSlot?: string;
    isCoverStory?: boolean;
    isFeatured?: boolean;
    isEditorsPick?: boolean;
    readingTimeMinutes?: number;
  };
  article?: {
    id: string;
    title_hi: string;
    slug: string;
    status: string;
    category?: { name: string; slug: string };
    profiles?: { id: string; name: string; avatar_url: string };
    featured_image?: string;
    reading_time_minutes?: number;
    created_at?: string;
  };
  created_at?: string;
  updated_at?: string;
}

export interface PageLayoutConfig {
  columns: 1 | 2 | 3 | 4 | 5;
  columnGap: number;
  gridMode?: "per_page" | "across_spread";
  spreadColumns?: 2 | 4 | 6 | 8 | 10;
  applyScope?: "page" | "spread" | "issue";
  linkFacingPages?: boolean;
  marginTop: number;
  marginBottom: number;
  marginInside: number;
  marginOutside: number;
  bleed: number;
  showBaselineGrid: boolean;
  snapToGrid: boolean;
  safeArea: boolean;
  autoTextFlow: boolean;
}

export type ThemePreset =
  | "classic"
  | "modern"
  | "magazine"
  | "minimal"
  | "newspaper"
  | "dark";

export interface ThemeConfig {
  preset: ThemePreset;
  headingFont: string;
  bodyFont: string;
  fontSize: "sm" | "base" | "lg" | "xl";
  lineHeight: "tight" | "normal" | "relaxed";
  paragraphSpacing: "compact" | "normal" | "spacious";
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  borderRadius: "none" | "sm" | "md" | "lg" | "full";
  pageLayouts?: Record<number, PageLayoutConfig>;
}

export interface CoverBuilderConfig {
  title?: string;
  headline?: string;
  subtitle?: string;
  publicationDate?: string;
  issueNumber?: number;
  volumeNumber?: number;
  badgeText?: string;
  featuredStoryTitles?: string[];
  backgroundImageUrl?: string | null;
  backgroundOverlayOpacity?: number;
  gradientStyle?: string;
  logoUrl?: string | null;
  themeColor?: string;
  accentColor?: string;
  textColor?: string;
}

export interface ValidationIssue {
  id: string;
  type?: "error" | "warning" | "info" | "suggestion";
  severity?: "error" | "warning" | "info" | "suggestion";
  message?: string;
  title?: string;
  description?: string;
  category: string;
  blockId?: string;
}

export interface TocItem {
  id: string;
  title: string;
  type: "section" | "article" | "custom";
  pageNumber: number;
  order: number;
  sectionId?: string;
  articleId?: string;
}

export interface MagazineRevision {
  id: string;
  issue_id: string;
  version_number: number;
  title: string;
  description?: string;
  snapshot_data: any;
  created_by?: string;
  created_at: string;
}

export interface MagazineComment {
  id: string;
  issue_id: string;
  block_id?: string | null;
  user_id?: string;
  user_name?: string;
  user_avatar?: string | null;
  role: "editor" | "proofreader" | "reviewer";
  comment_text: string;
  is_resolved: boolean;
  created_at: string;
}

export interface MagazineActivity {
  id: string;
  issue_id: string;
  user_id?: string;
  user_name?: string;
  action_type: string;
  details?: any;
  created_at: string;
}
