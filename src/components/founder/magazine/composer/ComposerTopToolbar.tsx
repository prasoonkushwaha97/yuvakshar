"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, Save, Undo2, Redo2, Eye, CheckCircle2, Send,
  Laptop, Tablet, Smartphone, Clock, Maximize2, ZoomIn, ZoomOut,
  ChevronDown, FileText, Layout, Image as ImageIcon, Type, Star,
  Settings, HelpCircle, Search, Moon, Sun
} from "lucide-react";

interface ComposerTopToolbarProps {
  issueTitle: string;
  onTitleChange: (title: string) => void;
  status: string;
  isAutosaving: boolean;
  lastSavedAt: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onSearchToggle: () => void;
  previewDevice: "desktop" | "tablet" | "mobile";
  onPreviewDeviceChange: (device: "desktop" | "tablet" | "mobile") => void;
  previewMode: boolean;
  onTogglePreviewMode: () => void;
  onOpenValidation: () => void;
  onOpenPublishWizard: () => void;
  isFocusMode?: boolean;
  onToggleFocusMode?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export default function ComposerTopToolbar({
  issueTitle,
  onTitleChange,
  status,
  isAutosaving,
  lastSavedAt,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSave,
  onSearchToggle,
  previewDevice,
  onPreviewDeviceChange,
  previewMode,
  onTogglePreviewMode,
  onOpenValidation,
  onOpenPublishWizard,
  isFocusMode,
  onToggleFocusMode,
  isFullscreen,
  onToggleFullscreen,
  isDarkMode,
  onToggleDarkMode,
}: ComposerTopToolbarProps) {
  const [editingTitle, setEditingTitle] = useState(false);

  const statusColors: Record<string, string> = {
    published: "#22c55e",
    ready: "#f59e0b",
    draft: "#94a3b8",
    review: "#3b82f6",
  };

  return (
    <div
      style={{ background: "#1e1e1e", borderBottom: "1px solid #333" }}
      className="h-9 flex items-center select-none shrink-0 z-50 relative"
    >
      {/* LEFT: Back + App Name + Menu Items */}
      <div className="flex items-center h-full">
        {/* Back Button */}
        <Link
          href="/admin/magazine"
          style={{ color: "#aaa" }}
          className="flex items-center gap-1 px-3 h-full hover:bg-white/10 transition-colors text-xs"
          title="Back to Magazine Issues"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </Link>

        <div style={{ width: "1px", background: "#333", height: "20px" }} />

        {/* App Logo Mark */}
        <div className="flex items-center gap-1.5 px-3 h-full">
          <div
            style={{
              width: "18px", height: "18px",
              background: "linear-gradient(135deg, #e11d48, #f59e0b)",
              borderRadius: "3px",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            <span style={{ fontSize: "9px", fontWeight: 900, color: "white" }}>Y</span>
          </div>
          <span style={{ fontSize: "11px", color: "#ccc", fontWeight: 600, letterSpacing: "0.02em" }}>
            YUVAKSHAR
          </span>
          <span style={{ fontSize: "9px", color: "#666", letterSpacing: "0.05em", marginTop: "1px" }}>
            COMPOSER
          </span>
        </div>

        <div style={{ width: "1px", background: "#333", height: "20px" }} />

        {/* Menu Items */}
        {["File", "Edit", "Layout", "Type", "Object", "View", "Window"].map((item) => (
          <button
            key={item}
            type="button"
            style={{ color: "#bbb", fontSize: "12px" }}
            className="px-2.5 h-full hover:bg-white/10 transition-colors flex items-center"
          >
            {item}
          </button>
        ))}
      </div>

      {/* CENTER: Issue Title */}
      <div className="flex-1 flex items-center justify-center px-4">
        <div className="flex items-center gap-2 max-w-md w-full">
          {editingTitle ? (
            <input
              autoFocus
              type="text"
              value={issueTitle}
              onChange={(e) => onTitleChange(e.target.value)}
              onBlur={() => setEditingTitle(false)}
              onKeyDown={(e) => e.key === "Enter" && setEditingTitle(false)}
              style={{
                background: "#2a2a2a",
                border: "1px solid #555",
                color: "#fff",
                fontSize: "12px",
                fontWeight: 600,
                borderRadius: "3px",
                outline: "none",
              }}
              className="text-center w-full px-2 py-0.5"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              style={{ color: "#ddd", fontSize: "12px", fontWeight: 600 }}
              className="hover:bg-white/10 px-2 py-0.5 rounded transition-colors truncate max-w-xs"
              title="Click to rename"
            >
              {issueTitle || "Untitled Issue"}
            </button>
          )}

          {/* Status pill */}
          <span
            style={{
              fontSize: "9px",
              fontWeight: 700,
              color: statusColors[status] || "#94a3b8",
              border: `1px solid ${statusColors[status] || "#475569"}`,
              borderRadius: "9999px",
              padding: "1px 6px",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              background: `${statusColors[status] || "#94a3b8"}15`,
              whiteSpace: "nowrap",
            }}
          >
            {status}
          </span>
        </div>
      </div>

      {/* RIGHT: Utility Controls */}
      <div className="flex items-center h-full gap-0.5 px-2">
        {/* Autosave */}
        <div style={{ color: "#666", fontSize: "10px" }} className="flex items-center gap-1 pr-2">
          <Clock className="w-3 h-3" />
          {isAutosaving ? (
            <span style={{ color: "#f59e0b" }}>Saving…</span>
          ) : lastSavedAt ? (
            <span>{lastSavedAt}</span>
          ) : (
            <span>Autosave on</span>
          )}
        </div>

        <div style={{ width: "1px", background: "#333", height: "20px" }} />

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          style={{ color: canUndo ? "#bbb" : "#444" }}
          className="p-1.5 h-full hover:bg-white/10 transition-colors disabled:cursor-not-allowed"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          style={{ color: canRedo ? "#bbb" : "#444" }}
          className="p-1.5 h-full hover:bg-white/10 transition-colors disabled:cursor-not-allowed"
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <div style={{ width: "1px", background: "#333", height: "20px" }} />

        {/* Search */}
        <button
          type="button"
          onClick={onSearchToggle}
          style={{ color: "#bbb" }}
          className="p-1.5 h-full hover:bg-white/10 transition-colors"
          title="Search (Ctrl+F)"
        >
          <Search className="w-3.5 h-3.5" />
        </button>

        {/* Dark Mode */}
        {onToggleDarkMode && (
          <button
            type="button"
            onClick={onToggleDarkMode}
            style={{ color: "#bbb" }}
            className="p-1.5 h-full hover:bg-white/10 transition-colors"
            title="Toggle Dark Mode"
          >
            {isDarkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        )}

        {/* Device Viewport */}
        <div style={{ background: "#2a2a2a", borderRadius: "4px", display: "flex", border: "1px solid #3a3a3a" }} className="mx-1">
          {(["desktop", "tablet", "mobile"] as const).map((device) => (
            <button
              key={device}
              type="button"
              onClick={() => onPreviewDeviceChange(device)}
              style={{
                color: previewDevice === device ? "#fff" : "#888",
                background: previewDevice === device ? "#444" : "transparent",
                padding: "3px 6px",
                borderRadius: "3px",
              }}
              className="transition-colors"
              title={`${device.charAt(0).toUpperCase() + device.slice(1)} view`}
            >
              {device === "desktop" ? <Laptop className="w-3 h-3" /> : device === "tablet" ? <Tablet className="w-3 h-3" /> : <Smartphone className="w-3 h-3" />}
            </button>
          ))}
        </div>

        <div style={{ width: "1px", background: "#333", height: "20px" }} />

        {/* Focus Mode */}
        {onToggleFocusMode && (
          <button
            type="button"
            onClick={onToggleFocusMode}
            style={{
              color: isFocusMode ? "#e11d48" : "#bbb",
              fontSize: "10px",
              fontWeight: 700,
            }}
            className="px-2 h-full hover:bg-white/10 transition-colors flex items-center gap-1"
            title="Focus Mode (F)"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Preview */}
        <button
          type="button"
          onClick={onTogglePreviewMode}
          style={{
            color: previewMode ? "#fff" : "#bbb",
            background: previewMode ? "#e11d48" : "transparent",
            fontSize: "11px",
            fontWeight: 600,
            borderRadius: "3px",
            padding: "3px 8px",
          }}
          className="flex items-center gap-1 mx-0.5 transition-colors hover:bg-white/10"
          title="Preview Mode (P)"
        >
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{previewMode ? "Exit" : "Preview"}</span>
        </button>

        <div style={{ width: "1px", background: "#333", height: "20px" }} />

        {/* Save */}
        <button
          type="button"
          onClick={onSave}
          style={{
            background: "#2a3a2a",
            color: "#6ee7b7",
            border: "1px solid #2d5a2d",
            borderRadius: "3px",
            fontSize: "11px",
            fontWeight: 700,
            padding: "3px 10px",
          }}
          className="flex items-center gap-1 mx-0.5 hover:opacity-90 transition-opacity"
          title="Save Draft (Ctrl+S)"
        >
          <Save className="w-3 h-3" />
          Save
        </button>

        {/* Validate */}
        <button
          type="button"
          onClick={onOpenValidation}
          style={{
            background: "#3a2a00",
            color: "#fbbf24",
            border: "1px solid #5a4000",
            borderRadius: "3px",
            fontSize: "11px",
            fontWeight: 700,
            padding: "3px 8px",
          }}
          className="flex items-center gap-1 mx-0.5 hover:opacity-90 transition-opacity"
          title="Validate Content"
        >
          <CheckCircle2 className="w-3 h-3" />
          <span className="hidden xl:inline">Check</span>
        </button>

        {/* Publish */}
        <button
          type="button"
          onClick={onOpenPublishWizard}
          style={{
            background: "linear-gradient(135deg, #e11d48, #be123c)",
            color: "#fff",
            borderRadius: "3px",
            fontSize: "11px",
            fontWeight: 700,
            padding: "3px 12px",
          }}
          className="flex items-center gap-1 ml-1 hover:opacity-90 transition-opacity shadow-lg"
          title="Publish Issue"
        >
          <Send className="w-3 h-3" />
          Publish
        </button>
      </div>
    </div>
  );
}
