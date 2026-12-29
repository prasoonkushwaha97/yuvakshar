"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Columns2, ExternalLink, GripVertical, X } from "lucide-react";
import { useAdmin } from "@/components/admin/providers/AdminProviders";

const SPLIT_PRESETS = [
  { href: "/admin/editorial", hi: "संपादन डेस्क", en: "Editorial Desk" },
  { href: "/admin/articles", hi: "लेख सूची", en: "Articles List" },
  { href: "/admin/publications", hi: "प्रकाशन", en: "Publications" },
  { href: "/admin/media", hi: "मीडिया लाइब्रेरी", en: "Media Library" },
  { href: "/admin/analytics", hi: "विश्लेषण", en: "Analytics" },
  { href: "/", hi: "लाइव होमपेज पूर्वावलोकन", en: "Live Homepage Preview" },
];

export function NewsroomSplitPane() {
  const { locale, splitUrl, setSplitUrl } = useAdmin();
  const hi = locale === "hi";
  const [widthPct, setWidthPct] = useState(42);
  const draggingRef = useRef(false);

  const onPointerMove = useCallback((e: PointerEvent) => {
    if (!draggingRef.current) return;
    const vw = window.innerWidth || 1280;
    const nextPct = ((vw - e.clientX) / vw) * 100;
    setWidthPct(Math.round(Math.min(62, Math.max(28, nextPct))));
  }, []);

  const onPointerUp = useCallback(() => {
    draggingRef.current = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, []);

  useEffect(() => {
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [onPointerMove, onPointerUp]);

  if (!splitUrl) return null;

  const safeSrc =
    splitUrl.startsWith("/admin") || splitUrl === "/" ? splitUrl : "/admin/editorial";

  return (
    <div
      style={{ width: `${widthPct}%` }}
      className="hidden lg:flex shrink-0 min-w-[320px] max-w-[62%] gap-1.5"
    >
      {/* Real drag-resize handle */}
      <button
        type="button"
        aria-label={hi ? "स्प्लिट पैनल का आकार बदलें" : "Drag to resize split pane"}
        title={hi ? "आकार बदलने के लिए खींचें" : "Drag to resize"}
        onPointerDown={() => {
          draggingRef.current = true;
          document.body.style.cursor = "col-resize";
          document.body.style.userSelect = "none";
        }}
        className="flex w-2.5 shrink-0 items-center justify-center rounded-full bg-transparent hover:bg-[var(--admin-accent-soft)] text-[var(--admin-text-muted)] hover:text-[var(--admin-accent)] cursor-col-resize transition-colors"
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>

      <section
        aria-label={hi ? "स्प्लिट-स्क्रीन पैनल" : "Split-Screen Pane"}
        className="os-glass flex flex-1 min-w-0 flex-col rounded-2xl border border-[var(--admin-border)] overflow-hidden shadow-lg shadow-slate-900/5 dark:shadow-black/30"
      >
        <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[var(--admin-border)] px-3">
          <div className="flex min-w-0 items-center gap-2">
            <Columns2 className="h-3.5 w-3.5 shrink-0 text-[var(--admin-accent)]" aria-hidden="true" />
            <select
              aria-label={hi ? "स्प्लिट पैनल पृष्ठ चुनें" : "Select split pane view"}
              value={safeSrc}
              onChange={(e) => setSplitUrl(e.target.value)}
              className="min-w-0 truncate rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 py-1 text-xs text-[var(--admin-text)]"
            >
              {SPLIT_PRESETS.map((p) => (
                <option key={p.href} value={p.href}>
                  {hi ? p.hi : p.en}
                </option>
              ))}
            </select>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <span className="rounded-md bg-[var(--admin-surface-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--admin-text-muted)] tabular-nums">
              {widthPct}%
            </span>
            <a
              href={safeSrc}
              target="_blank"
              rel="noopener noreferrer"
              title={hi ? "नए टैब में खोलें" : "Open in new tab"}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)]"
            >
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => setSplitUrl(null)}
              title={hi ? "स्प्लिट बंद करें" : "Close split"}
              aria-label={hi ? "स्प्लिट बंद करें" : "Close split"}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <iframe
          title={hi ? "द्वितीयक कार्यक्षेत्र" : "Secondary Workspace"}
          src={safeSrc}
          className="flex-1 w-full bg-[var(--admin-bg)]"
        />
      </section>
    </div>
  );
}
