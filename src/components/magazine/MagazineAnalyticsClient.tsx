"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import {
  formatDurationCompact,
  neutralizeCsvCell,
  type MagazineAnalyticsSummary,
} from "@/lib/magazine/types";
import { getMagazineAnalytics } from "@/lib/actions/magazineActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminButton,
  AdminCard,
  AdminInput,
  AdminMenu,
  AdminPageHeader,
} from "@/components/admin/ui/primitives";
import { formatAdminNumber } from "@/lib/admin/i18n";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Props {
  initialData: MagazineAnalyticsSummary;
  backHref?: string;
}

export default function MagazineAnalyticsClient({
  initialData,
  backHref = "/admin/magazine",
}: Props) {
  const { locale, t } = useAdmin();
  const [data, setData] = useState(initialData);
  const [preset, setPreset] = useState(initialData.dateRange.preset || "30d");
  const [from, setFrom] = useState(initialData.dateRange.from);
  const [to, setTo] = useState(initialData.dateRange.to);
  const [loading, setLoading] = useState(false);

  const loadRange = async (
    nextPreset: "today" | "7d" | "30d" | "90d" | "all" | "custom",
    customFrom?: string,
    customTo?: string
  ) => {
    setLoading(true);
    setPreset(nextPreset);
    try {
      const fresh = await getMagazineAnalytics({ preset: nextPreset, from: customFrom, to: customTo });
      setData(fresh);
      setFrom(fresh.dateRange.from);
      setTo(fresh.dateRange.to);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  const handleExportCsv = () => {
    const lines: string[] = [
      ["Metric", "Value"].map(neutralizeCsvCell).join(","),
      ["Date Range", `${data.dateRange.from} to ${data.dateRange.to}`].map(neutralizeCsvCell).join(","),
      ["Published Editions", data.totals.publishedEditions].map(neutralizeCsvCell).join(","),
      ["Total Magazine Views", data.totals.totalViews].map(neutralizeCsvCell).join(","),
      ["Estimated Unique Readers", data.totals.estimatedUniqueReaders].map(neutralizeCsvCell).join(","),
      ["Reading Sessions", data.totals.readingSessions].map(neutralizeCsvCell).join(","),
      ["Total Reading Seconds", data.totals.totalReadingSeconds].map(neutralizeCsvCell).join(","),
      ["Average Reading Seconds", data.totals.avgReadingSeconds].map(neutralizeCsvCell).join(","),
      ["Reading Engagement Rate (%)", data.totals.readingEngagementRate].map(neutralizeCsvCell).join(","),
      ["Completion Rate (%)", data.totals.completionRate].map(neutralizeCsvCell).join(","),
      ["Total Shares", data.totals.totalShares].map(neutralizeCsvCell).join(","),
      ["Total Bookmarks", data.totals.totalBookmarks].map(neutralizeCsvCell).join(","),
      "",
      ["Traffic Source", "Views", "Percent"].map(neutralizeCsvCell).join(","),
      ...data.trafficSources.map((s) => [s.source, s.count, `${s.percent}%`].map(neutralizeCsvCell).join(",")),
      "",
      ["Device", "Views", "Percent"].map(neutralizeCsvCell).join(","),
      ...data.devices.map((d) => [d.device, d.count, `${d.percent}%`].map(neutralizeCsvCell).join(",")),
      "",
      ["Page", "Views", "Avg Duration (s)", "Completions"].map(neutralizeCsvCell).join(","),
      ...data.pages.map((p) => [p.pageNumber, p.views, p.avgDurationSeconds, p.completions].map(neutralizeCsvCell).join(",")),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yuvakshar-magazine-analytics-${data.dateRange.from}-to-${data.dateRange.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = async () => {
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();
      let y = 20;
      doc.setFontSize(16);
      doc.text("Yuvakshar Digital Magazine — Aggregated Analytics", 14, y);
      y += 8;
      doc.setFontSize(10);
      doc.text(`Range: ${data.dateRange.from} to ${data.dateRange.to}`, 14, y);
      y += 12;
      for (const [k, v] of [
        ["Published Editions", String(data.totals.publishedEditions)],
        ["Total Views", String(data.totals.totalViews)],
        ["Estimated Unique Readers", String(data.totals.estimatedUniqueReaders)],
        ["Reading Sessions", String(data.totals.readingSessions)],
        ["Avg Reading Duration", formatDurationCompact(data.totals.avgReadingSeconds)],
        ["Completion Rate", `${data.totals.completionRate}%`],
      ]) {
        doc.text(`${k}: ${v}`, 14, y);
        y += 7;
      }
      doc.save(`yuvakshar-magazine-analytics-${data.dateRange.from}-to-${data.dateRange.to}.pdf`);
    } catch {
      toast.error(locale === "hi" ? "PDF रिपोर्ट बनाने में त्रुटि।" : "Could not export PDF.");
    }
  };

  const summary = [
    { label: locale === "hi" ? "प्रकाशित अंक" : "Published Issues", value: formatAdminNumber(data.totals.publishedEditions, locale) },
    { label: locale === "hi" ? "कुल व्यू" : "Total Views", value: formatAdminNumber(data.totals.totalViews, locale) },
    { label: locale === "hi" ? "अनुमानित पाठक" : "Est. Unique Readers", value: formatAdminNumber(data.totals.estimatedUniqueReaders, locale) },
    { label: locale === "hi" ? "औसत पठन समय" : "Avg. Reading Time", value: formatDurationCompact(data.totals.avgReadingSeconds) },
    { label: locale === "hi" ? "पूर्णता दर" : "Completion Rate", value: `${data.totals.completionRate}%` },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t("nav.magazineStudio")}</span>
        </Link>
        <AdminPageHeader
          title={locale === "hi" ? "पत्रिका पठन आँकड़े" : "Magazine Readership"}
          subtitle={
            locale === "hi"
              ? "गुमनाम एवं समेकित आँकड़े — व्यक्तिगत ट्रैकिंग नहीं।"
              : "Anonymous, aggregated edition readership metrics."
          }
          actions={
            <AdminMenu
              label={t("common.exportCsv")}
              items={[
                { label: t("common.exportCsv"), icon: FileSpreadsheet, onSelect: handleExportCsv },
                { label: locale === "hi" ? "PDF निर्यात" : "Export PDF", icon: FileText, onSelect: handleExportPdf },
              ]}
            />
          }
        />
      </div>

      {/* Compact Date Range Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5">
          {([
            { id: "7d" as const, label: t("analytics.range7d") },
            { id: "30d" as const, label: t("analytics.range30d") },
            { id: "90d" as const, label: t("analytics.range90d") },
            { id: "all" as const, label: t("analytics.rangeAll") },
          ]).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => loadRange(item.id)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer",
                preset === item.id
                  ? "bg-[var(--admin-surface-subtle)] text-[var(--admin-text)]"
                  : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <AdminInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-36" />
          <span className="text-xs text-[var(--admin-text-muted)]">—</span>
          <AdminInput type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-36" />
          <AdminButton size="sm" variant="secondary" disabled={loading} onClick={() => loadRange("custom", from, to)}>
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {locale === "hi" ? "लागू" : "Apply"}
          </AdminButton>
        </div>
      </div>

      {/* Hairline KPI Strip */}
      <div className="grid grid-cols-2 gap-4 border-y border-[var(--admin-border)] py-5 sm:grid-cols-3 lg:grid-cols-5">
        {summary.map((s) => (
          <div key={s.label}>
            <p className="text-xs text-[var(--admin-text-muted)]">{s.label}</p>
            <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-[var(--admin-text)]">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[
          {
            title: locale === "hi" ? "ट्रैफ़िक स्रोत" : "Traffic sources",
            rows: data.trafficSources.map((s) => ({ k: s.source, v: `${s.count} (${s.percent}%)` })),
          },
          {
            title: locale === "hi" ? "डिवाइस" : "Devices",
            rows: data.devices.map((d) => ({ k: d.device, v: `${d.count} (${d.percent}%)` })),
          },
          {
            title: locale === "hi" ? "क्षेत्र" : "Regions",
            rows: data.geography.map((g) => ({ k: `${g.country} · ${g.region}`, v: String(g.count) })),
          },
        ].map((block) => (
          <AdminCard key={block.title}>
            <h2 className="mb-3 font-serif text-sm font-semibold text-[var(--admin-text)]">{block.title}</h2>
            {block.rows.length === 0 ? (
              <p className="text-xs text-[var(--admin-text-muted)]">{t("common.emptyDefault")}</p>
            ) : (
              <ul className="divide-y divide-[var(--admin-border)] text-xs">
                {block.rows.map((r) => (
                  <li key={r.k} className="flex items-center justify-between py-2">
                    <span className="capitalize text-[var(--admin-text)]">{r.k}</span>
                    <span className="tabular-nums text-[var(--admin-text-muted)]">{r.v}</span>
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>
        ))}
      </div>

      {/* Page Table */}
      <section className="space-y-3">
        <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
          {locale === "hi" ? "पृष्ठ-स्तरीय पठन" : "Page-level readership"}
        </h2>
        {data.pages.length === 0 ? (
          <p className="text-xs text-[var(--admin-text-muted)]">{t("analytics.noHistoricalData")}</p>
        ) : (
          <div className="overflow-x-auto border-t border-[var(--admin-border)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--admin-border)] text-[var(--admin-text-muted)]">
                <tr>
                  <th className="py-2.5 pr-4">{locale === "hi" ? "पृष्ठ" : "Page"}</th>
                  <th className="py-2.5 pr-4">{locale === "hi" ? "व्यू" : "Views"}</th>
                  <th className="py-2.5 pr-4">{locale === "hi" ? "औसत समय" : "Avg. time"}</th>
                  <th className="py-2.5">{locale === "hi" ? "पूर्णता" : "Completions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {data.pages.map((p) => (
                  <tr key={p.pageNumber}>
                    <td className="py-2.5 pr-4 font-medium text-[var(--admin-text)]">{locale === "hi" ? `पृष्ठ ${p.pageNumber}` : `Page ${p.pageNumber}`}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{p.views}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{formatDurationCompact(p.avgDurationSeconds)}</td>
                    <td className="py-2.5 tabular-nums">{p.completions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
