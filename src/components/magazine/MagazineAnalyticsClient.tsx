"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import {
  formatDurationCompact,
  neutralizeCsvCell,
  type MagazineAnalyticsSummary,
} from "@/lib/magazine/types";
import { getMagazineAnalytics } from "@/lib/actions/magazineActions";
import { toast } from "sonner";

interface Props {
  initialData: MagazineAnalyticsSummary;
  backHref?: string;
}

export default function MagazineAnalyticsClient({
  initialData,
  backHref = "/admin/magazine",
}: Props) {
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
      const fresh = await getMagazineAnalytics({
        preset: nextPreset,
        from: customFrom,
        to: customTo,
      });
      setData(fresh);
      setFrom(fresh.dateRange.from);
      setTo(fresh.dateRange.to);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "एनालिटिक्स लोड नहीं हो सके।");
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
      doc.text(`Range: ${data.dateRange.from} to ${data.dateRange.to} (Anonymous & Aggregated)`, 14, y);
      y += 12;

      const rows: Array<[string, string]> = [
        ["Published Editions", String(data.totals.publishedEditions)],
        ["Total Views", String(data.totals.totalViews)],
        ["Estimated Unique Readers", String(data.totals.estimatedUniqueReaders)],
        ["Reading Sessions", String(data.totals.readingSessions)],
        ["Total Reading Duration", formatDurationCompact(data.totals.totalReadingSeconds)],
        ["Avg Reading Duration", formatDurationCompact(data.totals.avgReadingSeconds)],
        ["Reading Engagement Rate", `${data.totals.readingEngagementRate}%`],
        ["Completion Rate", `${data.totals.completionRate}%`],
        ["Total Shares", String(data.totals.totalShares)],
        ["Total Bookmarks", String(data.totals.totalBookmarks)],
      ];

      doc.setFontSize(11);
      for (const [k, v] of rows) {
        doc.text(`${k}: ${v}`, 14, y);
        y += 7;
      }

      y += 6;
      doc.setFontSize(12);
      doc.text("Traffic Sources", 14, y);
      y += 7;
      doc.setFontSize(10);
      for (const s of data.trafficSources) {
        doc.text(`${s.source}: ${s.count} (${s.percent}%)`, 18, y);
        y += 6;
      }

      y += 6;
      doc.setFontSize(12);
      doc.text("Device Categories", 14, y);
      y += 7;
      doc.setFontSize(10);
      for (const d of data.devices) {
        doc.text(`${d.device}: ${d.count} (${d.percent}%)`, 18, y);
        y += 6;
      }

      doc.save(`yuvakshar-magazine-analytics-${data.dateRange.from}-to-${data.dateRange.to}.pdf`);
    } catch {
      toast.error("PDF रिपोर्ट बनाने में त्रुटि हुई।");
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1400px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <Link href={backHref} className="p-2 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-100">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-serif font-bold text-slate-900 dark:text-white">
              पत्रिका एनालिटिक्स
            </h1>
            <p className="text-xs text-slate-500">
              पूर्णतः गुमनाम एवं समेकित (Aggregated) आँकड़े — व्यक्तिगत पाठक ट्रैकिंग नहीं।
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> CSV निर्यात
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#C2410C] text-white text-xs font-semibold hover:bg-[#9A3412] cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" /> PDF निर्यात
          </button>
        </div>
      </div>

      {/* Date Range Filters */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {[
          { id: "today", label: "आज" },
          { id: "7d", label: "7 दिन" },
          { id: "30d", label: "30 दिन" },
          { id: "90d", label: "90 दिन" },
          { id: "all", label: "सभी समय" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => loadRange(item.id as "today" | "7d" | "30d" | "90d" | "all")}
            className={`px-3.5 py-1.5 rounded-full font-semibold cursor-pointer ${
              preset === item.id
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                : "border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            }`}
          >
            {item.label}
          </button>
        ))}
        <div className="flex items-center gap-1.5 ml-auto">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border px-2 py-1 text-xs" />
          <span>—</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg border px-2 py-1 text-xs" />
          <button
            type="button"
            onClick={() => loadRange("custom", from, to)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 font-semibold cursor-pointer"
          >
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />} लागू करें
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "कुल प्रकाशित अंक", value: data.totals.publishedEditions },
          { label: "कुल पत्रिका व्यू", value: data.totals.totalViews },
          { label: "अनुमानित अद्वितीय पाठक*", value: data.totals.estimatedUniqueReaders },
          { label: "पठन सत्र", value: data.totals.readingSessions },
          { label: "कुल पठन समय", value: formatDurationCompact(data.totals.totalReadingSeconds) },
          { label: "औसत पठन समय", value: formatDurationCompact(data.totals.avgReadingSeconds) },
          { label: "पठन सहभागिता", value: `${data.totals.readingEngagementRate}%` },
          { label: "पूर्ण पठन दर", value: `${data.totals.completionRate}%` },
          { label: "कुल शेयर", value: data.totals.totalShares },
          { label: "कुल बुकमार्क", value: data.totals.totalBookmarks },
        ].map((kpi) => (
          <div key={kpi.label} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500">{kpi.label}</p>
            <p className="text-2xl font-bold mt-1">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Sources, Devices & Geography */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
          <h2 className="font-semibold text-sm">ट्रैफ़िक स्रोत</h2>
          {data.trafficSources.length === 0 ? (
            <p className="text-xs text-slate-400">इस अवधि में कोई डेटा नहीं।</p>
          ) : (
            data.trafficSources.map((s) => (
              <div key={s.source} className="flex items-center justify-between text-xs">
                <span className="capitalize">{s.source}</span>
                <span className="font-semibold">{s.count} ({s.percent}%)</span>
              </div>
            ))
          )}
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
          <h2 className="font-semibold text-sm">डिवाइस श्रेणियाँ</h2>
          {data.devices.length === 0 ? (
            <p className="text-xs text-slate-400">इस अवधि में कोई डेटा नहीं।</p>
          ) : (
            data.devices.map((d) => (
              <div key={d.device} className="flex items-center justify-between text-xs">
                <span className="capitalize">{d.device}</span>
                <span className="font-semibold">{d.count} ({d.percent}%)</span>
              </div>
            ))
          )}
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
          <h2 className="font-semibold text-sm">भौगोलिक वितरण (मोटा स्तर)</h2>
          {data.geography.length === 0 ? (
            <p className="text-xs text-slate-400">गोपनीयता हेतु छोटे समूह (&lt;3) छिपाए गए हैं।</p>
          ) : (
            data.geography.map((g) => (
              <div key={`${g.country}-${g.region}`} className="flex items-center justify-between text-xs">
                <span>{g.country} · {g.region}</span>
                <span className="font-semibold">{g.count}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Page-Level Aggregated Analytics */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="font-semibold text-sm">पृष्ठ-स्तरीय समेकित आँकड़े</h2>
        {data.pages.length === 0 ? (
          <p className="text-xs text-slate-400">अभी कोई पृष्ठ-स्तरीय पठन डेटा दर्ज नहीं हुआ है।</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-4">पृष्ठ</th>
                  <th className="py-2 pr-4">व्यू</th>
                  <th className="py-2 pr-4">औसत समय</th>
                  <th className="py-2">पूर्णता</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.pages.map((p) => (
                  <tr key={p.pageNumber}>
                    <td className="py-2 pr-4 font-semibold">पृष्ठ {p.pageNumber}</td>
                    <td className="py-2 pr-4">{p.views}</td>
                    <td className="py-2 pr-4">{formatDurationCompact(p.avgDurationSeconds)}</td>
                    <td className="py-2">{p.completions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-400">
        *अनुमानित अद्वितीय पाठक दैनिक घूर्णन (ephemeral) ब्राउज़र सत्र टोकन पर आधारित हैं। कोई IP पता, GPS, फ़िंगरप्रिंटिंग या खाता ID संग्रहीत नहीं किया जाता।
      </p>
    </div>
  );
}
