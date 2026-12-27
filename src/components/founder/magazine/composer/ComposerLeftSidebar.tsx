"use client";

import React, { useState } from "react";
import {
  LayoutGrid, FileText, Layers3, Plus, Search, ChevronRight,
  BookOpen, Star, Image as ImageIcon, AlignLeft, Grid3X3,
  Minus, Hash, Bookmark
} from "lucide-react";
import { ComposerBlock } from "@/types/magazineComposer";

interface ComposerLeftSidebarProps {
  sections: any[];
  onAddSection: (title: string) => void;
  onRenameSection: (id: string, title: string) => void;
  onDeleteSection: (id: string) => void;
  availableArticles: any[];
  categories: any[];
  authors: any[];
  onAddArticleToSection: (articleId: string) => void;
  onAddBatchArticles: (articleIds: string[]) => void;
  blocks: ComposerBlock[];
  onAddMediaBlock: (url: string, type: string) => void;
  onSetCoverStory: (articleId: string) => void;
  onSelectPage?: (pageNumber: number) => void;
  onAddBlockClick?: (type: string) => void;
}

type NavTab = "pages" | "assets" | "layers";

const SPREADS = [
  { label: "Page 1", subLabel: "Front Cover", pLeft: 1, pRight: 1, type: "single", color: "#e11d48" },
  { label: "Spread 2–3", subLabel: "TOC & Editorial", pLeft: 2, pRight: 3, type: "facing", color: "#3b82f6" },
  { label: "Spread 4–5", subLabel: "Feature Story", pLeft: 4, pRight: 5, type: "facing", color: "#10b981" },
  { label: "Spread 6–7", subLabel: "Gallery & Essays", pLeft: 6, pRight: 7, type: "facing", color: "#f59e0b" },
  { label: "Spread 8–9", subLabel: "Opinion & Column", pLeft: 8, pRight: 9, type: "facing", color: "#8b5cf6" },
  { label: "Page 10", subLabel: "Back Cover", pLeft: 10, pRight: 10, type: "single", color: "#e11d48" },
];

const CONTENT_TYPES = [
  { label: "Cover Story", icon: Star, type: "cover_story", color: "#e11d48" },
  { label: "Article Block", icon: BookOpen, type: "article", color: "#3b82f6" },
  { label: "Photo Gallery", icon: ImageIcon, type: "gallery", color: "#10b981" },
  { label: "Pull Quote", icon: AlignLeft, type: "quote", color: "#f59e0b" },
  { label: "Advertisement", icon: Grid3X3, type: "advertisement", color: "#8b5cf6" },
  { label: "Section Break", icon: Minus, type: "divider", color: "#555" },
];

// Style helpers
const ds = {
  tab: (active: boolean): React.CSSProperties => ({
    flex: 1,
    padding: "5px 4px",
    borderRadius: "3px",
    fontSize: "10px",
    fontWeight: 700,
    letterSpacing: "0.03em",
    color: active ? "#fff" : "#555",
    background: active ? "#2d2d2d" : "transparent",
    border: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "4px",
    cursor: "pointer",
    transition: "all 0.12s",
  }),
  sectionLabel: {
    fontSize: "9px",
    fontWeight: 700,
    color: "#444",
    letterSpacing: "0.08em",
    padding: "10px 10px 4px",
    textTransform: "uppercase" as const,
  },
  row: {
    width: "100%",
    padding: "6px 10px",
    borderRadius: "3px",
    border: "1px solid transparent",
    background: "transparent",
    color: "#bbb",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "11px",
    fontWeight: 500,
    textAlign: "left" as const,
    transition: "all 0.1s",
  },
};

export default function ComposerLeftSidebar({
  sections,
  onAddSection,
  onRenameSection,
  onDeleteSection,
  availableArticles,
  categories,
  authors,
  onAddArticleToSection,
  onAddBatchArticles,
  blocks,
  onAddMediaBlock,
  onSetCoverStory,
  onSelectPage,
  onAddBlockClick,
}: ComposerLeftSidebarProps) {
  const [activeTab, setActiveTab] = useState<NavTab>("pages");
  const [articleSearch, setArticleSearch] = useState("");
  const [activeSpreads, setActiveSpreads] = useState<number[]>([]);

  const filteredArticles = availableArticles.filter((art) => {
    if (!articleSearch.trim()) return true;
    const q = articleSearch.toLowerCase();
    return art.title_hi?.toLowerCase().includes(q) || art.slug?.toLowerCase().includes(q);
  });

  const TABS: { id: NavTab; label: string; Icon: React.ElementType }[] = [
    { id: "pages", label: "Pages", Icon: LayoutGrid },
    { id: "assets", label: "Assets", Icon: FileText },
    { id: "layers", label: "Layers", Icon: Layers3 },
  ];

  return (
    <aside
      style={{ background: "#252525", width: "100%", height: "100%", display: "flex", flexDirection: "column" }}
    >
      {/* TAB BAR */}
      <div style={{ borderBottom: "1px solid #2d2d2d", background: "#1e1e1e", display: "flex", padding: "4px", gap: "2px" }}>
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" onClick={() => setActiveTab(id)} style={ds.tab(activeTab === id)}>
            <Icon style={{ width: "11px", height: "11px" }} />
            {label}
          </button>
        ))}
      </div>

      {/* CONTENT */}
      <div style={{ flex: 1, overflowY: "auto", scrollbarWidth: "thin", scrollbarColor: "#333 transparent" }}>

        {/* PAGES TAB — document navigation only */}
        {activeTab === "pages" && (
          <>
            <div style={ds.sectionLabel}>Spreads</div>
            <div style={{ padding: "0 6px", display: "flex", flexDirection: "column", gap: "2px" }}>
              {SPREADS.map((spread) => (
                <button
                  key={spread.label}
                  type="button"
                  onClick={() => onSelectPage && onSelectPage(spread.pLeft)}
                  style={ds.row}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "#2d2d2d";
                    (e.currentTarget as HTMLElement).style.borderColor = spread.color + "44";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "transparent";
                    (e.currentTarget as HTMLElement).style.borderColor = "transparent";
                  }}
                >
                  {/* Tiny thumbnail */}
                  <div style={{ display: "flex", gap: "2px", flexShrink: 0 }}>
                    {spread.type === "single" ? (
                      <div style={{ width: "14px", height: "18px", background: "#1a1a1a", border: `1px solid ${spread.color}55`, borderRadius: "1px" }} />
                    ) : (
                      <>
                        <div style={{ width: "10px", height: "14px", background: "#1a1a1a", border: "1px solid #333", borderRadius: "1px" }} />
                        <div style={{ width: "10px", height: "14px", background: "#1a1a1a", border: "1px solid #333", borderRadius: "1px" }} />
                      </>
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: "10px", fontWeight: 700, color: spread.color, whiteSpace: "nowrap" }}>{spread.label}</div>
                    <div style={{ fontSize: "9px", color: "#555" }}>{spread.subLabel}</div>
                  </div>
                  <ChevronRight style={{ width: "9px", height: "9px", color: "#444", flexShrink: 0 }} />
                </button>
              ))}
            </div>

            {/* Add blocks section */}
            <div style={{ borderTop: "1px solid #2d2d2d", marginTop: "8px" }}>
              <div style={ds.sectionLabel}>Add Content Block</div>
              <div style={{ padding: "0 6px", display: "flex", flexDirection: "column", gap: "2px" }}>
                {CONTENT_TYPES.map(({ label, icon: Icon, type, color }) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onAddBlockClick && onAddBlockClick(type)}
                    style={ds.row}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "#2d2d2d";
                      (e.currentTarget as HTMLElement).style.color = "#fff";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "transparent";
                      (e.currentTarget as HTMLElement).style.color = "#bbb";
                    }}
                  >
                    <Icon style={{ width: "11px", height: "11px", color, flexShrink: 0 }} />
                    <span style={{ flex: 1 }}>{label}</span>
                    <Plus style={{ width: "10px", height: "10px", opacity: 0.4 }} />
                  </button>
                ))}
              </div>
            </div>

            {/* Block count info */}
            <div style={{ margin: "10px 8px", padding: "8px", background: "#1e1e1e", borderRadius: "4px", border: "1px solid #2d2d2d" }}>
              <div style={{ fontSize: "9px", color: "#555", fontFamily: "monospace" }}>
                {blocks.length} content block{blocks.length !== 1 ? "s" : ""} · {Math.ceil(blocks.length / 2) + 1} spreads
              </div>
            </div>
          </>
        )}

        {/* ASSETS TAB — article and media bank */}
        {activeTab === "assets" && (
          <>
            <div style={ds.sectionLabel}>Article Bank</div>
            <div style={{ padding: "0 6px 6px" }}>
              {/* Search */}
              <div style={{ position: "relative", marginBottom: "6px" }}>
                <Search style={{ position: "absolute", left: "7px", top: "50%", transform: "translateY(-50%)", width: "10px", height: "10px", color: "#555" }} />
                <input
                  type="text"
                  placeholder="Search articles…"
                  value={articleSearch}
                  onChange={(e) => setArticleSearch(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "5px 7px 5px 22px",
                    background: "#1e1e1e",
                    border: "1px solid #333",
                    borderRadius: "3px",
                    color: "#ccc",
                    fontSize: "11px",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
              </div>
              {filteredArticles.length === 0 && (
                <div style={{ color: "#444", fontSize: "11px", textAlign: "center", padding: "16px 0" }}>No articles found</div>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                {filteredArticles.slice(0, 20).map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => onAddArticleToSection(art.id)}
                    style={ds.row}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "#2d2d2d";
                      (e.currentTarget as HTMLElement).style.color = "#fff";
                      (e.currentTarget as HTMLElement).style.borderColor = "#e11d4844";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "transparent";
                      (e.currentTarget as HTMLElement).style.color = "#bbb";
                      (e.currentTarget as HTMLElement).style.borderColor = "transparent";
                    }}
                  >
                    <FileText style={{ width: "10px", height: "10px", color: "#3b82f6", flexShrink: 0 }} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
                      {art.title_hi || art.slug}
                    </span>
                    <Plus style={{ width: "9px", height: "9px", color: "#e11d48", flexShrink: 0, opacity: 0.7 }} />
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* LAYERS TAB — block stack */}
        {activeTab === "layers" && (
          <>
            <div style={ds.sectionLabel}>Document Layers</div>
            <div style={{ padding: "0 6px", display: "flex", flexDirection: "column", gap: "2px" }}>
              {blocks.length === 0 && (
                <div style={{ color: "#444", fontSize: "11px", textAlign: "center", padding: "24px 0" }}>
                  No blocks on canvas
                </div>
              )}
              {blocks.map((block, i) => (
                <div
                  key={block.id}
                  style={{
                    ...ds.row,
                    borderColor: "#2d2d2d",
                    borderWidth: "1px",
                    borderStyle: "solid",
                  }}
                >
                  <Hash style={{ width: "9px", height: "9px", color: "#555", flexShrink: 0 }} />
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "10px", color: "#999" }}>
                    {block.settings?.title || block.type.replace(/_/g, " ")}
                  </span>
                  <span style={{ fontSize: "9px", color: "#444", fontFamily: "monospace" }}>#{i + 1}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
