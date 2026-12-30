"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, MousePointerClick, Eye, Activity, Percent } from "lucide-react";
import type { AdCampaign } from "@/lib/ads/adEngine";
import type { AdDailyMetricRow } from "@/lib/actions/adManagerActions";
import { computeBillingTotals, paiseToInrFormatted, type AdBillingRecord } from "@/lib/ads/adManagerTypes";
import { WORKSPACE_TRANSITIONS } from "@/lib/motion/workspaceMotion";

type DatePreset = "today" | "yesterday" | "7d" | "30d" | "90d" | "all";

interface Props {
  hi: boolean;
  campaigns: AdCampaign[];
  dailyMetrics: AdDailyMetricRow[];
  billing: AdBillingRecord[];
}

function formatDateIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function getRangeDates(preset: DatePreset): { start: string; end: string; prevStart: string; prevEnd: string } {
  const now = new Date();
  const end = formatDateIso(now);
  if (preset === "all") {
    return { start: "2020-01-01", end, prevStart: "2019-01-01", prevEnd: "2019-12-31" };
  }
  if (preset === "today") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const ys = formatDateIso(y);
    return { start: end, end, prevStart: ys, prevEnd: ys };
  }
  if (preset === "yesterday") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const y2 = new Date(now);
    y2.setDate(y2.getDate() - 2);
    return { start: formatDateIso(y), end: formatDateIso(y), prevStart: formatDateIso(y2), prevEnd: formatDateIso(y2) };
  }
  const days = preset === "7d" ? 7 : preset === "90d" ? 90 : 30;
  const startD = new Date(now);
  startD.setDate(startD.getDate() - (days - 1));
  const prevEndD = new Date(startD);
  prevEndD.setDate(prevEndD.getDate() - 1);
  const prevStartD = new Date(prevEndD);
  prevStartD.setDate(prevStartD.getDate() - (days - 1));
  return {
    start: formatDateIso(startD),
    end,
    prevStart: formatDateIso(prevStartD),
    prevEnd: formatDateIso(prevEndD),
  };
}

export default function AdAnalyticsCharts({ hi, campaigns, dailyMetrics, billing }: Props) {
  const [preset, setPreset] = useState<DatePreset>("30d");
  const [slotFilter, setSlotFilter] = useState<string>("all");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const range = useMemo(() => getRangeDates(preset), [preset]);

  const { currentSeries, prevClicks, totals, slotBars, statusCounts, paymentTotals } = useMemo(() => {
    const filtered = dailyMetrics.filter((r) => slotFilter === "all" || r.slot_id === slotFilter);
    const curRows = filtered.filter((r) => r.metric_date >= range.start && r.metric_date <= range.end);
    const prevRows = filtered.filter((r) => r.metric_date >= range.prevStart && r.metric_date <= range.prevEnd);

    const byDate = new Map<string, { clicks: number; impressions: number; viewable: number }>();
    let curClicks = 0;
    let curImp = 0;
    let curView = 0;

    for (const r of curRows) {
      const e = byDate.get(r.metric_date) || { clicks: 0, impressions: 0, viewable: 0 };
      e.clicks += r.clicks;
      e.impressions += r.impressions;
      e.viewable += r.viewable_impressions;
      byDate.set(r.metric_date, e);
      curClicks += r.clicks;
      curImp += r.impressions;
      curView += r.viewable_impressions;
    }

    const pClicks = prevRows.reduce((s, r) => s + r.clicks, 0);
    const series = Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({
        date,
        clicks: v.clicks,
        impressions: v.impressions,
        viewable: v.viewable,
        ctr: v.impressions > 0 ? (v.clicks / v.impressions) * 100 : 0,
      }));

    // Placement bars
    const bySlot = new Map<string, { clicks: number; impressions: number }>();
    for (const r of curRows) {
      const s = bySlot.get(r.slot_id) || { clicks: 0, impressions: 0 };
      s.clicks += r.clicks;
      s.impressions += r.impressions;
      bySlot.set(r.slot_id, s);
    }
    const slotArr = Array.from(bySlot.entries())
      .map(([slot, v]) => ({ slot, ...v }))
      .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);

    // Status distribution
    const st = new Map<string, number>();
    for (const c of campaigns) {
      st.set(c.status, (st.get(c.status) || 0) + 1);
    }

    // Payment totals (exact paise)
    let billed = 0;
    let received = 0;
    let outstanding = 0;
    for (const b of billing) {
      const t = computeBillingTotals(b);
      if (t.computedStatus !== "void") {
        billed += b.billedAmountPaise;
        received += t.netReceivedPaise;
        outstanding += t.outstandingPaise;
      }
    }

    return {
      currentSeries: series,
      prevClicks: pClicks,
      totals: {
        clicks: curClicks,
        impressions: curImp,
        viewable: curView,
        ctr: curImp > 0 ? (curClicks / curImp) * 100 : 0,
        viewability: curImp > 0 ? (curView / curImp) * 100 : 0,
      },
      slotBars: slotArr,
      statusCounts: Array.from(st.entries()),
      paymentTotals: { billed, received, outstanding },
    };
  }, [dailyMetrics, campaigns, billing, range, slotFilter]);

  const clickDelta =
    prevClicks > 0 ? ((totals.clicks - prevClicks) / prevClicks) * 100 : totals.clicks > 0 ? 100 : 0;

  const maxClicks = Math.max(1, ...currentSeries.map((s) => s.clicks));
  const maxImp = Math.max(1, ...currentSeries.map((s) => s.impressions));
  const maxSlotClicks = Math.max(1, ...slotBars.map((s) => s.clicks || s.impressions));

  const chartW = 640;
  const chartH = 200;
  const padX = 28;
  const padY = 18;

  const buildPath = (vals: number[], maxVal: number) => {
    if (vals.length === 0) return "";
    if (vals.length === 1) {
      const y = chartH - padY - (vals[0] / maxVal) * (chartH - padY * 2);
      return `M ${padX} ${y} L ${chartW - padX} ${y}`;
    }
    return vals
      .map((v, i) => {
        const x = padX + (i / (vals.length - 1)) * (chartW - padX * 2);
        const y = chartH - padY - (v / maxVal) * (chartH - padY * 2);
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  };

  const clicksLine = buildPath(currentSeries.map((s) => s.clicks), maxClicks);
  const impLine = buildPath(currentSeries.map((s) => s.impressions), maxImp);
  const viewLine = buildPath(currentSeries.map((s) => s.viewable), maxImp);

  const areaPath =
    currentSeries.length > 0 && clicksLine
      ? `${clicksLine} L ${chartW - padX} ${chartH - padY} L ${padX} ${chartH - padY} Z`
      : "";

  const paidPct =
    paymentTotals.received + paymentTotals.outstanding > 0
      ? (paymentTotals.received / (paymentTotals.received + paymentTotals.outstanding)) * 100
      : 0;

  return (
    <div className="space-y-5 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["today", hi ? "आज" : "Today"],
              ["yesterday", hi ? "कल" : "Yesterday"],
              ["7d", hi ? "7 दिन" : "7D"],
              ["30d", hi ? "30 दिन" : "30D"],
              ["90d", hi ? "90 दिन" : "90D"],
              ["all", hi ? "सभी" : "All"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPreset(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 ${
                preset === id
                  ? "bg-[#c2410c] text-white border-[#c2410c]"
                  : "bg-white dark:bg-[#1C1E22] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-[#303238] hover:border-[#c2410c]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          value={slotFilter}
          onChange={(e) => setSlotFilter(e.target.value)}
          aria-label={hi ? "स्लॉट फ़िल्टर" : "Filter by slot"}
          className="text-xs rounded-xl border border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] px-3 py-1.5"
        >
          <option value="all">{hi ? "सभी स्लॉट" : "All Slots"}</option>
          {["AD01", "AD02", "AD03", "AD04", "AD05", "AD06", "AD07", "AD08", "AD09", "AD10", "AD11"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* 1. KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: hi ? "कुल क्लिक" : "Total Clicks",
            value: totals.clicks.toLocaleString("en-IN"),
            sub: `${clickDelta >= 0 ? "+" : ""}${clickDelta.toFixed(1)}% vs prev`,
            positive: clickDelta >= 0,
            icon: MousePointerClick,
          },
          {
            label: hi ? "इंप्रेशन" : "Impressions",
            value: totals.impressions.toLocaleString("en-IN"),
            sub: hi ? `दृश्यता: ${totals.viewability.toFixed(1)}%` : `Viewability: ${totals.viewability.toFixed(1)}%`,
            positive: true,
            icon: Eye,
          },
          {
            label: "CTR",
            value: `${totals.ctr.toFixed(2)}%`,
            sub: hi ? "क्लिक-थ्रू दर" : "Click-through rate",
            positive: totals.ctr > 0,
            icon: Percent,
          },
          {
            label: hi ? "प्राप्त राजस्व" : "Collected Revenue",
            value: paymentTotals.billed > 0 ? paiseToInrFormatted(paymentTotals.received) : "N/A",
            sub:
              paymentTotals.outstanding > 0
                ? `${hi ? "बकाया:" : "Due:"} ${paiseToInrFormatted(paymentTotals.outstanding)}`
                : hi ? "कोई बकाया नहीं" : "No dues",
            positive: true,
            icon: Activity,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-4 transition-all duration-300 hover:border-[#c2410c]/40"
            >
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>{kpi.label}</span>
                <Icon className="w-4 h-4 text-[#c2410c]" />
              </div>
              <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-100 mt-1 tabular-nums transition-all duration-300">
                {kpi.value}
              </p>
              <p className={`text-[11px] mt-1 flex items-center gap-1 ${kpi.positive ? "text-emerald-600" : "text-rose-600"}`}>
                {kpi.positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {kpi.sub}
              </p>
            </div>
          );
        })}
      </div>

      {/* 2. CLICK PERFORMANCE — HIGHEST PRIORITY FIRST MAIN CHART */}
      <section className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              {hi ? "क्लिक प्रदर्शन (Click Performance)" : "Click Performance"}
            </h3>
            <p className="text-xs text-zinc-500">
              {hi
                ? "दैनिक वास्तविक क्लिक · पिछली अवधि से तुलना"
                : "Actual daily clicks · Previous equivalent period comparison"}
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
              clickDelta >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
            }`}
          >
            {clickDelta >= 0 ? "▲" : "▼"} {Math.abs(clickDelta).toFixed(1)}%
          </span>
        </div>

        {currentSeries.length === 0 ? (
          <div className="h-44 flex items-center justify-center text-sm text-zinc-400 border border-dashed border-zinc-200 dark:border-[#303238] rounded-xl">
            {hi ? "चयनित अवधि में कोई वास्तविक क्लिक डेटा उपलब्ध नहीं है।" : "No real click data in selected period."}
          </div>
        ) : (
          <div className="relative overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-52 transition-all duration-300 motion-reduce:transition-none"
              role="img"
              aria-label="Click Performance Chart"
            >
              <defs>
                <linearGradient id="amClickArea" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#c2410c" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#c2410c" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0, 0.5, 1].map((t) => {
                const y = chartH - padY - t * (chartH - padY * 2);
                return (
                  <line
                    key={t}
                    x1={padX}
                    x2={chartW - padX}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity="0.08"
                  />
                );
              })}
              {areaPath && (
                <motion.path
                  key={`area-${preset}-${slotFilter}`}
                  d={areaPath}
                  fill="url(#amClickArea)"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={WORKSPACE_TRANSITIONS.panel}
                />
              )}
              <motion.path
                key={`line-${preset}-${slotFilter}`}
                d={clicksLine}
                fill="none"
                stroke="#c2410c"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={WORKSPACE_TRANSITIONS.chartDraw}
              />
              {currentSeries.map((pt, i) => {
                const x =
                  currentSeries.length === 1
                    ? chartW / 2
                    : padX + (i / (currentSeries.length - 1)) * (chartW - padX * 2);
                const y = chartH - padY - (pt.clicks / maxClicks) * (chartH - padY * 2);
                return (
                  <circle
                    key={pt.date}
                    cx={x}
                    cy={y}
                    r={hoveredIdx === i ? 6 : 3.5}
                    fill="#c2410c"
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                );
              })}
            </svg>
            {hoveredIdx !== null && currentSeries[hoveredIdx] && (
              <div className="absolute top-2 right-4 bg-zinc-900 text-white text-[11px] rounded-lg px-3 py-1.5 shadow-lg pointer-events-none transition-opacity duration-150">
                <div className="font-mono">{currentSeries[hoveredIdx].date}</div>
                <div>Clicks: <strong>{currentSeries[hoveredIdx].clicks}</strong> · CTR: {currentSeries[hoveredIdx].ctr.toFixed(2)}%</div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Impressions & Viewable Impressions + Placement Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {hi ? "इंप्रेशन व दृश्य इंप्रेशन" : "Impressions & Viewable Impressions"}
          </h3>
          {currentSeries.length === 0 ? (
            <div className="h-36 flex items-center justify-center text-xs text-zinc-400">N/A</div>
          ) : (
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-44">
              <motion.path
                key={`imp-${preset}-${slotFilter}`}
                d={impLine}
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.2"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={WORKSPACE_TRANSITIONS.chartDraw}
              />
              <motion.path
                key={`view-${preset}-${slotFilter}`}
                d={viewLine}
                fill="none"
                stroke="#16a34a"
                strokeWidth="2"
                strokeDasharray="4 3"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={WORKSPACE_TRANSITIONS.chartDraw}
              />
            </svg>
          )}
          <div className="flex gap-4 text-[11px] text-zinc-500">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-0.5 bg-blue-600 inline-block" />{hi ? "इंप्रेशन" : "Impressions"}</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-0.5 bg-emerald-600 inline-block" />{hi ? "दृश्य" : "Viewable"}</span>
          </div>
        </section>

        <section className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {hi ? "स्लॉट-वार प्रदर्शन (Placement Performance)" : "Placement Performance"}
          </h3>
          {slotBars.length === 0 ? (
            <div className="h-36 flex items-center justify-center text-xs text-zinc-400">N/A</div>
          ) : (
            <div className="space-y-2.5 pt-1">
              {slotBars.map((row) => {
                const metric = row.clicks > 0 ? row.clicks : row.impressions;
                const pct = Math.max(4, Math.round((metric / maxSlotClicks) * 100));
                return (
                  <div key={row.slot} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-mono font-semibold">{row.slot}</span>
                      <span className="text-zinc-500 tabular-nums">
                        {row.clicks} clicks · {row.impressions} imp
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                      <motion.div
                        className="h-full rounded-full bg-[#c2410c]"
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={WORKSPACE_TRANSITIONS.barGrow}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 4. Campaign Status & Payment Collection Donuts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {hi ? "अभियान स्थिति वितरण" : "Campaign Status Distribution"}
          </h3>
          {statusCounts.length === 0 ? (
            <p className="text-xs text-zinc-400">N/A</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {statusCounts.map(([st, cnt]) => (
                <div key={st} className="px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-[#1C1E22] border border-zinc-200 dark:border-[#303238] text-xs">
                  <span className="uppercase font-semibold">{st}</span>:{" "}
                  <strong className="tabular-nums">{cnt}</strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-[#101114] border border-zinc-200 dark:border-[#303238] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {hi ? "प्राप्त बनाम बकाया भुगतान" : "Collected vs Outstanding Payments"}
          </h3>
          <div className="flex items-center gap-4">
            <div
              className="w-16 h-16 rounded-full shrink-0 transition-all duration-300"
              style={{
                background:
                  paymentTotals.billed > 0
                    ? `conic-gradient(#16a34a 0% ${paidPct}%, #f59e0b ${paidPct}% 100%)`
                    : "#e4e4e7",
              }}
            />
            <div className="text-xs space-y-1">
              <div>{hi ? "प्राप्त:" : "Collected:"} <strong>{paiseToInrFormatted(paymentTotals.received)}</strong></div>
              <div>{hi ? "बकाया:" : "Outstanding:"} <strong>{paiseToInrFormatted(paymentTotals.outstanding)}</strong></div>
              <div className="text-zinc-500">{hi ? "कुल बिल:" : "Total Billed:"} {paiseToInrFormatted(paymentTotals.billed)}</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
