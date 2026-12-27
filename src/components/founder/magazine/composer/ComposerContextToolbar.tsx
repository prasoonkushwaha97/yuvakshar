"use client";

import React, { useState } from "react";
import {
  Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Image as ImageIcon, Crop, RotateCw, Maximize2, ChevronDown,
  Square, Palette, Layers, Minus, Plus
} from "lucide-react";
import { ComposerBlock } from "@/types/magazineComposer";

interface ComposerContextToolbarProps {
  selectedBlock: ComposerBlock | null;
  onUpdateBlockSettings: (blockId: string, settings: any) => void;
}

const FONTS = [
  "Inter", "Noto Sans Devanagari", "Noto Serif Devanagari",
  "Playfair Display", "Cormorant Garamond", "Libre Baskerville",
  "Mukta", "Hind", "Poppins", "Georgia", "Times New Roman",
];
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72, 96];

const S = {
  bar: {
    height: "38px",
    background: "#1a1a1a",
    borderBottom: "1px solid #2d2d2d",
    display: "flex",
    alignItems: "center",
    padding: "0 8px",
    gap: "2px",
    flexShrink: 0,
    overflowX: "auto",
    scrollbarWidth: "none" as const,
  } as React.CSSProperties,
  sep: {
    width: "1px",
    height: "20px",
    background: "#333",
    margin: "0 4px",
    flexShrink: 0,
  } as React.CSSProperties,
  btn: (active?: boolean): React.CSSProperties => ({
    padding: "4px 7px",
    borderRadius: "3px",
    border: "none",
    background: active ? "#333" : "transparent",
    color: active ? "#fff" : "#aaa",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    transition: "all 0.1s",
  }),
  select: {
    background: "#1e1e1e",
    border: "1px solid #333",
    color: "#ddd",
    borderRadius: "3px",
    padding: "3px 6px",
    fontSize: "11px",
    cursor: "pointer",
    flexShrink: 0,
    outline: "none",
  } as React.CSSProperties,
  label: {
    fontSize: "10px",
    color: "#666",
    fontWeight: 600,
    letterSpacing: "0.05em",
    whiteSpace: "nowrap" as const,
    flexShrink: 0,
  } as React.CSSProperties,
  numInput: {
    background: "#1e1e1e",
    border: "1px solid #333",
    color: "#ddd",
    borderRadius: "3px",
    padding: "3px 5px",
    fontSize: "11px",
    width: "46px",
    textAlign: "center" as const,
    outline: "none",
    flexShrink: 0,
  } as React.CSSProperties,
};

function TextContextBar({ block, onUpdate }: { block: ComposerBlock; onUpdate: (s: any) => void }) {
  const styles = block.styles || {};
  const settings = block.settings || {};

  const update = (fields: any) => onUpdate({ ...settings, styles: { ...styles, ...fields } });

  return (
    <>
      {/* Font Family */}
      <span style={S.label}>Font</span>
      <select
        value={styles.fontFamily || "Inter"}
        onChange={(e) => update({ fontFamily: e.target.value })}
        style={{ ...S.select, minWidth: "130px" }}
      >
        {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
      </select>

      <div style={S.sep} />

      {/* Font Size */}
      <span style={S.label}>Size</span>
      <select
        value={styles.fontSize || 16}
        onChange={(e) => update({ fontSize: parseInt(e.target.value) })}
        style={{ ...S.select, width: "54px" }}
      >
        {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>

      <div style={S.sep} />

      {/* Bold / Italic / Underline */}
      <button type="button" style={S.btn(styles.fontWeight >= 700)}
        onClick={() => update({ fontWeight: styles.fontWeight >= 700 ? 400 : 700 })}
        title="Bold">
        <Bold style={{ width: "13px", height: "13px" }} />
      </button>
      <button type="button" style={S.btn(styles.fontStyle === "italic")}
        onClick={() => update({ fontStyle: styles.fontStyle === "italic" ? "normal" : "italic" })}
        title="Italic">
        <Italic style={{ width: "13px", height: "13px" }} />
      </button>
      <button type="button" style={S.btn(styles.textDecoration === "underline")}
        onClick={() => update({ textDecoration: styles.textDecoration === "underline" ? "none" : "underline" })}
        title="Underline">
        <Underline style={{ width: "13px", height: "13px" }} />
      </button>

      <div style={S.sep} />

      {/* Alignment */}
      {(["left", "center", "right", "justify"] as const).map((align) => {
        const Icon = { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify }[align];
        return (
          <button key={align} type="button" style={S.btn(styles.textAlign === align)}
            onClick={() => update({ textAlign: align })}
            title={`Align ${align}`}>
            <Icon style={{ width: "13px", height: "13px" }} />
          </button>
        );
      })}

      <div style={S.sep} />

      {/* Line Height */}
      <span style={S.label}>LH</span>
      <select
        value={styles.lineHeight || 1.5}
        onChange={(e) => update({ lineHeight: parseFloat(e.target.value) })}
        style={{ ...S.select, width: "52px" }}
      >
        {[0.8, 1.0, 1.2, 1.4, 1.5, 1.6, 1.8, 2.0].map((v) => (
          <option key={v} value={v}>{v}</option>
        ))}
      </select>

      {/* Letter Spacing */}
      <span style={S.label}>LS</span>
      <select
        value={styles.letterSpacing || 0}
        onChange={(e) => update({ letterSpacing: `${e.target.value}px` })}
        style={{ ...S.select, width: "52px" }}
      >
        {[-2, -1, 0, 1, 2, 3, 5, 8, 12].map((v) => (
          <option key={v} value={v}>{v}px</option>
        ))}
      </select>

      <div style={S.sep} />

      {/* Text Color */}
      <span style={S.label}>Color</span>
      <input
        type="color"
        value={styles.color || "#000000"}
        onChange={(e) => update({ color: e.target.value })}
        style={{ width: "28px", height: "24px", padding: "1px", border: "1px solid #333", borderRadius: "3px", background: "none", cursor: "pointer", flexShrink: 0 }}
        title="Text Color"
      />

      {/* Highlight */}
      <span style={S.label}>Highlight</span>
      <input
        type="color"
        value={styles.backgroundColor || "#ffffff"}
        onChange={(e) => update({ backgroundColor: e.target.value })}
        style={{ width: "28px", height: "24px", padding: "1px", border: "1px solid #333", borderRadius: "3px", background: "none", cursor: "pointer", flexShrink: 0 }}
        title="Highlight Color"
      />
    </>
  );
}

function ImageContextBar({ block, onUpdate }: { block: ComposerBlock; onUpdate: (s: any) => void }) {
  const settings = block.settings || {};
  const styles = block.styles || {};

  return (
    <>
      <span style={S.label}>Image</span>
      <button type="button" style={S.btn()} title="Replace Image">
        <ImageIcon style={{ width: "13px", height: "13px" }} />
        <span style={{ fontSize: "10px", marginLeft: "4px" }}>Replace</span>
      </button>
      <button type="button" style={S.btn()} title="Crop">
        <Crop style={{ width: "13px", height: "13px" }} />
        <span style={{ fontSize: "10px", marginLeft: "4px" }}>Crop</span>
      </button>
      <button type="button" style={S.btn()} title="Rotate">
        <RotateCw style={{ width: "13px", height: "13px" }} />
        <span style={{ fontSize: "10px", marginLeft: "4px" }}>Rotate</span>
      </button>
      <button type="button" style={S.btn()} title="Fit to Frame">
        <Maximize2 style={{ width: "13px", height: "13px" }} />
        <span style={{ fontSize: "10px", marginLeft: "4px" }}>Fit</span>
      </button>

      <div style={S.sep} />

      <span style={S.label}>Opacity</span>
      <input
        type="range"
        min={0} max={100}
        value={parseInt(String(styles.opacity || 100))}
        onChange={(e) => onUpdate({ ...settings, styles: { ...styles, opacity: parseInt(e.target.value) / 100 } })}
        style={{ width: "80px", accentColor: "#e11d48", flexShrink: 0 }}
      />
      <span style={{ ...S.label, color: "#e11d48" }}>{Math.round(parseInt(String(styles.opacity || 100)))}%</span>
    </>
  );
}

function ShapeContextBar({ block, onUpdate }: { block: ComposerBlock; onUpdate: (s: any) => void }) {
  const styles = block.styles || {};
  const settings = block.settings || {};
  const update = (fields: any) => onUpdate({ ...settings, styles: { ...styles, ...fields } });

  return (
    <>
      <span style={S.label}>Fill</span>
      <input
        type="color"
        value={styles.backgroundColor || "#e2e8f0"}
        onChange={(e) => update({ backgroundColor: e.target.value })}
        style={{ width: "28px", height: "24px", padding: "1px", border: "1px solid #333", borderRadius: "3px", background: "none", cursor: "pointer", flexShrink: 0 }}
      />

      <div style={S.sep} />

      <span style={S.label}>Stroke</span>
      <input
        type="color"
        value={styles.borderColor || "#94a3b8"}
        onChange={(e) => update({ borderColor: e.target.value })}
        style={{ width: "28px", height: "24px", padding: "1px", border: "1px solid #333", borderRadius: "3px", background: "none", cursor: "pointer", flexShrink: 0 }}
      />
      <select
        value={styles.borderWidth || 1}
        onChange={(e) => update({ borderWidth: parseInt(e.target.value) })}
        style={{ ...S.select, width: "48px" }}
      >
        {[0, 1, 2, 3, 4, 6, 8].map((v) => <option key={v} value={v}>{v}px</option>)}
      </select>

      <div style={S.sep} />

      <span style={S.label}>Radius</span>
      <select
        value={styles.borderRadius || 0}
        onChange={(e) => update({ borderRadius: parseInt(e.target.value) })}
        style={{ ...S.select, width: "52px" }}
      >
        {[0, 2, 4, 6, 8, 12, 16, 24, 9999].map((v) => <option key={v} value={v}>{v === 9999 ? "Full" : `${v}px`}</option>)}
      </select>

      <div style={S.sep} />

      <span style={S.label}>Opacity</span>
      <input
        type="range"
        min={0} max={100}
        value={Math.round(parseFloat(String(styles.opacity ?? 1)) * 100)}
        onChange={(e) => update({ opacity: parseInt(e.target.value) / 100 })}
        style={{ width: "70px", accentColor: "#e11d48", flexShrink: 0 }}
      />
    </>
  );
}

export default function ComposerContextToolbar({ selectedBlock, onUpdateBlockSettings }: ComposerContextToolbarProps) {
  if (!selectedBlock) return null;

  const isText = ["article", "featured_article", "editorial_note", "quote", "section", "cover_story"].includes(selectedBlock.type);
  const isImage = ["image", "gallery"].includes(selectedBlock.type);
  const isShape = ["divider", "advertisement"].includes(selectedBlock.type);

  const handleUpdate = (settings: any) => {
    onUpdateBlockSettings(selectedBlock.id, settings);
  };

  return (
    <div style={S.bar}>
      {/* Object type badge */}
      <span style={{
        fontSize: "9px",
        fontWeight: 700,
        color: "#e11d48",
        fontFamily: "monospace",
        textTransform: "uppercase",
        letterSpacing: "0.08em",
        background: "#2d1a1f",
        padding: "2px 6px",
        borderRadius: "3px",
        marginRight: "4px",
        flexShrink: 0,
      }}>
        {selectedBlock.type.replace(/_/g, " ")}
      </span>

      <div style={S.sep} />

      {isText && <TextContextBar block={selectedBlock} onUpdate={handleUpdate} />}
      {isImage && <ImageContextBar block={selectedBlock} onUpdate={handleUpdate} />}
      {isShape && <ShapeContextBar block={selectedBlock} onUpdate={handleUpdate} />}
      {!isText && !isImage && !isShape && (
        <span style={{ fontSize: "11px", color: "#555", fontStyle: "italic" }}>
          Select a text, image, or shape frame to see context controls
        </span>
      )}
    </div>
  );
}
