"use client";

import React, { useState } from "react";
import { Columns2, ExternalLink, X } from "lucide-react";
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

  if (!splitUrl) return null;

  const safeSrc =
    splitUrl.startsWith("/admin") || splitUrl === "/" ? splitUrl : "/admin/editorial";

  return (
    <section
      aria-label={hi ? "स्प्लिट-स्क्रीन पैनल" : "Split-Screen Pane"}
      style={{ width: `${widthPct}%` }}
      className="os-glass hidden lg:flex shrink-0 flex-col border-l border-[var(--admin-border)] transition-[width] duration-[var(--os-dur-split,250ms)] min-w-[320px] max-w-[60%]"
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
          <button
            type="button"
            onClick={() => setWidthPct((w) => (w >= 50 ? 38 : 52))}
            title={hi ? "आकार बदलें" : "Resize pane"}
            className="rounded-md px-1.5 py-0.5 text-[10px] font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
          >
            {widthPct}%
          </button>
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
  );
}
