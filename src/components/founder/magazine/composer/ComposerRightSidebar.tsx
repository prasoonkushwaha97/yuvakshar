"use client";

import React, { useState } from "react";
import {
  Sliders, Palette, ShieldCheck, ListOrdered, Monitor, FileText, Globe,
  History, Clock, MessageSquare, Activity, Image as ImageIcon, LayoutGrid,
  Type, Sparkles, Columns, Link, Unlink, AlignLeft, Move, Layers,
  Square, Droplets, Accessibility, Info, BarChart3, Eye
} from "lucide-react";
import {
  ComposerBlock, ThemeConfig, CoverBuilderConfig, TocItem,
  MagazineRevision, MagazineComment, MagazineActivity, PageLayoutConfig
} from "@/types/magazineComposer";
import SmartCoverBuilder from "./SmartCoverBuilder";
import ThemeTypographyEngine from "./ThemeTypographyEngine";
import ValidationEngine from "./ValidationEngine";
import TableOfContentsBuilder from "./TableOfContentsBuilder";
import SeoStudioPanel from "./SeoStudioPanel";
import VersionHistoryPanel from "./VersionHistoryPanel";
import ActivityTimelinePanel from "./ActivityTimelinePanel";
import ReviewModePanel from "./ReviewModePanel";

interface ComposerRightSidebarProps {
  issue: any;
  onUpdateIssue: (fields: Partial<any>) => void;
  blocks: ComposerBlock[];
  selectedBlockId: string | null;
  onUpdateBlockSettings: (blockId: string, settings: any) => void;
  themeConfig: ThemeConfig;
  onUpdateThemeConfig: (theme: ThemeConfig) => void;
  coverConfig: CoverBuilderConfig;
  onUpdateCoverConfig: (cover: CoverBuilderConfig) => void;
  tocItems: TocItem[];
  onUpdateTocItems: (items: TocItem[]) => void;
  previewDevice: "desktop" | "tablet" | "mobile";
  onPreviewDeviceChange: (device: "desktop" | "tablet" | "mobile") => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  revisions: MagazineRevision[];
  currentSnapshot: any;
  onRefreshRevisions: () => void;
  onRestoreSnapshot: (snapshot: any) => void;
  comments: MagazineComment[];
  onRefreshComments: () => void;
  activity: MagazineActivity[];
  // Active page for layout inspector
  activePageNumber?: number;
}

type RightTab =
  | "properties" | "layout" | "typography" | "cover" | "effects"
  | "toc" | "seo" | "validation" | "history" | "comments" | "activity";

// ─── Shared Dark Style Helpers ────────────────────────────────────────────────
const ds = {
  section: (label: string) => (
    <div style={{
      fontSize: "9px", fontWeight: 700, color: "#444",
      letterSpacing: "0.08em", padding: "12px 12px 4px",
      textTransform: "uppercase" as const,
    }}>{label}</div>
  ),
  row: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 12px" } as React.CSSProperties,
  label: { fontSize: "10px", color: "#888", fontWeight: 600 } as React.CSSProperties,
  input: {
    background: "#1e1e1e", border: "1px solid #333", color: "#ddd",
    borderRadius: "3px", padding: "4px 7px", fontSize: "11px",
    outline: "none", width: "100%", boxSizing: "border-box" as const,
  } as React.CSSProperties,
  numInput: {
    background: "#1e1e1e", border: "1px solid #333", color: "#ddd",
    borderRadius: "3px", padding: "4px 6px", fontSize: "11px",
    outline: "none", width: "60px", textAlign: "center" as const,
  } as React.CSSProperties,
  select: {
    background: "#1e1e1e", border: "1px solid #333", color: "#ddd",
    borderRadius: "3px", padding: "4px 6px", fontSize: "11px",
    cursor: "pointer", outline: "none",
  } as React.CSSProperties,
  toggle: (on: boolean): React.CSSProperties => ({
    width: "32px", height: "18px", borderRadius: "9px",
    background: on ? "#e11d48" : "#333",
    position: "relative", cursor: "pointer", flexShrink: 0,
    transition: "background 0.15s",
    border: "none", padding: 0,
  }),
  toggleThumb: (on: boolean): React.CSSProperties => ({
    width: "14px", height: "14px", borderRadius: "50%",
    background: "#fff", position: "absolute",
    top: "2px", left: on ? "16px" : "2px",
    transition: "left 0.15s", pointerEvents: "none",
  }),
  card: {
    margin: "4px 10px", padding: "10px",
    background: "#1e1e1e", borderRadius: "4px",
    border: "1px solid #2d2d2d",
  } as React.CSSProperties,
  chipBtn: (active: boolean, color = "#e11d48"): React.CSSProperties => ({
    padding: "4px 10px", borderRadius: "3px",
    background: active ? color : "#2d2d2d",
    color: active ? "#fff" : "#888",
    border: `1px solid ${active ? color : "#333"}`,
    fontSize: "10px", fontWeight: 700, cursor: "pointer",
    transition: "all 0.12s",
  }),
};

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" style={ds.toggle(on)} onClick={() => onChange(!on)}>
      <span style={ds.toggleThumb(on)} />
    </button>
  );
}

// ─── PROPERTIES TAB ───────────────────────────────────────────────────────────
function PropertiesTab({ selectedBlock, onUpdateBlockSettings }: {
  selectedBlock: ComposerBlock | null;
  onUpdateBlockSettings: (id: string, s: any) => void;
}) {
  if (!selectedBlock) {
    return (
      <div style={{ padding: "40px 16px", textAlign: "center", color: "#444", fontSize: "11px", fontStyle: "italic" }}>
        Select an object on the canvas<br />to inspect its properties.
      </div>
    );
  }

  const s = selectedBlock.settings || {};
  const t = selectedBlock.transform || {};
  const update = (fields: any) => onUpdateBlockSettings(selectedBlock.id, { ...s, ...fields });

  return (
    <>
      {/* Object type badge */}
      <div style={{ padding: "10px 12px 0" }}>
        <span style={{
          fontSize: "9px", fontWeight: 700, color: "#e11d48",
          fontFamily: "monospace", letterSpacing: "0.08em",
          background: "#2d1a1f", padding: "2px 8px", borderRadius: "3px",
          textTransform: "uppercase",
        }}>
          {selectedBlock.type.replace(/_/g, " ")}
        </span>
      </div>

      {ds.section("Content")}
      <div style={{ padding: "0 12px", display: "flex", flexDirection: "column", gap: "6px" }}>
        <div>
          <div style={ds.label}>Title</div>
          <input type="text" value={s.title || ""} onChange={(e) => update({ title: e.target.value })}
            style={{ ...ds.input, marginTop: "3px" }} />
        </div>
        <div>
          <div style={ds.label}>Content</div>
          <textarea value={s.content || ""} onChange={(e) => update({ content: e.target.value })}
            style={{ ...ds.input, minHeight: "90px", resize: "vertical", fontFamily: "inherit", marginTop: "3px" }} />
        </div>
      </div>

      {ds.section("Transform")}
      <div style={ds.card}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
          {[
            { label: "X", key: "x", val: t.x ?? 0 },
            { label: "Y", key: "y", val: t.y ?? 0 },
            { label: "W", key: "width", val: t.width ?? 200 },
            { label: "H", key: "height", val: t.height ?? 120 },
          ].map(({ label, key, val }) => (
            <div key={key}>
              <div style={{ fontSize: "9px", color: "#555", marginBottom: "2px" }}>{label}</div>
              <input
                type="number"
                value={Math.round(val)}
                onChange={(e) => onUpdateBlockSettings(selectedBlock.id, {
                  ...s,
                  transform: { ...t, [key]: parseInt(e.target.value) || 0 },
                })}
                style={{ ...ds.numInput, width: "100%" }}
              />
            </div>
          ))}
        </div>
        <div style={{ marginTop: "6px" }}>
          <div style={{ fontSize: "9px", color: "#555", marginBottom: "2px" }}>Rotation</div>
          <input
            type="range" min={-180} max={180}
            value={t.rotation ?? 0}
            onChange={(e) => onUpdateBlockSettings(selectedBlock.id, {
              ...s, transform: { ...t, rotation: parseInt(e.target.value) },
            })}
            style={{ width: "100%", accentColor: "#e11d48" }}
          />
          <div style={{ fontSize: "9px", color: "#e11d48", textAlign: "right" }}>{t.rotation ?? 0}°</div>
        </div>
      </div>

      {ds.section("Visibility")}
      <div style={{ padding: "0 12px", display: "flex", flexDirection: "column", gap: "4px" }}>
        {[
          { label: "Lock Object", key: "isLocked", val: selectedBlock.isLocked },
          { label: "Hidden", key: "isHidden", val: selectedBlock.isHidden },
        ].map(({ label, key, val }) => (
          <div key={key} style={ds.row}>
            <span style={ds.label}>{label}</span>
            <Toggle on={!!val}
              onChange={(v) => onUpdateBlockSettings(selectedBlock.id, { ...s, [key]: v })} />
          </div>
        ))}
      </div>
    </>
  );
}

// ─── LAYOUT TAB (Page Grid, Columns, Margins, Bleed — ONE PLACE ONLY) ─────────
function LayoutTab({ activeLayout, onUpdate }: {
  activeLayout: PageLayoutConfig;
  onUpdate: (fields: Partial<PageLayoutConfig>) => void;
}) {
  return (
    <>
      {ds.section("Grid Mode")}
      <div style={{ padding: "0 10px", display: "flex", gap: "4px" }}>
        <button type="button"
          style={ds.chipBtn(activeLayout.gridMode !== "across_spread")}
          onClick={() => onUpdate({ gridMode: "per_page" })}>
          Per Page (1–5)
        </button>
        <button type="button"
          style={ds.chipBtn(activeLayout.gridMode === "across_spread", "#3b82f6")}
          onClick={() => onUpdate({ gridMode: "across_spread" })}>
          Spread (2–10)
        </button>
      </div>

      {ds.section("Columns Per Page")}
      <div style={{ padding: "0 10px", display: "flex", gap: "3px" }}>
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <button key={n} type="button"
            style={{ ...ds.chipBtn(activeLayout.columns === n), flex: 1, textAlign: "center" }}
            onClick={() => onUpdate({ columns: n })}>
            {n}
          </button>
        ))}
      </div>

      {ds.section("Apply To")}
      <div style={{ padding: "0 10px", display: "flex", gap: "3px" }}>
        {(["page", "spread", "issue"] as const).map((sc) => (
          <button key={sc} type="button"
            style={{ ...ds.chipBtn((activeLayout.applyScope || "page") === sc, "#555"), flex: 1, textAlign: "center", textTransform: "capitalize" as const }}
            onClick={() => onUpdate({ applyScope: sc })}>
            {sc}
          </button>
        ))}
      </div>

      {ds.section("Gutter (Column Gap)")}
      <div style={{ padding: "0 12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
          <span style={ds.label}>Gap</span>
          <span style={{ fontSize: "10px", color: "#e11d48", fontWeight: 700 }}>{activeLayout.columnGap}px</span>
        </div>
        <input type="range" min={4} max={48} value={activeLayout.columnGap}
          onChange={(e) => onUpdate({ columnGap: parseInt(e.target.value) })}
          style={{ width: "100%", accentColor: "#e11d48" }} />
      </div>

      {ds.section("Margins")}
      <div style={ds.card}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
          {[
            { label: "Top", key: "marginTop" },
            { label: "Bottom", key: "marginBottom" },
            { label: "Inside", key: "marginInside" },
            { label: "Outside", key: "marginOutside" },
          ].map(({ label, key }) => (
            <div key={key}>
              <div style={{ fontSize: "9px", color: "#555", marginBottom: "2px" }}>{label}</div>
              <input
                type="number"
                value={(activeLayout as any)[key] ?? 32}
                onChange={(e) => onUpdate({ [key]: parseInt(e.target.value) || 0 } as any)}
                style={{ ...ds.numInput, width: "100%" }}
              />
            </div>
          ))}
        </div>
      </div>

      {ds.section("Bleed")}
      <div style={{ padding: "0 12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
          <span style={ds.label}>Bleed Area</span>
          <span style={{ fontSize: "10px", color: "#e11d48", fontWeight: 700 }}>{activeLayout.bleed}mm</span>
        </div>
        <input type="range" min={0} max={10} value={activeLayout.bleed}
          onChange={(e) => onUpdate({ bleed: parseInt(e.target.value) })}
          style={{ width: "100%", accentColor: "#e11d48" }} />
      </div>

      {ds.section("Guides & Snap")}
      <div style={{ padding: "0 12px", display: "flex", flexDirection: "column", gap: "6px" }}>
        {[
          { label: "Link Facing Pages", key: "linkFacingPages" },
          { label: "Baseline Grid", key: "showBaselineGrid" },
          { label: "Snap to Grid", key: "snapToGrid" },
          { label: "Safe Area", key: "safeArea" },
          { label: "Auto Text Flow", key: "autoTextFlow" },
        ].map(({ label, key }) => (
          <div key={key} style={ds.row}>
            <span style={ds.label}>{label}</span>
            <Toggle
              on={!!(activeLayout as any)[key] ?? false}
              onChange={(v) => onUpdate({ [key]: v } as any)}
            />
          </div>
        ))}
      </div>
    </>
  );
}

// ─── TYPOGRAPHY TAB ───────────────────────────────────────────────────────────
function TypographyTab({ themeConfig, onUpdate }: {
  themeConfig: ThemeConfig;
  onUpdate: (t: ThemeConfig) => void;
}) {
  const FONTS = [
    "Inter", "Noto Sans Devanagari", "Noto Serif Devanagari",
    "Playfair Display", "Cormorant Garamond", "Libre Baskerville",
    "Mukta", "Hind", "Poppins", "Georgia", "Times New Roman", "Roboto",
  ];
  const SIZES = ["xs", "sm", "base", "lg", "xl"] as const;
  const LINE_HEIGHTS = ["tight", "snug", "normal", "relaxed", "loose"] as const;

  return (
    <>
      {ds.section("Document Fonts")}
      <div style={{ padding: "0 12px", display: "flex", flexDirection: "column", gap: "8px" }}>
        {[
          { label: "Heading Font", key: "headingFont" },
          { label: "Body Font", key: "bodyFont" },
        ].map(({ label, key }) => (
          <div key={key}>
            <div style={{ ...ds.label, marginBottom: "3px" }}>{label}</div>
            <select
              value={(themeConfig as any)[key] || "serif"}
              onChange={(e) => onUpdate({ ...themeConfig, [key]: e.target.value } as any)}
              style={{ ...ds.select, width: "100%" }}
            >
              {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
        ))}
      </div>

      {ds.section("Base Font Size")}
      <div style={{ padding: "0 10px", display: "flex", gap: "3px" }}>
        {SIZES.map((s) => (
          <button key={s} type="button"
            style={{ ...ds.chipBtn(themeConfig.fontSize === s), flex: 1, textAlign: "center" as const }}
            onClick={() => onUpdate({ ...themeConfig, fontSize: s })}>
            {s}
          </button>
        ))}
      </div>

      {ds.section("Line Height")}
      <div style={{ padding: "0 10px", display: "flex", flexWrap: "wrap" as const, gap: "3px" }}>
        {LINE_HEIGHTS.map((lh) => (
          <button key={lh} type="button"
            style={{ ...ds.chipBtn(themeConfig.lineHeight === lh) }}
            onClick={() => onUpdate({ ...themeConfig, lineHeight: lh })}>
            {lh}
          </button>
        ))}
      </div>

      {ds.section("Colors")}
      <div style={{ padding: "0 12px", display: "flex", flexDirection: "column", gap: "6px" }}>
        {[
          { label: "Accent Color", key: "accentColor" },
          { label: "Text Color", key: "textColor" },
          { label: "Background", key: "backgroundColor" },
        ].map(({ label, key }) => (
          <div key={key} style={ds.row}>
            <span style={ds.label}>{label}</span>
            <input
              type="color"
              value={(themeConfig as any)[key] || "#000000"}
              onChange={(e) => onUpdate({ ...themeConfig, [key]: e.target.value } as any)}
              style={{ width: "32px", height: "24px", padding: "1px", border: "1px solid #333", borderRadius: "3px", cursor: "pointer" }}
            />
          </div>
        ))}
      </div>
    </>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function ComposerRightSidebar({
  issue,
  onUpdateIssue,
  blocks,
  selectedBlockId,
  onUpdateBlockSettings,
  themeConfig,
  onUpdateThemeConfig,
  coverConfig,
  onUpdateCoverConfig,
  tocItems,
  onUpdateTocItems,
  previewDevice,
  onPreviewDeviceChange,
  isDarkMode,
  onToggleDarkMode,
  revisions,
  currentSnapshot,
  onRefreshRevisions,
  onRestoreSnapshot,
  comments,
  onRefreshComments,
  activity,
  activePageNumber = 1,
}: ComposerRightSidebarProps) {
  const [activeTab, setActiveTab] = useState<RightTab>("properties");

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId) || null;

  // Layout for current page
  const defaultLayout: PageLayoutConfig = {
    columns: 3, columnGap: 18, gridMode: "per_page", spreadColumns: 6,
    applyScope: "page", linkFacingPages: true,
    marginTop: 32, marginBottom: 32, marginInside: 32, marginOutside: 32,
    bleed: 3, showBaselineGrid: false, snapToGrid: true, safeArea: true, autoTextFlow: true,
  };
  const activeLayout: PageLayoutConfig = themeConfig.pageLayouts?.[activePageNumber] || defaultLayout;

  const updateLayout = (fields: Partial<PageLayoutConfig>) => {
    const currentLayouts = themeConfig.pageLayouts || {};
    const updated = { ...activeLayout, ...fields };
    const scope = updated.applyScope || "page";
    const newLayouts: Record<number, PageLayoutConfig> = { ...currentLayouts };
    if (scope === "issue") {
      for (let i = 1; i <= 20; i++) newLayouts[i] = updated;
    } else if (scope === "spread" || updated.linkFacingPages) {
      const pLeft = activePageNumber % 2 === 0 ? activePageNumber : activePageNumber - 1;
      const pRight = pLeft + 1;
      if (pLeft > 1) { newLayouts[pLeft] = updated; newLayouts[pRight] = updated; }
      else { newLayouts[1] = updated; }
    } else {
      newLayouts[activePageNumber] = updated;
    }
    onUpdateThemeConfig({ ...themeConfig, pageLayouts: newLayouts });
  };

  // Tab definitions — each tab has ONE purpose
  const TABS: { id: RightTab; label: string; color: string }[] = [
    { id: "properties", label: "Properties", color: "#e11d48" },
    { id: "layout", label: "Layout", color: "#3b82f6" },
    { id: "typography", label: "Type", color: "#f59e0b" },
    { id: "cover", label: "Cover", color: "#10b981" },
    { id: "toc", label: "TOC", color: "#8b5cf6" },
    { id: "seo", label: "SEO", color: "#06b6d4" },
    { id: "validation", label: "Audit", color: "#22c55e" },
    { id: "history", label: "History", color: "#94a3b8" },
    { id: "comments", label: "Comments", color: "#94a3b8" },
    { id: "activity", label: "Activity", color: "#94a3b8" },
  ];

  return (
    <aside style={{ background: "#252525", width: "100%", height: "100%", display: "flex", flexDirection: "column" }}>
      {/* TAB BAR — scrollable */}
      <div style={{
        borderBottom: "1px solid #2d2d2d", background: "#1e1e1e",
        display: "flex", padding: "4px 4px 0", gap: "1px",
        overflowX: "auto", scrollbarWidth: "none", flexShrink: 0,
      }}>
        {TABS.map(({ id, label, color }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              style={{
                padding: "5px 9px 6px",
                borderRadius: "3px 3px 0 0",
                fontSize: "10px", fontWeight: 700,
                color: isActive ? color : "#555",
                background: isActive ? "#252525" : "transparent",
                border: "none",
                borderBottom: isActive ? `2px solid ${color}` : "2px solid transparent",
                cursor: "pointer", whiteSpace: "nowrap",
                transition: "all 0.12s", flexShrink: 0,
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* CONTENT AREA */}
      <div style={{
        flex: 1, overflowY: "auto",
        scrollbarWidth: "thin", scrollbarColor: "#333 transparent",
        paddingBottom: "20px",
      }}>
        {activeTab === "properties" && (
          <PropertiesTab selectedBlock={selectedBlock} onUpdateBlockSettings={onUpdateBlockSettings} />
        )}

        {activeTab === "layout" && (
          <LayoutTab activeLayout={activeLayout} onUpdate={updateLayout} />
        )}

        {activeTab === "typography" && (
          <TypographyTab themeConfig={themeConfig} onUpdate={onUpdateThemeConfig} />
        )}

        {activeTab === "cover" && (
          <div style={{ padding: "12px" }}>
            <SmartCoverBuilder
              coverConfig={coverConfig}
              onUpdateCoverConfig={onUpdateCoverConfig}
              themeConfig={themeConfig}
              onUpdateThemeConfig={onUpdateThemeConfig}
            />
          </div>
        )}

        {activeTab === "toc" && (
          <div style={{ padding: "12px" }}>
            <TableOfContentsBuilder
              tocItems={tocItems}
              onUpdateTocItems={onUpdateTocItems}
              blocks={blocks}
              issue={issue}
            />
          </div>
        )}

        {activeTab === "seo" && (
          <div style={{ padding: "12px" }}>
            <SeoStudioPanel issue={issue} onUpdateIssue={onUpdateIssue} blocks={blocks} />
          </div>
        )}

        {activeTab === "validation" && (
          <div style={{ padding: "12px" }}>
            <ValidationEngine
              issue={issue}
              blocks={blocks}
              themeConfig={themeConfig}
              coverConfig={coverConfig}
              tocItems={tocItems}
            />
          </div>
        )}

        {activeTab === "history" && (
          <div style={{ padding: "12px" }}>
            <VersionHistoryPanel
              revisions={revisions}
              currentSnapshot={currentSnapshot}
              onRefreshRevisions={onRefreshRevisions}
              onRestoreSnapshot={onRestoreSnapshot}
              issue={issue}
            />
          </div>
        )}

        {activeTab === "comments" && (
          <div style={{ padding: "12px" }}>
            <ReviewModePanel
              comments={comments}
              onRefreshComments={onRefreshComments}
              issue={issue}
            />
          </div>
        )}

        {activeTab === "activity" && (
          <div style={{ padding: "12px" }}>
            <ActivityTimelinePanel activity={activity} />
          </div>
        )}
      </div>
    </aside>
  );
}
