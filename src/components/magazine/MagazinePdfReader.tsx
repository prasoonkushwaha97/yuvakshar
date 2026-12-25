"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Grid,
  Highlighter,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Search,
  Share2,
  Square,
  Sun,
  Trash2,
  Volume2,
  WifiOff,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { loadPdfJs } from "@/lib/magazine/pdfHelpers";
import {
  addHighlight,
  detectDeviceCategory,
  getEphemeralSessionHash,
  loadHighlights,
  loadLocalBookmarks,
  loadReadingPosition,
  removeHighlight,
  saveReadingPosition,
  toggleLocalBookmark,
  type LocalHighlight,
} from "@/lib/magazine/storage";
import { clampPageNumber, formatEditionMonthYear } from "@/lib/magazine/types";
import {
  getMagazineBookmarksForUser,
  syncLocalMagazineBookmarks,
  toggleMagazineBookmarkServer,
} from "@/lib/actions/magazineActions";
import QuoteCardModal from "./QuoteCardModal";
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
}

type ReadingFlow = "horizontal" | "vertical";
type PageViewMode = "single" | "double";

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  zoom: number;
  fitMode: "width" | "page" | "custom";
  containerWidth: number;
  containerHeight: number;
  searchQuery: string;
  nightMode: boolean;
  onTextLayerAvailability?: (hasText: boolean) => void;
  onVisible?: (pageNumber: number) => void;
  isDoubleSpread?: boolean;
}

function PdfPageView({
  pdfDoc,
  pageNumber,
  zoom,
  fitMode,
  containerWidth,
  containerHeight,
  searchQuery,
  nightMode,
  onTextLayerAvailability,
  onVisible,
  isDoubleSpread = false,
}: PdfPageCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderedSize, setRenderedSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [textSpans, setTextSpans] = useState<Array<{ str: string; left: number; top: number; height: number; width: number }>>([]);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setIsVisible(true);
            onVisible?.(pageNumber);
          }
        }
      },
      { rootMargin: "400px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [pageNumber, onVisible]);

  useEffect(() => {
    if (!isVisible || !pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: { cancel?: () => void; promise: Promise<void> } | null = null;

    async function render() {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseVp = page.getViewport({ scale: 1 });
        const availW = Math.max(240, (isDoubleSpread ? containerWidth / 2 - 16 : containerWidth - 24));
        const availH = Math.max(300, containerHeight - 130);

        let baseScale = availW / Math.max(1, baseVp.width);
        if (fitMode === "page") {
          baseScale = Math.min(availW / Math.max(1, baseVp.width), availH / Math.max(1, baseVp.height));
        } else if (fitMode === "custom") {
          baseScale = Math.min(availW / Math.max(1, baseVp.width), 1.6);
        }

        const scale = Math.max(0.35, Math.min(3.5, baseScale * zoom));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const vp = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.floor(vp.width * dpr);
        canvas.height = Math.floor(vp.height * dpr);
        canvas.style.width = `${Math.floor(vp.width)}px`;
        canvas.style.height = `${Math.floor(vp.height)}px`;
        setRenderedSize({ w: Math.floor(vp.width), h: Math.floor(vp.height) });

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, vp.width, vp.height);

        renderTask = page.render({ canvasContext: ctx, viewport: vp, canvas });
        await renderTask.promise;
        if (cancelled) return;

        // Lightweight positioned text layer for accessibility, search highlighting, and selection
        const textContent = await page.getTextContent();
        if (cancelled) return;
        const items = (textContent.items || []) as Array<{
          str?: string;
          transform?: number[];
          width?: number;
          height?: number;
        }>;
        const hasUsefulText = items.some((i) => (i.str || "").trim().length > 0);
        onTextLayerAvailability?.(hasUsefulText);

        const spans: Array<{ str: string; left: number; top: number; height: number; width: number }> = [];
        for (const item of items) {
          if (!item.str || !item.transform) continue;
          const tx = item.transform;
          const fontHeight = Math.hypot(tx[2] || 0, tx[3] || 0) * scale;
          const x = tx[4] * scale;
          const y = vp.height - tx[5] * scale - fontHeight;
          spans.push({
            str: item.str,
            left: x,
            top: y,
            height: Math.max(8, fontHeight),
            width: Math.max(4, (item.width || 0) * scale),
          });
        }
        setTextSpans(spans);
      } catch {
        // Ignore cancelled renders on rapid page switches
      }
    }

    render();
    return () => {
      cancelled = true;
      try {
        renderTask?.cancel?.();
      } catch {
        // ignore
      }
    };
  }, [pdfDoc, pageNumber, zoom, fitMode, containerWidth, containerHeight, isVisible, isDoubleSpread, onTextLayerAvailability]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  return (
    <div
      ref={wrapperRef}
      data-page-number={pageNumber}
      className="relative bg-white shadow-[0_8px_30px_rgba(28,25,23,0.12)] rounded-sm overflow-hidden shrink-0 select-text"
      style={{
        width: renderedSize.w > 0 ? renderedSize.w : undefined,
        height: renderedSize.h > 0 ? renderedSize.h : undefined,
        filter: nightMode ? "invert(0.88) hue-rotate(180deg) contrast(0.95)" : undefined,
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <canvas ref={canvasRef} className="block" />
      {/* Transparent selectable & searchable text layer */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-auto"
        aria-label={`पृष्ठ ${pageNumber} पाठ`}
      >
        {textSpans.map((sp, i) => {
          const matches = normalizedQuery.length > 0 && sp.str.toLowerCase().includes(normalizedQuery);
          return (
            <span
              key={i}
              style={{
                position: "absolute",
                left: `${sp.left}px`,
                top: `${sp.top}px`,
                fontSize: `${sp.height}px`,
                lineHeight: 1,
                whiteSpace: "pre",
                color: "transparent",
                backgroundColor: matches ? "rgba(250, 204, 21, 0.55)" : "transparent",
                borderRadius: matches ? "2px" : undefined,
              }}
            >
              {sp.str}
            </span>
          );
        })}
      </div>
    </div>
  );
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
  initialPageParam,
  initialQuoteParam,
  isPreview = false,
  backHref = "/magazine",
}: MagazinePdfReaderProps) {
  const router = useRouter();
  const { currentUser, openAuthModal } = useCms();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const lastTapRef = useRef<number>(0);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const sessionStartRef = useRef<number>(Date.now());
  const viewSentRef = useRef<boolean>(false);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");

  const [readingFlow, setReadingFlow] = useState<ReadingFlow>("horizontal");
  const [viewMode, setViewMode] = useState<PageViewMode>("single");
  const [fitMode, setFitMode] = useState<"width" | "page" | "custom">("page");
  const [zoom, setZoom] = useState(1);
  const [nightMode, setNightMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [immersiveFallback, setImmersiveFallback] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  const [containerDims, setContainerDims] = useState({ w: 1024, h: 720 });
  const [hasTextLayer, setHasTextLayer] = useState<boolean | null>(null);

  // Panels
  const [activePanel, setActivePanel] = useState<"none" | "thumbnails" | "search" | "bookmarks" | "highlights" | "tts">("none");
  const [shareOpen, setShareOpen] = useState(false);
  const [selectedExcerpt, setSelectedExcerpt] = useState(initialQuoteParam || "");

  // Search
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<number[]>([]);
  const [searchIdx, setSearchIdx] = useState(0);
  const [searching, setSearching] = useState(false);

  // Bookmarks (guest local OR authenticated account)
  const [savedPages, setSavedPages] = useState<number[]>([]);
  const [editionBookmarked, setEditionBookmarked] = useState(false);

  // Local Highlights (revision-scoped)
  const [highlights, setHighlights] = useState<LocalHighlight[]>([]);

  // Read Aloud (browser speechSynthesis)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState("");
  const [ttsRate, setTtsRate] = useState(1);
  const [ttsState, setTtsState] = useState<"idle" | "playing" | "paused">("idle");
  const [ttsError, setTtsError] = useState<string | null>(null);

  const editionTitle = useMemo(
    () => formatEditionMonthYear(month, year, title, editionLabel),
    [month, year, title, editionLabel]
  );

  // Non-blocking analytics sender
  const trackEvent = useCallback(
    (eventType: string, extra?: { pageNumber?: number; durationSeconds?: number }) => {
      if (isPreview) return;
      try {
        const ref = typeof document !== "undefined" ? document.referrer || "" : "";
        let trafficSource = "direct";
        if (ref.includes("/community")) trafficSource = "chaupal";
        else if (ref.includes("/notifications")) trafficSource = "notification";
        else if (/whatsapp|t\.me|facebook|twitter|x\.com/i.test(ref)) trafficSource = "social";
        else if (ref && !ref.includes(window.location.host)) trafficSource = "referral";

        const payload = {
          issueId,
          eventType,
          pageNumber: extra?.pageNumber,
          durationSeconds: extra?.durationSeconds,
          sessionHash: getEphemeralSessionHash(),
          trafficSource,
          deviceCategory: detectDeviceCategory(),
        };
        if (navigator.sendBeacon) {
          navigator.sendBeacon(
            "/api/magazine/analytics",
            new Blob([JSON.stringify(payload)], { type: "application/json" })
          );
        } else {
          fetch("/api/magazine/analytics", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            keepalive: true,
          }).catch(() => {});
        }
      } catch {
        // Never disrupt reading
      }
    },
    [issueId, isPreview]
  );

  // Track online/offline
  useEffect(() => {
    const sync = () => setIsOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  // Measure viewer container
  useEffect(() => {
    const el = viewerRef.current;
    if (!el) return;
    const update = () => setContainerDims({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Load PDF document via self-hosted pdfjs worker with range streaming
  useEffect(() => {
    let cancelled = false;
    let loadingTask: { promise: Promise<PDFDocumentProxy>; destroy: () => Promise<void> } | null = null;
    setLoading(true);
    setLoadError(null);

    async function load() {
      try {
        const pdfjs = await loadPdfJs();
        const task = pdfjs.getDocument({
          url: pdfUrl,
          rangeChunkSize: 65536 * 4,
          disableAutoFetch: true,
          disableStream: false,
        });
        loadingTask = task as unknown as { promise: Promise<PDFDocumentProxy>; destroy: () => Promise<void> };
        const doc = await task.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }
        setPdfDoc(doc);
        setTotalPages(doc.numPages);

        // Explicit URL page overrides local saved position
        if (initialPageParam && initialPageParam >= 1) {
          const target = clampPageNumber(initialPageParam, doc.numPages);
          setCurrentPage(target);
          setPageInput(String(target));
        } else {
          const saved = loadReadingPosition(issueId);
          if (saved) {
            const target = clampPageNumber(saved, doc.numPages);
            setCurrentPage(target);
            setPageInput(String(target));
          }
        }
        setLoading(false);

        if (!viewSentRef.current) {
          viewSentRef.current = true;
          trackEvent("view");
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? "पत्रिका PDF लोड नहीं हो सकी। कृपया इंटरनेट कनेक्शन जाँचकर पुनः प्रयास करें।"
              : "PDF लोड करने में त्रुटि हुई।"
          );
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
      loadingTask?.destroy().catch(() => {});
    };
  }, [pdfUrl, issueId, initialPageParam, trackEvent]);

  // Persist reading position & send session duration on leave
  useEffect(() => {
    if (totalPages > 0) {
      saveReadingPosition(issueId, currentPage);
      setPageInput(String(currentPage));
      trackEvent("page_view", { pageNumber: currentPage });
      if (currentPage === totalPages && totalPages > 1) {
        trackEvent("completion", { pageNumber: currentPage });
      }
    }
  }, [currentPage, totalPages, issueId, trackEvent]);

  useEffect(() => {
    const startedAt = sessionStartRef.current;
    return () => {
      const secs = Math.round((Date.now() - startedAt) / 1000);
      if (secs >= 5) {
        trackEvent("session_duration", { pageNumber: currentPage, durationSeconds: secs });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load highlights scoped to (issueId, pdfRevision)
  useEffect(() => {
    setHighlights(loadHighlights(issueId, pdfRevision));
  }, [issueId, pdfRevision]);

  // Load bookmarks (guest local OR authenticated DB with auto-sync)
  useEffect(() => {
    let active = true;
    async function loadBookmarks() {
      if (currentUser) {
        const local = loadLocalBookmarks();
        if (local.length > 0) {
          await syncLocalMagazineBookmarks(
            local.map((b) => ({ issueId: b.issueId, pageNumber: b.pageNumber }))
          ).catch(() => {});
        }
        const rows = await getMagazineBookmarksForUser(issueId).catch(() => []);
        if (!active) return;
        setEditionBookmarked(rows.some((r) => r.page_number === null));
        setSavedPages(rows.filter((r) => r.page_number !== null).map((r) => r.page_number as number));
      } else {
        const local = loadLocalBookmarks().filter((b) => b.issueId === issueId);
        if (!active) return;
        setEditionBookmarked(local.some((b) => b.pageNumber === null));
        setSavedPages(local.filter((b) => b.pageNumber !== null).map((b) => b.pageNumber as number));
      }
    }
    loadBookmarks();
    return () => {
      active = false;
    };
  }, [currentUser, issueId]);

  // Fullscreen sync
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") {
        setCurrentPage((p) => {
          const step = viewMode === "double" && p > 1 ? 2 : 1;
          return Math.min(totalPages || 1, p + step);
        });
      } else if (e.key === "ArrowLeft") {
        setCurrentPage((p) => {
          const step = viewMode === "double" && p > 2 ? 2 : 1;
          return Math.max(1, p - step);
        });
      } else if (e.key === "+" || e.key === "=") {
        setFitMode("custom");
        setZoom((z) => Math.min(2.6, Number((z + 0.2).toFixed(2))));
      } else if (e.key === "-") {
        setFitMode("custom");
        setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))));
      } else if (e.key === "Escape") {
        if (shareOpen) setShareOpen(false);
        else if (activePanel !== "none") setActivePanel("none");
        else if (immersiveFallback) setImmersiveFallback(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [totalPages, viewMode, shareOpen, activePanel, immersiveFallback]);

  // Load voices for Read Aloud
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (!selectedVoiceUri && list.length > 0) {
        const hi = list.find((v) => v.lang.toLowerCase().startsWith("hi"));
        setSelectedVoiceUri((hi || list[0]).voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [selectedVoiceUri]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      setImmersiveFallback(false);
    } else if (containerRef.current?.requestFullscreen) {
      containerRef.current.requestFullscreen().catch(() => setImmersiveFallback((v) => !v));
    } else {
      setImmersiveFallback((v) => !v);
    }
  };

  const goPrev = () => {
    setCurrentPage((p) => Math.max(1, p - (viewMode === "double" && p > 2 ? 2 : 1)));
  };

  const goNext = () => {
    if (!totalPages) return;
    setCurrentPage((p) => Math.min(totalPages, p + (viewMode === "double" && p > 1 ? 2 : 1)));
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = clampPageNumber(pageInput, totalPages);
    setCurrentPage(target);
    setPageInput(String(target));
  };

  const handleToggleBookmark = async (pageNum: number | null) => {
    try {
      if (currentUser) {
        const { saved } = await toggleMagazineBookmarkServer(issueId, pageNum);
        if (pageNum === null) setEditionBookmarked(saved);
        else {
          setSavedPages((prev) =>
            saved ? Array.from(new Set([...prev, pageNum])).sort((a, b) => a - b) : prev.filter((p) => p !== pageNum)
          );
        }
        toast.success(saved ? "बुकमार्क सहेजा गया।" : "बुकमार्क हटाया गया।");
      } else {
        const { saved } = toggleLocalBookmark(issueId, pageNum);
        if (pageNum === null) setEditionBookmarked(saved);
        else {
          setSavedPages((prev) =>
            saved ? Array.from(new Set([...prev, pageNum])).sort((a, b) => a - b) : prev.filter((p) => p !== pageNum)
          );
        }
        toast.success(saved ? "इस डिवाइस पर बुकमार्क सहेजा गया।" : "बुकमार्क हटाया गया।");
      }
      trackEvent("bookmark", { pageNumber: pageNum || undefined });
    } catch {
      toast.error("बुकमार्क सहेजने में त्रुटि हुई।");
    }
  };

  const handleCaptureSelection = (action: "highlight" | "share") => {
    const sel = typeof window !== "undefined" ? window.getSelection()?.toString() || "" : "";
    const cleaned = sel.replace(/\s+/g, " ").trim();
    if (!cleaned) {
      if (action === "share") {
        setSelectedExcerpt("");
        setShareOpen(true);
      } else {
        toast.message("कृपया पहले PDF पृष्ठ से पाठ चुनें।");
      }
      return;
    }
    if (action === "highlight") {
      if (hasTextLayer === false) {
        toast.error("इस स्कैन की गई PDF में चयन योग्य पाठ उपलब्ध नहीं है।");
        return;
      }
      const added = addHighlight(issueId, pdfRevision, currentPage, cleaned);
      if (added) {
        setHighlights((prev) => [added, ...prev]);
        toast.success("हाइलाइट इस डिवाइस पर सहेजा गया।");
      }
    } else {
      setSelectedExcerpt(cleaned.slice(0, 420));
      setShareOpen(true);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!pdfDoc || !q) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    const hits: number[] = [];
    let foundAnyText = false;
    try {
      for (let p = 1; p <= pdfDoc.numPages; p += 1) {
        const page = await pdfDoc.getPage(p);
        const content = await page.getTextContent();
        const text = (content.items || [])
          .map((it) => ("str" in it && typeof it.str === "string" ? it.str : ""))
          .join(" ")
          .toLowerCase();
        if (text.trim().length > 0) foundAnyText = true;
        if (text.includes(q)) hits.push(p);
      }
      setHasTextLayer(foundAnyText);
      setSearchResults(hits);
      setSearchIdx(0);
      if (hits.length > 0) {
        setCurrentPage(hits[0]);
      } else if (!foundAnyText) {
        toast.message("इस PDF में खोजने योग्य पाठ स्तर उपलब्ध नहीं है।");
      }
    } finally {
      setSearching(false);
    }
  };

  const handleReadAloud = async () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setTtsError("आपके ब्राउज़र में Read Aloud समर्थित नहीं है।");
      return;
    }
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
    if (!pdfDoc) return;
    setTtsError(null);
    const page = await pdfDoc.getPage(currentPage);
    const tc = await page.getTextContent();
    const text = (tc.items || [])
      .map((it) => ("str" in it && typeof it.str === "string" ? it.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) {
      setTtsError("इस पृष्ठ पर पढ़ने योग्य पाठ उपलब्ध नहीं है (स्कैन की गई छवि हो सकती है)।");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.slice(0, 4000));
    const chosen = voices.find((v) => v.voiceURI === selectedVoiceUri);
    if (chosen) {
      utter.voice = chosen;
      utter.lang = chosen.lang;
    } else {
      utter.lang = /[\u0900-\u097F]/.test(text) ? "hi-IN" : "en-IN";
    }
    utter.rate = ttsRate;
    utter.onend = () => setTtsState("idle");
    utter.onerror = () => {
      setTtsState("idle");
      setTtsError("आवाज़ चलाने में समस्या आई।");
    };
    setTtsState("playing");
    window.speechSynthesis.speak(utter);
  };

  const handleStopTts = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setTtsState("idle");
  };

  // Touch gestures: Double-tap zoom + Pinch-to-zoom
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoom;
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        setFitMode("custom");
        setZoom((z) => (z > 1.2 ? 1 : 1.75));
      }
      lastTapRef.current = now;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const next = Math.max(0.6, Math.min(2.6, pinchStartZoomRef.current * (dist / pinchStartDistRef.current)));
      setFitMode("custom");
      setZoom(Number(next.toFixed(2)));
    }
  };

  const handleTouchEnd = () => {
    pinchStartDistRef.current = null;
  };

  // Calculate visible spread pages for horizontal mode (cover page 1 is always solo)
  const visibleHorizontalPages = useMemo(() => {
    if (!totalPages) return [];
    if (viewMode === "single" || currentPage === 1) return [currentPage];
    const start = currentPage % 2 === 0 ? currentPage : currentPage - 1;
    const pages = [start];
    if (start + 1 <= totalPages) pages.push(start + 1);
    return pages;
  }, [currentPage, totalPages, viewMode]);

  const currentPageSaved = savedPages.includes(currentPage);
  const progressPct = totalPages > 0 ? Math.round((currentPage / totalPages) * 100) : 0;

  return (
    <div
      ref={containerRef}
      className={`flex flex-col bg-[#F3EFE6] dark:bg-[#0D1117] text-stone-900 dark:text-stone-100 select-none ${
        immersiveFallback ? "fixed inset-0 z-50" : "h-screen"
      }`}
    >
      {/* Top Distraction-Free Toolbar */}
      <header className="h-14 shrink-0 px-3 sm:px-4 bg-[#FAF8F3]/95 dark:bg-[#11161F]/95 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => router.push(backHref)}
            aria-label="पत्रिका पुस्तकालय पर लौटें"
            className="p-2 rounded-full hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-serif font-bold text-sm sm:text-base truncate leading-tight">
              {editionTitle}
            </h1>
            {isPreview && (
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C2410C]">
                ड्राफ्ट पूर्वावलोकन (केवल संपादकीय)
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {!isOnline && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold mr-1">
              <WifiOff className="w-3 h-3" /> ऑफ़लाइन
            </span>
          )}
          <button
            type="button"
            onClick={() => setActivePanel(activePanel === "search" ? "none" : "search")}
            aria-label="PDF में खोजें"
            className={`p-2 rounded-full cursor-pointer ${activePanel === "search" ? "bg-[#C2410C]/15 text-[#C2410C]" : "hover:bg-stone-200/70 dark:hover:bg-stone-800"}`}
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActivePanel(activePanel === "highlights" ? "none" : "highlights")}
            aria-label="हाइलाइट्स"
            className={`p-2 rounded-full cursor-pointer hidden sm:inline-flex ${activePanel === "highlights" ? "bg-[#C2410C]/15 text-[#C2410C]" : "hover:bg-stone-200/70 dark:hover:bg-stone-800"}`}
          >
            <Highlighter className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActivePanel(activePanel === "tts" ? "none" : "tts")}
            aria-label="सुनकर पढ़ें"
            className={`p-2 rounded-full cursor-pointer hidden sm:inline-flex ${activePanel === "tts" ? "bg-[#C2410C]/15 text-[#C2410C]" : "hover:bg-stone-200/70 dark:hover:bg-stone-800"}`}
          >
            <Volume2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActivePanel(activePanel === "bookmarks" ? "none" : "bookmarks")}
            aria-label="बुकमार्क सूची"
            className={`p-2 rounded-full cursor-pointer ${currentPageSaved || editionBookmarked ? "text-[#C2410C]" : "hover:bg-stone-200/70 dark:hover:bg-stone-800"}`}
          >
            <Bookmark className={`w-4 h-4 ${currentPageSaved ? "fill-current" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => handleCaptureSelection("share")}
            aria-label="साझा करें"
            className="p-2 rounded-full hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setNightMode((n) => !n)}
            aria-label={nightMode ? "सामान्य पठन मोड" : "रात्रि पठन मोड"}
            className="p-2 rounded-full hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
          >
            {nightMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="फ़ुलस्क्रीन"
            className="p-2 rounded-full hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer hidden md:inline-flex"
          >
            {isFullscreen || immersiveFallback ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPct}
        aria-label="पठन प्रगति"
        className="h-0.5 bg-stone-200 dark:bg-stone-800 shrink-0"
      >
        <div
          className="h-full bg-[#C2410C] transition-all duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Main Content Area + Slide-Over Utility Drawer */}
      <div className="flex-1 flex overflow-hidden relative">
        <div
          ref={viewerRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="flex-1 overflow-auto flex flex-col items-center p-3 sm:p-5"
        >
          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-stone-500">
              <Loader2 className="w-7 h-7 animate-spin text-[#C2410C]" />
              <p className="text-sm font-medium">पत्रिका लोड हो रही है...</p>
            </div>
          ) : loadError ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center max-w-md px-4">
              <BookOpen className="w-10 h-10 text-stone-400" />
              <p className="text-sm text-stone-700 dark:text-stone-300">{loadError}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2 rounded-full bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
              >
                पुनः प्रयास करें
              </button>
            </div>
          ) : pdfDoc && readingFlow === "horizontal" ? (
            <div className="my-auto flex items-center justify-center gap-3">
              {visibleHorizontalPages.map((pNum) => (
                <PdfPageView
                  key={`${pNum}-${viewMode}`}
                  pdfDoc={pdfDoc}
                  pageNumber={pNum}
                  zoom={zoom}
                  fitMode={fitMode}
                  containerWidth={containerDims.w}
                  containerHeight={containerDims.h}
                  searchQuery={searchQuery}
                  nightMode={nightMode}
                  isDoubleSpread={visibleHorizontalPages.length === 2}
                  onTextLayerAvailability={(has) => setHasTextLayer((prev) => (prev === true ? true : has))}
                />
              ))}
            </div>
          ) : pdfDoc ? (
            <div className="flex flex-col items-center gap-5 pb-8">
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pNum) => (
                <PdfPageView
                  key={pNum}
                  pdfDoc={pdfDoc}
                  pageNumber={pNum}
                  zoom={zoom}
                  fitMode={fitMode}
                  containerWidth={containerDims.w}
                  containerHeight={containerDims.h}
                  searchQuery={searchQuery}
                  nightMode={nightMode}
                  onVisible={(visiblePage) => setCurrentPage(visiblePage)}
                  onTextLayerAvailability={(has) => setHasTextLayer((prev) => (prev === true ? true : has))}
                />
              ))}
            </div>
          ) : null}
        </div>

        {/* Utility Drawer */}
        {activePanel !== "none" && (
          <aside className="w-80 max-w-[90vw] bg-[#FAF8F3] dark:bg-[#11161F] border-l border-stone-200 dark:border-stone-800 flex flex-col shrink-0 z-30 absolute right-0 top-0 bottom-0 md:static shadow-xl md:shadow-none">
            <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 dark:border-stone-800">
              <span className="font-serif font-bold text-sm">
                {activePanel === "search" && "पाठ खोजें"}
                {activePanel === "thumbnails" && "पृष्ठ सूची"}
                {activePanel === "bookmarks" && "बुकमार्क"}
                {activePanel === "highlights" && "हाइलाइट्स"}
                {activePanel === "tts" && "सुनकर पढ़ें"}
              </span>
              <button
                type="button"
                onClick={() => setActivePanel("none")}
                aria-label="पैनल बंद करें"
                className="p-1 rounded-full hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
              {activePanel === "search" && (
                <>
                  <form onSubmit={handleSearch} className="flex gap-2">
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="हिंदी या अंग्रेज़ी शब्द खोजें..."
                      className="flex-1 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                    />
                    <button
                      type="submit"
                      disabled={searching}
                      className="px-3 py-2 rounded-lg bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                    >
                      {searching ? "..." : "खोजें"}
                    </button>
                  </form>
                  {hasTextLayer === false && (
                    <p className="text-xs text-amber-700 dark:text-amber-400">
                      यह स्कैन की गई या छवि-आधारित PDF है; इसमें खोजने योग्य पाठ स्तर उपलब्ध नहीं है।
                    </p>
                  )}
                  {searchResults.length > 0 ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400">
                        <span>{searchResults.length} पृष्ठों में परिणाम</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const next = (searchIdx - 1 + searchResults.length) % searchResults.length;
                              setSearchIdx(next);
                              setCurrentPage(searchResults[next]);
                            }}
                            className="p-1 rounded border border-stone-300 dark:border-stone-700 cursor-pointer"
                            aria-label="पिछला परिणाम"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = (searchIdx + 1) % searchResults.length;
                              setSearchIdx(next);
                              setCurrentPage(searchResults[next]);
                            }}
                            className="p-1 rounded border border-stone-300 dark:border-stone-700 cursor-pointer"
                            aria-label="अगला परिणाम"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {searchResults.map((p, i) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => {
                              setSearchIdx(i);
                              setCurrentPage(p);
                            }}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                              i === searchIdx
                                ? "bg-[#C2410C] text-white"
                                : "bg-stone-200/70 dark:bg-stone-800"
                            }`}
                          >
                            पृष्ठ {p}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : searchQuery.trim() && !searching ? (
                    <p className="text-xs text-stone-500">कोई मेल खाने वाला पाठ नहीं मिला।</p>
                  ) : null}
                </>
              )}

              {activePanel === "thumbnails" && (
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setCurrentPage(p);
                        setActivePanel("none");
                      }}
                      className={`py-4 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        p === currentPage
                          ? "border-[#C2410C] bg-[#C2410C]/10 text-[#C2410C]"
                          : "border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}

              {activePanel === "bookmarks" && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => handleToggleBookmark(null)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      editionBookmarked
                        ? "border-[#C2410C] bg-[#C2410C]/10 text-[#C2410C]"
                        : "border-stone-200 dark:border-stone-700"
                    }`}
                  >
                    <span>पूरा अंक सहेजें</span>
                    <Bookmark className={`w-4 h-4 ${editionBookmarked ? "fill-current" : ""}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleBookmark(currentPage)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      currentPageSaved
                        ? "border-[#C2410C] bg-[#C2410C]/10 text-[#C2410C]"
                        : "border-stone-200 dark:border-stone-700"
                    }`}
                  >
                    <span>पृष्ठ {currentPage} सहेजें</span>
                    <Bookmark className={`w-4 h-4 ${currentPageSaved ? "fill-current" : ""}`} />
                  </button>
                  {!currentUser && (
                    <button
                      type="button"
                      onClick={() => openAuthModal(undefined, "खाते में बुकमार्क सिंक करने के लिए लॉगिन करें।")}
                      className="text-[11px] text-[#C2410C] hover:underline cursor-pointer"
                    >
                      खाते से बुकमार्क सिंक करने हेतु लॉगिन करें
                    </button>
                  )}
                  <div className="pt-2 border-t border-stone-200 dark:border-stone-800 space-y-1.5">
                    <p className="text-[11px] font-semibold text-stone-500">सहेजे गए पृष्ठ</p>
                    {savedPages.length === 0 ? (
                      <p className="text-xs text-stone-400">अभी कोई पृष्ठ सहेजा नहीं गया है।</p>
                    ) : (
                      savedPages.map((p) => (
                        <div key={p} className="flex items-center justify-between py-1.5 border-b border-stone-100 dark:border-stone-800/60">
                          <button
                            type="button"
                            onClick={() => setCurrentPage(p)}
                            className="text-xs font-medium hover:text-[#C2410C] cursor-pointer"
                          >
                            पृष्ठ {p}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleBookmark(p)}
                            aria-label={`पृष्ठ ${p} हटाएं`}
                            className="text-stone-400 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activePanel === "highlights" && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => handleCaptureSelection("highlight")}
                    className="w-full py-2 rounded-xl bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                  >
                    चयनित पाठ हाइलाइट करें
                  </button>
                  <p className="text-[11px] text-stone-500">
                    हाइलाइट्स केवल इसी डिवाइस पर सहेजे जाते हैं।
                  </p>
                  {hasTextLayer === false && (
                    <p className="text-xs text-amber-700 dark:text-amber-400">
                      इस PDF में पाठ स्तर उपलब्ध न होने के कारण हाइलाइटिंग उपलब्ध नहीं है।
                    </p>
                  )}
                  <div className="space-y-2">
                    {highlights.length === 0 ? (
                      <p className="text-xs text-stone-400">अभी कोई हाइलाइट सहेजा नहीं गया है।</p>
                    ) : (
                      highlights.map((h) => (
                        <div
                          key={h.id}
                          className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 text-xs space-y-1"
                        >
                          <p className="leading-relaxed">“{h.text}”</p>
                          <div className="flex items-center justify-between text-[11px] text-stone-500">
                            <button
                              type="button"
                              onClick={() => setCurrentPage(h.pageNumber)}
                              className="hover:text-[#C2410C] cursor-pointer"
                            >
                              पृष्ठ {h.pageNumber}
                            </button>
                            <button
                              type="button"
                              onClick={() => setHighlights(removeHighlight(issueId, pdfRevision, h.id))}
                              aria-label="हाइलाइट हटाएं"
                              className="hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activePanel === "tts" && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleReadAloud}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                    >
                      {ttsState === "playing" ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {ttsState === "playing" ? "रोकें" : ttsState === "paused" ? "जारी रखें" : "सुनकर पढ़ें"}
                    </button>
                    {ttsState !== "idle" && (
                      <button
                        type="button"
                        onClick={handleStopTts}
                        aria-label="बंद करें"
                        className="p-2 rounded-xl border border-stone-300 dark:border-stone-700 cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {voices.length > 0 && (
                    <div className="space-y-1">
                      <label className="text-[11px] text-stone-500">आवाज़</label>
                      <select
                        value={selectedVoiceUri}
                        onChange={(e) => setSelectedVoiceUri(e.target.value)}
                        className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1.5 text-xs"
                      >
                        {voices.map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="space-y-1">
                    <label className="text-[11px] text-stone-500">गति: {ttsRate}x</label>
                    <input
                      type="range"
                      min="0.75"
                      max="1.5"
                      step="0.25"
                      value={ttsRate}
                      onChange={(e) => setTtsRate(Number(e.target.value))}
                      className="w-full accent-[#C2410C]"
                    />
                  </div>
                  {ttsError && <p className="text-xs text-amber-700 dark:text-amber-400">{ttsError}</p>}
                  <p className="text-[11px] text-stone-500">
                    आवाज़ की उपलब्धता आपके डिवाइस और ब्राउज़र पर निर्भर करती है।
                  </p>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Compact Reader Controls */}
      <footer className="h-14 shrink-0 px-2 sm:px-4 bg-[#FAF8F3]/95 dark:bg-[#11161F]/95 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2 z-20">
        {/* Flow & View toggles */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setReadingFlow((f) => (f === "horizontal" ? "vertical" : "horizontal"))}
            aria-label={readingFlow === "horizontal" ? "लंबवत स्क्रॉल मोड" : "पृष्ठ-पलटने वाला मोड"}
            title={readingFlow === "horizontal" ? "स्क्रॉल मोड" : "पेज मोड"}
            className="p-2 rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
          >
            {readingFlow === "horizontal" ? <ScrollText className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === "single" ? "double" : "single"))}
            aria-label={viewMode === "single" ? "डबल पेज व्यू" : "सिंगल पेज व्यू"}
            title={viewMode === "single" ? "डबल पेज" : "सिंगल पेज"}
            className={`p-2 rounded-lg cursor-pointer ${viewMode === "double" ? "bg-[#C2410C]/15 text-[#C2410C]" : "hover:bg-stone-200/70 dark:hover:bg-stone-800"}`}
          >
            <Columns2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActivePanel(activePanel === "thumbnails" ? "none" : "thumbnails")}
            aria-label="पृष्ठ सूची"
            className="p-2 rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
          >
            <Grid className="w-4 h-4" />
          </button>
        </div>

        {/* Page Navigation */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={goPrev}
            disabled={currentPage <= 1}
            aria-label="पिछला पृष्ठ"
            className="p-2 rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800 disabled:opacity-30 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <form onSubmit={handleJumpSubmit} className="flex items-center gap-1 text-xs font-medium">
            <input
              type="text"
              inputMode="numeric"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ""))}
              aria-label="पृष्ठ संख्या"
              className="w-10 text-center rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 py-1 text-xs"
            />
            <span className="text-stone-500">/ {totalPages || "—"}</span>
          </form>
          <button
            type="button"
            onClick={goNext}
            disabled={!totalPages || currentPage >= totalPages}
            aria-label="अगला पृष्ठ"
            className="p-2 rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800 disabled:opacity-30 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            onClick={() => {
              setFitMode("custom");
              setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))));
            }}
            aria-label="ज़ूम आउट"
            className="p-2 rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setFitMode((m) => (m === "width" ? "page" : "width"));
              setZoom(1);
            }}
            className="text-[11px] font-semibold px-1.5 py-1 rounded hover:bg-stone-200/70 dark:hover:bg-stone-800 hidden sm:inline cursor-pointer"
          >
            {fitMode === "width" ? "चौड़ाई" : fitMode === "page" ? "फ़िट" : `${Math.round(zoom * 100)}%`}
          </button>
          <button
            type="button"
            onClick={() => {
              setFitMode("custom");
              setZoom((z) => Math.min(2.6, Number((z + 0.2).toFixed(2))));
            }}
            aria-label="ज़ूम इन"
            className="p-2 rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setFitMode("page");
              setZoom(1);
            }}
            aria-label="ज़ूम रीसेट करें"
            className="p-2 rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800 hidden md:inline-flex cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </footer>

      <QuoteCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        issueId={issueId}
        slug={slug}
        month={month}
        year={year}
        title={title}
        editionLabel={editionLabel}
        pageNumber={currentPage}
        initialExcerpt={selectedExcerpt}
        onShared={() => trackEvent("share", { pageNumber: currentPage })}
      />
    </div>
  );
}
