/**
 * Editorial photographic covers & understated fallback identities for Chaupal Discussion Rooms.
 *
 * All bundled editorial photographs are verified Wikimedia Commons works under
 * CC BY / CC BY-SA licenses with full attribution recorded in `ROOM_PHOTO_COVERS`
 * and `docs/CHAUPAL_ROOM_COVER_LICENSES.md`.
 *
 * Once Migration 070 is approved and applied in production, any CMS-stored
 * `cover_image_url` on `public.chaupal_rooms` automatically takes precedence
 * over these bundled editorial photographs.
 */

export interface RoomPhotoCover {
  slug: string;
  roomId: string;
  src: string;
  srcSet: string;
  altHi: string;
  altEn: string;
  credit: string;
  license: string;
  licenseUrl: string;
  source: string;
  sourceUrl: string;
}

function buildLocalCover(
  slug: string,
  roomId: string,
  meta: Omit<RoomPhotoCover, "slug" | "roomId" | "src" | "srcSet" | "source">
): RoomPhotoCover {
  const base = `/images/chaupal-rooms/${slug}`;
  return {
    slug,
    roomId,
    src: `${base}/640w.webp`,
    srcSet: `${base}/320w.webp 320w, ${base}/480w.webp 480w, ${base}/640w.webp 640w, ${base}/960w.webp 960w`,
    source: "Wikimedia Commons",
    ...meta,
  };
}

export const ROOM_PHOTO_COVERS: Record<string, RoomPhotoCover> = {
  environment: buildLocalCover("environment", "4f5721c3-cb22-42b0-b17d-156e04512af8", {
    altHi: "तमिलनाडु के कोर्टल्लम में कोहरे से ढकी पश्चिमी घाट की हरियाली भरी पहाड़ियाँ",
    altEn: "Mist-covered Western Ghats forest and hills in Courtallam, Tamil Nadu, India",
    credit: "Timothy A. Gonsalves",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Mist_Mountains_Courtallam_TN_Jan22_R16_05490.jpg",
  }),
  "science-technology": buildLocalCover("science-technology", "409e257d-1d28-406a-ab9c-890684fcb31f", {
    altHi: "भारतीय विज्ञान संस्थान (IISc), बेंगलुरु का मुख्य शोध भवन",
    altEn: "Main Building of the Indian Institute of Science (IISc), Bengaluru, India",
    credit: "Sayantan Mondal",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Main_Building,_Indian_Institute_of_Science,_Bangalore,_Karnataka,_India_(2017).jpg",
  }),
  "history-philosophy": buildLocalCover("history-philosophy", "895593a4-a73b-4cec-88cb-13bd9afe55ed", {
    altHi: "नालंदा महाविहार, बिहार के प्राचीन ईंट मंदिर और स्थापत्य अवशेष",
    altEn: "Ancient brick relief architecture of Temple 12 at Nalanda Mahavihara, Bihar, India",
    credit: "Sumitsurai",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Temple_12_-_Nalanda_Mahavihara_(21).jpg",
  }),
  "journalism-media": buildLocalCover("journalism-media", "757edc29-3c2f-4a91-937f-a55a912e576e", {
    altHi: "भुवनेश्वर, ओडिशा के संवाद प्रेस में समाचार-पत्र छपाई की ऑफसेट मशीनें",
    altEn: "Offset printing presses and newsprint rolls at Sambad Press, Bhubaneswar, Odisha, India",
    credit: "Subhashish Panigrahi",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Offset_printers_in_Sambad_Press_in_Bhubaneswar,_Odisha,_India.jpg",
  }),
  "local-rural": buildLocalCover("local-rural", "731901f8-9f92-4e83-b5a2-1d9aa803e489", {
    altHi: "उमरिया, मध्य प्रदेश में बैलों से धान के खेत जोतता किसान",
    altEn: "Farmer ploughing a paddy field with oxen in Umaria district, Madhya Pradesh, India",
    credit: "Yann",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Ploughing_paddy_field_with_oxen,_Umaria_district,_MP,_India.jpg",
  }),
  economy: buildLocalCover("economy", "929b7272-a30d-4a0d-8e4a-198a997d659c", {
    altHi: "दलाल स्ट्रीट, मुंबई स्थित बॉम्बे स्टॉक एक्सचेंज (BSE) का भवन",
    altEn: "Bombay Stock Exchange (BSE) building on Dalal Street, Mumbai, India",
    credit: "BSEINDIA",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:BSE_building_at_Dalal_Street.JPG",
  }),
  "education-research": buildLocalCover("education-research", "e8527b24-6d58-49d3-a2ff-60df87307495", {
    altHi: "भारत के राष्ट्रीय पुस्तकालय, कोलकाता का ऐतिहासिक परिसर",
    altEn: "National Library of India campus building in Kolkata, West Bengal, India",
    credit: "CaptainSI",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:National_Library_Kolkata_2017.jpg",
  }),
  "society-development": buildLocalCover("society-development", "03cfa7a4-6ce5-4ff4-bec5-159143af046f", {
    altHi: "मुंबई का बांद्रा-वर्ली सी लिंक पुल और शहरी सार्वजनिक अवसंरचना",
    altEn: "Bandra-Worli Sea Link in Mumbai at golden hour",
    credit: "Rutiknatekar",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Mumbai_Bandra-Worli_Sea_Link.jpg",
  }),
  "international-relations": buildLocalCover("international-relations", "494391d0-3eff-4f5d-946c-7498be2d0a01", {
    altHi: "संयुक्त राष्ट्र महासभा सभागार का कूटनीतिक दृश्य",
    altEn: "United Nations General Assembly Hall",
    credit: "Mojnsen",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:United_Nations_General_Assembly_2024.jpg",
  }),
  "literature-culture": buildLocalCover("literature-culture", "567e38ce-f289-410f-bf35-840b566f9612", {
    altHi: "कला संकाय पुस्तकालय में पुस्तकों से सजी लकड़ी की अलमारियाँ",
    altEn: "Wooden bookshelves filled with literature at Faculty of Arts Library, Chulalongkorn University",
    credit: "Geonuch",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Bookshelves_in_Faculty_of_Arts_Library,_Chulalongkorn_University.jpg",
  }),
  "constitution-law": buildLocalCover("constitution-law", "04393601-d6b2-4636-a7d5-7a28feea7739", {
    altHi: "चेन्नई स्थित मद्रास उच्च न्यायालय की ऐतिहासिक स्थापत्य इमारत",
    altEn: "Historic Madras High Court building on North Fort Road, Chennai, India",
    credit: "Yercaud-elango",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Madras_High_Court-3-North_fort_road-chennai-India.jpg",
  }),
  "politics-governance": buildLocalCover("politics-governance", "4cca221a-88d9-4adf-bf03-54256a2894a7", {
    altHi: "नई दिल्ली स्थित संसद भवन (लोकतांत्रिक संस्थान का स्थापत्य दृश्य)",
    altEn: "Sansad Bhavan (Parliament House) in New Delhi, India",
    credit: "Nikhilb239",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Sansad_Bhavan,_Delhi,_BNK.jpg",
  }),
};

const ROOM_PHOTO_BY_ID: Record<string, RoomPhotoCover> = Object.values(ROOM_PHOTO_COVERS).reduce(
  (acc, item) => {
    acc[item.roomId] = item;
    return acc;
  },
  {} as Record<string, RoomPhotoCover>
);

export function getRoomPhotoCover(slugOrTopicKeyOrRoomId?: string | null): RoomPhotoCover | null {
  if (!slugOrTopicKeyOrRoomId) return null;
  const raw = slugOrTopicKeyOrRoomId.trim();
  const normalized = raw.toLowerCase();
  return ROOM_PHOTO_COVERS[normalized] || ROOM_PHOTO_BY_ID[raw] || null;
}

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
