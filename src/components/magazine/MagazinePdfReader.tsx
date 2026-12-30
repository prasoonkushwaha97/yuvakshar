"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Grid,
  ListTree,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Search,
  Share2,
  Square,
  Sun,
  Volume2,
  WifiOff,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { PDFDocumentProxy, PDFDocumentLoadingTask } from "pdfjs-dist";
import { loadPdfJs } from "@/lib/magazine/pdfHelpers";
import {
  BoundedPageRenderCache,
  BoundedThumbnailCache,
  getAdaptiveDpr,
} from "@/lib/magazine/renderCache";
import {
  addHighlight,
  clearReadingPosition,
  detectDeviceCategory,
  getEphemeralSessionHash,
  loadHighlights,
  loadLocalBookmarks,
  loadReaderPreferences,
  loadReadingPosition,
  removeHighlight,
  saveReaderPreferences,
  saveReadingPosition,
  toggleLocalBookmark,
  type LocalHighlight,
} from "@/lib/magazine/storage";
import {
  clampPageNumber,
  formatEditionMonthYear,
  type MagazineReaderTheme,
  type MagazineReadingMode,
  type MagazineSpreadPreference,
} from "@/lib/magazine/types";
import {
  getMagazineBookmarksForUser,
  syncLocalMagazineBookmarks,
  toggleMagazineBookmarkServer,
} from "@/lib/actions/magazineActions";
import { motion, useReducedMotion } from "framer-motion";
import QuoteCardModal from "./QuoteCardModal";
import MagazineFlipbook from "./reader/MagazineFlipbook";
import MagazineScrollView from "./reader/MagazineScrollView";
import ProgressScrubber from "./reader/ProgressScrubber";
import ReaderPanels, { type ReaderPanelTab } from "./reader/ReaderPanels";
import {
  buildBookSpreads,
  clampZoom,
  findSpreadIndexForPage,
  formatSpreadLabel,
  getEffectiveSpreadMode,
} from "./reader/spreadUtils";
import { useCms } from "@/store/CmsContext";
import { toast } from "sonner";

export interface MagazinePdfReaderProps {
  issueId: string;
  slug: string;
  title: string;
  month: number | null;
  year: number | null;
  editionLabel?: string | null;
  pdfUrl: string;
  pdfRevision: string;
  initialPageParam?: number | null;
  initialQuoteParam?: string | null;
  isPreview?: boolean;
  backHref?: string;
  coverImage?: string | null;
  editorialNote?: string | null;
}

export default function MagazinePdfReader({
  issueId,
  slug,
  title,
  month,
  year,
  editionLabel,
  pdfUrl,
  pdfRevision,
  initialPageParam = null,
  initialQuoteParam = null,
  isPreview = false,
  backHref = "/magazine",
  coverImage = null,
}: MagazinePdfReaderProps) {
  const { currentUser } = useCms();
  const prefersReducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const label = useMemo(
    () => formatEditionMonthYear(month, year, title, editionLabel),
    [month, year, title, editionLabel]
  );

  // Viewport tracking
  const [containerSize, setContainerSize] = useState<{ w: number; h: number }>({
    w: 1024,
    h: 720,
  });
  const isMobile = containerSize.w < 768;
  const dpr = useMemo(() => getAdaptiveDpr(isMobile), [isMobile]);

  // Bounded LRU caches scoped to reader lifecycle
  const pageCache = useMemo(
    () => new BoundedPageRenderCache(isMobile ? 6 : 10, isMobile ? 24 * 1024 * 1024 : 52 * 1024 * 1024),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [issueId, pdfRevision]
  );
  const thumbCache = useMemo(
    () => new BoundedThumbnailCache(28),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [issueId, pdfRevision]
  );

  useEffect(() => {
    return () => {
      pageCache.clear();
      thumbCache.clear();
    };
  }, [pageCache, thumbCache]);

  // Reader preferences (persisted locally)
  const [readingMode, setReadingMode] = useState<MagazineReadingMode>("flipbook");
  const [readerTheme, setReaderTheme] = useState<MagazineReaderTheme>("system");
  const [systemDark, setSystemDark] = useState(false);
  const [spreadPref, setSpreadPref] = useState<MagazineSpreadPreference>("auto");
  const [fitMode, setFitMode] = useState<"width" | "page">("page");
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const prefs = loadReaderPreferences();
    setReadingMode(prefs.readingMode);
    setReaderTheme(prefs.readerTheme);
    setSpreadPref(prefs.spreadMode);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const isDarkChrome = readerTheme === "dark" || (readerTheme === "system" && systemDark);

  const updateMode = (mode: MagazineReadingMode) => {
    setReadingMode(mode);
    setZoom(1);
    saveReaderPreferences({ readingMode: mode });
    if (mode === "scroll") {
      setScrollTargetPage(currentPage);
      setScrollTargetToken((t) => t + 1);
    }
  };

  const updateTheme = (theme: MagazineReaderTheme) => {
    setReaderTheme(theme);
    saveReaderPreferences({ readerTheme: theme });
  };

  const updateSpreadPref = (pref: MagazineSpreadPreference) => {
    setSpreadPref(pref);
    saveReaderPreferences({ spreadMode: pref });
  };

  // Document loading state
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [basePageSize, setBasePageSize] = useState<{ w: number; h: number }>({ w: 595, h: 842 });
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [isOffline, setIsOffline] = useState(false);

  // Navigation & UI state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [scrollTargetPage, setScrollTargetPage] = useState(1);
  const [scrollTargetToken, setScrollTargetToken] = useState(0);
  const [immersive, setImmersive] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<ReaderPanelTab>("thumbnails");
  const [searchQuery, setSearchQuery] = useState("");
  const [hasTextLayer, setHasTextLayer] = useState(true);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quoteExcerpt, setQuoteExcerpt] = useState(initialQuoteParam || "");
  const [shareCopied, setShareCopied] = useState(false);

  // Bookmarks & highlights
  const [bookmarkPages, setBookmarkPages] = useState<Array<number | null>>([]);
  const [highlights, setHighlights] = useState<LocalHighlight[]>([]);

  // Optional Hindi TTS (tucked cleanly inside secondary menu)
  const [ttsState, setTtsState] = useState<"idle" | "playing" | "paused">("idle");
  const [ttsSupported, setTtsSupported] = useState(false);
  const [hindiVoiceAvailable, setHindiVoiceAvailable] = useState(false);

  // Network online/offline awareness
  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOffline(!navigator.onLine);
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // Measure reader stage cleanly via ResizeObserver
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ w: rect.width, h: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("orientationchange", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("orientationchange", measure);
    };
  }, [immersive, loading]);

  // Close `⋯` menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  // Sync page input field with currentPage
  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  // Load bookmarks & highlights
  useEffect(() => {
    setHighlights(loadHighlights(issueId, pdfRevision));
  }, [issueId, pdfRevision]);

  useEffect(() => {
    let cancelled = false;
    async function loadBookmarks() {
      if (currentUser) {
        try {
          const localForIssue = loadLocalBookmarks().filter((b) => b.issueId === issueId);
          if (localForIssue.length > 0) {
            await syncLocalMagazineBookmarks(
              localForIssue.map((b) => ({ issueId: b.issueId, pageNumber: b.pageNumber }))
            ).catch(() => null);
          }
          const rows = await getMagazineBookmarksForUser(issueId);
          if (!cancelled) setBookmarkPages(rows.map((r) => r.page_number));
        } catch {
          if (!cancelled) setBookmarkPages([]);
        }
      } else {
        const local = loadLocalBookmarks().filter((b) => b.issueId === issueId);
        if (!cancelled) setBookmarkPages(local.map((b) => b.pageNumber));
      }
    }
    loadBookmarks();
    return () => {
      cancelled = true;
    };
  }, [currentUser, issueId]);

  // Load PDF document via self-hosted PDF.js worker with real HTTP range streaming & real progress
  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    async function initPdf() {
      setLoading(true);
      setLoadError(null);
      setLoadProgress(null);

      try {
        const pdfjs = await loadPdfJs();
        if (cancelled) return;

        loadingTask = pdfjs.getDocument({
          url: pdfUrl,
          rangeChunkSize: 65536,
          disableAutoFetch: true,
          disableStream: false,
          withCredentials: false,
        });

        loadingTask.onProgress = (progress: { loaded: number; total: number }) => {
          if (cancelled) return;
          if (progress && typeof progress.loaded === "number") {
            setLoadProgress({
              loaded: progress.loaded,
              total: typeof progress.total === "number" ? progress.total : 0,
            });
          }
        };

        const doc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy().catch(() => null);
          return;
        }

        const firstPage = await doc.getPage(1);
        const vp = firstPage.getViewport({ scale: 1 });
        if (!cancelled) {
          setBasePageSize({ w: Math.max(100, vp.width), h: Math.max(100, vp.height) });
          setPdfDoc(doc);
          setNumPages(doc.numPages);

          const saved = loadReadingPosition(issueId);
          const requested =
            initialPageParam && Number.isFinite(initialPageParam) && initialPageParam >= 1
              ? initialPageParam
              : saved || 1;
          const startPage = clampPageNumber(requested, doc.numPages);
          setCurrentPage(startPage);
          setScrollTargetPage(startPage);
          setLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "";
        setLoadError(
          msg.includes("Missing PDF") || msg.includes("404")
            ? "पत्रिका की PDF फ़ाइल अभी उपलब्ध नहीं है।"
            : !navigator.onLine
            ? "इंटरनेट कनेक्शन उपलब्ध नहीं है। कृपया पुनः जुड़कर कोशिश करें।"
            : "पत्रिका लोड करने में समस्या आई। कृपया पुनः प्रयास करें।"
        );
        setLoading(false);
      }
    }

    initPdf();
    return () => {
      cancelled = true;
      try {
        loadingTask?.destroy?.().catch(() => null);
      } catch {
        // ignore cleanup error
      }
    };
  }, [pdfUrl, issueId, initialPageParam, retryToken]);

  // Privacy-conscious analytics (deduplicated + visibility-aware engaged duration ONLY)
  const sentViewRef = useRef(false);
  const seenPagesRef = useRef<Set<number>>(new Set());
  const sentCompletionRef = useRef(false);
  const engagedMsRef = useRef(0);
  const lastActiveTickRef = useRef<number | null>(null);

  const emitAnalytics = useCallback(
    (eventType: string, extra?: { pageNumber?: number; durationSeconds?: number }) => {
      if (isPreview) return;
      try {
        const payload = JSON.stringify({
          issueId,
          eventType,
          pageNumber: extra?.pageNumber,
          durationSeconds: extra?.durationSeconds,
          sessionHash: getEphemeralSessionHash(),
          trafficSource: "direct",
          deviceCategory: detectDeviceCategory(),
        });
        if (navigator.sendBeacon) {
          navigator.sendBeacon(
            "/api/magazine/analytics",
            new Blob([payload], { type: "application/json" })
          );
        } else {
          fetch("/api/magazine/analytics", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: payload,
            keepalive: true,
          }).catch(() => null);
        }
      } catch {
        // Analytics never disrupts reading
      }
    },
    [issueId, isPreview]
  );

  // Track view once loaded
  useEffect(() => {
    if (!pdfDoc || isPreview || sentViewRef.current) return;
    sentViewRef.current = true;
    emitAnalytics("view", { pageNumber: currentPage });
  }, [pdfDoc, isPreview, emitAnalytics, currentPage]);

  // Track page_view deduplicated per page & completion once near end
  useEffect(() => {
    if (!pdfDoc || isPreview || numPages <= 0) return;
    if (!seenPagesRef.current.has(currentPage)) {
      seenPagesRef.current.add(currentPage);
      emitAnalytics("page_view", { pageNumber: currentPage });
    }
    if (
      !sentCompletionRef.current &&
      numPages >= 1 &&
      currentPage >= numPages
    ) {
      sentCompletionRef.current = true;
      emitAnalytics("completion", { pageNumber: currentPage });
    }
  }, [pdfDoc, isPreview, numPages, currentPage, emitAnalytics]);

  // Flush engaged reading seconds strictly while tab is visible
  useEffect(() => {
    if (!pdfDoc || isPreview) return;
    lastActiveTickRef.current = document.visibilityState === "visible" ? Date.now() : null;

    const accumulate = () => {
      if (lastActiveTickRef.current !== null) {
        const delta = Math.max(0, Date.now() - lastActiveTickRef.current);
        engagedMsRef.current += Math.min(delta, 60_000);
        lastActiveTickRef.current = Date.now();
      }
    };

    const flush = () => {
      accumulate();
      const secs = Math.floor(engagedMsRef.current / 1000);
      if (secs >= 5) {
        engagedMsRef.current -= secs * 1000;
        emitAnalytics("session_duration", {
          pageNumber: currentPage,
          durationSeconds: secs,
        });
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        flush();
        lastActiveTickRef.current = null;
      } else {
        lastActiveTickRef.current = Date.now();
      }
    };

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") flush();
    }, 30_000);

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [pdfDoc, isPreview, currentPage, emitAnalytics]);

  // Persist reading position & keep URL ?page= deep link in sync without browser history spam
  useEffect(() => {
    if (!pdfDoc || numPages <= 0) return;
    saveReadingPosition(issueId, currentPage, numPages);
    if (!isPreview && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (currentPage > 1) url.searchParams.set("page", String(currentPage));
      else url.searchParams.delete("page");
      window.history.replaceState(null, "", url.pathname + url.search);
    }
  }, [pdfDoc, issueId, currentPage, numPages, isPreview]);

  // Effective spread geometry
  const effectiveSpreadMode = useMemo(
    () => getEffectiveSpreadMode(spreadPref, containerSize.w),
    [spreadPref, containerSize.w]
  );
  const spreads = useMemo(
    () => buildBookSpreads(Math.max(1, numPages), effectiveSpreadMode),
    [numPages, effectiveSpreadMode]
  );
  const activeSpreadIdx = useMemo(
    () => findSpreadIndexForPage(spreads, currentPage),
    [spreads, currentPage]
  );
  const activeSpread = spreads[activeSpreadIdx] || [currentPage];

  // Jump helper shared across both modes
  const jumpToPage = useCallback(
    (rawPage: number) => {
      const target = clampPageNumber(rawPage, Math.max(1, numPages));
      setCurrentPage(target);
      if (readingMode === "scroll") {
        setScrollTargetPage(target);
        setScrollTargetToken((t) => t + 1);
      }
    },
    [numPages, readingMode]
  );

  // Fullscreen & immersive mode (with viewport fallback + Escape handling)
  const toggleImmersive = useCallback(async () => {
    const el = rootRef.current;
    if (!immersive) {
      setImmersive(true);
      setChromeVisible(false);
      if (el && el.requestFullscreen) {
        try {
          await el.requestFullscreen();
        } catch {
          // Graceful viewport-only immersive fallback
        }
      }
    } else {
      setImmersive(false);
      setChromeVisible(true);
      if (document.fullscreenElement && document.exitFullscreen) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
    }
  }, [immersive]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && immersive) {
        setImmersive(false);
        setChromeVisible(true);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && immersive && !panelOpen && !quoteModalOpen && !menuOpen) {
        setImmersive(false);
        setChromeVisible(true);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("keydown", onEsc);
    };
  }, [immersive, panelOpen, quoteModalOpen, menuOpen]);

  // Bookmark toggle
  const isCurrentPageBookmarked = bookmarkPages.includes(currentPage);
  const handleToggleBookmark = async (pageNum: number | null) => {
    try {
      if (currentUser) {
        const res = await toggleMagazineBookmarkServer(issueId, pageNum);
        setBookmarkPages((prev) =>
          res.saved ? Array.from(new Set([pageNum, ...prev])) : prev.filter((p) => p !== pageNum)
        );
        emitAnalytics("bookmark", { pageNumber: pageNum || currentPage });
        toast.success(res.saved ? "बुकमार्क सहेजा गया।" : "बुकमार्क हटाया गया।");
      } else {
        const res = toggleLocalBookmark(issueId, pageNum);
        setBookmarkPages(res.items.filter((b) => b.issueId === issueId).map((b) => b.pageNumber));
        toast.success(res.saved ? "इस डिवाइस पर बुकमार्क सहेजा गया।" : "बुकमार्क हटाया गया।");
      }
    } catch {
      toast.error("बुकमार्क सहेजने में समस्या आई।");
    }
  };

  // Highlight selected text
  const handleSaveSelectionHighlight = () => {
    const selected = typeof window !== "undefined" ? window.getSelection()?.toString() || "" : "";
    if (!selected.trim()) {
      toast.info("कृपया पहले पृष्ठ पर कोई अंश चुनें।");
      return;
    }
    const added = addHighlight(issueId, pdfRevision, currentPage, selected);
    if (added) {
      setHighlights((prev) => [added, ...prev]);
      toast.success("अंश सहेजा गया।");
    } else {
      toast.info("यह अंश पहले से सहेजा गया है।");
    }
  };

  // Share page link directly or open Quote Card dialog
  const handleSharePage = async () => {
    const url = new URL(`${window.location.origin}/magazine/${encodeURIComponent(slug || issueId)}`);
    if (currentPage > 1) url.searchParams.set("page", String(currentPage));
    const shareUrl = url.toString();

    if (navigator.share) {
      try {
        await navigator.share({ title: `${label} · युवाक्षर पत्रिका`, url: shareUrl });
        emitAnalytics("share", { pageNumber: currentPage });
        return;
      } catch {
        // fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      emitAnalytics("share", { pageNumber: currentPage });
      toast.success("पृष्ठ लिंक कॉपी किया गया।");
      setTimeout(() => setShareCopied(false), 1800);
    } catch {
      toast.error("लिंक कॉपी नहीं हो सका।");
    }
  };

  // Restart reading from page 1
  const handleRestart = () => {
    clearReadingPosition(issueId);
    jumpToPage(1);
    setZoom(1);
    setMenuOpen(false);
    toast.success("पृष्ठ 1 से पुनः शुरू।");
  };

  // Optional Hindi TTS setup (tucked quietly in secondary menu)
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    setTtsSupported(true);
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setHindiVoiceAvailable(list.some((v) => v.lang.toLowerCase().startsWith("hi")));
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  const stopTts = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setTtsState("idle");
  }, []);

  const handleToggleTts = async () => {
    if (!ttsSupported || !pdfDoc) return;
    if (ttsState === "playing") {
      window.speechSynthesis.pause();
      setTtsState("paused");
      return;
    }
    if (ttsState === "paused") {
      window.speechSynthesis.resume();
      setTtsState("playing");
      return;
    }

    try {
      const page = await pdfDoc.getPage(currentPage);
      const tc = await page.getTextContent();
      const text = (tc.items || [])
        .map((it) => ("str" in it && typeof it.str === "string" ? it.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (!text) {
        toast.info("इस पृष्ठ पर पढ़ने योग्य पाठ उपलब्ध नहीं है।");
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.slice(0, 3500));
      utter.lang = "hi-IN";
      const hiVoice = window.speechSynthesis
        .getVoices()
        .find((v) => v.lang.toLowerCase().startsWith("hi"));
      if (hiVoice) utter.voice = hiVoice;
      utter.onend = () => setTtsState("idle");
      utter.onerror = () => setTtsState("idle");
      window.speechSynthesis.speak(utter);
      setTtsState("playing");
      setMenuOpen(false);
    } catch {
      setTtsState("idle");
      toast.error("ऑडियो पाठ प्रारंभ नहीं हो सका।");
    }
  };

  useEffect(() => {
    if (ttsState !== "idle") stopTts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage]);

  const progressPct =
    loadProgress && loadProgress.total > 0
      ? Math.min(100, Math.round((loadProgress.loaded / loadProgress.total) * 100))
      : null;

  const stageBgClass = isDarkChrome ? "bg-[#0F1115] text-stone-100" : "bg-[#EFEAE1] text-[#1C1917]";
  const barSurfaceClass = isDarkChrome
    ? "bg-[#161920]/95 border-stone-800/90 text-stone-100"
    : "bg-[#FAF7F2]/95 border-[#E2DAC9] text-[#1C1917]";

  const canPrev = readingMode === "flipbook" ? activeSpreadIdx > 0 : currentPage > 1;
  const canNext =
    readingMode === "flipbook"
      ? activeSpreadIdx < spreads.length - 1
      : currentPage < numPages;

  const flipbookRef = useRef<{ next: () => void; prev: () => void } | null>(null);

  const stepPrev = () => {
    if (readingMode === "flipbook") {
      if (flipbookRef.current) {
        flipbookRef.current.prev();
      } else {
        const prev = spreads[activeSpreadIdx - 1];
        if (prev) setCurrentPage(prev[0]);
      }
    } else {
      jumpToPage(currentPage - 1);
    }
  };

  const stepNext = () => {
    if (readingMode === "flipbook") {
      if (flipbookRef.current) {
        flipbookRef.current.next();
      } else {
        const next = spreads[activeSpreadIdx + 1];
        if (next) setCurrentPage(next[0]);
      }
    } else {
      jumpToPage(currentPage + 1);
    }
  };

  return (
    <div
      ref={rootRef}
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${stageBgClass} ${
        isDarkChrome ? "dark" : ""
      }`}
    >
      {/* Top Distraction-Free Header */}
      {(!immersive || chromeVisible) && (
        <header
          className={`shrink-0 min-h-14 py-2 px-3 sm:px-5 border-b backdrop-blur-md flex items-center justify-between gap-2 z-30 ${barSurfaceClass}`}
        >
          {/* Left: Back + Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href={backHref}
              aria-label="पत्रिका पुस्तकालय पर लौटें"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <p className="font-serif font-semibold text-sm leading-snug truncate">
                {label}
              </p>
              {isPreview && (
                <p className="text-[11px] font-medium text-[#C2410C] leading-snug">
                  निजी पूर्वावलोकन (अप्रकाशित)
                </p>
              )}
            </div>
          </div>

          {/* Right: Compact Mode Switch + Secondary `⋯` Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!loading && pdfDoc && (
              <div
                role="tablist"
                aria-label="पठन मोड"
                className="relative flex items-center rounded-full border border-[#DDD4C4] dark:border-stone-700 p-0.5 bg-black/[0.02] dark:bg-white/[0.04]"
              >
                {(
                  [
                    { id: "flipbook", label: "फ़्लिपबुक", Icon: BookOpen },
                    { id: "scroll", label: "स्क्रॉल", Icon: ScrollText },
                  ] as const
                ).map(({ id, label: modeLabel, Icon }) => {
                  const active = readingMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => updateMode(id)}
                      className={`relative inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "text-[#FAF7F2] dark:text-[#0B0F17]"
                          : "text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-stone-100"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="readerModeIndicator"
                          transition={{
                            duration: prefersReducedMotion ? 0 : 0.2,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="absolute inset-0 rounded-full bg-[#1C1917] dark:bg-stone-100"
                        />
                      )}
                      <Icon className="relative z-10 w-3 h-3" />
                      <span className="relative z-10 hidden sm:inline">{modeLabel}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick Search & Bookmark buttons */}
            {!loading && pdfDoc && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPanelTab("search");
                    setPanelOpen(true);
                  }}
                  aria-label="अंक में खोजें"
                  title="अंक में खोजें"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleBookmark(currentPage)}
                  aria-label={isCurrentPageBookmarked ? "बुकमार्क हटाएं" : "पृष्ठ बुकमार्क करें"}
                  title={isCurrentPageBookmarked ? "बुकमार्क हटाएं" : "पृष्ठ बुकमार्क करें"}
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer ${
                    isCurrentPageBookmarked ? "text-[#C2410C]" : ""
                  }`}
                >
                  <Bookmark
                    className="w-4 h-4"
                    fill={isCurrentPageBookmarked ? "currentColor" : "none"}
                  />
                </button>
              </>
            )}

            {/* Quick TTS indicator only when actively speaking */}
            {ttsState !== "idle" && (
              <button
                type="button"
                onClick={stopTts}
                aria-label="ऑडियो रोकें"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#C2410C] text-white text-[11px] font-medium cursor-pointer"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                रोकें
              </button>
            )}

            {/* Secondary Options Menu (Progressive Disclosure — ZERO PDF download button!) */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="अतिरिक्त विकल्प"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className={`absolute right-0 mt-2 w-64 rounded-xl border shadow-xl p-2 z-50 text-xs ${barSurfaceClass}`}
                >
                  {/* Navigation Panels */}
                  <div className="pb-1.5 mb-1.5 border-b border-[#E5DEC9] dark:border-[#303238] space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPanelTab("thumbnails");
                        setPanelOpen(true);
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Grid className="w-3.5 h-3.5 opacity-75" /> पृष्ठ थंबनेल
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPanelTab("outline");
                        setPanelOpen(true);
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <ListTree className="w-3.5 h-3.5 opacity-75" /> विषय-सूची
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPanelTab("search");
                        setPanelOpen(true);
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5 opacity-75" /> अंक में खोजें
                    </button>
                  </div>

                  {/* Page Fit & Desktop Spread */}
                  <div className="pb-1.5 mb-1.5 border-b border-[#E5DEC9] dark:border-[#303238] space-y-1.5 px-2.5 py-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] opacity-70">फ़िट</span>
                      <div className="flex gap-1">
                        {(["page", "width"] as const).map((fm) => (
                          <button
                            key={fm}
                            type="button"
                            onClick={() => {
                              setFitMode(fm);
                              setZoom(1);
                            }}
                            className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                              fitMode === fm
                                ? "bg-[#C2410C] text-white"
                                : "bg-black/5 dark:bg-white/10"
                            }`}
                          >
                            {fm === "page" ? "पूरा पृष्ठ" : "चौड़ाई"}
                          </button>
                        ))}
                      </div>
                    </div>

                    {readingMode === "flipbook" && !isMobile && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] opacity-70 inline-flex items-center gap-1">
                          <Columns2 className="w-3 h-3" /> स्प्रेड
                        </span>
                        <div className="flex gap-1">
                          {(
                            [
                              { id: "auto", label: "स्वतः" },
                              { id: "single", label: "एकल" },
                              { id: "double", label: "द्वैध" },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => updateSpreadPref(opt.id)}
                              className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                                spreadPref === opt.id
                                  ? "bg-[#C2410C] text-white"
                                  : "bg-black/5 dark:bg-white/10"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Theme Selector — styles chrome ONLY, never inverts PDF pages! */}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] opacity-70">थीम</span>
                      <div className="flex gap-1">
                        {(
                          [
                            { id: "light", icon: Sun, aria: "हल्की थीम" },
                            { id: "dark", icon: Moon, aria: "गहरी थीम" },
                            { id: "system", icon: Monitor, aria: "सिस्टम थीम" },
                          ] as const
                        ).map((t) => {
                          const Icon = t.icon;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              aria-label={t.aria}
                              onClick={() => updateTheme(t.id)}
                              className={`p-1.5 rounded cursor-pointer ${
                                readerTheme === t.id
                                  ? "bg-[#C2410C] text-white"
                                  : "bg-black/5 dark:bg-white/10"
                              }`}
                            >
                              <Icon className="w-3 h-3" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Reader Actions */}
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        handleToggleBookmark(currentPage);
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Bookmark
                        className="w-3.5 h-3.5 opacity-75"
                        fill={isCurrentPageBookmarked ? "currentColor" : "none"}
                      />
                      {isCurrentPageBookmarked
                        ? `पृष्ठ ${currentPage} बुकमार्क हटाएं`
                        : `पृष्ठ ${currentPage} बुकमार्क करें`}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPanelTab("saved");
                        setPanelOpen(true);
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5 opacity-75" /> सहेजे गए बुकमार्क व अंश
                    </button>

                    {!isPreview && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            handleSharePage();
                            setMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        >
                          {shareCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Share2 className="w-3.5 h-3.5 opacity-75" />
                          )}
                          पृष्ठ लिंक साझा करें
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const sel =
                              typeof window !== "undefined"
                                ? window.getSelection()?.toString() || ""
                                : "";
                            setQuoteExcerpt(sel.trim() || initialQuoteParam || "");
                            setQuoteModalOpen(true);
                            setMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5 opacity-75" /> उद्धरण कार्ड / चौपाल साझा
                        </button>
                      </>
                    )}

                    {ttsSupported && hasTextLayer && (
                      <button
                        type="button"
                        onClick={handleToggleTts}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        title={
                          hindiVoiceAvailable
                            ? "हिंदी ऑडियो पाठ"
                            : "ब्राउज़र की उपलब्ध आवाज़ से पढ़ें"
                        }
                      >
                        {ttsState === "playing" ? (
                          <Pause className="w-3.5 h-3.5 opacity-75" />
                        ) : ttsState === "paused" ? (
                          <Play className="w-3.5 h-3.5 opacity-75" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5 opacity-75" />
                        )}
                        {ttsState === "playing" ? "ऑडियो विराम दें" : "यह पृष्ठ सुनें"}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleRestart}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 opacity-75" /> शुरू से पढ़ें (पृष्ठ 1)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Offline subtle banner */}
      {isOffline && (
        <div
          role="status"
          className="shrink-0 px-4 py-1.5 bg-amber-600 text-white text-xs flex items-center justify-center gap-2 z-20"
        >
          <WifiOff className="w-3.5 h-3.5" />
          <span>इंटरनेट कनेक्शन बाधित है — पहले से लोड किए गए पृष्ठ पढ़ने योग्य हैं।</span>
        </div>
      )}

      {/* Main Reading Stage */}
      <main ref={stageRef} className="relative flex-1 overflow-hidden">
        {loading ? (
          <div className="w-full h-full flex flex-col items-center justify-center px-6 text-center gap-5">
            {coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={coverImage}
                alt={`युवाक्षर पत्रिका ${label}`}
                className="w-36 sm:w-44 aspect-[3/4] object-cover rounded-[3px] shadow-[0_14px_38px_-14px_rgba(28,25,23,0.35)] border border-[#E2DAC9] dark:border-stone-700"
              />
            ) : (
              <div className="w-32 aspect-[3/4] rounded-[3px] bg-white/70 dark:bg-[#1C1E22] border border-[#E2DAC9] dark:border-[#303238] flex items-center justify-center">
                <BookOpen className="w-8 h-8 text-[#C2410C]" strokeWidth={1.5} />
              </div>
            )}
            <div className="space-y-2 max-w-xs w-full">
              <p className="font-serif font-semibold text-base">{label}</p>
              <div className="h-1 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                {progressPct !== null ? (
                  <div
                    className="h-full bg-[#C2410C] rounded-full transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                ) : (
                  <div className="h-full w-1/3 bg-[#C2410C] rounded-full animate-pulse" />
                )}
              </div>
              <p className="text-[11px] opacity-70 tabular-nums">
                {progressPct !== null ? `लोड हो रही है… ${progressPct}%` : "पत्रिका खुल रही है…"}
              </p>
            </div>
          </div>
        ) : loadError || !pdfDoc ? (
          <div className="w-full h-full flex flex-col items-center justify-center px-6 text-center gap-4">
            <BookOpen className="w-9 h-9 opacity-45" strokeWidth={1.5} />
            <p className="font-serif text-base max-w-md">{loadError || "पत्रिका उपलब्ध नहीं है।"}</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setRetryToken((n) => n + 1)}
                className="px-5 py-2 rounded-full bg-[#C2410C] text-white text-xs font-medium hover:bg-[#9A3412] cursor-pointer"
              >
                पुनः प्रयास करें
              </button>
              <Link
                href={backHref}
                className="px-5 py-2 rounded-full border border-[#DDD4C4] dark:border-stone-700 text-xs font-medium"
              >
                पुस्तकालय लौटें
              </Link>
            </div>
          </div>
        ) : readingMode === "flipbook" ? (
          <MagazineFlipbook
            pdfDoc={pdfDoc}
            spreads={spreads}
            currentPage={currentPage}
            basePageWidth={basePageSize.w}
            basePageHeight={basePageSize.h}
            containerWidth={containerSize.w}
            containerHeight={containerSize.h}
            fitMode={fitMode}
            zoom={zoom}
            onZoomChange={setZoom}
            dpr={dpr}
            isMobile={isMobile}
            cache={pageCache}
            searchQuery={searchQuery}
            onSelectPage={(p) => setCurrentPage(clampPageNumber(p, numPages))}
            onTextLayerAvailability={(has) => setHasTextLayer(has)}
            onStageTap={() => {
              if (immersive) setChromeVisible((v) => !v);
            }}
            turnControllerRef={flipbookRef}
          />
        ) : (
          <MagazineScrollView
            pdfDoc={pdfDoc}
            numPages={numPages}
            currentPage={currentPage}
            scrollTargetToken={scrollTargetToken}
            scrollTargetPage={scrollTargetPage}
            basePageWidth={basePageSize.w}
            basePageHeight={basePageSize.h}
            containerWidth={containerSize.w}
            containerHeight={containerSize.h}
            fitMode={fitMode}
            zoom={zoom}
            dpr={dpr}
            cache={pageCache}
            searchQuery={searchQuery}
            onActivePageChange={(p) => setCurrentPage(clampPageNumber(p, numPages))}
            onTextLayerAvailability={(has) => setHasTextLayer(has)}
            onContainerTap={() => {
              if (immersive) setChromeVisible((v) => !v);
            }}
          />
        )}

        {/* Quiet Immersive Restore Control */}
        {immersive && !chromeVisible && (
          <button
            type="button"
            onClick={() => setChromeVisible(true)}
            aria-label="नियंत्रण दिखाएं"
            className="fixed top-3 right-3 z-40 px-3 py-1.5 rounded-full bg-black/55 text-white text-[11px] font-medium backdrop-blur-sm hover:bg-black/75 cursor-pointer"
          >
            नियंत्रण दिखाएं
          </button>
        )}
      </main>

      {/* Slim Bottom Floating Reader Bar with Interactive Progress Scrubber */}
      {!loading && pdfDoc && (!immersive || chromeVisible) && (
        <footer
          className={`shrink-0 border-t backdrop-blur-md z-30 pb-[env(safe-area-inset-bottom,0px)] ${barSurfaceClass}`}
        >
          <ProgressScrubber
            currentPage={currentPage}
            numPages={numPages}
            onSeek={jumpToPage}
            isDarkChrome={isDarkChrome}
          />
          <div className="h-11 px-3 sm:px-5 flex items-center justify-between gap-2">
          {/* Left: Prev / Page Jump / Next */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={stepPrev}
              disabled={!canPrev}
              aria-label="पिछला पृष्ठ"
              className="w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer disabled:pointer-events-none"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parseInt(pageInput, 10);
                if (Number.isFinite(parsed)) jumpToPage(parsed);
                else setPageInput(String(currentPage));
              }}
              className="flex items-center gap-1 text-xs tabular-nums"
            >
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={numPages}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => {
                  const parsed = parseInt(pageInput, 10);
                  if (Number.isFinite(parsed)) jumpToPage(parsed);
                  else setPageInput(String(currentPage));
                }}
                aria-label="पृष्ठ संख्या"
                className="w-11 h-7 text-center rounded-md border border-[#DDD4C4] dark:border-stone-700 bg-transparent text-xs focus:outline-none focus:ring-2 focus:ring-[#C2410C]/40"
              />
              <span className="opacity-65">
                {readingMode === "flipbook" && activeSpread.length === 2
                  ? `(${formatSpreadLabel(activeSpread)}) / ${numPages}`
                  : `/ ${numPages}`}
              </span>
            </form>

            <button
              type="button"
              onClick={stepNext}
              disabled={!canNext}
              aria-label="अगला पृष्ठ"
              className="w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer disabled:pointer-events-none"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right: Thumbnails + Zoom Controls + Fullscreen/Immersive */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setPanelTab("thumbnails");
                setPanelOpen(true);
              }}
              aria-label="पृष्ठ थंबनेल"
              title="पृष्ठ थंबनेल"
              className="w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <Grid className="w-4 h-4" />
            </button>

            <span aria-hidden="true" className="hidden sm:inline-block mx-0.5 h-4 w-[1px] bg-black/15 dark:bg-white/15" />

            <button
              type="button"
              onClick={() => setZoom((z) => clampZoom(z - 0.25))}
              disabled={zoom <= 0.75}
              aria-label="ज़ूम घटाएं"
              className="w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="ज़ूम रीसेट करें"
              className="hidden sm:inline-flex items-center justify-center min-w-[44px] h-7 px-1.5 rounded-md text-[11px] font-medium tabular-nums hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              title="100% रीसेट"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => clampZoom(z + 0.25))}
              disabled={zoom >= 3}
              aria-label="ज़ूम बढ़ाएं"
              className="w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <span aria-hidden="true" className="mx-1 h-4 w-[1px] bg-black/15 dark:bg-white/15" />

            <button
              type="button"
              onClick={toggleImmersive}
              aria-label={immersive ? "पूर्ण स्क्रीन से बाहर निकलें" : "पूर्ण स्क्रीन पढ़ें"}
              className="w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              {immersive ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
          </div>
        </footer>
      )}

      {/* Subtle Slide-Over Drawer for Thumbnails, PDF Outline, Search & Saved Items */}
      <ReaderPanels
        open={panelOpen}
        activeTab={panelTab}
        onTabChange={setPanelTab}
        onClose={() => setPanelOpen(false)}
        pdfDoc={pdfDoc}
        numPages={numPages}
        currentPage={currentPage}
        thumbCache={thumbCache}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onJumpToPage={jumpToPage}
        bookmarks={bookmarkPages.map((p, idx) => ({
          key: `${p ?? "issue"}-${idx}`,
          pageNumber: p,
        }))}
        onRemoveBookmark={(p) => handleToggleBookmark(p)}
        highlights={highlights}
        onRemoveHighlight={(id) => setHighlights(removeHighlight(issueId, pdfRevision, id))}
        onSaveSelectionHighlight={handleSaveSelectionHighlight}
      />

      {/* Quote Card / Social & Chaupal Sharing Modal */}
      {!isPreview && (
        <QuoteCardModal
          open={quoteModalOpen}
          onClose={() => setQuoteModalOpen(false)}
          issueId={issueId}
          slug={slug}
          month={month}
          year={year}
          title={title}
          editionLabel={editionLabel}
          pageNumber={currentPage}
          initialExcerpt={quoteExcerpt}
          onShared={() => emitAnalytics("share", { pageNumber: currentPage })}
        />
      )}

      {/* Live region for screen-reader page announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {pdfDoc ? `पृष्ठ ${currentPage} / ${numPages}` : ""}
      </div>
    </div>
  );
}
