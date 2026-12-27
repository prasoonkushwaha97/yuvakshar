"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  ChevronLeft, ChevronRight, Sparkles,
  Type, Quote, Sliders, Save, Send, Layers3, FolderTree, Minimize2, X
} from "lucide-react";
import ComposerCenterCanvas from "./ComposerCenterCanvas";
import { ComposerBlock, ThemeConfig, CoverBuilderConfig, TocItem } from "@/types/magazineComposer";

interface ComposerPureFocusModeProps {
  onExitFocusMode: () => void;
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
  activePageNumber: number;
  onPageSelect: (pageNumber: number) => void;
  onUpdateBlockSettings: (blockId: string, settings: any) => void;
  onUpdateCoverConfig: (cover: CoverBuilderConfig) => void;
  onUpdateBlockTransform: (blockId: string, transform: any) => void;
  onSave?: () => void;
  onOpenPublishWizard?: () => void;
}

export default function ComposerPureFocusMode({
  onExitFocusMode,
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
  activePageNumber,
  onPageSelect,
  onUpdateBlockSettings,
  onUpdateCoverConfig,
  onUpdateBlockTransform,
  onSave,
  onOpenPublishWizard,
}: ComposerPureFocusModeProps) {
  // ESC Overlay Toast State (Auto-dismisses in 2s)
  const [showToast, setShowToast] = useState<boolean>(true);

  // Auto-Hide Edge Toolbars (Left, Right, Top)
  const [showTopBar, setShowTopBar] = useState<boolean>(false);
  const [showLeftBar, setShowLeftBar] = useState<boolean>(false);
  const [showRightBar, setShowRightBar] = useState<boolean>(false);

  // Active Floating Dockable Panels State
  const [activeLeftPanel, setActiveLeftPanel] = useState<"pages" | "assets" | "tools" | null>(null);
  const [activeRightPanel, setActiveRightPanel] = useState<"properties" | "typography" | null>(null);

  const inactivityTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const toastTimer = setTimeout(() => {
      setShowToast(false);
    }, 2000);

    return () => clearTimeout(toastTimer);
  }, []);

  // Track Mouse Movement & Edge Proximity
  const handlePointerMove = (e: React.PointerEvent) => {
    const { clientX, clientY } = e;
    const screenW = window.innerWidth;

    const nearTop = clientY <= 18;
    const nearLeft = clientX <= 18;
    const nearRight = clientX >= screenW - 18;

    if (nearTop || nearLeft || nearRight || activeLeftPanel || activeRightPanel) {
      if (nearTop) setShowTopBar(true);
      if (nearLeft || activeLeftPanel) setShowLeftBar(true);
      if (nearRight || activeRightPanel) setShowRightBar(true);

      // Reset inactivity timer
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = setTimeout(() => {
        if (!activeLeftPanel && !activeRightPanel) {
          setShowTopBar(false);
          setShowLeftBar(false);
          setShowRightBar(false);
        }
      }, 2000);
    }
  };

  const totalPages = Math.max(3, 3 + blocks.length);
  const selectedBlock = blocks.find((b) => b.id === selectedBlockId);

  return (
    <div
      onPointerMove={handlePointerMove}
      className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col overflow-hidden font-sans select-none"
    >
      {/* 2-SECOND ESC OVERLAY TOAST */}
      {showToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 text-white backdrop-blur-xl border border-rose-500/40 rounded-2xl shadow-2xl px-5 py-2.5 flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-none">
          <Sparkles className="w-4 h-4 text-rose-500 animate-pulse" />
          <span className="text-xs font-bold font-mono">
            Focus Mode Active &bull; Press <kbd className="px-1.5 py-0.5 bg-slate-800 rounded border border-slate-700 text-amber-400 font-sans">ESC</kbd> to exit
          </span>
        </div>
      )}

      {/* TOP AUTO-HIDE FLOATING STUDIO TOOLBAR */}
      <header
        className={`h-14 bg-slate-900/95 border-b border-slate-800 backdrop-blur-xl px-6 flex items-center justify-between shrink-0 z-40 transition-all duration-300 ease-in-out absolute top-0 left-0 right-0 ${
          showTopBar ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onExitFocusMode}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white transition flex items-center gap-2 text-xs font-bold"
            title="Exit Focus Mode (Esc)"
          >
            <Minimize2 className="w-4 h-4" />
            <span className="hidden sm:inline">Exit Focus Mode</span>
          </button>
          <div className="h-4 w-px bg-slate-800" />
          <span className="font-serif font-black text-rose-500 text-sm tracking-wide">
            YUVAKSHAR PUBLISHING STUDIO
          </span>
        </div>

        {/* Page Navigation */}
        <div className="flex items-center gap-3 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700/80 text-xs font-mono font-bold">
          <button
            type="button"
            onClick={() => onPageSelect(Math.max(1, activePageNumber - 1))}
            disabled={activePageNumber <= 1}
            className="p-1 hover:bg-slate-700 rounded disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-slate-300">
            PAGE <span className="text-amber-400 font-black">{activePageNumber}</span> / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => onPageSelect(Math.min(totalPages, activePageNumber + 1))}
            disabled={activePageNumber >= totalPages}
            className="p-1 hover:bg-slate-700 rounded disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3">
          {onSave && (
            <button
              type="button"
              onClick={onSave}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
          )}
          {onOpenPublishWizard && (
            <button
              type="button"
              onClick={onOpenPublishWizard}
              className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md transition flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              Publish
            </button>
          )}
        </div>
      </header>

      {/* DOCKABLE STUDIO WORKSPACE CONTAINER (100% VP CANVAS) */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* LEFT SLIDING EDGE TRIGGER */}
        <div
          onMouseEnter={() => setShowLeftBar(true)}
          className="absolute left-0 top-0 bottom-0 w-4 z-40 cursor-pointer flex items-center justify-center hover:bg-rose-500/20 group transition-colors"
        >
          <div className="w-1 h-8 bg-rose-500/50 rounded-full group-hover:scale-125 transition-transform" />
        </div>

        {/* LEFT AUTO-HIDE TOOL PALETTE BAR */}
        <div
          className={`w-12 bg-slate-900 border-r border-slate-800 flex flex-col items-center py-4 space-y-4 shrink-0 z-30 absolute left-0 top-14 bottom-0 transition-all duration-300 ease-in-out ${
            showLeftBar ? "translate-x-0 opacity-100" : "-translate-x-full opacity-0 pointer-events-none"
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveLeftPanel(activeLeftPanel === "pages" ? null : "pages")}
            className={`p-2 rounded-xl transition ${
              activeLeftPanel === "pages" ? "bg-rose-600 text-white shadow-lg" : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
            title="Pages Navigator"
          >
            <Layers3 className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveLeftPanel(activeLeftPanel === "assets" ? null : "assets")}
            className={`p-2 rounded-xl transition ${
              activeLeftPanel === "assets" ? "bg-rose-600 text-white shadow-lg" : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
            title="Assets & Media Bank"
          >
            <FolderTree className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onAddBlockClick("article")}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Insert Article Object"
          >
            <Type className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onAddBlockClick("quote")}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Insert Quote Object"
          >
            <Quote className="w-5 h-5" />
          </button>
        </div>

        {/* LEFT DOCKABLE EXPANDED PANEL */}
        {activeLeftPanel && (
          <div className="w-72 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 z-40 absolute left-12 top-14 bottom-0 p-4 space-y-3 shadow-2xl animate-in slide-in-from-left duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="font-bold text-xs uppercase tracking-wider text-rose-500 flex items-center gap-2">
                <Layers3 className="w-4 h-4" />
                {activeLeftPanel === "pages" ? "Page Navigator" : "Assets Bank"}
              </h4>
              <button
                type="button"
                onClick={() => setActiveLeftPanel(null)}
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 text-xs">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pgNum) => (
                <div
                  key={pgNum}
                  onClick={() => onPageSelect(pgNum)}
                  className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                    activePageNumber === pgNum
                      ? "bg-rose-950/40 border-rose-500 text-white font-bold"
                      : "bg-slate-800/50 border-slate-800 text-slate-400 hover:bg-slate-800"
                  }`}
                >
                  <span>Page {pgNum}</span>
                  <span className="font-mono text-[10px] text-slate-500 uppercase">
                    {pgNum === 1 ? "Cover" : pgNum === 2 ? "TOC" : pgNum === 3 ? "Editorial" : "Story"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 100% FULL-BLEED CENTRAL CANVAS */}
        <div className="flex-1 w-full h-full overflow-y-auto flex justify-center py-6">
          <ComposerCenterCanvas
            blocks={blocks}
            themeConfig={themeConfig}
            coverConfig={coverConfig}
            tocItems={tocItems}
            selectedBlockId={selectedBlockId}
            onSelectBlock={onSelectBlock}
            onMoveBlock={onMoveBlock}
            onDuplicateBlock={onDuplicateBlock}
            onDeleteBlock={onDeleteBlock}
            onToggleVisibility={onToggleVisibility}
            onAddBlockClick={onAddBlockClick}
            activePageNumber={activePageNumber}
            onPageSelect={onPageSelect}
            onUpdateBlockSettings={onUpdateBlockSettings}
            onUpdateCoverConfig={onUpdateCoverConfig}
            onUpdateBlockTransform={onUpdateBlockTransform}
          />
        </div>

        {/* RIGHT SLIDING EDGE TRIGGER */}
        <div
          onMouseEnter={() => setShowRightBar(true)}
          className="absolute right-0 top-0 bottom-0 w-4 z-40 cursor-pointer flex items-center justify-center hover:bg-amber-500/20 group transition-colors"
        >
          <div className="w-1 h-8 bg-amber-500/50 rounded-full group-hover:scale-125 transition-transform" />
        </div>

        {/* RIGHT DOCKABLE EXPANDED PANEL */}
        {activeRightPanel && (
          <div className="w-80 bg-slate-900 border-l border-slate-800 flex flex-col shrink-0 z-40 absolute right-12 top-14 bottom-0 p-4 space-y-4 shadow-2xl animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="font-bold text-xs uppercase tracking-wider text-amber-500 flex items-center gap-2">
                <Sliders className="w-4 h-4" />
                {activeRightPanel === "properties" ? "Object Inspector" : "Typography & Styles"}
              </h4>
              <button
                type="button"
                onClick={() => setActiveRightPanel(null)}
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {selectedBlock ? (
              <div className="space-y-4 text-xs">
                <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-800 space-y-2">
                  <span className="font-mono text-[10px] font-bold text-rose-400 uppercase">
                    Transform (X, Y, W, H)
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-slate-300 font-mono">
                    <div>X: {selectedBlock.x ?? 0}px</div>
                    <div>Y: {selectedBlock.y ?? 0}px</div>
                    <div>W: {selectedBlock.width ?? "Auto"}</div>
                    <div>H: {selectedBlock.height ?? "Auto"}</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="font-bold text-slate-300">Object Content:</label>
                  <textarea
                    value={selectedBlock.settings?.content || ""}
                    onChange={(e) =>
                      onUpdateBlockSettings(selectedBlock.id, {
                        ...selectedBlock.settings,
                        content: e.target.value,
                      })
                    }
                    className="w-full h-32 bg-slate-800 border border-slate-700 rounded-xl p-2 text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>
            ) : (
              <div className="text-center py-10 text-slate-500 text-xs italic">
                Select an object on the magazine canvas to inspect properties.
              </div>
            )}
          </div>
        )}

        {/* RIGHT AUTO-HIDE COMPACT INSPECTOR BAR */}
        <div
          className={`w-12 bg-slate-900 border-l border-slate-800 flex flex-col items-center py-4 space-y-4 shrink-0 z-30 absolute right-0 top-14 bottom-0 transition-all duration-300 ease-in-out ${
            showRightBar ? "translate-x-0 opacity-100" : "translate-x-full opacity-0 pointer-events-none"
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveRightPanel(activeRightPanel === "properties" ? null : "properties")}
            className={`p-2 rounded-xl transition ${
              activeRightPanel === "properties" ? "bg-amber-500 text-slate-950 shadow-lg" : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
            title="Object Inspector"
          >
            <Sliders className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveRightPanel(activeRightPanel === "typography" ? null : "typography")}
            className={`p-2 rounded-xl transition ${
              activeRightPanel === "typography" ? "bg-amber-500 text-slate-950 shadow-lg" : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
            title="Typography Styles"
          >
            <Type className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
