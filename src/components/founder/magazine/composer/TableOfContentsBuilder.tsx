"use client";

import React, { useState } from "react";
import { TocItem } from "@/types/magazineComposer";
import { autoGenerateTOC } from "@/lib/actions/magazineComposerActions";
import { ListOrdered, Sparkles, Plus, Trash2, GripVertical } from "lucide-react";

interface TableOfContentsBuilderProps {
  issueId: string;
  tocItems: TocItem[];
  onChange: (items: TocItem[]) => void;
}

export default function TableOfContentsBuilder({ issueId, tocItems, onChange }: TableOfContentsBuilderProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const handleAutoGenerate = async () => {
    setIsGenerating(true);
    try {
      const generated = await autoGenerateTOC(issueId);
      onChange(generated);
    } catch (e: any) {
      alert("Failed to generate TOC: " + e.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const newItem: TocItem = {
      id: `manual-toc-${Date.now()}`,
      title: newTitle.trim(),
      type: "article",
      order: tocItems.length + 1,
      pageNumber: tocItems.length + 3,
    };
    onChange([...tocItems, newItem]);
    setNewTitle("");
  };

  const handleDeleteItem = (id: string) => {
    onChange(tocItems.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-4 text-xs select-none">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <ListOrdered className="w-3.5 h-3.5 text-primary" />
          Table of Contents ({tocItems.length})
        </h4>
        <button
          type="button"
          onClick={handleAutoGenerate}
          disabled={isGenerating}
          className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-[11px] font-bold rounded-lg transition flex items-center gap-1 border border-rose-200 dark:border-rose-800"
        >
          <Sparkles className="w-3 h-3" />
          {isGenerating ? "Generating..." : "Auto-Generate"}
        </button>
      </div>

      {/* Add Manual Item Form */}
      <form onSubmit={handleAddItem} className="flex gap-2">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Manual TOC entry..."
          className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg"
        />
        <button
          type="submit"
          disabled={!newTitle.trim()}
          className="px-3 py-1.5 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-bold rounded-lg disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* TOC Preview Card */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm">
        <h5 className="font-bold text-center text-slate-900 dark:text-white uppercase tracking-widest text-xs border-b pb-2">
          CONTENTS
        </h5>

        {tocItems.length === 0 ? (
          <p className="text-center text-slate-400 italic text-[11px] py-4">
            No entries. Click "Auto-Generate" to scan sections and articles.
          </p>
        ) : (
          <div className="space-y-1.5">
            {tocItems.map((item, idx) => (
              <div
                key={item.id}
                className={`flex items-center justify-between p-2 rounded-lg transition group ${
                  item.type === "section"
                    ? "bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                    : "bg-slate-50/50 dark:bg-slate-800/30 text-slate-700 dark:text-slate-300"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <GripVertical className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 cursor-grab" />
                  <span className="truncate">{item.title}</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-slate-400">
                    p. {item.pageNumber || idx + 3}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(item.id)}
                    className="p-1 text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
