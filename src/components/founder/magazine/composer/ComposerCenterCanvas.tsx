"use client";

import React, { useState, useEffect } from "react";
import { 
  GripVertical, MoveUp, MoveDown, Copy, Trash2, Eye, EyeOff, 
  Settings, Star, Sparkles, BookOpen, Quote as QuoteIcon, Image as ImageIcon, 
  Video as VideoIcon, FileText, Megaphone, User, Award, Layers, Plus, 
  CheckCircle2, Circle, LayoutGrid, Type, ShieldCheck, ZoomIn, ZoomOut, 
  BookOpenCheck, Columns, Maximize2, FilePlus, ChevronLeft, ChevronRight, Hash,
  Lock, Unlock, ArrowUp, ArrowDown, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Grid, Move, Scale, RotateCw, CornerDownRight, BookOpen as BookSpineIcon,
  Ruler, Eye as EyeIcon, Sliders, Link, Unlink, Bold, Italic, Underline, Strikethrough,
  List, ListOrdered, Palette, Crop, RefreshCw, Type as TypeIcon
} from "lucide-react";
import { ComposerBlock, ThemeConfig, CoverBuilderConfig, TocItem, PageLayoutConfig } from "@/types/magazineComposer";

interface ComposerCenterCanvasProps {
  blocks: ComposerBlock[];
  themeConfig: ThemeConfig;
  coverConfig: CoverBuilderConfig;
  tocItems?: TocItem[];
  selectedBlockId: string | null;
  onSelectBlock: (id: string | null) => void;
  onMoveBlock: (index: number, direction: "up" | "down") => void;
  onDuplicateBlock: (id: string) => void;
  onDeleteBlock: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onAddBlockClick: (type: string) => void;
  onOpenCoverEditor?: () => void;
  activePageNumber?: number;
  onPageSelect?: (pageNumber: number) => void;
  onUpdateBlockSettings?: (blockId: string, settings: any) => void;
  onUpdateCoverConfig?: (cover: CoverBuilderConfig) => void;
  onUpdateBlockTransform?: (blockId: string, transform: { x?: number; y?: number; width?: number; height?: number; rotation?: number; isLocked?: boolean; isHidden?: boolean }) => void;
  onUpdateThemeConfig?: (theme: ThemeConfig) => void;
  // Zoom controlled by parent (bottom status bar)
  zoomLevel?: number;
  onZoomChange?: (zoom: number) => void;
}

const DTP_FONTS = [
  "Noto Sans Devanagari, sans-serif",
  "Noto Serif Devanagari, serif",
  "Mukta, sans-serif",
  "Hind, sans-serif",
  "Teko, sans-serif",
  "Kalam, cursive",
  "Baloo 2, cursive",
  "Poppins, sans-serif",
  "IBM Plex Sans Devanagari, sans-serif",
  "Cormorant Garamond, serif",
  "Libre Caslon Display, serif",
  "Playfair Display, serif",
  "Inter, sans-serif",
  "Roboto, sans-serif",
  "Georgia, serif",
];

const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72, 96];
const FONT_WEIGHTS = [
  { label: "Thin 100", value: 100 },
  { label: "Light 300", value: 300 },
  { label: "Regular 400", value: 400 },
  { label: "Medium 500", value: 500 },
  { label: "SemiBold 600", value: 600 },
  { label: "Bold 700", value: 700 },
  { label: "Black 900", value: 900 },
];
const LINE_HEIGHTS = [0.8, 1.0, 1.2, 1.4, 1.5, 1.8, 2.0];
const LETTER_SPACINGS = [-5, -2, 0, 2, 5, 10, 20];

export default function ComposerCenterCanvas({
  blocks,
  themeConfig,
  coverConfig,
  tocItems = [],
  selectedBlockId,
  onSelectBlock,
  onMoveBlock,
  onDuplicateBlock,
  onDeleteBlock,
  onToggleVisibility,
  onAddBlockClick,
  onOpenCoverEditor,
  activePageNumber = 1,
  onPageSelect,
  onUpdateBlockSettings,
  onUpdateCoverConfig,
  onUpdateBlockTransform,
  onUpdateThemeConfig,
  zoomLevel: zoomLevelProp = 100,
  onZoomChange,
}: ComposerCenterCanvasProps) {
  // Use external zoom if provided, otherwise internal
  const [internalZoom, setInternalZoom] = useState<number>(100);
  const zoomLevel = zoomLevelProp;
  const setZoomLevel = onZoomChange || setInternalZoom;
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);

  // Default Page Layout Config
  const defaultLayout: PageLayoutConfig = {
    columns: 3,
    columnGap: 18,
    gridMode: "per_page",
    spreadColumns: 6,
    applyScope: "page",
    linkFacingPages: true,
    marginTop: 32,
    marginBottom: 32,
    marginInside: 32,
    marginOutside: 32,
    bleed: 3,
    showBaselineGrid: false,
    snapToGrid: true,
    safeArea: true,
    autoTextFlow: true,
  };

  const activeLayout = themeConfig.pageLayouts?.[activePageNumber] || defaultLayout;

  const [showMargins, setShowMargins] = useState<boolean>(true);
  const [showColumns, setShowColumns] = useState<boolean>(true);
  const [showBleed, setShowBleed] = useState<boolean>(true);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);

  // Drag & Resize State Machine
  const [draggedBlockId, setDraggedBlockId] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState<{ mouseX: number; mouseY: number; initialX: number; initialY: number } | null>(null);

  const [resizingBlockId, setResizingBlockId] = useState<string | null>(null);
  const [resizeHandle, setResizeHandle] = useState<string | null>(null);
  const [resizeStart, setResizeStart] = useState<{ mouseX: number; mouseY: number; initialW: number; initialH: number } | null>(null);

  const updateColumns = (cols: 1 | 2 | 3 | 4 | 5) => {
    if (!onUpdateThemeConfig) return;
    const currentLayouts = themeConfig.pageLayouts || {};
    const scope = activeLayout.applyScope || "page";
    const linkFacing = activeLayout.linkFacingPages ?? true;

    const newLayouts: Record<number, PageLayoutConfig> = { ...currentLayouts };

    if (scope === "issue") {
      for (let i = 1; i <= 20; i++) {
        newLayouts[i] = { ...(newLayouts[i] || defaultLayout), columns: cols };
      }
    } else if (scope === "spread" || linkFacing) {
      const pLeft = activePageNumber % 2 === 0 ? activePageNumber : activePageNumber - 1;
      const pRight = pLeft + 1;
      if (pLeft > 1) {
        newLayouts[pLeft] = { ...(newLayouts[pLeft] || defaultLayout), columns: cols };
        newLayouts[pRight] = { ...(newLayouts[pRight] || defaultLayout), columns: cols };
      } else {
        newLayouts[1] = { ...(newLayouts[1] || defaultLayout), columns: cols };
      }
    } else {
      newLayouts[activePageNumber] = { ...activeLayout, columns: cols };
    }

    onUpdateThemeConfig({ ...themeConfig, pageLayouts: newLayouts });
  };

  const updateGridMode = (mode: "per_page" | "across_spread") => {
    if (!onUpdateThemeConfig) return;
    const currentLayouts = themeConfig.pageLayouts || {};
    onUpdateThemeConfig({
      ...themeConfig,
      pageLayouts: {
        ...currentLayouts,
        [activePageNumber]: {
          ...activeLayout,
          gridMode: mode,
        },
      },
    });
  };

  const toggleLinkFacingPages = () => {
    if (!onUpdateThemeConfig) return;
    const currentLayouts = themeConfig.pageLayouts || {};
    onUpdateThemeConfig({
      ...themeConfig,
      pageLayouts: {
        ...currentLayouts,
        [activePageNumber]: {
          ...activeLayout,
          linkFacingPages: !(activeLayout.linkFacingPages ?? true),
        },
      },
    });
  };

  const updateBlockStyle = (blockId: string, styleUpdates: any) => {
    if (!onUpdateBlockSettings) return;
    const targetBlock = blocks.find((b) => b.id === blockId);
    if (!targetBlock) return;
    const existingStyles = targetBlock.styles || {};
    onUpdateBlockSettings(blockId, {
      ...targetBlock.settings,
      styles: { ...existingStyles, ...styleUpdates },
    });
  };

  const handlePointerDownMove = (e: React.PointerEvent, block: ComposerBlock) => {
    if (block.isLocked || editingBlockId === block.id) return;
    e.stopPropagation();
    onSelectBlock(block.id);
    setDraggedBlockId(block.id);
    setDragStart({
      mouseX: e.clientX,
      mouseY: e.clientY,
      initialX: block.x ?? 0,
      initialY: block.y ?? 0,
    });
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (draggedBlockId && dragStart && onUpdateBlockTransform) {
      const dx = (e.clientX - dragStart.mouseX) / (zoomLevel / 100);
      const dy = (e.clientY - dragStart.mouseY) / (zoomLevel / 100);
      let newX = dragStart.initialX + dx;
      let newY = dragStart.initialY + dy;

      if (snapToGrid) {
        newX = Math.round(newX / 10) * 10;
        newY = Math.round(newY / 10) * 10;
      }

      onUpdateBlockTransform(draggedBlockId, { x: newX, y: newY });
    }

    if (resizingBlockId && resizeStart && onUpdateBlockTransform) {
      const dx = (e.clientX - resizeStart.mouseX) / (zoomLevel / 100);
      const dy = (e.clientY - resizeStart.mouseY) / (zoomLevel / 100);
      let newW = Math.max(100, resizeStart.initialW + dx);
      let newH = Math.max(60, resizeStart.initialH + dy);

      if (snapToGrid) {
        newW = Math.round(newW / 10) * 10;
        newH = Math.round(newH / 10) * 10;
      }

      onUpdateBlockTransform(resizingBlockId, { width: newW, height: newH });
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (draggedBlockId) {
      setDraggedBlockId(null);
      setDragStart(null);
    }
    if (resizingBlockId) {
      setResizingBlockId(null);
      setResizeHandle(null);
      setResizeStart(null);
    }
  };

  const handleResizeStart = (e: React.PointerEvent, handle: string, block: ComposerBlock) => {
    e.stopPropagation();
    setResizingBlockId(block.id);
    setResizeHandle(handle);
    setResizeStart({
      mouseX: e.clientX,
      mouseY: e.clientY,
      initialW: block.width ?? 520,
      initialH: block.height ?? 220,
    });
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const getThemeContainerClass = () => {
    switch (themeConfig.preset) {
      case "modern":
        return "bg-slate-50 dark:bg-slate-950 font-sans";
      case "magazine":
        return "bg-amber-50/30 dark:bg-slate-900 font-serif";
      case "minimal":
        return "bg-white dark:bg-slate-950 font-mono";
      case "newspaper":
        return "bg-stone-50 dark:bg-stone-900 font-serif border-x border-stone-200 dark:border-stone-800";
      case "dark":
        return "bg-slate-950 text-white font-sans";
      case "classic":
      default:
        return "bg-white dark:bg-slate-900 font-serif";
    }
  };

  // RENDER CONTINUOUS FACING SPREAD (INDESIGN MODEL WITH FLOATING DTP CONTEXT TOOLBAR)
  const renderFacingSpread = (
    spreadLabel: string,
    pLeftNum: number,
    pRightNum: number,
    blocksInSpread: ComposerBlock[],
    isCover = false
  ) => {
    const isActive = activePageNumber === pLeftNum || activePageNumber === pRightNum;
    const leftLayout = themeConfig.pageLayouts?.[pLeftNum] || defaultLayout;
    const rightLayout = themeConfig.pageLayouts?.[pRightNum] || defaultLayout;
    const isAcrossSpread = !isCover && leftLayout.gridMode === "across_spread";

    return (
      <div
        id={`magazine-spread-page-${pLeftNum}`}
        onClick={() => onPageSelect && onPageSelect(pLeftNum)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: "top center" }}
        className={`relative ${
          isCover ? "w-[580px]" : "w-[1160px]"
        } min-h-[820px] rounded-2xl shadow-2xl border-2 transition-all p-8 space-y-6 ${getThemeContainerClass()} ${
          isActive
            ? "ring-4 ring-rose-500/20 border-rose-500 shadow-rose-500/10"
            : "border-slate-200/80 dark:border-slate-800 hover:border-slate-300"
        } ${showBleed ? "outline outline-2 outline-dashed outline-rose-500/50 outline-offset-4" : ""}`}
      >
        {/* SPREAD TOP HEADER */}
        <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2 text-[11px] font-mono font-bold select-none relative z-20">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-[9px] uppercase font-black">
              {isCover ? "PAGE 1 • COVER" : `SPREAD ${spreadLabel}`}
            </span>
            <span className="text-slate-400 uppercase tracking-wider text-[10px]">
              {isCover
                ? "1 COLUMN"
                : isAcrossSpread
                ? `${leftLayout.spreadColumns || 6} COLS ACROSS SPREAD`
                : `PG ${pLeftNum}: ${leftLayout.columns} COLS | PG ${pRightNum}: ${rightLayout.columns} COLS`}
            </span>
          </div>
          <span className="text-[10px] text-slate-400 font-mono">
            VOL. {coverConfig.volumeNumber || 1} • BLEED {leftLayout.bleed}MM
          </span>
        </div>

        {/* CENTER FOLD GUIDE */}
        {!isCover && (
          <div className="absolute left-[580px] top-0 bottom-0 border-r-2 border-dashed border-rose-500/40 pointer-events-none z-30 flex flex-col justify-between items-center py-4">
            <span className="text-[8px] font-mono font-bold bg-rose-950 text-rose-300 px-1 py-0.5 rounded uppercase">
              CENTER FOLD • SPINE
            </span>
            <div className="w-px h-full bg-rose-500/20 shadow-lg" />
            <span className="text-[8px] font-mono font-bold bg-rose-950 text-rose-300 px-1 py-0.5 rounded uppercase">
              GUTTER
            </span>
          </div>
        )}

        {/* SAFE MARGIN GUIDES */}
        {showMargins && (
          <div className="absolute inset-8 border border-dashed border-purple-400/40 pointer-events-none z-10 rounded-xl flex justify-between p-2">
            <span className="text-[8px] font-mono text-purple-400 font-bold uppercase">
              LEFT MARGIN (0.75")
            </span>
            <span className="text-[8px] font-mono text-purple-400 font-bold uppercase">
              RIGHT MARGIN (0.75")
            </span>
          </div>
        )}

        {/* DYNAMIC COLUMN GUIDES */}
        {showColumns && !isCover && (
          isAcrossSpread ? (
            <div
              style={{ gap: `${leftLayout.columnGap}px` }}
              className={`absolute inset-8 grid grid-cols-${leftLayout.spreadColumns || 6} pointer-events-none z-10`}
            >
              {Array.from({ length: leftLayout.spreadColumns || 6 }, (_, i) => (
                <div key={i} className="border-x border-blue-400/25 h-full bg-blue-400/5 rounded-sm" />
              ))}
            </div>
          ) : (
            <div className="absolute inset-8 flex justify-between pointer-events-none z-10 gap-6">
              <div
                style={{ gap: `${leftLayout.columnGap}px` }}
                className={`w-[520px] h-full grid grid-cols-${leftLayout.columns}`}
              >
                {Array.from({ length: leftLayout.columns }, (_, i) => (
                  <div key={i} className="border-x border-blue-400/30 h-full bg-blue-400/5 rounded-sm" />
                ))}
              </div>
              <div
                style={{ gap: `${rightLayout.columnGap}px` }}
                className={`w-[520px] h-full grid grid-cols-${rightLayout.columns}`}
              >
                {Array.from({ length: rightLayout.columns }, (_, i) => (
                  <div key={i} className="border-x border-blue-400/30 h-full bg-blue-400/5 rounded-sm" />
                ))}
              </div>
            </div>
          )
        )}

        {/* SPREAD CONTINUOUS OBJECT CANVAS */}
        <div className="relative min-h-[720px] w-full z-20 space-y-4">
          {isCover ? (
            <div
              onClick={onOpenCoverEditor}
              style={{
                backgroundImage: coverConfig.backgroundImageUrl ? `url(${coverConfig.backgroundImageUrl})` : undefined,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
              className="relative min-h-[680px] rounded-xl overflow-hidden flex flex-col justify-between p-8 text-white shadow-xl cursor-pointer border border-slate-800"
            >
              <div
                style={{ opacity: coverConfig.backgroundOverlayOpacity ?? 0.3 }}
                className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/40 to-slate-950/90 z-0"
              />
              <div className="relative z-10 flex items-center justify-between">
                <span className="px-3 py-1 bg-rose-600 font-mono text-xs font-bold rounded-full">
                  {coverConfig.badgeText || "SPECIAL ISSUE"}
                </span>
                <span className="font-mono text-xs text-amber-400 font-bold">
                  {coverConfig.publicationDate || "JULY 2026"}
                </span>
              </div>
              <div className="relative z-10 space-y-2">
                <h1 className="text-4xl font-serif font-black tracking-tight uppercase text-white">
                  {coverConfig.headline || "YUVAKSHAR"}
                </h1>
                <p className="text-sm font-sans text-slate-300 font-bold">
                  {coverConfig.subtitle || "Official Monthly Publication"}
                </p>
              </div>
            </div>
          ) : (
            blocksInSpread.map((block) => {
              const isSelected = selectedBlockId === block.id;
              const isEditing = editingBlockId === block.id;
              const st = block.styles || {};

              return (
                <div
                  key={block.id}
                  onPointerDown={(e) => handlePointerDownMove(e, block)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setEditingBlockId(block.id);
                  }}
                  style={{
                    transform: `translate(${block.x ?? 0}px, ${block.y ?? 0}px) rotate(${block.rotation ?? 0}deg)`,
                    width: block.width ? `${block.width}px` : "100%",
                    height: block.height ? `${block.height}px` : "auto",
                    zIndex: block.zIndex ?? 1,
                  }}
                  className={`relative group rounded-xl p-4 transition-shadow ${
                    isSelected
                      ? "ring-2 ring-rose-500 shadow-2xl bg-rose-50/10 dark:bg-rose-950/20"
                      : "hover:ring-1 hover:ring-slate-400"
                  } ${block.isLocked ? "cursor-not-allowed opacity-80" : "cursor-move"}`}
                >
                  {/* INDESIGN CONTEXTUAL FLOATING TOOLBAR DIRECTLY ABOVE SELECTED OBJECT */}
                  {isSelected && (
                    <div className="absolute -top-20 left-0 z-50 bg-slate-950/95 text-white backdrop-blur-2xl border border-slate-700/80 rounded-2xl shadow-2xl p-2 flex flex-col gap-1.5 animate-in fade-in slide-in-from-bottom-2 duration-150 select-none text-[11px]">
                      {/* ROW 1: FONT FAMILY, FONT WEIGHT, FONT SIZE, FORMATTING TOGGLES */}
                      <div className="flex items-center gap-2">
                        {/* Font Family Selector */}
                        <select
                          value={st.fontFamily || "Noto Sans Devanagari, sans-serif"}
                          onChange={(e) => updateBlockStyle(block.id, { fontFamily: e.target.value })}
                          className="bg-slate-800 text-white border border-slate-700 rounded-lg px-2 py-1 text-xs font-bold w-44 truncate"
                        >
                          {DTP_FONTS.map((font) => (
                            <option key={font} value={font}>
                              {font.split(",")[0]}
                            </option>
                          ))}
                        </select>

                        {/* Font Weight */}
                        <select
                          value={st.fontWeight || 400}
                          onChange={(e) => updateBlockStyle(block.id, { fontWeight: parseInt(e.target.value, 10) })}
                          className="bg-slate-800 text-white border border-slate-700 rounded-lg px-2 py-1 text-xs font-bold w-24"
                        >
                          {FONT_WEIGHTS.map((fw) => (
                            <option key={fw.value} value={fw.value}>
                              {fw.label}
                            </option>
                          ))}
                        </select>

                        {/* Font Size */}
                        <select
                          value={st.fontSize || 16}
                          onChange={(e) => updateBlockStyle(block.id, { fontSize: parseInt(e.target.value, 10) })}
                          className="bg-slate-800 text-amber-400 font-bold border border-slate-700 rounded-lg px-2 py-1 text-xs w-16"
                        >
                          {FONT_SIZES.map((sz) => (
                            <option key={sz} value={sz}>
                              {sz}px
                            </option>
                          ))}
                        </select>

                        <div className="h-4 w-px bg-slate-800" />

                        {/* Bold / Italic / Underline / Strikethrough */}
                        <div className="flex items-center gap-0.5 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                          <button
                            type="button"
                            onClick={() => updateBlockStyle(block.id, { fontWeight: st.fontWeight === 700 ? 400 : 700 })}
                            className={`p-1 rounded font-black text-xs ${st.fontWeight === 700 ? "bg-rose-600 text-white" : "text-slate-400 hover:text-white"}`}
                            title="Bold"
                          >
                            <Bold className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBlockStyle(block.id, { fontStyle: st.fontStyle === "italic" ? "normal" : "italic" })}
                            className={`p-1 rounded italic text-xs ${st.fontStyle === "italic" ? "bg-rose-600 text-white" : "text-slate-400 hover:text-white"}`}
                            title="Italic"
                          >
                            <Italic className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBlockStyle(block.id, { underline: !st.underline })}
                            className={`p-1 rounded text-xs ${st.underline ? "bg-rose-600 text-white" : "text-slate-400 hover:text-white"}`}
                            title="Underline"
                          >
                            <Underline className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBlockStyle(block.id, { uppercase: !st.uppercase })}
                            className={`p-1 rounded font-mono font-bold text-xs ${st.uppercase ? "bg-rose-600 text-white" : "text-slate-400 hover:text-white"}`}
                            title="All Caps"
                          >
                            AA
                          </button>
                        </div>
                      </div>

                      {/* ROW 2: ALIGNMENT, COLORS, LINE HEIGHT, LETTER SPACING */}
                      <div className="flex items-center gap-3 border-t border-slate-800 pt-1.5">
                        {/* Alignments */}
                        <div className="flex items-center gap-0.5 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                          {(["left", "center", "right", "justify"] as const).map((align) => (
                            <button
                              key={align}
                              type="button"
                              onClick={() => updateBlockStyle(block.id, { alignment: align })}
                              className={`p-1 rounded ${st.alignment === align ? "bg-rose-600 text-white" : "text-slate-400 hover:text-white"}`}
                              title={`Align ${align}`}
                            >
                              {align === "left" && <AlignLeft className="w-3.5 h-3.5" />}
                              {align === "center" && <AlignCenter className="w-3.5 h-3.5" />}
                              {align === "right" && <AlignRight className="w-3.5 h-3.5" />}
                              {align === "justify" && <AlignJustify className="w-3.5 h-3.5" />}
                            </button>
                          ))}
                        </div>

                        {/* Text Color Picker */}
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400 font-bold">TEXT:</span>
                          <input
                            type="color"
                            value={st.textColor || "#111827"}
                            onChange={(e) => updateBlockStyle(block.id, { textColor: e.target.value })}
                            className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                            title="Text Color"
                          />
                        </div>

                        {/* Highlight Color */}
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400 font-bold">BG:</span>
                          <input
                            type="color"
                            value={st.backgroundColor || "#ffffff"}
                            onChange={(e) => updateBlockStyle(block.id, { backgroundColor: e.target.value })}
                            className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                            title="Background Highlight Color"
                          />
                        </div>

                        {/* Line Height */}
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400 font-bold">LH:</span>
                          <select
                            value={st.lineHeight || 1.5}
                            onChange={(e) => updateBlockStyle(block.id, { lineHeight: parseFloat(e.target.value) })}
                            className="bg-slate-800 text-white border border-slate-700 rounded px-1.5 py-0.5 text-[10px]"
                          >
                            {LINE_HEIGHTS.map((lh) => (
                              <option key={lh} value={lh}>
                                {lh}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Letter Spacing */}
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400 font-bold">TRACK:</span>
                          <select
                            value={st.letterSpacing || 0}
                            onChange={(e) => updateBlockStyle(block.id, { letterSpacing: parseInt(e.target.value, 10) })}
                            className="bg-slate-800 text-white border border-slate-700 rounded px-1.5 py-0.5 text-[10px]"
                          >
                            {LETTER_SPACINGS.map((ls) => (
                              <option key={ls} value={ls}>
                                {ls}px
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* OBJECT CONTENT WITH TYPOGRAPHY STYLING & INLINE CANVAs EDITING */}
                  {block.type === "article" ? (
                    <div
                      style={{
                        columnCount: leftLayout.autoTextFlow ? leftLayout.columns : 1,
                        columnGap: `${leftLayout.columnGap}px`,
                      }}
                      className="space-y-2"
                    >
                      <h3
                        contentEditable={isEditing}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          if (onUpdateBlockSettings) {
                            onUpdateBlockSettings(block.id, {
                              ...block.settings,
                              title: e.currentTarget.innerText,
                            });
                          }
                          setEditingBlockId(null);
                        }}
                        style={{
                          fontFamily: st.fontFamily || themeConfig.headingFont || "Noto Sans Devanagari, sans-serif",
                          fontSize: st.fontSize ? `${st.fontSize}px` : "24px",
                          fontWeight: st.fontWeight || 700,
                          fontStyle: st.fontStyle || "normal",
                          color: st.textColor || undefined,
                          backgroundColor: st.backgroundColor || undefined,
                          lineHeight: st.lineHeight || 1.3,
                          letterSpacing: st.letterSpacing ? `${st.letterSpacing}px` : "0px",
                          textAlign: st.alignment || "left",
                          textDecoration: `${st.underline ? "underline " : ""}${st.strikethrough ? "line-through" : ""}`.trim() || "none",
                          textTransform: st.uppercase ? "uppercase" : "none",
                        }}
                        className={`break-inside-avoid ${
                          isEditing ? "outline-none ring-2 ring-rose-500 rounded p-1" : ""
                        }`}
                      >
                        {block.article?.title_hi || block.settings?.title || "Article Block Title"}
                      </h3>
                      <p
                        contentEditable={isEditing}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          if (onUpdateBlockSettings) {
                            onUpdateBlockSettings(block.id, {
                              ...block.settings,
                              content: e.currentTarget.innerText,
                            });
                          }
                          setEditingBlockId(null);
                        }}
                        style={{
                          fontFamily: st.fontFamily || themeConfig.bodyFont || "Mukta, sans-serif",
                          fontSize: st.fontSize ? `${Math.max(12, st.fontSize - 8)}px` : "14px",
                          fontWeight: st.fontWeight || 400,
                          fontStyle: st.fontStyle || "normal",
                          color: st.textColor || undefined,
                          lineHeight: st.lineHeight || 1.6,
                          letterSpacing: st.letterSpacing ? `${st.letterSpacing}px` : "0px",
                          textAlign: st.alignment || "left",
                        }}
                        className={`leading-relaxed ${
                          isEditing ? "outline-none ring-2 ring-rose-500 rounded p-1" : ""
                        }`}
                      >
                        {block.settings?.content || "Lorem ipsum article story text with InDesign contextual typography controls."}
                      </p>
                    </div>
                  ) : block.type === "quote" ? (
                    <blockquote
                      contentEditable={isEditing}
                      suppressContentEditableWarning
                      onBlur={(e) => {
                        if (onUpdateBlockSettings) {
                          onUpdateBlockSettings(block.id, {
                            ...block.settings,
                            content: e.currentTarget.innerText,
                          });
                        }
                        setEditingBlockId(null);
                      }}
                      style={{
                        fontFamily: st.fontFamily || "Noto Serif Devanagari, serif",
                        fontSize: st.fontSize ? `${st.fontSize}px` : "18px",
                        fontWeight: st.fontWeight || 600,
                        fontStyle: st.fontStyle || "italic",
                        color: st.textColor || undefined,
                      }}
                      className={`border-l-4 border-rose-500 pl-4 py-2 ${
                        isEditing ? "outline-none ring-2 ring-rose-500 rounded" : ""
                      }`}
                    >
                      "{block.settings?.content || "Great typography quote with InDesign contextual controls."}"
                    </blockquote>
                  ) : (
                    <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300">
                      {block.settings?.title || block.type.toUpperCase()}
                    </div>
                  )}

                  {/* 8-POINT TRANSFORM RESIZE HANDLES */}
                  {isSelected && !block.isLocked && (
                    <>
                      <div
                        onPointerDown={(e) => handleResizeStart(e, "se", block)}
                        className="absolute -right-2 -bottom-2 w-4 h-4 bg-rose-600 border-2 border-white rounded-full cursor-se-resize shadow-md z-40"
                      />
                      <div
                        onPointerDown={(e) => handleResizeStart(e, "sw", block)}
                        className="absolute -left-2 -bottom-2 w-3.5 h-3.5 bg-rose-600 border-2 border-white rounded-full cursor-sw-resize shadow-md z-40"
                      />
                      <div
                        onPointerDown={(e) => handleResizeStart(e, "ne", block)}
                        className="absolute -right-2 -top-2 w-3.5 h-3.5 bg-rose-600 border-2 border-white rounded-full cursor-ne-resize shadow-md z-40"
                      />
                      <div
                        onPointerDown={(e) => handleResizeStart(e, "nw", block)}
                        className="absolute -left-2 -top-2 w-3.5 h-3.5 bg-rose-600 border-2 border-white rounded-full cursor-nw-resize shadow-md z-40"
                      />
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* SPREAD FOOTER */}
        <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-[10px] font-mono text-slate-400 select-none relative z-20">
          <span>Yuvakshar Publishing House</span>
          <span className="font-bold">
            {isCover ? "Page 1" : `Pages ${pLeftNum}–${pRightNum}`}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      className="flex-1 flex flex-col h-full overflow-hidden"
      style={{ background: "#2c2c2c" }}
      onClick={(e) => {
        // Deselect when clicking canvas background
        if ((e.target as HTMLElement).closest('[data-block-id]') === null) {
          onSelectBlock(null);
        }
      }}
    >
      {/* CLEAN SPREAD CANVAS — no toolbars, no controls */}
      <div
        className="flex-1 overflow-y-auto overflow-x-auto flex flex-col items-center py-10 space-y-12"
        style={{ background: "#2c2c2c" }}
      >
        {/* SPREAD 1: COVER (PAGE 1) */}
        {renderFacingSpread("1 (Cover)", 1, 1, [], true)}

        {/* SPREAD 2: PAGES 2-3 */}
        {renderFacingSpread("2–3", 2, 3, blocks.slice(0, 2), false)}

        {/* SPREAD 3+: FACING STORY SPREADS */}
        {Array.from({ length: Math.max(1, Math.ceil(Math.max(0, blocks.length - 2) / 2)) }, (_, idx) => {
          const pLeft = 4 + idx * 2;
          const pRight = pLeft + 1;
          const spreadBlocks = blocks.slice(2 + idx * 2, 4 + idx * 2);
          return (
            <React.Fragment key={idx}>
              {renderFacingSpread(`${pLeft}–${pRight}`, pLeft, pRight, spreadBlocks, false)}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
