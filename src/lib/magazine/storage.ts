/**
 * Local device storage helpers for Magazine reading position, guest bookmarks,
 * PDF-revision-scoped text highlights, and ephemeral analytics session tokens.
 */

export interface LocalHighlight {
  id: string;
  issueId: string;
  pdfRevision: string;
  pageNumber: number;
  text: string;
  createdAt: string;
}

export interface LocalBookmark {
  issueId: string;
  pageNumber: number | null; // null = whole edition
  createdAt: string;
}

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

// 1. Reading Position (local device only, no auth required)
const posKey = (issueId: string) => `yuvakshar_mag_pos_${issueId}`;

export function loadReadingPosition(issueId: string): number | null {
  const saved = safeReadJson<{ page?: number } | null>(posKey(issueId), null);
  if (saved && typeof saved.page === "number" && Number.isFinite(saved.page) && saved.page >= 1) {
    return Math.floor(saved.page);
  }
  return null;
}

export function saveReadingPosition(issueId: string, page: number): void {
  if (!issueId || !Number.isFinite(page) || page < 1) return;
  safeWriteJson(posKey(issueId), { page: Math.floor(page), updatedAt: new Date().toISOString() });
}

// 2. Guest Local Bookmarks
const LOCAL_BOOKMARKS_KEY = "yuvakshar_mag_guest_bookmarks_v1";

export function loadLocalBookmarks(): LocalBookmark[] {
  const items = safeReadJson<LocalBookmark[]>(LOCAL_BOOKMARKS_KEY, []);
  return Array.isArray(items) ? items : [];
}

export function saveLocalBookmarks(items: LocalBookmark[]): void {
  safeWriteJson(LOCAL_BOOKMARKS_KEY, items);
}

export function toggleLocalBookmark(issueId: string, pageNumber: number | null): {
  saved: boolean;
  items: LocalBookmark[];
} {
  const existing = loadLocalBookmarks();
  const normalizedPage = pageNumber && pageNumber >= 1 ? Math.floor(pageNumber) : null;
  const idx = existing.findIndex(
    (b) => b.issueId === issueId && (b.pageNumber ?? null) === normalizedPage
  );
  if (idx >= 0) {
    const next = existing.filter((_, i) => i !== idx);
    saveLocalBookmarks(next);
    return { saved: false, items: next };
  }
  const next = [
    { issueId, pageNumber: normalizedPage, createdAt: new Date().toISOString() },
    ...existing,
  ];
  saveLocalBookmarks(next);
  return { saved: true, items: next };
}

// 3. Revision-Scoped Local Text Highlights (never applied to unrelated text after PDF replacement)
const highlightsKey = (issueId: string, pdfRevision: string) =>
  `yuvakshar_mag_hl_${issueId}_${pdfRevision || "v1"}`;

export function loadHighlights(issueId: string, pdfRevision: string): LocalHighlight[] {
  const items = safeReadJson<LocalHighlight[]>(highlightsKey(issueId, pdfRevision), []);
  return Array.isArray(items)
    ? items.filter((h) => h.issueId === issueId && h.pdfRevision === (pdfRevision || "v1"))
    : [];
}

export function addHighlight(
  issueId: string,
  pdfRevision: string,
  pageNumber: number,
  text: string
): LocalHighlight | null {
  const cleaned = text.replace(/\s+/g, " ").trim().slice(0, 600);
  if (!cleaned || pageNumber < 1) return null;
  const rev = pdfRevision || "v1";
  const existing = loadHighlights(issueId, rev);
  if (existing.some((h) => h.pageNumber === pageNumber && h.text === cleaned)) {
    return null;
  }
  const entry: LocalHighlight = {
    id: `hl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    issueId,
    pdfRevision: rev,
    pageNumber,
    text: cleaned,
    createdAt: new Date().toISOString(),
  };
  saveLocalHighlights(issueId, rev, [entry, ...existing]);
  return entry;
}

export function removeHighlight(issueId: string, pdfRevision: string, highlightId: string): LocalHighlight[] {
  const rev = pdfRevision || "v1";
  const next = loadHighlights(issueId, rev).filter((h) => h.id !== highlightId);
  saveLocalHighlights(issueId, rev, next);
  return next;
}

function saveLocalHighlights(issueId: string, pdfRevision: string, items: LocalHighlight[]): void {
  safeWriteJson(highlightsKey(issueId, pdfRevision), items);
}

// 4. Privacy-Preserving Daily Analytics Session Token (NOT tied to auth user or device fingerprint)
export function getEphemeralSessionHash(): string {
  if (typeof window === "undefined") return "";
  const today = new Date().toISOString().slice(0, 10);
  const key = `yuvakshar_mag_sess_${today}`;
  try {
    let token = window.sessionStorage.getItem(key);
    if (!token) {
      const rand = crypto.getRandomValues(new Uint8Array(8));
      token = Array.from(rand, (b) => b.toString(16).padStart(2, "0")).join("");
      window.sessionStorage.setItem(key, token);
    }
    return token;
  } catch {
    return "";
  }
}

export function detectDeviceCategory(): "mobile" | "tablet" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  if (w < 768) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}
