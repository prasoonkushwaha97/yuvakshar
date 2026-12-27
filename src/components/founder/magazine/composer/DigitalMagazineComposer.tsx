"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import type { ComposerBlock, ThemeConfig, CoverBuilderConfig, TocItem, MagazineRevision, MagazineComment, MagazineActivity } from "@/types/magazineComposer";
import { updateIssueStatus } from "@/lib/actions/magazineActions";
import { saveIssueBlocks, saveComposerConfig, getIssueBlocks, getComposerRevisions, getComposerComments, getComposerActivity } from "@/lib/actions/magazineComposerActions";
import ComposerTopToolbar from "./ComposerTopToolbar";
import ComposerLeftSidebar from "./ComposerLeftSidebar";
import ComposerCenterCanvas from "./ComposerCenterCanvas";
import ComposerRightSidebar from "./ComposerRightSidebar";
import PublishingWizardModal from "./PublishingWizardModal";
import ComposerPureFocusMode from "./ComposerPureFocusMode";
import InDesignToolDock from "./InDesignToolDock";
import ComposerContextToolbar from "./ComposerContextToolbar";
import { useAdminSidebar } from "@/context/AdminSidebarContext";

interface DigitalMagazineComposerProps {
  initialIssue: any;
  initialBlocks: ComposerBlock[];
  categories: any[];
  authors: any[];
  availableArticles: any[];
  initialRevisions: MagazineRevision[];
  initialComments: MagazineComment[];
  initialActivity: MagazineActivity[];
}

export default function DigitalMagazineComposer({
  initialIssue,
  initialBlocks,
  categories,
  authors,
  availableArticles,
  initialRevisions,
  initialComments,
  initialActivity,
}: DigitalMagazineComposerProps) {
  const [issue, setIssue] = useState(initialIssue);
  const [blocks, setBlocks] = useState<ComposerBlock[]>(initialBlocks || []);
  const [sections, setSections] = useState<any[]>(initialIssue.sections || []);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);

  const { setIsCollapsed: setAdminSidebarCollapsed } = useAdminSidebar();

  // Theme & Cover Configuration
  const [themeConfig, setThemeConfig] = useState<ThemeConfig>(
    initialIssue.theme_config && Object.keys(initialIssue.theme_config).length > 0
      ? initialIssue.theme_config
      : {
          preset: "classic",
          headingFont: "serif",
          bodyFont: "serif",
          fontSize: "base",
          lineHeight: "normal",
          paragraphSpacing: "normal",
          accentColor: "#d97706",
          backgroundColor: "#ffffff",
          textColor: "#0f172a",
          borderRadius: "md",
        }
  );

  const [coverConfig, setCoverConfig] = useState<CoverBuilderConfig>(
    initialIssue.cover_builder_config && Object.keys(initialIssue.cover_builder_config).length > 0
      ? initialIssue.cover_builder_config
      : {
          backgroundImageUrl: initialIssue.cover_image_url || null,
          backgroundOverlayOpacity: 0.3,
          gradientStyle: "linear-down",
          logoUrl: null,
          headline: initialIssue.title || "YUVAKSHAR MAGAZINE",
          subtitle: "Official Monthly Digital Publication",
          badgeText: "SPECIAL EDITION",
          featuredStoryTitles: ["Featured Cover Story", "Literary Highlights"],
          issueNumber: initialIssue.issue_number || 1,
          volumeNumber: initialIssue.volume || 1,
          publicationDate: "JULY 2026",
          themeColor: "#0f172a",
          accentColor: "#e11d48",
          textColor: "#ffffff",
        }
  );

  const [tocItems, setTocItems] = useState<TocItem[]>(initialIssue.toc_data || []);
  const [revisions, setRevisions] = useState<MagazineRevision[]>(initialRevisions || []);
  const [comments, setComments] = useState<MagazineComment[]>(initialComments || []);
  const [activity, setActivity] = useState<MagazineActivity[]>(initialActivity || []);

  // Workspace & Layout States
  const [activePageNumber, setActivePageNumber] = useState<number>(1);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [previewMode, setPreviewMode] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showLeftSidebar, setShowLeftSidebar] = useState(true);
  const [showRightSidebar, setShowRightSidebar] = useState(true);

  // Tool & Zoom — owned here, passed down (no duplicates)
  const [activeTool, setActiveTool] = useState("select");
  const [zoomLevel, setZoomLevel] = useState(100);

  // Resizable Panel Widths with LocalStorage Persistence
  const [leftSidebarWidth, setLeftSidebarWidth] = useState<number>(240);
  const [rightSidebarWidth, setRightSidebarWidth] = useState<number>(280);
  const [isResizingLeft, setIsResizingLeft] = useState(false);
  const [isResizingRight, setIsResizingRight] = useState(false);

  useEffect(() => {
    try {
      const savedLeft = localStorage.getItem("magazine_left_panel_width");
      const savedRight = localStorage.getItem("magazine_right_panel_width");
      if (savedLeft) setLeftSidebarWidth(Math.max(220, Math.min(420, parseInt(savedLeft, 10))));
      if (savedRight) setRightSidebarWidth(Math.max(260, Math.min(420, parseInt(savedRight, 10))));
    } catch (e) {}
  }, []);

  // Pointer drag resizing for Left Panel
  const handleLeftResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsResizingLeft(true);

    const onPointerMove = (moveEv: PointerEvent) => {
      const newWidth = Math.max(220, Math.min(420, moveEv.clientX));
      setLeftSidebarWidth(newWidth);
      try {
        localStorage.setItem("magazine_left_panel_width", String(newWidth));
      } catch (e) {}
    };

    const onPointerUp = () => {
      setIsResizingLeft(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  // Pointer drag resizing for Right Panel
  const handleRightResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsResizingRight(true);

    const onPointerMove = (moveEv: PointerEvent) => {
      const newWidth = Math.max(260, Math.min(420, window.innerWidth - moveEv.clientX));
      setRightSidebarWidth(newWidth);
      try {
        localStorage.setItem("magazine_right_panel_width", String(newWidth));
      } catch (e) {}
    };

    const onPointerUp = () => {
      setIsResizingRight(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isValidationOpen, setIsValidationOpen] = useState(false);
  const [isPublishWizardOpen, setIsPublishWizardOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Autosave & History State
  const [isAutosaving, setIsAutosaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const [history, setHistory] = useState<ComposerBlock[][]>([initialBlocks || []]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const pushHistory = (newBlocks: ComposerBlock[]) => {
    const updatedHistory = history.slice(0, historyIndex + 1);
    updatedHistory.push(newBlocks);
    if (updatedHistory.length > 50) updatedHistory.shift();
    setHistory(updatedHistory);
    setHistoryIndex(updatedHistory.length - 1);
    setBlocks(newBlocks);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevIndex = historyIndex - 1;
      setHistoryIndex(prevIndex);
      setBlocks(history[prevIndex]);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      setHistoryIndex(nextIndex);
      setBlocks(history[nextIndex]);
    }
  };

  const autosaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  const triggerSave = useCallback(async () => {
    setIsAutosaving(true);
    try {
      await saveIssueBlocks(issue.id, blocks);
      await saveComposerConfig(issue.id, {
        builderConfig: { sections },
        themeConfig,
        coverBuilderConfig: coverConfig,
        tocData: tocItems,
      });
      setLastSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    } catch (e: any) {
      console.error("Autosave failed:", e);
    } finally {
      setIsAutosaving(false);
    }
  }, [issue.id, blocks, sections, themeConfig, coverConfig, tocItems]);

  useEffect(() => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      triggerSave();
    }, 4000);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [blocks, themeConfig, coverConfig, tocItems, triggerSave]);

  const handleToggleFocusMode = () => {
    if (!isFocusMode) {
      setAdminSidebarCollapsed(true);
    }
    setIsFocusMode((prev) => !prev);
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => console.error(err));
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch((err) => console.error(err));
      setIsFullscreen(false);
    }
  };

  // COMPLETE KEYBOARD SHORTCUTS ENGINE (Tab = Left, Shift+Tab = Right, F = Focus, Esc = Exit)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isInput = ["INPUT", "TEXTAREA"].includes((e.target as HTMLElement).tagName);

      if (e.key === "Escape") {
        if (isFocusMode) setIsFocusMode(false);
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      }

      if (!isInput) {
        if (e.key === "Tab" && !e.shiftKey) {
          e.preventDefault();
          setShowLeftSidebar((prev) => !prev);
        }

        if (e.key === "Tab" && e.shiftKey) {
          e.preventDefault();
          setShowRightSidebar((prev) => !prev);
        }

        if (e.key === "f" || e.key === "F") {
          e.preventDefault();
          handleToggleFocusMode();
        }

        if (e.key === "v" || e.key === "V") {
          e.preventDefault();
          setSelectedBlockId(null);
        }

        if (e.key === "t" || e.key === "T") {
          e.preventDefault();
          handleAddBlock("article");
        }

        // Alt + 1-5 -> Switch Columns Count (1 to 5)
        if (e.altKey && ["1", "2", "3", "4", "5"].includes(e.key)) {
          e.preventDefault();
          const cols = parseInt(e.key, 10) as 1 | 2 | 3 | 4 | 5;
          setThemeConfig((prev) => {
            const currentLayouts = prev.pageLayouts || {};
            const currentActive = currentLayouts[activePageNumber] || {
              columns: 3,
              columnGap: 18,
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
            return {
              ...prev,
              pageLayouts: {
                ...currentLayouts,
                [activePageNumber]: { ...currentActive, columns: cols },
              },
            };
          });
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        triggerSave();
      }

      if ((e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFocusMode, historyIndex, history, triggerSave]);

  // BLOCK MANIPULATION HANDLERS
  const handleAddBlock = (type: any, sectionId?: string, articleId?: string) => {
    const newBlock: ComposerBlock = {
      id: `block-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      issue_id: issue.id,
      section_id: sectionId || null,
      article_id: articleId || null,
      type,
      order_index: blocks.length,
      is_visible: true,
      settings: {
        title: type === "section" ? "New Section" : type === "editorial_note" ? "Editorial Note" : "",
        content: "",
      },
    };

    if (articleId) {
      const artObj = availableArticles.find((a) => a.id === articleId);
      if (artObj) {
        newBlock.article = artObj;
        newBlock.settings!.title = artObj.title_hi;
      }
    }

    pushHistory([...blocks, newBlock]);
    setSelectedBlockId(newBlock.id);
  };

  const handleAddBatchArticles = (articleIds: string[], sectionId?: string) => {
    const newBlocks: ComposerBlock[] = articleIds.map((artId, idx) => {
      const artObj = availableArticles.find((a) => a.id === artId);
      return {
        id: `block-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 7)}`,
        issue_id: issue.id,
        section_id: sectionId || null,
        article_id: artId,
        type: "article",
        order_index: blocks.length + idx,
        is_visible: true,
        article: artObj,
        settings: { title: artObj?.title_hi || "Article" },
      };
    });

    pushHistory([...blocks, ...newBlocks]);
  };

  const handleMoveBlock = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= blocks.length) return;

    const copy = [...blocks];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;

    const reordered = copy.map((b, i) => ({ ...b, order_index: i }));
    pushHistory(reordered);
  };

  const handleDuplicateBlock = (id: string) => {
    const blockToCopy = blocks.find((b) => b.id === id);
    if (!blockToCopy) return;

    const copyBlock: ComposerBlock = {
      ...blockToCopy,
      id: `block-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      order_index: blocks.length,
    };

    pushHistory([...blocks, copyBlock]);
  };

  const handleDeleteBlock = (id: string) => {
    pushHistory(blocks.filter((b) => b.id !== id));
    if (selectedBlockId === id) setSelectedBlockId(null);
  };

  const handleToggleVisibility = (id: string) => {
    pushHistory(
      blocks.map((b) => (b.id === id ? { ...b, is_visible: !b.is_visible } : b))
    );
  };

  const handleUpdateBlockSettings = (blockId: string, newSettings: any) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === blockId ? { ...b, settings: newSettings } : b))
    );
  };

  const handleUpdateBlockTransform = (
    blockId: string,
    transform: { x?: number; y?: number; width?: number; height?: number; rotation?: number; isLocked?: boolean; isHidden?: boolean }
  ) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === blockId ? { ...b, ...transform } : b))
    );
  };

  const handleAddSection = (title: string) => {
    const newSec = { id: `sec-${Date.now()}`, title, issue_id: issue.id };
    setSections([...sections, newSec]);
    handleAddBlock("section", newSec.id);
  };

  const handleRenameSection = (sectionId: string, newTitle: string) => {
    setSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, title: newTitle } : s))
    );
    setBlocks((prev) =>
      prev.map((b) =>
        b.section_id === sectionId && b.type === "section"
          ? { ...b, settings: { ...b.settings, title: newTitle } }
          : b
      )
    );
  };

  const handleDeleteSection = (sectionId: string) => {
    setSections((prev) => prev.filter((s) => s.id !== sectionId));
    pushHistory(blocks.filter((b) => b.section_id !== sectionId));
  };

  const refreshComments = async () => {
    const updated = await getComposerComments(issue.id);
    setComments(updated);
  };

  const refreshRevisions = async () => {
    const updated = await getComposerRevisions(issue.id);
    setRevisions(updated);
  };

  const handleRestoreSnapshot = (snapshot: any) => {
    if (snapshot.blocks) pushHistory(snapshot.blocks);
    if (snapshot.themeConfig) setThemeConfig(snapshot.themeConfig);
    if (snapshot.coverConfig) setCoverConfig(snapshot.coverConfig);
    alert("Version snapshot restored successfully!");
  };

  const handleConfirmPublish = async () => {
    await updateIssueStatus(issue.id, "published");
    setIssue({ ...issue, status: "published" });
    await triggerSave();
  };

  return (
    <div
      className={`fixed inset-0 flex flex-col overflow-hidden ${isDarkMode ? "dark" : ""}`}
      style={{ background: "#1a1a1a", zIndex: 9999 }}
    >
      {/* FOCUS MODE OVERLAY */}
      {isFocusMode && (
        <ComposerPureFocusMode
          onExitFocusMode={() => setIsFocusMode(false)}
          blocks={blocks}
          themeConfig={themeConfig}
          coverConfig={coverConfig}
          tocItems={tocItems}
          selectedBlockId={selectedBlockId}
          onSelectBlock={setSelectedBlockId}
          onMoveBlock={handleMoveBlock}
          onDuplicateBlock={handleDuplicateBlock}
          onDeleteBlock={handleDeleteBlock}
          onToggleVisibility={handleToggleVisibility}
          onAddBlockClick={(type) => handleAddBlock(type as any)}
          activePageNumber={activePageNumber}
          onPageSelect={setActivePageNumber}
          onUpdateBlockSettings={handleUpdateBlockSettings}
          onUpdateCoverConfig={setCoverConfig}
          onUpdateBlockTransform={handleUpdateBlockTransform}
          onSave={triggerSave}
          onOpenPublishWizard={() => setIsPublishWizardOpen(true)}
        />
      )}

      {/* ZONE 1: MENU BAR (h-9, always visible) */}
      <ComposerTopToolbar
        issueTitle={issue.title}
        onTitleChange={(title) => setIssue({ ...issue, title })}
        status={issue.status}
        isAutosaving={isAutosaving}
        lastSavedAt={lastSavedAt}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSave={triggerSave}
        onSearchToggle={() => setIsSearchOpen(!isSearchOpen)}
        previewDevice={previewDevice}
        onPreviewDeviceChange={setPreviewDevice}
        previewMode={previewMode}
        onTogglePreviewMode={() => setPreviewMode(!previewMode)}
        onOpenValidation={() => setIsValidationOpen(true)}
        onOpenPublishWizard={() => setIsPublishWizardOpen(true)}
        isFocusMode={isFocusMode}
        onToggleFocusMode={handleToggleFocusMode}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
      />

      {/* ZONE 2: CONTEXT TOOLBAR (only when object selected) */}
      {!isFocusMode && selectedBlockId && (
        <ComposerContextToolbar
          selectedBlock={blocks.find((b) => b.id === selectedBlockId) || null}
          onUpdateBlockSettings={handleUpdateBlockSettings}
        />
      )}

      {/* ZONE 3: MAIN WORKSPACE (flex-1) */}
      <div className="flex-1 flex overflow-hidden" style={{ minHeight: 0 }}>

        {/* ZONE 3A: SLIM TOOL DOCK (44px, always visible, drawing tools only) */}
        {!isFocusMode && (
          <InDesignToolDock
            activeTool={activeTool}
            onToolChange={setActiveTool}
            zoomLevel={zoomLevel}
            onZoomIn={() => setZoomLevel((z) => Math.min(400, z + 25))}
            onZoomOut={() => setZoomLevel((z) => Math.max(25, z - 25))}
          />
        )}

        {/* ZONE 3B: NAV PANEL (collapsible, Tab key) */}
        {!previewMode && !isFocusMode && (
          <div style={{
            width: showLeftSidebar ? `${leftSidebarWidth}px` : "0px",
            minWidth: showLeftSidebar ? `${leftSidebarWidth}px` : "0px",
            transition: "width 280ms ease, min-width 280ms ease",
            background: "#252525",
            borderRight: "1px solid #2d2d2d",
            overflow: "hidden",
            flexShrink: 0,
            position: "relative",
          }}>
            <ComposerLeftSidebar
              sections={sections}
              onAddSection={handleAddSection}
              onRenameSection={handleRenameSection}
              onDeleteSection={handleDeleteSection}
              availableArticles={availableArticles}
              categories={categories}
              authors={authors}
              onAddArticleToSection={(artId) => handleAddBlock("article", undefined, artId)}
              onAddBatchArticles={handleAddBatchArticles}
              blocks={blocks}
              onAddMediaBlock={(url, type) => handleAddBlock(type as any, undefined, undefined)}
              onSetCoverStory={(artId) => handleAddBlock("cover_story", undefined, artId)}
              onSelectPage={setActivePageNumber}
              onAddBlockClick={(type) => handleAddBlock(type as any)}
            />
            {/* Resize handle */}
            <div
              onPointerDown={handleLeftResizeStart}
              style={{
                position: "absolute", right: 0, top: 0, bottom: 0, width: "4px",
                cursor: "col-resize", zIndex: 40, background: "transparent",
              }}
              className="hover:bg-rose-500/60 active:bg-rose-500 transition-colors"
            />
          </div>
        )}

        {/* ZONE 3C: CANVAS (flex-1, clean — no controls inside) */}
        <div className="flex-1 h-full min-w-0 flex overflow-hidden">
          <ComposerCenterCanvas
            blocks={blocks}
            themeConfig={themeConfig}
            coverConfig={coverConfig}
            tocItems={tocItems}
            selectedBlockId={selectedBlockId}
            onSelectBlock={setSelectedBlockId}
            onMoveBlock={handleMoveBlock}
            onDuplicateBlock={handleDuplicateBlock}
            onDeleteBlock={handleDeleteBlock}
            onToggleVisibility={handleToggleVisibility}
            onAddBlockClick={(type) => handleAddBlock(type as any)}
            activePageNumber={activePageNumber}
            onPageSelect={setActivePageNumber}
            onUpdateBlockSettings={handleUpdateBlockSettings}
            onUpdateCoverConfig={setCoverConfig}
            onUpdateBlockTransform={handleUpdateBlockTransform}
            onUpdateThemeConfig={setThemeConfig}
            zoomLevel={zoomLevel}
            onZoomChange={setZoomLevel}
          />
        </div>

        {/* ZONE 3D: RIGHT INSPECTOR (collapsible, Shift+Tab key) */}
        {!previewMode && !isFocusMode && (
          <div style={{
            width: showRightSidebar ? `${rightSidebarWidth}px` : "0px",
            minWidth: showRightSidebar ? `${rightSidebarWidth}px` : "0px",
            transition: "width 280ms ease, min-width 280ms ease",
            background: "#252525",
            borderLeft: "1px solid #2d2d2d",
            overflow: "hidden",
            flexShrink: 0,
            position: "relative",
          }}>
            {/* Resize handle */}
            <div
              onPointerDown={handleRightResizeStart}
              style={{
                position: "absolute", left: 0, top: 0, bottom: 0, width: "4px",
                cursor: "col-resize", zIndex: 40, background: "transparent",
              }}
              className="hover:bg-amber-500/60 active:bg-amber-500 transition-colors"
            />
            <ComposerRightSidebar
              issue={issue}
              onUpdateIssue={(fields) => setIssue({ ...issue, ...fields })}
              blocks={blocks}
              selectedBlockId={selectedBlockId}
              onUpdateBlockSettings={handleUpdateBlockSettings}
              themeConfig={themeConfig}
              onUpdateThemeConfig={setThemeConfig}
              coverConfig={coverConfig}
              onUpdateCoverConfig={setCoverConfig}
              tocItems={tocItems}
              onUpdateTocItems={setTocItems}
              previewDevice={previewDevice}
              onPreviewDeviceChange={setPreviewDevice}
              isDarkMode={isDarkMode}
              onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
              revisions={revisions}
              currentSnapshot={{ blocks, themeConfig, coverConfig, tocItems }}
              onRefreshRevisions={refreshRevisions}
              onRestoreSnapshot={handleRestoreSnapshot}
              comments={comments}
              onRefreshComments={refreshComments}
              activity={activity}
              activePageNumber={activePageNumber}
            />
          </div>
        )}
      </div>

      {/* ZONE 4: STATUS BAR (24px, all status info + zoom) */}
      {!isFocusMode && (
        <div
          style={{
            background: "#1e1e1e",
            borderTop: "1px solid #2d2d2d",
            height: "24px",
            color: "#666",
            fontSize: "10px",
            fontFamily: "monospace",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 12px",
            flexShrink: 0,
            userSelect: "none",
          }}
        >
          {/* Left — document info */}
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <span style={{ color: "#aaa", fontWeight: 700 }}>{issue.title || "Untitled"}</span>
            <span>Pg {activePageNumber}</span>
            <span style={{ color: issue.status === "published" ? "#22c55e" : "#f59e0b" }}>
              ● {issue.status?.toUpperCase()}
            </span>
            {isAutosaving && <span style={{ color: "#f59e0b" }}>Saving…</span>}
            {lastSavedAt && !isAutosaving && <span>Saved {lastSavedAt}</span>}
          </div>

          {/* Right — zoom + snap + grid */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span>{blocks.length} block{blocks.length !== 1 ? "s" : ""}</span>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(25, z - 25))}
              style={{ background: "none", border: "none", color: "#666", cursor: "pointer", fontSize: "13px", padding: "0 2px" }}
            >−</button>
            <button
              type="button"
              onClick={() => setZoomLevel(100)}
              style={{ background: "none", border: "none", color: "#e11d48", cursor: "pointer", fontSize: "10px", fontWeight: 700, fontFamily: "monospace" }}
              title="Reset zoom to 100%"
            >{zoomLevel}%</button>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(400, z + 25))}
              style={{ background: "none", border: "none", color: "#666", cursor: "pointer", fontSize: "13px", padding: "0 2px" }}
            >+</button>
            <span style={{ color: "#333" }}>|</span>
            <span>Tool: {activeTool}</span>
            <span style={{ color: "#333" }}>|</span>
            <span style={{ color: "#555" }}>InDesign Mode</span>
          </div>
        </div>
      )}

      {/* PUBLISHING WIZARD MODAL */}
      <PublishingWizardModal
        isOpen={isPublishWizardOpen}
        onClose={() => setIsPublishWizardOpen(false)}
        issue={issue}
        blocks={blocks}
        coverConfig={coverConfig}
        onConfirmPublish={handleConfirmPublish}
      />
    </div>
  );
}

        <ComposerPureFocusMode
          onExitFocusMode={() => setIsFocusMode(false)}
          blocks={blocks}
          themeConfig={themeConfig}
          coverConfig={coverConfig}
          tocItems={tocItems}
          selectedBlockId={selectedBlockId}
          onSelectBlock={setSelectedBlockId}
          onMoveBlock={handleMoveBlock}
          onDuplicateBlock={handleDuplicateBlock}
          onDeleteBlock={handleDeleteBlock}
          onToggleVisibility={handleToggleVisibility}
          onAddBlockClick={(type) => handleAddBlock(type as any)}
          activePageNumber={activePageNumber}
          onPageSelect={setActivePageNumber}
          onUpdateBlockSettings={handleUpdateBlockSettings}
          onUpdateCoverConfig={setCoverConfig}
          onUpdateBlockTransform={handleUpdateBlockTransform}
          onSave={triggerSave}
          onOpenPublishWizard={() => setIsPublishWizardOpen(true)}
        />
      )}

      {/* 1. TOP TOOLBAR — Dark InDesign-style menubar */}
      <ComposerTopToolbar
        issueTitle={issue.title}
        onTitleChange={(title) => setIssue({ ...issue, title })}
        status={issue.status}
        isAutosaving={isAutosaving}
        lastSavedAt={lastSavedAt}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSave={triggerSave}
        onSearchToggle={() => setIsSearchOpen(!isSearchOpen)}
        previewDevice={previewDevice}
        onPreviewDeviceChange={setPreviewDevice}
        previewMode={previewMode}
        onTogglePreviewMode={() => setPreviewMode(!previewMode)}
        onOpenValidation={() => setIsValidationOpen(true)}
        onOpenPublishWizard={() => setIsPublishWizardOpen(true)}
        isFocusMode={isFocusMode}
        onToggleFocusMode={handleToggleFocusMode}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
      />

      {/* DOCKABLE INDESIGN-STYLE WORKSPACE CONTAINER */}
      <div className="flex-1 flex overflow-hidden relative" style={{ background: '#1a1a1a' }}>
        {/* 2. DOCKABLE SLIDEABLE LEFT SIDEBAR */}
        {!previewMode && !isFocusMode && (
          <div
            style={{
              width: showLeftSidebar ? `${leftSidebarWidth}px` : "0px",
              minWidth: showLeftSidebar ? `${leftSidebarWidth}px` : "0px",
              transition: "width 280ms ease, min-width 280ms ease",
              background: "#252525",
              borderRight: "1px solid #2d2d2d",
              overflow: "hidden",
              flexShrink: 0,
              position: "relative",
              zIndex: 30,
            }}
          >
            <ComposerLeftSidebar
              sections={sections}
              onAddSection={handleAddSection}
              onRenameSection={handleRenameSection}
              onDeleteSection={handleDeleteSection}
              availableArticles={availableArticles}
              categories={categories}
              authors={authors}
              onAddArticleToSection={(artId) => handleAddBlock("article", undefined, artId)}
              onAddBatchArticles={handleAddBatchArticles}
              blocks={blocks}
              onAddMediaBlock={(url, type) =>
                handleAddBlock(type, undefined, undefined)
              }
              onSetCoverStory={(artId) => handleAddBlock("cover_story", undefined, artId)}
              onSelectPage={setActivePageNumber}
            />

            {/* DRAGGABLE RESIZE HANDLE */}
            <div
              onPointerDown={handleLeftResizeStart}
              style={{
                position: 'absolute', right: 0, top: 0, bottom: 0, width: '4px',
                cursor: 'col-resize', zIndex: 40, background: 'transparent',
              }}
              className="hover:bg-rose-500/60 active:bg-rose-500 transition-colors"
              title="Drag to resize"
            />
          </div>
        )}

        {/* 3. CENTER CANVAS (AUTOMATICALLY EXPANDS TO OCCUPY 100% OF REMAINING WORKSPACE) */}
        <div className="flex-1 h-full min-w-0 flex overflow-hidden relative z-10">
          <ComposerCenterCanvas
            blocks={blocks}
            themeConfig={themeConfig}
            coverConfig={coverConfig}
            tocItems={tocItems}
            selectedBlockId={selectedBlockId}
            onSelectBlock={setSelectedBlockId}
            onMoveBlock={handleMoveBlock}
            onDuplicateBlock={handleDuplicateBlock}
            onDeleteBlock={handleDeleteBlock}
            onToggleVisibility={handleToggleVisibility}
            onAddBlockClick={(type) => handleAddBlock(type as any)}
            activePageNumber={activePageNumber}
            onPageSelect={setActivePageNumber}
            onUpdateBlockSettings={handleUpdateBlockSettings}
            onUpdateCoverConfig={setCoverConfig}
            onUpdateBlockTransform={handleUpdateBlockTransform}
            onUpdateThemeConfig={setThemeConfig}
          />
        </div>

        {/* 4. DOCKABLE SLIDEABLE RIGHT INSPECTOR SIDEBAR */}
        {!previewMode && !isFocusMode && (
          <div
            style={{
              width: showRightSidebar ? `${rightSidebarWidth}px` : "0px",
              minWidth: showRightSidebar ? `${rightSidebarWidth}px` : "0px",
              transition: "width 280ms ease, min-width 280ms ease",
              background: "#252525",
              borderLeft: "1px solid #2d2d2d",
              overflow: "hidden",
              flexShrink: 0,
              position: "relative",
              zIndex: 30,
            }}
          >
            {/* DRAGGABLE RESIZE HANDLE */}
            <div
              onPointerDown={handleRightResizeStart}
              style={{
                position: 'absolute', left: 0, top: 0, bottom: 0, width: '4px',
                cursor: 'col-resize', zIndex: 40, background: 'transparent',
              }}
              className="hover:bg-amber-500/60 active:bg-amber-500 transition-colors"
              title="Drag to resize"
            />

            <ComposerRightSidebar
              issue={issue}
              onUpdateIssue={(fields) => setIssue({ ...issue, ...fields })}
              blocks={blocks}
              selectedBlockId={selectedBlockId}
              onUpdateBlockSettings={handleUpdateBlockSettings}
              themeConfig={themeConfig}
              onUpdateThemeConfig={setThemeConfig}
              coverConfig={coverConfig}
              onUpdateCoverConfig={setCoverConfig}
              tocItems={tocItems}
              onUpdateTocItems={setTocItems}
              previewDevice={previewDevice}
              onPreviewDeviceChange={setPreviewDevice}
              isDarkMode={isDarkMode}
              onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
              revisions={revisions}
              currentSnapshot={{ blocks, themeConfig, coverConfig, tocItems }}
              onRefreshRevisions={refreshRevisions}
              onRestoreSnapshot={handleRestoreSnapshot}
              comments={comments}
              onRefreshComments={refreshComments}
              activity={activity}
            />
          </div>
        )}
      </div>

      {/* 5. BOTTOM STATUS BAR — 24px dark strip */}
      {!isFocusMode && (
        <div
          style={{
            background: "#1e1e1e",
            borderTop: "1px solid #2d2d2d",
            height: "24px",
            color: "#888",
            fontSize: "10px",
            fontFamily: "monospace",
          }}
          className="flex items-center justify-between px-4 shrink-0 select-none"
        >
          <div className="flex items-center gap-4">
            <span style={{ color: '#aaa', fontWeight: 600 }}>
              {issue.title || "Untitled"}
            </span>
            <span>Page {activePageNumber} of {Math.max(1, Math.ceil((blocks.length || 1) / 2) * 2 + 1)}</span>
            <span style={{ color: issue.status === 'published' ? '#22c55e' : '#f59e0b' }}>
              ● {issue.status?.toUpperCase()}
            </span>
            {isAutosaving && <span style={{ color: '#f59e0b' }}>Saving…</span>}
            {lastSavedAt && !isAutosaving && <span>Saved {lastSavedAt}</span>}
          </div>
          <div className="flex items-center gap-4">
            <span>{blocks.length} block{blocks.length !== 1 ? 's' : ''}</span>
            <span style={{ color: '#aaa' }}>Zoom: {/* shown in canvas toolbar */}see top bar</span>
            <span>InDesign Mode</span>
          </div>
        </div>
      )}

      {/* PUBLISHING WIZARD MODAL */}
      <PublishingWizardModal
        isOpen={isPublishWizardOpen}
        onClose={() => setIsPublishWizardOpen(false)}
        issue={issue}
        blocks={blocks}
        coverConfig={coverConfig}
        onConfirmPublish={handleConfirmPublish}
      />
    </div>
  );
}
