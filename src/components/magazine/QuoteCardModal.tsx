"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  MessageSquarePlus,
  Share2,
  X,
  Download,
  ExternalLink,
} from "lucide-react";
import {
  formatEditionMonthYear,
  getEditionShareUrl,
  sanitizeExcerpt,
} from "@/lib/magazine/types";
import { shareMagazineToChaupal } from "@/lib/actions/magazineActions";
import { useCms } from "@/store/CmsContext";
import { CANONICAL_SITE_URL } from "@/lib/security/safe";
import { toast } from "sonner";

interface QuoteCardModalProps {
  open: boolean;
  onClose: () => void;
  issueId: string;
  slug: string;
  month: number | null;
  year: number | null;
  title: string;
  editionLabel?: string | null;
  pageNumber: number;
  initialExcerpt?: string;
  onShared?: () => void;
}

export default function QuoteCardModal({
  open,
  onClose,
  issueId,
  slug,
  month,
  year,
  title,
  editionLabel,
  pageNumber,
  initialExcerpt = "",
  onShared,
}: QuoteCardModalProps) {
  const { currentUser, openAuthModal } = useCms();
  const [mode, setMode] = useState<"edition" | "page" | "quote">(
    initialExcerpt.trim() ? "quote" : "page"
  );
  const [excerpt, setExcerpt] = useState(sanitizeExcerpt(initialExcerpt));
  const [commentary, setCommentary] = useState("");
  const [copied, setCopied] = useState(false);
  const [postingChaupal, setPostingChaupal] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (open) {
      const cleaned = sanitizeExcerpt(initialExcerpt);
      setExcerpt(cleaned);
      setMode(cleaned ? "quote" : "page");
      setCopied(false);
    }
  }, [open, initialExcerpt]);

  const editionLabelText = useMemo(
    () => formatEditionMonthYear(month, year, title, editionLabel),
    [month, year, title, editionLabel]
  );

  const shareUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : CANONICAL_SITE_URL;
    if (mode === "edition") return getEditionShareUrl(origin, slug || issueId);
    if (mode === "page") return getEditionShareUrl(origin, slug || issueId, pageNumber);
    return getEditionShareUrl(origin, slug || issueId, pageNumber, excerpt);
  }, [mode, slug, issueId, pageNumber, excerpt]);

  const shareMessage = useMemo(() => {
    if (mode === "quote" && excerpt.trim()) {
      return `“${excerpt.trim()}”\n— युवाक्षर पत्रिका (${editionLabelText}, पृष्ठ ${pageNumber})`;
    }
    if (mode === "page") {
      return `युवाक्षर पत्रिका · ${editionLabelText} (पृष्ठ ${pageNumber})`;
    }
    return `युवाक्षर पत्रिका · ${editionLabelText}`;
  }, [mode, excerpt, editionLabelText, pageNumber]);

  // Draw Yuvakshar-branded Quote Card onto canvas
  useEffect(() => {
    if (!open || mode !== "quote" || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 640;
    canvas.width = W;
    canvas.height = H;

    // Warm literary cream surface
    ctx.fillStyle = "#FAF6EE";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#E7DEC8";
    ctx.lineWidth = 20;
    ctx.strokeRect(10, 10, W - 20, H - 20);

    // Header
    ctx.fillStyle = "#C2410C";
    ctx.font = "700 28px 'Noto Serif Devanagari', Georgia, serif";
    ctx.fillText("युवाक्षर पत्रिका", 72, 92);

    ctx.fillStyle = "#78716C";
    ctx.font = "500 22px 'Noto Sans Devanagari', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(editionLabelText, W - 72, 92);
    ctx.textAlign = "left";

    // Left quote bar
    ctx.fillStyle = "#C2410C";
    ctx.fillRect(72, 165, 6, 300);

    // Wrap quote text
    ctx.fillStyle = "#1C1917";
    const text = `“${excerpt.trim() || "अपना चयनित अंश यहाँ दर्ज करें"}”`;
    const fontSize = text.length > 200 ? 28 : text.length > 120 ? 33 : 38;
    ctx.font = `600 ${fontSize}px 'Noto Serif Devanagari', Georgia, serif`;
    const maxWidth = W - 180;
    const words = text.split(" ");
    const lines: string[] = [];
    let currentLine = "";

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);

    const lineHeight = fontSize * 1.5;
    let y = 215;
    for (const line of lines.slice(0, 6)) {
      ctx.fillText(line, 104, y);
      y += lineHeight;
    }

    // Footer
    ctx.fillStyle = "#57534E";
    ctx.font = "500 22px 'Noto Sans Devanagari', sans-serif";
    ctx.fillText(`पृष्ठ ${pageNumber}`, 72, H - 64);
    ctx.textAlign = "right";
    ctx.fillText("yuvakshar.tech", W - 72, H - 64);
    ctx.textAlign = "left";
  }, [open, mode, excerpt, editionLabelText, pageNumber]);

  if (!open) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onShared?.();
      toast.success("लिंक कॉपी किया गया।");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("लिंक कॉपी नहीं हो सका।");
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `युवाक्षर पत्रिका — ${editionLabelText}`,
          text: shareMessage,
          url: shareUrl,
        });
        onShared?.();
      } catch {
        // user cancelled
      }
    } else {
      await handleCopyLink();
    }
  };

  const handleSaveQuoteImage = () => {
    if (!canvasRef.current) return;
    canvasRef.current.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `yuvakshar-quote-p${pageNumber}.png`;
      a.click();
      URL.revokeObjectURL(url);
      onShared?.();
    }, "image/png");
  };

  const handleShareToChaupal = async () => {
    if (!currentUser) {
      openAuthModal(undefined, "चौपाल पर साझा करने के लिए कृपया लॉगिन करें।");
      return;
    }
    setPostingChaupal(true);
    try {
      const res = await shareMagazineToChaupal({
        issueId,
        pageNumber: mode === "edition" ? null : pageNumber,
        excerpt: mode === "quote" ? excerpt : null,
        commentary,
      });
      if (!res.ok) {
        toast.error(res.error || "चौपाल पर साझा नहीं हो सका।");
      } else {
        onShared?.();
        toast.success("चौपाल पर सफलतापूर्वक साझा किया गया।");
        onClose();
      }
    } finally {
      setPostingChaupal(false);
    }
  };

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(`${shareMessage}\n${shareUrl}`);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="पत्रिका साझा करें"
    >
      <div className="w-full sm:max-w-lg bg-[#FAF8F3] dark:bg-[#0F172A] text-stone-900 dark:text-stone-100 rounded-t-2xl sm:rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200/80 dark:border-stone-800">
          <h2 className="font-serif font-bold text-base flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#C2410C]" />
            साझा करें
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="p-1.5 rounded-full hover:bg-stone-200/70 dark:hover:bg-stone-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Mode Switcher */}
          <div className="flex gap-2 border-b border-stone-200 dark:border-stone-800 pb-3 text-xs font-semibold">
            {[
              { id: "edition", label: "पूरा अंक" },
              { id: "page", label: `पृष्ठ ${pageNumber}` },
              { id: "quote", label: "उद्धरण कार्ड" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id as "edition" | "page" | "quote")}
                className={`px-3 py-1.5 rounded-full transition-colors cursor-pointer ${
                  mode === item.id
                    ? "bg-[#1C1917] dark:bg-stone-100 text-white dark:text-stone-900"
                    : "text-stone-600 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-stone-800"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {mode === "quote" && (
            <div className="space-y-3">
              <textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value.slice(0, 420))}
                rows={3}
                maxLength={420}
                placeholder="साझा करने के लिए पत्रिका का छोटा अंश यहाँ लिखें या चुनें..."
                className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
              />
              <div className="text-[11px] text-stone-500 flex justify-between">
                <span>केवल सटीक संक्षिप्त अंश साझा करें।</span>
                <span>{excerpt.length}/420</span>
              </div>
              <div className="rounded-xl overflow-hidden border border-stone-200 dark:border-stone-700">
                <canvas ref={canvasRef} className="w-full h-auto block" />
              </div>
              <button
                type="button"
                onClick={handleSaveQuoteImage}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C2410C] hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                उद्धरण कार्ड PNG सहेजें
              </button>
            </div>
          )}

          {/* Link Copy */}
          <div className="flex items-center gap-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3 py-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="साझा करने का लिंक"
              className="flex-1 bg-transparent text-xs text-stone-600 dark:text-stone-300 outline-none truncate"
            />
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-xs font-semibold hover:bg-stone-200 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "कॉपी" : "कॉपी"}
            </button>
          </div>

          {/* External Share Buttons */}
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-xs font-medium">
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>अन्य</span>
            </button>
            <a
              href={`https://wa.me/?text=${encodedText}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onShared?.()}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <ExternalLink className="w-4 h-4 text-emerald-600" />
              <span>WhatsApp</span>
            </a>
            <a
              href={`https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(shareMessage)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onShared?.()}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <ExternalLink className="w-4 h-4 text-sky-600" />
              <span>Telegram</span>
            </a>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onShared?.()}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <ExternalLink className="w-4 h-4 text-blue-600" />
              <span>Facebook</span>
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareMessage)}&url=${encodedUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onShared?.()}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <ExternalLink className="w-4 h-4" />
              <span>X</span>
            </a>
          </div>

          {/* Share to Chaupal */}
          <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-2">
            <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block">
              चौपाल पर साझा करें (वैकल्पिक टिप्पणी)
            </label>
            <input
              type="text"
              value={commentary}
              onChange={(e) => setCommentary(e.target.value.slice(0, 500))}
              placeholder="इस अंक या अंश पर संक्षिप्त विचार लिखें..."
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
            />
            <button
              type="button"
              disabled={postingChaupal}
              onClick={handleShareToChaupal}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4" />
              {postingChaupal ? "साझा किया जा रहा है..." : "चौपाल में पोस्ट करें"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
