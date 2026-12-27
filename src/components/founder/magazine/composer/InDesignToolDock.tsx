"use client";

import React, { useState } from "react";
import {
  MousePointer2, TextCursor, Image as ImageIcon, Square, Circle, Minus,
  Table2, Hand, ZoomIn, Pipette, Ruler, MessageSquare, PenTool,
  Hexagon, ArrowRight
} from "lucide-react";

interface InDesignToolDockProps {
  activeTool: string;
  onToolChange: (tool: string) => void;
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

const TOOLS = [
  { id: "select", icon: MousePointer2, label: "Selection Tool", key: "V", group: 1 },
  { id: "direct", icon: ArrowRight, label: "Direct Select", key: "A", group: 1 },
  { id: "text", icon: TextCursor, label: "Type Tool", key: "T", group: 2 },
  { id: "image", icon: ImageIcon, label: "Image Frame", key: "I", group: 3 },
  { id: "rectangle", icon: Square, label: "Rectangle Frame", key: "R", group: 3 },
  { id: "ellipse", icon: Circle, label: "Ellipse Frame", key: "E", group: 3 },
  { id: "polygon", icon: Hexagon, label: "Polygon Frame", key: "P", group: 3 },
  { id: "pen", icon: PenTool, label: "Pen Tool", key: "N", group: 4 },
  { id: "line", icon: Minus, label: "Line Tool", key: "L", group: 4 },
  { id: "table", icon: Table2, label: "Table Tool", key: "Tab", group: 5 },
  { id: "hand", icon: Hand, label: "Hand Tool", key: "H", group: 6 },
  { id: "zoom", icon: ZoomIn, label: "Zoom Tool", key: "Z", group: 6 },
  { id: "eyedropper", icon: Pipette, label: "Eyedropper", key: "I", group: 7 },
  { id: "measure", icon: Ruler, label: "Measure Tool", key: "U", group: 7 },
  { id: "comment", icon: MessageSquare, label: "Comments", key: "C", group: 8 },
];

export default function InDesignToolDock({
  activeTool,
  onToolChange,
  zoomLevel,
  onZoomIn,
  onZoomOut,
}: InDesignToolDockProps) {
  let lastGroup = -1;

  return (
    <div
      style={{
        width: "44px",
        background: "#1e1e1e",
        borderRight: "1px solid #2d2d2d",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "6px 0",
        gap: "1px",
        flexShrink: 0,
        zIndex: 20,
        overflowY: "auto",
        scrollbarWidth: "none",
      }}
    >
      {TOOLS.map((tool) => {
        const Icon = tool.icon;
        const isActive = activeTool === tool.id;
        const showDivider = tool.group !== lastGroup && lastGroup !== -1;
        lastGroup = tool.group;

        return (
          <React.Fragment key={tool.id}>
            {showDivider && (
              <div style={{ width: "28px", height: "1px", background: "#333", margin: "3px 0" }} />
            )}
            <button
              type="button"
              onClick={() => onToolChange(tool.id)}
              title={`${tool.label} [${tool.key}]`}
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "4px",
                border: "none",
                background: isActive ? "#e11d48" : "transparent",
                color: isActive ? "#fff" : "#888",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                transition: "all 0.12s",
                flexShrink: 0,
              }}
              onMouseEnter={(e) => {
                if (!isActive) (e.currentTarget as HTMLElement).style.background = "#2d2d2d";
                if (!isActive) (e.currentTarget as HTMLElement).style.color = "#ccc";
              }}
              onMouseLeave={(e) => {
                if (!isActive) (e.currentTarget as HTMLElement).style.background = "transparent";
                if (!isActive) (e.currentTarget as HTMLElement).style.color = "#888";
              }}
            >
              <Icon style={{ width: "15px", height: "15px" }} />
            </button>
          </React.Fragment>
        );
      })}

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Zoom indicator at bottom */}
      <div
        style={{
          fontSize: "9px",
          color: "#555",
          fontFamily: "monospace",
          textAlign: "center",
          padding: "4px 0",
          lineHeight: 1.4,
        }}
      >
        <button
          type="button"
          onClick={onZoomIn}
          style={{ display: "block", width: "100%", background: "none", border: "none", color: "#666", cursor: "pointer", fontSize: "14px", lineHeight: 1 }}
          title="Zoom In"
        >
          +
        </button>
        <span style={{ display: "block", color: "#e11d48", fontWeight: 700 }}>{zoomLevel}%</span>
        <button
          type="button"
          onClick={onZoomOut}
          style={{ display: "block", width: "100%", background: "none", border: "none", color: "#666", cursor: "pointer", fontSize: "14px", lineHeight: 1 }}
          title="Zoom Out"
        >
          −
        </button>
      </div>
    </div>
  );
}
