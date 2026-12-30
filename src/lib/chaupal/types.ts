/**
 * Chaupal 2.0 Canonical Domain Types & Constants
 * Implements all 19 approved product decisions (D-01 through D-19)
 * and approved extensions (EXT-01 through EXT-04).
 */

export const CHAUPAL_IDENTITY = {
  titleHi: "युवाक्षर चौपाल",
  subtitleHi: "बौद्धिक संवाद मंच",
  philosophyHi: "सूचना से विचार, विचार से संवाद और संवाद से समझ।",
  philosophyEn: "From information to ideas, from ideas to dialogue, and from dialogue to understanding.",
} as const;

/** D-03: Exactly seven approved Chaupal content types. Reposting is cross-cutting, NOT an 8th type. */
export type ChaupalPostType =
  | "discussion"
  | "question"
  | "poll"
  | "analysis"
  | "resource"
  | "experience"
  | "debate";

export interface ChaupalPostTypeMeta {
  id: ChaupalPostType;
  labelHi: string;
  labelEn: string;
  descriptionHi: string;
  placeholderHi: string;
  colorClass: string;
}

export const CHAUPAL_POST_TYPES: readonly ChaupalPostTypeMeta[] = [
  {
    id: "discussion",
    labelHi: "चर्चा",
    labelEn: "Discussion",
    descriptionHi: "किसी विचार, नीति या समसामयिक विषय पर रचनात्मक संवाद",
    placeholderHi: "अपना विचार और तर्क स्पष्ट रूप से लिखें...",
    colorClass: "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900",
  },
  {
    id: "question",
    labelHi: "प्रश्न",
    labelEn: "Question",
    descriptionHi: "समुदाय से ज्ञानपूर्ण और संदर्भित उत्तर खोजें",
    placeholderHi: "अपने प्रश्न की पृष्ठभूमि और संदर्भ लिखें...",
    colorClass: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900",
  },
  {
    id: "poll",
    labelHi: "मतदान",
    labelEn: "Poll",
    descriptionHi: "गोपनीय व्यक्तिगत मतदान और समग्र परिणामों के साथ जनमत",
    placeholderHi: "मतदान का संदर्भ या पृष्ठभूमि संक्षेप में लिखें...",
    colorClass: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900",
  },
  {
    id: "analysis",
    labelHi: "विश्लेषण",
    labelEn: "Analysis",
    descriptionHi: "तथ्य, आँकड़े, तालिका, संदर्भ और निष्कर्ष आधारित लेखन",
    placeholderHi: "तथ्य, तर्क और प्रमाणों के साथ अपना विश्लेषण प्रस्तुत करें...",
    colorClass: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
  },
  {
    id: "resource",
    labelHi: "संसाधन",
    labelEn: "Resource",
    descriptionHi: "रिपोर्ट, शोध-पत्र, पुस्तक, दस्तावेज़ या उपयोगी स्रोत साझा करें",
    placeholderHi: "यह संसाधन क्यों उपयोगी है और पाठक इसे कैसे पढ़ें...",
    colorClass: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  },
  {
    id: "experience",
    labelHi: "अनुभव",
    labelEn: "Experience",
    descriptionHi: "ज़मीनी अनुभव, सीख और रचनात्मक अवलोकन साझा करें",
    placeholderHi: "अपने अनुभव का संदर्भ, मुख्य सीख और निष्कर्ष लिखें...",
    colorClass: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900",
  },
  {
    id: "debate",
    labelHi: "वाद-विवाद",
    labelEn: "Debate",
    descriptionHi: "किसी प्रस्ताव के पक्ष, विपक्ष और तटस्थ दृष्टिकोणों की पड़ताल",
    placeholderHi: "प्रस्ताव की पृष्ठभूमि और दोनों पक्षों के मुख्य बिंदु स्पष्ट करें...",
    colorClass: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900",
  },
] as const;

export const CHAUPAL_POST_TYPE_MAP: Record<ChaupalPostType, ChaupalPostTypeMeta> =
  CHAUPAL_POST_TYPES.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<ChaupalPostType, ChaupalPostTypeMeta>);

export const VALID_POST_TYPES = new Set<ChaupalPostType>(CHAUPAL_POST_TYPES.map((t) => t.id));

/** D-07: Initial 12 suggested permanent discussion room taxonomy. */
export interface TopicTaxonomyItem {
  key: string;
  labelHi: string;
  labelEn: string;
  descriptionHi: string;
  rulesHi: string;
}

export const CHAUPAL_TOPICS: readonly TopicTaxonomyItem[] = [
  {
    key: "politics-governance",
    labelHi: "राजनीति और शासन",
    labelEn: "Politics and Governance",
    descriptionHi: "लोकतांत्रिक संस्थाएँ, सार्वजनिक नीति और शासन व्यवस्था पर तथ्यपरक संवाद।",
    rulesHi: "व्यक्तिगत आक्षेप नहीं; नीति और प्रमाणों पर आधारित तर्क रखें।",
  },
  {
    key: "constitution-law",
    labelHi: "संविधान और विधि",
    labelEn: "Constitution and Law",
    descriptionHi: "संवैधानिक मूल्य, न्यायपालिका, नागरिक अधिकार और विधिक विमर्श।",
    rulesHi: "कानूनी दावों के लिए विश्वसनीय संदर्भ या निर्णय उद्धृत करें।",
  },
  {
    key: "economy",
    labelHi: "अर्थव्यवस्था",
    labelEn: "Economy",
    descriptionHi: "आर्थिक नीतियाँ, रोज़गार, बजट, कृषि अर्थव्यवस्था और विकास।",
    rulesHi: "आँकड़ों का स्रोत और वर्ष स्पष्ट रूप से लिखें।",
  },
  {
    key: "education-research",
    labelHi: "शिक्षा और शोध",
    labelEn: "Education and Research",
    descriptionHi: "उच्च शिक्षा, स्कूली नीतियाँ, अकादमिक शोध और करियर मार्गदर्शन।",
    rulesHi: "शोध संदर्भ व सत्यापित संसाधन साझा करें।",
  },
  {
    key: "journalism-media",
    labelHi: "पत्रकारिता और मीडिया",
    labelEn: "Journalism and Media",
    descriptionHi: "प्रेस स्वतंत्रता, मीडिया नैतिकता, डिजिटल पत्रकारिता और तथ्य-जाँच।",
    rulesHi: "अपुष्ट अफवाहों से बचें और मूल स्रोतों का सम्मान करें।",
  },
  {
    key: "literature-culture",
    labelHi: "साहित्य और संस्कृति",
    labelEn: "Literature and Culture",
    descriptionHi: "कविता, कहानी, पुस्तक समीक्षा, भाषा, कला और सांस्कृतिक विरासत।",
    rulesHi: "मौलिक रचनाओं का श्रेय हमेशा लेखक को दें।",
  },
  {
    key: "science-technology",
    labelHi: "विज्ञान और तकनीक",
    labelEn: "Science and Technology",
    descriptionHi: "कृत्रिम बुद्धिमत्ता, अंतरिक्ष, नवाचार, डिजिटल अधिकार और वैज्ञानिक दृष्टिकोण।",
    rulesHi: "अफवाह नहीं, वैज्ञानिक प्रमाण और शोध को प्राथमिकता दें।",
  },
  {
    key: "environment",
    labelHi: "पर्यावरण",
    labelEn: "Environment",
    descriptionHi: "जलवायु परिवर्तन, जल संरक्षण, वन, प्रदूषण और सतत विकास।",
    rulesHi: "पर्यावरणीय दावों के साथ आधिकारिक रिपोर्ट या क्षेत्रीय तथ्य जोड़ें।",
  },
  {
    key: "international-relations",
    labelHi: "अंतर्राष्ट्रीय संबंध",
    labelEn: "International Relations",
    descriptionHi: "विदेश नीति, भू-राजनीति, वैश्विक संस्थान और कूटनीतिक विश्लेषण।",
    rulesHi: "संतुलित और बहुआयामी दृष्टिकोण प्रस्तुत करें।",
  },
  {
    key: "society-development",
    labelHi: "समाज और विकास",
    labelEn: "Society and Development",
    descriptionHi: "सामाजिक न्याय, स्वास्थ्य, समानता, समुदाय और जनकल्याण।",
    rulesHi: "संवेदनशील विषयों पर सम्मानजनक और समावेशी भाषा का प्रयोग करें।",
  },
  {
    key: "history-philosophy",
    labelHi: "इतिहास और दर्शन",
    labelEn: "History and Philosophy",
    descriptionHi: "ऐतिहासिक परिप्रेक्ष्य, विचार परंपराएँ, नैतिकता और दार्शनिक प्रश्न।",
    rulesHi: "ऐतिहासिक प्रसंगों के लिए प्राथमिक या विश्वसनीय द्वितीयक स्रोत दें।",
  },
  {
    key: "local-rural",
    labelHi: "स्थानीय और ग्रामीण मुद्दे",
    labelEn: "Local and Rural Issues",
    descriptionHi: "ग्राम पंचायत, क्षेत्रीय समस्याएँ, बुनियादी ढाँचा और जमीनी पहलें।",
    rulesHi: "व्यक्तिगत गोपनीय जानकारी साझा न करें; समाधान-उन्मुख संवाद रखें।",
  },
] as const;

export const CHAUPAL_TOPIC_MAP: Record<string, TopicTaxonomyItem> = CHAUPAL_TOPICS.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<string, TopicTaxonomyItem>
);

export interface ChaupalReference {
  title: string;
  url: string;
  source?: string;
}

export interface ChaupalAttachment {
  name: string;
  url: string;
  mimeType: string;
  sizeBytes?: number;
  kind: "image" | "document" | "video";
}

export interface ChaupalPollOption {
  id: string;
  text: string;
  votes: number;
}

export interface ChaupalPollData {
  question: string;
  options: ChaupalPollOption[];
  durationHours: number;
  closesAt: string;
  closedAt?: string | null;
  totalVotes: number;
  userVotedOptionId?: string | null;
  /** Policy: aggregate percentages visible after voting or after poll closes */
  resultVisibility: "after_vote_or_close" | "always";
  /** Policy: one immutable counted vote per authorized member */
  allowVoteChange: false;
}

export interface ChaupalAnalysisFields {
  background?: string;
  arguments?: string;
  evidence?: string;
  conclusion?: string;
}

export interface ChaupalDebateFields {
  proposition: string;
  background?: string;
  supportPoints?: string;
  againstPoints?: string;
  neutralPoints?: string;
}

export interface ChaupalExperienceFields {
  context?: string;
  observations?: string;
  learnings?: string;
  conclusion?: string;
}

export interface ChaupalResourceFields {
  sourceUrl?: string;
  sourceName?: string;
  copyrightNote?: string;
}

/** EXT-02 / EXT-03: Reference-based editorial & community source attachment (never duplicates source). */
export type EditorialSourceType = "article" | "magazine_issue" | "magazine_article" | "chaupal_post";

/** Context-aware composer modes: full independent post vs simplified repost / discussion. */
export type ChaupalComposerMode = "independent" | "repost" | "discussion";

export interface EditorialSourceRef {
  sourceType: EditorialSourceType;
  sourceId: string;
  sourceSlug?: string | null;
  /** Resolved dynamically at read time — never blindly trusted from snapshot. */
  status?: "available" | "unavailable";
  title?: string;
  excerpt?: string;
  authorName?: string;
  authorUsername?: string | null;
  coverImage?: string | null;
  canonicalUrl?: string;
  categoryName?: string | null;
  publishedAt?: string | null;
}

/**
 * Deterministically maps an existing editorial category name (Hindi or English)
 * to a canonical Chaupal topic key without inventing or duplicating categories.
 */
export function resolveChaupalTopicFromCategory(categoryName?: string | null): string | null {
  if (!categoryName) return null;
  const norm = categoryName.trim().toLowerCase();
  if (!norm) return null;

  const rules: Array<{ key: string; patterns: string[] }> = [
    { key: "politics-governance", patterns: ["राजनीति", "शासन", "सरकार", "नीति", "politics", "governance", "policy", "national", "देश"] },
    { key: "constitution-law", patterns: ["संविधान", "विधि", "कानून", "न्याय", "law", "constitution", "legal", "court"] },
    { key: "economy", patterns: ["अर्थ", "व्यापार", "बजट", "economy", "business", "finance", "market", "रोजगार"] },
    { key: "education-research", patterns: ["शिक्षा", "शोध", "कैरियर", "education", "research", "career", "academic"] },
    { key: "journalism-media", patterns: ["पत्रकारिता", "मीडिया", "तथ्य", "media", "journalism", "press"] },
    { key: "literature-culture", patterns: ["साहित्य", "संस्कृति", "कला", "कविता", "कहानी", "literature", "culture", "art", "book", "पुस्तक"] },
    { key: "science-technology", patterns: ["विज्ञान", "तकनीक", "प्रौद्योगिकी", "science", "tech", "ai", "digital"] },
    { key: "environment", patterns: ["पर्यावरण", "जलवायु", "प्रकृति", "environment", "climate", "nature"] },
    { key: "international-relations", patterns: ["अंतर्राष्ट्रीय", "विदेश", "विश्व", "international", "world", "global", "foreign"] },
    { key: "society-development", patterns: ["समाज", "विकास", "स्वास्थ्य", "society", "social", "health", "युवा", "youth", "खेल", "sports"] },
    { key: "history-philosophy", patterns: ["इतिहास", "दर्शन", "विचार", "history", "philosophy", "opinion", "संपादकीय", "editorial"] },
    { key: "local-rural", patterns: ["स्थानीय", "ग्रामीण", "राज्य", "local", "rural", "state", "regional"] },
  ];

  for (const rule of rules) {
    if (rule.patterns.some((p) => norm.includes(p))) {
      return rule.key;
    }
  }
  return null;
}

export interface ChaupalEditRevision {
  editedAt: string;
  editorId: string;
  previousTitle?: string | null;
  previousContentSnippet: string;
  summary?: string;
}

export interface ChaupalPostEnvelope {
  v: 2;
  postType: ChaupalPostType;
  title?: string | null;
  topic?: string | null;
  roomId?: string | null;
  hashtags?: string[];
  references?: ChaupalReference[];
  attachments?: ChaupalAttachment[];
  videoUrls?: string[];
  editorialSource?: {
    sourceType: EditorialSourceType;
    sourceId: string;
    sourceSlug?: string | null;
  } | null;
  analysis?: ChaupalAnalysisFields | null;
  debate?: ChaupalDebateFields | null;
  experience?: ChaupalExperienceFields | null;
  resource?: ChaupalResourceFields | null;
  pollMeta?: {
    durationHours: number;
    closesAt: string;
    closedAt?: string | null;
    resultVisibility: "after_vote_or_close" | "always";
  } | null;
  revisions?: ChaupalEditRevision[];
  editedAt?: string | null;
  archivedAt?: string | null;
}

export interface ChaupalAuthor {
  id: string;
  name: string;
  username: string | null;
  avatar_url?: string | null;
  verified?: boolean;
  role?: string | null;
}

export interface ChaupalPostItem {
  id: string;
  postType: ChaupalPostType;
  title: string | null;
  body: string;
  rawContent: string;
  topic: string | null;
  roomId: string | null;
  roomTitle?: string | null;
  hashtags: string[];
  references: ChaupalReference[];
  attachments: ChaupalAttachment[];
  videoUrls: string[];
  mediaUrl: string | null;
  editorialSource: EditorialSourceRef | null;
  analysis: ChaupalAnalysisFields | null;
  debate: ChaupalDebateFields | null;
  experience: ChaupalExperienceFields | null;
  resource: ChaupalResourceFields | null;
  poll: ChaupalPollData | null;
  revisions: ChaupalEditRevision[];
  author: ChaupalAuthor | null;
  commentsCount: number;
  uniqueCommentersCount?: number;
  isSaved: boolean;
  isPinned: boolean;
  isLocked: boolean;
  isDraft: boolean;
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
  editedAt: string | null;
  lastActivityAt: string;
  activeScore: number;
}

export interface ChaupalCommentNode {
  id: string;
  postId: string;
  parentId: string | null;
  content: string;
  mediaUrl: string | null;
  isDeleted: boolean;
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
  author: ChaupalAuthor | null;
  replies: ChaupalCommentNode[];
}

export interface ChaupalRoomItem {
  id: string;
  title: string;
  slug?: string | null;
  description: string | null;
  rules?: string | null;
  topicKey?: string | null;
  type: string;
  createdAt: string;
  postCount?: number;
  latestPostAt?: string | null;
  isArchived?: boolean;
  coverImageUrl?: string | null;
  coverAlt?: string | null;
  coverCredit?: string | null;
  coverSource?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}
