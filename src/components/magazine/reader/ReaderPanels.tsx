"use client";

import React, { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  Bookmark,
  Grid,
  Highlighter,
  ListTree,
  Loader2,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { BoundedThumbnailCache } from "@/lib/magazine/renderCache";
import type { LocalHighlight } from "@/lib/magazine/storage";

export type ReaderPanelTab = "thumbnails" | "outline" | "search" | "saved";

interface OutlineItem {
  title: string;
  pageNumber: number | null;
  level: number;
}

interface SearchHit {
  pageNumber: number;
  snippet: string;
}

interface BookmarkItemView {
  key: string;
  pageNumber: number | null;
}

export interface ReaderPanelsProps {
  open: boolean;
  activeTab: ReaderPanelTab;
  onTabChange: (tab: ReaderPanelTab) => void;
  onClose: () => void;
  pdfDoc: PDFDocumentProxy | null;
  numPages: number;
  currentPage: number;
  thumbCache: BoundedThumbnailCache;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onJumpToPage: (page: number) => void;
  bookmarks: BookmarkItemView[];
  onRemoveBookmark: (pageNumber: number | null) => void;
  highlights: LocalHighlight[];
  onRemoveHighlight: (id: string) => void;
  onSaveSelectionHighlight: () => void;
}

function LazyThumbnailCard({
  pdfDoc,
  pageNumber,
  isActive,
  thumbCache,
  onSelect,
}: {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  isActive: boolean;
  thumbCache: BoundedThumbnailCache;
  onSelect: () => void;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(() => thumbCache.get(pageNumber) || null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || dataUrl) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          obs.disconnect();
        }
      },
      { rootMargin: "120px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [dataUrl]);

  useEffect(() => {
    if (!inView || dataUrl) return;
    let cancelled = false;
    let task: { cancel?: () => void } | null = null;

    async function renderThumb() {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        const scale = 150 / Math.max(1, base.width);
        const vp = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(vp.width));
        canvas.height = Math.max(1, Math.floor(vp.height));
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const rt = page.render({ canvasContext: ctx, viewport: vp, canvas });
        task = rt;
        await rt.promise;
        if (cancelled) return;
        const url = canvas.toDataURL("image/jpeg", 0.72);
        canvas.width = 0;
        canvas.height = 0;
        thumbCache.set(pageNumber, url);
        setDataUrl(url);
      } catch {
        // ignore cancelled thumb render
      }
    }

    renderThumb();
    return () => {
      cancelled = true;
      try {
        task?.cancel?.();
      } catch {
        // ignore
      }
    };
  }, [inView, dataUrl, pdfDoc, pageNumber, thumbCache]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onSelect}
      className={`group flex flex-col items-center gap-1.5 p-1.5 rounded-lg border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] ${
        isActive
          ? "border-[#C2410C] bg-[#C2410C]/8"
          : "border-transparent hover:border-[#DDD4C4] dark:hover:border-stone-700"
      }`}
    >
      <div className="w-full aspect-[3/4] rounded-[2px] overflow-hidden bg-white border border-[#E7E0D2] dark:border-stone-700 shadow-sm flex items-center justify-center">
        {dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={dataUrl} alt={`पृष्ठ ${pageNumber}`} className="w-full h-full object-contain" />
        ) : (
          <span className="text-[11px] text-[#A8A29E] tabular-nums">{pageNumber}</span>
        )}
      </div>
      <span
        className={`text-[11px] tabular-nums ${
          isActive
            ? "font-semibold text-[#C2410C]"
            : "text-[#78716C] dark:text-[#A1A1AA]"
        }`}
      >
        {pageNumber}
      </span>
    </button>
  );
}

export default function ReaderPanels({
  open,
  activeTab,
  onTabChange,
  onClose,
  pdfDoc,
  numPages,
  currentPage,
  thumbCache,
  searchQuery,
  onSearchQueryChange,
  onJumpToPage,
  bookmarks,
  onRemoveBookmark,
  highlights,
  onRemoveHighlight,
  onSaveSelectionHighlight,
}: ReaderPanelsProps) {
  const [outline, setOutline] = useState<OutlineItem[] | null>(null);
  const [outlineLoading, setOutlineLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const searchAbortRef = useRef(0);

  // Load real PDF outline ONLY when Outline tab is opened (never fabricate TOC!)
  useEffect(() => {
    if (!open || activeTab !== "outline" || !pdfDoc || outline !== null) return;
    let cancelled = false;
    setOutlineLoading(true);

    async function loadOutline() {
      if (!pdfDoc) return;
      try {
        const raw = await pdfDoc.getOutline();
        if (cancelled) return;
        if (!raw || raw.length === 0) {
          setOutline([]);
          return;
        }

        const flat: OutlineItem[] = [];
        const walk = async (items: typeof raw, level: number) => {
          for (const item of items) {
            let pageNumber: number | null = null;
            try {
              if (item.dest) {
                const dest =
                  typeof item.dest === "string"
                    ? await pdfDoc.getDestination(item.dest)
                    : item.dest;
                if (Array.isArray(dest) && dest[0]) {
                  const idx = await pdfDoc.getPageIndex(dest[0] as never);
                  if (Number.isInteger(idx) && idx >= 0) pageNumber = idx + 1;
                }
              }
            } catch {
              pageNumber = null;
            }
            if (item.title && item.title.trim()) {
              flat.push({ title: item.title.trim(), pageNumber, level });
            }
            if (item.items && item.items.length > 0 && level < 2) {
              await walk(item.items, level + 1);
            }
          }
        };

        await walk(raw, 0);
        if (!cancelled) setOutline(flat);
      } catch {
        if (!cancelled) setOutline([]);
      } finally {
        if (!cancelled) setOutlineLoading(false);
      }
    }

    loadOutline();
    return () => {
      cancelled = true;
    };
  }, [open, activeTab, pdfDoc, outline]);

  // Run cancellable in-issue PDF text search
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!open || activeTab !== "search" || !pdfDoc || q.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const token = ++searchAbortRef.current;
    setSearching(true);
    const hits: SearchHit[] = [];

    const timer = window.setTimeout(async () => {
      for (let p = 1; p <= numPages; p += 1) {
        if (searchAbortRef.current !== token) return;
        try {
          const page = await pdfDoc.getPage(p);
          const content = await page.getTextContent();
          const full = (content.items || [])
            .map((it) => ("str" in it && typeof it.str === "string" ? it.str : ""))
            .join(" ")
            .replace(/\s+/g, " ")
            .trim();
          const idx = full.toLowerCase().indexOf(q);
          if (idx >= 0) {
            const start = Math.max(0, idx - 32);
            const end = Math.min(full.length, idx + q.length + 52);
            const prefix = start > 0 ? "…" : "";
            const suffix = end < full.length ? "…" : "";
            hits.push({ pageNumber: p, snippet: `${prefix}${full.slice(start, end)}${suffix}` });
          }
        } catch {
          // continue search on next page
        }
        if (hits.length >= 40) break;
      }
      if (searchAbortRef.current === token) {
        setSearchResults(hits);
        setSearching(false);
      }
    }, 240);

    return () => {
      window.clearTimeout(timer);
    };
  }, [open, activeTab, pdfDoc, numPages, searchQuery]);

  if (!open) return null;

  const tabs: Array<{ id: ReaderPanelTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "thumbnails", label: "पृष्ठ", icon: Grid },
    { id: "outline", label: "सूची", icon: ListTree },
    { id: "search", label: "खोजें", icon: Search },
    { id: "saved", label: "सहेजा", icon: Bookmark },
  ];

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/35 backdrop-blur-[1px]" role="dialog" aria-modal="true" aria-label="पत्रिका नेविगेशन पैनल">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside className="relative w-full max-w-[330px] h-full bg-[#FAF7F2] dark:bg-[#111827] text-[#1C1917] dark:text-stone-100 border-l border-[#E5DEC9] dark:border-[#303238] shadow-2xl flex flex-col">
        {/* Panel Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5DEC9] dark:border-[#303238]">
          <div className="flex items-center gap-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[#1C1917] dark:bg-stone-100 text-white dark:text-[#0B0F17]"
                      : "text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#EFE9DD] dark:hover:bg-[#23252A]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="पैनल बंद करें"
            className="p-1.5 rounded-full text-[#57534E] dark:text-[#A1A1AA] hover:bg-[#EFE9DD] dark:hover:bg-[#23252A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Panel Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {activeTab === "thumbnails" && pdfDoc && (
            <div className="grid grid-cols-3 gap-2.5">
              {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
                <LazyThumbnailCard
                  key={pageNum}
                  pdfDoc={pdfDoc}
                  pageNumber={pageNum}
                  isActive={pageNum === currentPage}
                  thumbCache={thumbCache}
                  onSelect={() => {
                    onJumpToPage(pageNum);
                    onClose();
                  }}
                />
              ))}
            </div>
          )}

          {activeTab === "outline" && (
            <div>
              {outlineLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#78716C]">
                  <Loader2 className="w-4 h-4 animate-spin" /> विषय-सूची लोड हो रही है…
                </div>
              ) : !outline || outline.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <ListTree className="w-7 h-7 mx-auto text-[#B5A996] dark:text-stone-600" strokeWidth={1.5} />
                  <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] leading-relaxed">
                    इस PDF दस्तावेज़ में एम्बेडेड विषय-सूची उपलब्ध नहीं है। पृष्ठ देखने के लिए &ldquo;पृष्ठ&rdquo; टैब का उपयोग करें।
                  </p>
                </div>
              ) : (
                <ul className="space-y-1">
                  {outline.map((item, idx) => (
                    <li key={`${item.title}-${idx}`}>
                      <button
                        type="button"
                        disabled={!item.pageNumber}
                        onClick={() => {
                          if (item.pageNumber) {
                            onJumpToPage(item.pageNumber);
                            onClose();
                          }
                        }}
                        style={{ paddingLeft: `${10 + item.level * 14}px` }}
                        className="w-full flex items-center justify-between gap-2 py-2 pr-2.5 rounded-lg text-left text-xs hover:bg-[#EFE9DD] dark:hover:bg-[#23252A] disabled:opacity-50 cursor-pointer"
                      >
                        <span className="truncate font-medium">{item.title}</span>
                        {item.pageNumber && (
                          <span className="text-[11px] text-[#78716C] dark:text-[#A1A1AA] tabular-nums shrink-0">
                            {item.pageNumber}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === "search" && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchQueryChange(e.target.value)}
                  placeholder="इस अंक में खोजें…"
                  aria-label="इस अंक में शब्द खोजें"
                  autoFocus
                  className="w-full pl-8 pr-8 py-2 rounded-lg border border-[#DDD4C4] dark:border-stone-700 bg-white dark:bg-[#1C1E22] text-xs focus:outline-none focus:ring-2 focus:ring-[#C2410C]/40"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchQueryChange("")}
                    aria-label="खोज साफ़ करें"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {searching ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#78716C]">
                  <Loader2 className="w-4 h-4 animate-spin" /> पृष्ठ खोजे जा रहे हैं…
                </div>
              ) : searchQuery.trim().length < 2 ? (
                <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] py-6 text-center">
                  खोजने के लिए कम से कम 2 अक्षर लिखें।
                </p>
              ) : searchResults.length === 0 ? (
                <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] py-6 text-center">
                  कोई परिणाम नहीं मिला।
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] text-[#78716C] tabular-nums">
                    {searchResults.length} पृष्ठों में परिणाम मिले
                  </p>
                  {searchResults.map((hit) => (
                    <button
                      key={hit.pageNumber}
                      type="button"
                      onClick={() => {
                        onJumpToPage(hit.pageNumber);
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-lg border border-[#E7E0D2] dark:border-[#303238] bg-white/80 dark:bg-[#1C1E22]/60 hover:border-[#C2410C]/50 cursor-pointer"
                    >
                      <span className="text-[11px] font-semibold text-[#C2410C] tabular-nums">
                        पृष्ठ {hit.pageNumber}
                      </span>
                      <p className="mt-1 text-xs text-[#44403C] dark:text-stone-300 leading-relaxed line-clamp-2">
                        {hit.snippet}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "saved" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#78716C] dark:text-[#A1A1AA] mb-2.5">
                  बुकमार्क
                </h3>
                {bookmarks.length === 0 ? (
                  <p className="text-xs text-[#78716C] dark:text-[#A1A1AA]">
                    अभी इस अंक में कोई बुकमार्क नहीं है।
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {bookmarks.map((bm) => (
                      <li
                        key={bm.key}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#E7E0D2] dark:border-[#303238] bg-white/70 dark:bg-[#1C1E22]/50"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onJumpToPage(bm.pageNumber || 1);
                            onClose();
                          }}
                          className="text-xs font-medium hover:text-[#C2410C] cursor-pointer"
                        >
                          {bm.pageNumber ? `पृष्ठ ${bm.pageNumber}` : "संपूर्ण अंक"}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveBookmark(bm.pageNumber)}
                          aria-label="बुकमार्क हटाएं"
                          className="p-1 text-[#78716C] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#78716C] dark:text-[#A1A1AA]">
                    चयनित अंश
                  </h3>
                  <button
                    type="button"
                    onClick={onSaveSelectionHighlight}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C2410C] hover:underline cursor-pointer"
                  >
                    <Highlighter className="w-3 h-3" />
                    चयन सहेजें
                  </button>
                </div>
                {highlights.length === 0 ? (
                  <p className="text-xs text-[#78716C] dark:text-[#A1A1AA] leading-relaxed">
                    पृष्ठ पर कोई वाक्य चुनकर &ldquo;चयन सहेजें&rdquo; पर क्लिक करें।
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {highlights.map((h) => (
                      <li
                        key={h.id}
                        className="p-2.5 rounded-lg border border-[#E7E0D2] dark:border-[#303238] bg-white/70 dark:bg-[#1C1E22]/50 space-y-1.5"
                      >
                        <p className="text-xs font-serif text-[#1C1917] dark:text-stone-200 leading-relaxed">
                          &ldquo;{h.text}&rdquo;
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-[#78716C]">
                          <button
                            type="button"
                            onClick={() => {
                              onJumpToPage(h.pageNumber);
                              onClose();
                            }}
                            className="text-[#C2410C] hover:underline cursor-pointer"
                          >
                            पृष्ठ {h.pageNumber}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveHighlight(h.id)}
                            aria-label="हाइलाइट हटाएं"
                            className="hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
