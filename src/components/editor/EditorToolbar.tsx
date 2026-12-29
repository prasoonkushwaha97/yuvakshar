"use client";

import React, { useEffect, useRef, useState } from "react";
import { type Editor } from "@tiptap/react";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  Heading2,
  Heading3,
  Heading1,
  Pilcrow,
  List,
  ListOrdered,
  Quote,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  CheckSquare,
  Image as ImageIcon,
  Link2,
  Unlink,
  Video,
  Undo,
  Redo,
  Table,
  Terminal,
  Minus,
  MoreHorizontal,
  X,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import MediaUploadModal from "../media/MediaUploadModal";
import { STORAGE_CONFIG } from "@/config/storage.config";
import {
  validateSafeEditorialUrl,
  validateYoutubeEmbedUrl,
} from "@/lib/editorial/writingStudio";

interface EditorToolbarProps {
  editor: Editor | null;
}

interface ToolbarButtonProps {
  onClick: () => void;
  isActive?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
  title: string;
  ariaLabel?: string;
}

const ToolbarButton = ({
  onClick,
  isActive = false,
  disabled = false,
  children,
  title,
  ariaLabel,
}: ToolbarButtonProps) => (
  <button
    type="button"
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    disabled={disabled}
    title={title}
    aria-label={ariaLabel || title}
    aria-pressed={isActive}
    className={cn(
      "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/40 dark:text-[#A1A1AA] dark:hover:bg-[#23252A] dark:hover:text-[#F5F5F5]",
      isActive &&
        "bg-[#F97316]/12 text-[#EA580C] hover:bg-[#F97316]/18 hover:text-[#EA580C] dark:bg-[#F97316]/20 dark:text-[#F97316] dark:hover:text-[#FB923C]",
      disabled && "cursor-not-allowed opacity-35 hover:bg-transparent dark:hover:bg-transparent"
    )}
  >
    {children}
  </button>
);

const Divider = () => (
  <div className="mx-1 h-4 w-px shrink-0 bg-zinc-200 dark:bg-[#303238]" aria-hidden="true" />
);

type ActivePopover = "none" | "link" | "youtube" | "more";

export function EditorToolbar({ editor }: EditorToolbarProps) {
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false);
  const [popover, setPopover] = useState<ActivePopover>("none");
  const [urlInput, setUrlInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (popover === "none") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPopover("none");
        setUrlError(null);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPopover("none");
        setUrlError(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [popover]);

  if (!editor) {
    return null;
  }

  const openLinkPopover = () => {
    if (popover === "link") {
      setPopover("none");
      return;
    }
    const previousUrl = editor.getAttributes("link").href || "";
    setUrlInput(previousUrl);
    setUrlError(null);
    setPopover("link");
  };

  const applyLink = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!urlInput.trim()) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setPopover("none");
      setUrlError(null);
      return;
    }
    const check = validateSafeEditorialUrl(urlInput);
    if (!check.valid) {
      setUrlError(check.error || "अमान्य URL");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: check.normalized }).run();
    setPopover("none");
    setUrlInput("");
    setUrlError(null);
  };

  const openYoutubePopover = () => {
    if (popover === "youtube") {
      setPopover("none");
      return;
    }
    setUrlInput("");
    setUrlError(null);
    setPopover("youtube");
  };

  const applyYoutube = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const check = validateYoutubeEmbedUrl(urlInput);
    if (!check.valid) {
      setUrlError(check.error || "अमान्य YouTube लिंक");
      return;
    }
    editor.commands.setYoutubeVideo({ src: check.normalized });
    setPopover("none");
    setUrlInput("");
    setUrlError(null);
  };

  const insertTable = () => {
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
    setPopover("none");
  };

  const handleMediaSelect = (url: string, altText: string) => {
    editor.chain().focus().setImage({ src: url, alt: altText }).run();
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <MediaUploadModal
        isOpen={isMediaModalOpen}
        onClose={() => setIsMediaModalOpen(false)}
        onSelect={handleMediaSelect}
        folder={STORAGE_CONFIG.FOLDERS.ARTICLES}
      />

      {/* Single clean scrollable toolbar row */}
      <div
        role="toolbar"
        aria-label="लेख स्वरूपण उपकरण"
        className="flex items-center gap-0.5 overflow-x-auto border-y border-zinc-200/80 bg-[#FDFCF7] px-1 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:border-[#303238] dark:bg-[#101114]"
      >
        {/* Group 1: Undo / Redo */}
        <ToolbarButton
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          title="पूर्ववत करें (Ctrl+Z)"
        >
          <Undo className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          title="पुनः करें (Ctrl+Y)"
        >
          <Redo className="h-4 w-4" />
        </ToolbarButton>

        <Divider />

        {/* Group 2: Text Block Type */}
        <ToolbarButton
          onClick={() => editor.chain().focus().setParagraph().run()}
          isActive={editor.isActive("paragraph")}
          title="सामान्य अनुच्छेद"
        >
          <Pilcrow className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          isActive={editor.isActive("heading", { level: 2 })}
          title="उपशीर्षक (H2)"
        >
          <Heading2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          isActive={editor.isActive("heading", { level: 3 })}
          title="छोटा उपशीर्षक (H3)"
        >
          <Heading3 className="h-4 w-4" />
        </ToolbarButton>

        <Divider />

        {/* Group 3: Inline Emphasis */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          isActive={editor.isActive("bold")}
          title="बोल्ड (Ctrl+B)"
        >
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          isActive={editor.isActive("italic")}
          title="इटैलिक (Ctrl+I)"
        >
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          isActive={editor.isActive("underline")}
          title="रेखांकित (Ctrl+U)"
        >
          <Underline className="h-4 w-4" />
        </ToolbarButton>

        <Divider />

        {/* Group 4: Structure & Lists */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          isActive={editor.isActive("bulletList")}
          title="बुलेट सूची"
        >
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          isActive={editor.isActive("orderedList")}
          title="क्रमांकित सूची"
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          isActive={editor.isActive("blockquote")}
          title="उद्धरण (Blockquote)"
        >
          <Quote className="h-4 w-4" />
        </ToolbarButton>

        <Divider />

        {/* Group 5: Link & Media */}
        <ToolbarButton
          onClick={openLinkPopover}
          isActive={editor.isActive("link") || popover === "link"}
          title="लिंक जोड़ें"
        >
          <Link2 className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => setIsMediaModalOpen(true)}
          title="चित्र जोड़ें"
        >
          <ImageIcon className="h-4 w-4" />
        </ToolbarButton>

        <Divider />

        {/* Group 6: Overflow Menu */}
        <ToolbarButton
          onClick={() => setPopover((p) => (p === "more" ? "none" : "more"))}
          isActive={popover === "more"}
          title="अधिक विकल्प"
          ariaLabel="अधिक स्वरूपण विकल्प"
        >
          <MoreHorizontal className="h-4 w-4" />
        </ToolbarButton>
      </div>

      {/* Inline Link Popover (replaces window.prompt) */}
      {popover === "link" && (
        <form
          onSubmit={applyLink}
          className="mt-2 flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-3 shadow-lg dark:border-[#303238] dark:bg-[#1C1E22] sm:flex-row sm:items-center"
        >
          <input
            type="text"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (urlError) setUrlError(null);
            }}
            placeholder="https://example.com या /article-slug"
            autoFocus
            className="h-9 flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#F97316] focus:outline-none dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#F97316] px-3 text-xs font-medium text-white hover:bg-[#EA580C]"
            >
              <Check className="h-3.5 w-3.5" />
              जोड़ें
            </button>
            {editor.isActive("link") && (
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().extendMarkRange("link").unsetLink().run();
                  setPopover("none");
                }}
                title="लिंक हटाएँ"
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:border-[#303238] dark:text-[#F5F5F5] dark:hover:bg-[#23252A]"
              >
                <Unlink className="h-3.5 w-3.5" />
                हटाएँ
              </button>
            )}
            <button
              type="button"
              onClick={() => setPopover("none")}
              aria-label="बंद करें"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-[#A1A1AA] dark:hover:bg-[#23252A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {urlError && (
            <p className="w-full text-xs text-red-600 dark:text-red-400">{urlError}</p>
          )}
        </form>
      )}

      {/* Inline YouTube Popover (replaces prompt) */}
      {popover === "youtube" && (
        <form
          onSubmit={applyYoutube}
          className="mt-2 flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-3 shadow-lg dark:border-[#303238] dark:bg-[#1C1E22] sm:flex-row sm:items-center"
        >
          <input
            type="text"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (urlError) setUrlError(null);
            }}
            placeholder="https://www.youtube.com/watch?v=..."
            autoFocus
            className="h-9 flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#F97316] focus:outline-none dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#F97316] px-3 text-xs font-medium text-white hover:bg-[#EA580C]"
            >
              <Check className="h-3.5 w-3.5" />
              एम्बेड करें
            </button>
            <button
              type="button"
              onClick={() => setPopover("none")}
              aria-label="बंद करें"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-[#A1A1AA] dark:hover:bg-[#23252A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {urlError && (
            <p className="w-full text-xs text-red-600 dark:text-red-400">{urlError}</p>
          )}
        </form>
      )}

      {/* Overflow Menu (Opaque surface) */}
      {popover === "more" && (
        <div
          role="menu"
          className="absolute right-0 top-full z-40 mt-1.5 w-72 rounded-xl border border-zinc-200 bg-white p-2 shadow-xl dark:border-[#303238] dark:bg-[#1C1E22]"
        >
          <p className="px-2 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-[#A1A1AA]">
            अतिरिक्त स्वरूपण
          </p>
          <div className="flex flex-wrap gap-1 px-1 pb-2">
            <ToolbarButton
              onClick={() => {
                editor.chain().focus().toggleHeading({ level: 1 }).run();
                setPopover("none");
              }}
              isActive={editor.isActive("heading", { level: 1 })}
              title="बड़ा शीर्षक (H1)"
            >
              <Heading1 className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                editor.chain().focus().toggleStrike().run();
                setPopover("none");
              }}
              isActive={editor.isActive("strike")}
              title="काटा हुआ पाठ"
            >
              <Strikethrough className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                editor.chain().focus().toggleCode().run();
                setPopover("none");
              }}
              isActive={editor.isActive("code")}
              title="इनलाइन कोड"
            >
              <Code className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                editor.chain().focus().toggleCodeBlock().run();
                setPopover("none");
              }}
              isActive={editor.isActive("codeBlock")}
              title="कोड ब्लॉक"
            >
              <Terminal className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                editor.chain().focus().toggleTaskList().run();
                setPopover("none");
              }}
              isActive={editor.isActive("taskList")}
              title="चेकलिस्ट"
            >
              <CheckSquare className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                editor.chain().focus().setHorizontalRule().run();
                setPopover("none");
              }}
              title="विभाजक रेखा"
            >
              <Minus className="h-4 w-4" />
            </ToolbarButton>
          </div>

          <p className="border-t border-zinc-100 px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:border-[#303238] dark:text-[#A1A1AA]">
            संरेखण (Alignment)
          </p>
          <div className="flex items-center gap-1 px-1 pb-2">
            <ToolbarButton
              onClick={() => {
                editor.chain().focus().setTextAlign("left").run();
                setPopover("none");
              }}
              isActive={editor.isActive({ textAlign: "left" })}
              title="बाएँ संरेखित"
            >
              <AlignLeft className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                editor.chain().focus().setTextAlign("center").run();
                setPopover("none");
              }}
              isActive={editor.isActive({ textAlign: "center" })}
              title="केंद्र संरेखित"
            >
              <AlignCenter className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                editor.chain().focus().setTextAlign("right").run();
                setPopover("none");
              }}
              isActive={editor.isActive({ textAlign: "right" })}
              title="दाएँ संरेखित"
            >
              <AlignRight className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => {
                editor.chain().focus().setTextAlign("justify").run();
                setPopover("none");
              }}
              isActive={editor.isActive({ textAlign: "justify" })}
              title="समान संरेखित (Justify)"
            >
              <AlignJustify className="h-4 w-4" />
            </ToolbarButton>
          </div>

          <p className="border-t border-zinc-100 px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:border-[#303238] dark:text-[#A1A1AA]">
            तालिका एवं वीडियो
          </p>
          <div className="flex flex-col gap-0.5">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={insertTable}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-[#F5F5F5] dark:hover:bg-[#23252A]"
            >
              <Table className="h-4 w-4 text-zinc-500 dark:text-[#A1A1AA]" />
              तालिका जोड़ें (3×3)
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={openYoutubePopover}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-[#F5F5F5] dark:hover:bg-[#23252A]"
            >
              <Video className="h-4 w-4 text-zinc-500 dark:text-[#A1A1AA]" />
              YouTube वीडियो एम्बेड करें
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
