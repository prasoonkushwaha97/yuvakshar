"use client";

import React, { useState, useEffect } from "react";
import { Search, Star, Type, Upload, Check, Sparkles, Filter, Bookmark } from "lucide-react";

export interface FontItem {
  id: string;
  name: string;
  family: string;
  category: "hindi" | "english" | "editorial" | "script" | "uploaded";
  googleFont?: boolean;
  weights?: number[];
  sampleHindi?: string;
  sampleEnglish?: string;
}

export const BUILTIN_FONTS: FontItem[] = [
  // HINDI DEVANAGARI FONTS (HIGHEST PRIORITY)
  { id: "noto-sans-dev", name: "Noto Sans Devanagari", family: "Noto Sans Devanagari, sans-serif", category: "hindi", googleFont: true, sampleHindi: "युवाक्षर आधुनिक हिन्दी सम्पादकीय" },
  { id: "noto-serif-dev", name: "Noto Serif Devanagari", family: "Noto Serif Devanagari, serif", category: "hindi", googleFont: true, sampleHindi: "युवाक्षर क्लासिक हिन्दी साहित्य" },
  { id: "mukta", name: "Mukta", family: "Mukta, sans-serif", category: "hindi", googleFont: true, sampleHindi: "मुक्त हिन्दी समाचार एवं पत्रिका" },
  { id: "hind", name: "Hind", family: "Hind, sans-serif", category: "hindi", googleFont: true, sampleHindi: "हिन्द स्वतंत्र अभिव्यक्ति" },
  { id: "teko", name: "Teko (Heading)", family: "Teko, sans-serif", category: "hindi", googleFont: true, sampleHindi: "टेको बोल्ड मुख्य समाचार" },
  { id: "kalam", name: "Kalam (Handwritten)", family: "Kalam, cursive", category: "hindi", googleFont: true, sampleHindi: "कलम हस्तलिखित कविता" },
  { id: "baloo-2", name: "Baloo 2", family: "Baloo 2, cursive", category: "hindi", googleFont: true, sampleHindi: "बालू 2 बाल साहित्य" },
  { id: "poppins-dev", name: "Poppins Devanagari", family: "Poppins, sans-serif", category: "hindi", googleFont: true, sampleHindi: "पॉपिन्स आधुनिक डिज़ाइन" },
  { id: "ibm-plex-sans-dev", name: "IBM Plex Sans Devanagari", family: "IBM Plex Sans Devanagari, sans-serif", category: "hindi", googleFont: true, sampleHindi: "आईबीएम प्लेक्स Sans" },
  { id: "ibm-plex-serif-dev", name: "IBM Plex Serif Devanagari", family: "IBM Plex Serif Devanagari, serif", category: "hindi", googleFont: true, sampleHindi: "आईबीएम प्लेक्स Serif" },
  { id: "rozha-one", name: "Rozha One (Display)", family: "Rozha One, serif", category: "hindi", googleFont: true, sampleHindi: "रोज़ा वन सम्पादकीय शीर्षक" },
  { id: "yatra-one", name: "Yatra One (Vintage)", family: "Yatra One, cursive", category: "hindi", googleFont: true, sampleHindi: "यात्रा वन विंटेज समाचार" },
  { id: "karma", name: "Karma", family: "Karma, serif", category: "hindi", googleFont: true, sampleHindi: "कर्म साहित्य एवं संस्कृति" },
  { id: "martel", name: "Martel", family: "Martel, serif", category: "hindi", googleFont: true, sampleHindi: "मार्तेल ग्रन्थ एवं पत्रिका" },

  // EDITORIAL & MAGAZINE FONTS
  { id: "cormorant", name: "Cormorant Garamond", family: "Cormorant Garamond, serif", category: "editorial", googleFont: true, sampleEnglish: "Yuvakshar Luxury Editorial" },
  { id: "libre-caslon", name: "Libre Caslon Display", family: "Libre Caslon Display, serif", category: "editorial", googleFont: true, sampleEnglish: "High Society Journalism" },
  { id: "playfair", name: "Playfair Display", family: "Playfair Display, serif", category: "editorial", googleFont: true, sampleEnglish: "Vogue Style Typography" },
  { id: "dm-serif", name: "DM Serif Display", family: "DM Serif Display, serif", category: "editorial", googleFont: true, sampleEnglish: "Headline Cover Press" },
  { id: "eb-garamond", name: "EB Garamond", family: "EB Garamond, serif", category: "editorial", googleFont: true, sampleEnglish: "Classic Book Publishing" },
  { id: "spectral", name: "Spectral", family: "Spectral, serif", category: "editorial", googleFont: true, sampleEnglish: "Long Form Essay Digest" },

  // ENGLISH SANS & MODERN
  { id: "inter", name: "Inter", family: "Inter, sans-serif", category: "english", googleFont: true, sampleEnglish: "Clean Modern Interface" },
  { id: "roboto", name: "Roboto", family: "Roboto, sans-serif", category: "english", googleFont: true, sampleEnglish: "Universal DTP Typeface" },
  { id: "open-sans", name: "Open Sans", family: "Open Sans, sans-serif", category: "english", googleFont: true, sampleEnglish: "Readable Body Column" },
  { id: "lato", name: "Lato", family: "Lato, sans-serif", category: "english", googleFont: true, sampleEnglish: "Harmonious Magazine Layout" },
  { id: "plus-jakarta", name: "Plus Jakarta Sans", family: "Plus Jakarta Sans, sans-serif", category: "english", googleFont: true, sampleEnglish: "Contemporary Press" },
];

interface FontPickerStudioProps {
  selectedFontFamily: string;
  onSelectFont: (fontFamily: string) => void;
  label?: string;
}

export default function FontPickerStudio({
  selectedFontFamily,
  onSelectFont,
  label = "Select Font Family",
}: FontPickerStudioProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [favorites, setFavorites] = useState<string[]>(["noto-sans-dev", "cormorant", "inter"]);
  const [uploadedFonts, setUploadedFonts] = useState<FontItem[]>([]);
  const [previewText, setPreviewText] = useState("युवाक्षर हिन्दी • Yuvakshar Editorial");

  // Dynamically inject Google Fonts links when component loads or font selected
  const loadGoogleFont = (fontName: string) => {
    const formatted = fontName.replace(/ /g, "+");
    const linkId = `google-font-${formatted}`;
    if (!document.getElementById(linkId)) {
      const link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${formatted}:wght@400;600;700;800&display=swap`;
      document.head.appendChild(link);
    }
  };

  useEffect(() => {
    // Load top Hindi fonts by default
    loadGoogleFont("Noto Sans Devanagari");
    loadGoogleFont("Noto Serif Devanagari");
    loadGoogleFont("Mukta");
    loadGoogleFont("Hind");
    loadGoogleFont("Cormorant Garamond");
  }, []);

  const handleSelect = (font: FontItem) => {
    if (font.googleFont) {
      loadGoogleFont(font.name);
    }
    onSelectFont(font.family);
  };

  const toggleFavorite = (fontId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) =>
      prev.includes(fontId) ? prev.filter((id) => id !== fontId) : [...prev, fontId]
    );
  };

  // Custom Font Upload Handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fontName = file.name.replace(/\.[^/.]+$/, "");
    const arrayBuffer = await file.arrayBuffer();
    const fontFace = new FontFace(fontName, arrayBuffer);

    try {
      const loadedFace = await fontFace.load();
      document.fonts.add(loadedFace);
      const newFont: FontItem = {
        id: `upload-${Date.now()}`,
        name: fontName,
        family: `"${fontName}", custom-uploaded, sans-serif`,
        category: "uploaded",
      };
      setUploadedFonts((prev) => [newFont, ...prev]);
      onSelectFont(newFont.family);
    } catch (err) {
      console.error("Custom font loading failed:", err);
    }
  };

  const allFonts = [...uploadedFonts, ...BUILTIN_FONTS];

  const filteredFonts = allFonts.filter((f) => {
    if (categoryFilter === "hindi" && f.category !== "hindi") return false;
    if (categoryFilter === "editorial" && f.category !== "editorial") return false;
    if (categoryFilter === "english" && f.category !== "english") return false;
    if (categoryFilter === "favorites" && !favorites.includes(f.id)) return false;
    if (categoryFilter === "uploaded" && f.category !== "uploaded") return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      return f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-3 text-xs select-none">
      <div className="flex items-center justify-between">
        <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <Type className="w-3.5 h-3.5 text-rose-500" />
          {label}
        </label>

        {/* Upload Custom Font Button */}
        <label className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-rose-600 hover:text-white rounded-lg text-[10px] font-bold cursor-pointer transition flex items-center gap-1">
          <Upload className="w-3 h-3" />
          Upload Font (.ttf/.otf)
          <input type="file" accept=".ttf,.otf,.woff,.woff2" onChange={handleFileUpload} className="hidden" />
        </label>
      </div>

      {/* SEARCH INPUT */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
        <input
          type="text"
          placeholder="Search Hindi, Editorial & DTP fonts..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-slate-50 dark:bg-slate-800 border rounded-xl pl-8 pr-3 py-1.5 text-xs font-medium"
        />
      </div>

      {/* CATEGORY PILLS */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none text-[10px] font-bold">
        {[
          { id: "all", label: "All" },
          { id: "hindi", label: "⭐ Hindi Fonts" },
          { id: "editorial", label: "Editorial" },
          { id: "english", label: "English" },
          { id: "favorites", label: "Favorites" },
          { id: "uploaded", label: "Uploaded" },
        ].map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryFilter(cat.id)}
            className={`px-2.5 py-1 rounded-full shrink-0 transition ${
              categoryFilter === cat.id
                ? "bg-rose-600 text-white shadow-sm font-black"
                : "bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* LIVE FONT LIST SCROLLBOX */}
      <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1 border border-slate-200 dark:border-slate-800 rounded-xl p-1.5 bg-slate-50/50 dark:bg-slate-950/40">
        {filteredFonts.map((font) => {
          const isSelected = selectedFontFamily.includes(font.name) || selectedFontFamily === font.family;
          const isFav = favorites.includes(font.id);

          return (
            <div
              key={font.id}
              onClick={() => handleSelect(font)}
              className={`p-2.5 rounded-xl border transition cursor-pointer flex flex-col gap-1 ${
                isSelected
                  ? "bg-white dark:bg-slate-800 border-rose-500 shadow-md ring-2 ring-rose-500/20"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-400"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white text-xs">{font.name}</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] uppercase font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold">
                    {font.category}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => toggleFavorite(font.id, e)}
                    className="p-1 hover:text-amber-500"
                  >
                    <Star className={`w-3.5 h-3.5 ${isFav ? "fill-amber-400 text-amber-400" : "text-slate-400"}`} />
                  </button>
                </div>
              </div>

              {/* LIVE SAMPLE TEXT IN ACTUAL FONT FAMILY */}
              <div
                style={{ fontFamily: font.family }}
                className="text-sm text-slate-700 dark:text-slate-300 truncate pt-0.5"
              >
                {font.sampleHindi || font.sampleEnglish || previewText}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
