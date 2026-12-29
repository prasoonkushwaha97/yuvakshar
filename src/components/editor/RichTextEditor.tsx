"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Superscript from "@tiptap/extension-superscript";
import Subscript from "@tiptap/extension-subscript";
import TextAlign from "@tiptap/extension-text-align";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Image from "@tiptap/extension-image";
import Youtube from "@tiptap/extension-youtube";
import Link from "@tiptap/extension-link";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import { Highlight } from "@tiptap/extension-highlight";
import CharacterCount from "@tiptap/extension-character-count";
import { Markdown } from "tiptap-markdown";
import { Bold, Italic, Underline as UnderlineIcon, Heading2, Quote } from "lucide-react";
import { EditorToolbar } from "./EditorToolbar";
import {
  WRITING_STUDIO_PLACEHOLDERS,
  computeWritingStats,
} from "@/lib/editorial/writingStudio";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  content: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  minHeight?: string;
  hideToolbar?: boolean;
  onStatsChange?: (stats: { words: number; characters: number; readingMinutes: number }) => void;
}

export function RichTextEditor({
  content,
  onChange,
  placeholder = WRITING_STUDIO_PLACEHOLDERS.body,
  minHeight = "min-h-[280px]",
  hideToolbar = false,
  onStatsChange,
}: RichTextEditorProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [isEditorEmpty, setIsEditorEmpty] = useState(!content || !content.trim());
  const [selectionPos, setSelectionPos] = useState<{ top: number; left: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const syncPlaceholderAttribute = useCallback(
    (editorInstance: any) => {
      const isEmpty = Boolean(editorInstance?.isEmpty);
      setIsEditorEmpty(isEmpty);
      const dom = editorInstance?.view?.dom as HTMLElement | undefined;
      if (!dom) return;
      dom.setAttribute("data-empty", isEmpty ? "true" : "false");
      const firstP = dom.querySelector(":scope > p:first-child");
      if (firstP) {
        firstP.setAttribute("data-placeholder", placeholder);
      }
    },
    [placeholder]
  );

  const editor = useEditor({
    extensions: [
      StarterKit,
      Markdown,
      Underline,
      Superscript,
      Subscript,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      Image,
      Youtube.configure({
        inline: false,
        width: 640,
        height: 480,
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        validate: (href) => /^https?:\/\/|^mailto:|^\/(?!\/)/i.test(href),
      }),
      Table.configure({
        resizable: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
      TextStyle,
      Color,
      Highlight.configure({
        multicolor: true,
      }),
      CharacterCount,
    ],
    content,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "prose prose-slate dark:prose-invert max-w-none focus:outline-none w-full font-hindi prose-headings:font-serif prose-headings:font-bold prose-a:text-[#EA580C] dark:prose-a:text-[#F97316] prose-p:leading-[1.85] prose-p:text-[18px] prose-p:text-zinc-800 dark:prose-p:text-[#F5F5F5] prose-headings:text-zinc-900 dark:prose-headings:text-[#F5F5F5] prose-strong:text-zinc-900 dark:prose-strong:text-[#F5F5F5]",
        "aria-label": placeholder,
      },
      handleDOMEvents: {
        compositionstart: () => {
          setIsComposing(true);
          setSelectionPos(null);
          return false;
        },
        compositionend: () => {
          setIsComposing(false);
          return false;
        },
      },
    },
    onCreate: ({ editor: ed }) => {
      syncPlaceholderAttribute(ed);
    },
    onUpdate: ({ editor: ed }) => {
      syncPlaceholderAttribute(ed);
      const md = (ed.storage as any).markdown.getMarkdown();
      onChange(md);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      syncPlaceholderAttribute(ed);
      if (isComposing || ed.state.selection.empty || !wrapperRef.current) {
        setSelectionPos(null);
        return;
      }
      const { from, to } = ed.state.selection;
      if (to - from < 1) {
        setSelectionPos(null);
        return;
      }
      try {
        const startCoords = ed.view.coordsAtPos(from);
        const endCoords = ed.view.coordsAtPos(to);
        const rect = wrapperRef.current.getBoundingClientRect();
        const midX = (startCoords.left + endCoords.right) / 2 - rect.left;
        const clampedX = Math.max(96, Math.min(rect.width - 96, midX));
        const top = Math.max(0, startCoords.top - rect.top - 44);
        setSelectionPos({ top, left: clampedX });
      } catch {
        setSelectionPos(null);
      }
    },
    onBlur: () => {
      setTimeout(() => setSelectionPos(null), 150);
    },
  });

  // Sync external initial content load
  useEffect(() => {
    if (editor && content && editor.isEmpty) {
      editor.commands.setContent(content);
      syncPlaceholderAttribute(editor);
    }
  }, [content, editor, syncPlaceholderAttribute]);

  useEffect(() => {
    if (editor) {
      syncPlaceholderAttribute(editor);
    }
  }, [editor, syncPlaceholderAttribute]);

  const stats = useMemo(() => computeWritingStats(content), [content]);

  useEffect(() => {
    onStatsChange?.(stats);
  }, [stats, onStatsChange]);

  if (!isMounted) {
    return (
      <div
        className={cn(
          "flex w-full flex-col text-zinc-400 dark:text-[#71717A]",
          minHeight
        )}
      >
        <p className="py-4 font-hindi text-[18px]">{placeholder}</p>
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className="group relative flex w-full flex-col">
      {!hideToolbar && (
        <div className="sticky top-[56px] z-20 -mx-1 bg-[#FDFCF7] px-1 pb-2 pt-0.5 dark:bg-[#101114]">
          <EditorToolbar editor={editor} />
        </div>
      )}

      {/* Lightweight opaque contextual selection toolbar (suppressed during Hindi IME composition) */}
      {selectionPos && editor && !isComposing && (
        <div
          style={{ top: selectionPos.top, left: selectionPos.left }}
          className="absolute z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-lg border border-zinc-200 bg-white p-1 shadow-lg dark:border-[#303238] dark:bg-[#1C1E22]"
        >
          {[
            {
              key: "bold",
              active: editor.isActive("bold"),
              icon: Bold,
              title: "बोल्ड",
              action: () => editor.chain().focus().toggleBold().run(),
            },
            {
              key: "italic",
              active: editor.isActive("italic"),
              icon: Italic,
              title: "इटैलिक",
              action: () => editor.chain().focus().toggleItalic().run(),
            },
            {
              key: "underline",
              active: editor.isActive("underline"),
              icon: UnderlineIcon,
              title: "रेखांकित",
              action: () => editor.chain().focus().toggleUnderline().run(),
            },
            {
              key: "h2",
              active: editor.isActive("heading", { level: 2 }),
              icon: Heading2,
              title: "उपशीर्षक",
              action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
            },
            {
              key: "quote",
              active: editor.isActive("blockquote"),
              icon: Quote,
              title: "उद्धरण",
              action: () => editor.chain().focus().toggleBlockquote().run(),
            },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.key}
                type="button"
                title={btn.title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={btn.action}
                className={cn(
                  "inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-700 hover:bg-zinc-100 dark:text-[#F5F5F5] dark:hover:bg-[#23252A]",
                  btn.active && "bg-[#F97316]/15 text-[#EA580C] dark:text-[#F97316]"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>
      )}

      <div
        onClick={() => editor?.commands.focus()}
        className={cn(
          "yuvakshar-editor-content relative w-full cursor-text pt-4 pb-8",
          minHeight
        )}
      >
        {isEditorEmpty && !isComposing && (
          <div
            aria-hidden="true"
            className="pointer-events-none select-none font-hindi text-[18px] leading-[1.85] text-zinc-500 dark:text-[#A1A1AA] absolute left-0 top-4 z-[1]"
          >
            {placeholder}
          </div>
        )}
        <EditorContent editor={editor} />
      </div>

      {/* Readable Hindi writing statistics bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 py-3.5 text-sm font-medium text-zinc-600 tabular-nums dark:border-[#303238] dark:text-zinc-300">
        <div className="flex flex-wrap items-center gap-3">
          <span>{stats.words} शब्द</span>
          <span className="text-zinc-300 dark:text-[#303238]">·</span>
          <span>{stats.characters} अक्षर</span>
          {stats.readingMinutes > 0 && (
            <>
              <span className="text-zinc-300 dark:text-[#303238]">·</span>
              <span>लगभग {stats.readingMinutes} मिनट पढ़ने में</span>
            </>
          )}
        </div>
        <span className="text-xs font-normal text-zinc-500 dark:text-[#A1A1AA]">
          युवाक्षर संपादकीय एडिटर
        </span>
      </div>
    </div>
  );
}
