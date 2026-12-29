import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { hasAnyRole } from "@/lib/rbacService";
import { getPerformanceCentreSnapshot } from "@/lib/actions/performanceActions";
import { MEDIA_PROFILES } from "@/lib/media/mediaOptimizer";
import { formatFileSize } from "@/lib/ads/creativeOptimizer";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Database,
  HardDrive,
  History,
  Image as ImageIcon,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "प्रदर्शन केंद्र | युवाक्षर",
  description: "Real storage usage, Sharp optimization savings, Lighthouse report history, and Core Web Vitals tracking.",
};

function sourceLabel(source: "fresh_lab" | "historical_psi" | "imported_lh"): string {
  if (source === "fresh_lab") return "ताज़ा लैब (Lighthouse CLI)";
  if (source === "historical_psi") return "ऐतिहासिक लैब (PSI)";
  return "आयातित रिपोर्ट";
}

export default async function PerformanceCentrePage() {
  const allowed = await hasAnyRole(["founder", "admin"]);
  if (!allowed) redirect("/unauthorized");

  const snap = await getPerformanceCentreSnapshot();
  const latestReport = snap.lighthouseHistory[0];
  const capturedDate = new Date(snap.capturedAt).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const kpis = [
    { label: "प्रकाशित लेख", value: String(snap.inventory.publishedArticles) },
    { label: "संपादकीय चयन", value: `${snap.inventory.editorialPicks} / 8` },
    { label: "प्रकाशित प्रकाशन", value: String(snap.inventory.publishedMagazines) },
    { label: "कुल मीडिया संग्रह", value: formatFileSize(snap.storageTotals.totalBytes) },
    { label: "200 KB से बड़ी फ़ाइलें", value: `${snap.storageTotals.totalOver200Kb} / ${snap.storageTotals.totalObjects}` },
    { label: "Sharp बचत (नए अपलोड)", value: snap.optimizationStats.optimizedAssetCount > 0 ? `${snap.optimizationStats.averageSavingsPercent}%` : "सक्रिय" },
  ];

  return (
    <div className="space-y-6">
      <header className="border-b border-[var(--admin-border)] pb-4 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-[var(--admin-text)] flex items-center gap-2">
            <Activity className="h-5 w-5 text-[var(--admin-accent)]" aria-hidden="true" />
            <span>प्रदर्शन एवं मीडिया केंद्र</span>
          </h1>
          <p className="mt-1 text-xs text-[var(--admin-text-muted)]">
            लाइव स्टोरेज ऑडिट, Sharp इमेज ऑप्टिमाइज़ेशन आँकड़े और समय-अंकित Lighthouse इतिहास।
          </p>
        </div>
        <span className="text-[11px] font-medium text-[var(--admin-text-muted)] tabular-nums">
          अद्यतन: {capturedDate} IST
        </span>
      </header>

      {/* Honest data notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3 text-xs text-[var(--admin-text-muted)]">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[var(--admin-accent)]" aria-hidden="true" />
        <span>
          <strong>डेटा स्रोत सूचना:</strong> स्टोरेज, मीडिया ऑप्टिमाइज़ेशन और सामग्री आँकड़े लाइव Supabase से हैं।
          Core Web Vitals स्कोर समय-अंकित प्रयोगशाला (Lighthouse / PSI) रिपोर्ट से हैं — वास्तविक-उपयोगकर्ता (CrUX) फ़ील्ड डेटा अभी कनेक्ट नहीं है।
        </span>
      </div>

      {/* Regression alert if detected */}
      {snap.regressionWarning && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{snap.regressionWarning}</span>
        </div>
      )}

      {/* Compact KPI Row */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3.5"
          >
            <p className="text-[11px] text-[var(--admin-text-muted)]">{k.label}</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[var(--admin-text)]">{k.value}</p>
          </div>
        ))}
      </section>

      {/* Latest Measured Lighthouse vs Engineering Targets */}
      {latestReport && (
        <section className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-x-auto">
          <div className="px-4 py-3 border-b border-[var(--admin-border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <h2 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
              <Database className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
              <span>Core Web Vitals — नवीनतम मापन बनाम लक्ष्य</span>
            </h2>
            <span className="text-[11px] text-[var(--admin-text-muted)]">
              {sourceLabel(latestReport.source)} • {new Date(latestReport.capturedAt).toLocaleDateString("en-IN")}
            </span>
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-b border-[var(--admin-border)]">
              <tr>
                <th className="p-3">मेट्रिक</th>
                <th className="p-3 text-right">डेस्कटॉप</th>
                <th className="p-3 text-right">मोबाइल</th>
                <th className="p-3 text-right">इंजीनियरिंग लक्ष्य</th>
                <th className="p-3 text-right">फ़ील्ड डेटा (CrUX)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-border)]">
              <tr>
                <td className="p-3 font-medium">Performance स्कोर</td>
                <td className="p-3 text-right tabular-nums font-semibold">{latestReport.desktop.performance}</td>
                <td className="p-3 text-right tabular-nums font-semibold">{latestReport.mobile.performance}</td>
                <td className="p-3 text-right tabular-nums">95+ / 90+</td>
                <td className="p-3 text-right text-[var(--admin-text-muted)]">उपलब्ध नहीं</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">Accessibility स्कोर</td>
                <td className="p-3 text-right tabular-nums">{latestReport.desktop.accessibility}</td>
                <td className="p-3 text-right tabular-nums">{latestReport.mobile.accessibility}</td>
                <td className="p-3 text-right tabular-nums">100</td>
                <td className="p-3 text-right text-[var(--admin-text-muted)]">उपलब्ध नहीं</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">SEO / Best Practices</td>
                <td className="p-3 text-right tabular-nums">{latestReport.desktop.seo} / {latestReport.desktop.bestPractices}</td>
                <td className="p-3 text-right tabular-nums">{latestReport.mobile.seo} / {latestReport.mobile.bestPractices}</td>
                <td className="p-3 text-right tabular-nums">100 / 100</td>
                <td className="p-3 text-right text-[var(--admin-text-muted)]">उपलब्ध नहीं</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">LCP</td>
                <td className="p-3 text-right tabular-nums">{latestReport.desktop.lcpSec}s</td>
                <td className="p-3 text-right tabular-nums">{latestReport.mobile.lcpSec}s</td>
                <td className="p-3 text-right tabular-nums">≤2.5s</td>
                <td className="p-3 text-right text-[var(--admin-text-muted)]">उपलब्ध नहीं</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">TBT / CLS / TTFB</td>
                <td className="p-3 text-right tabular-nums">
                  {latestReport.desktop.tbtMs ?? "—"}ms / {latestReport.desktop.cls ?? "—"} / {latestReport.desktop.ttfbMs ?? "—"}ms
                </td>
                <td className="p-3 text-right tabular-nums">
                  {latestReport.mobile.tbtMs ?? "—"}ms / {latestReport.mobile.cls ?? "—"} / {latestReport.mobile.ttfbMs ?? "—"}ms
                </td>
                <td className="p-3 text-right tabular-nums">≤200ms / ≤0.1 / ≤800ms</td>
                <td className="p-3 text-right text-[var(--admin-text-muted)]">उपलब्ध नहीं</td>
              </tr>
              <tr>
                <td className="p-3 font-medium">कुल नेटवर्क पेलोड</td>
                <td className="p-3 text-right tabular-nums">{latestReport.desktop.payloadMiB} MiB</td>
                <td className="p-3 text-right tabular-nums">{latestReport.mobile.payloadMiB} MiB</td>
                <td className="p-3 text-right tabular-nums">≤1.5 MiB</td>
                <td className="p-3 text-right text-[var(--admin-text-muted)]">उपलब्ध नहीं</td>
              </tr>
              {(latestReport.desktop.imageSavingsMiB || latestReport.mobile.imageSavingsMiB) && (
                <tr>
                  <td className="p-3 font-medium">अनुमानित इमेज बचत</td>
                  <td className="p-3 text-right tabular-nums text-amber-700 dark:text-amber-400">
                    {latestReport.desktop.imageSavingsMiB ?? "—"} MiB
                  </td>
                  <td className="p-3 text-right tabular-nums text-amber-700 dark:text-amber-400">
                    {latestReport.mobile.imageSavingsMiB ?? "—"} MiB
                  </td>
                  <td className="p-3 text-right tabular-nums">~0 MiB</td>
                  <td className="p-3 text-right text-[var(--admin-text-muted)]">—</td>
                </tr>
              )}
            </tbody>
          </table>
          {latestReport.accessibilityFindings.length > 0 && (
            <div className="px-4 py-3 border-t border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-xs space-y-1">
              <p className="font-semibold text-[var(--admin-text)]">एक्सेसिबिलिटी निष्कर्ष (Lighthouse)</p>
              <ul className="list-disc pl-4 text-[var(--admin-text-muted)] space-y-0.5">
                {latestReport.accessibilityFindings.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Sharp Server-Side Optimization Stats */}
      <section className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[var(--admin-border)]">
          <h2 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
            <span>Sharp सर्वर-साइड इमेज ऑप्टिमाइज़ेशन पाइपलाइन</span>
          </h2>
          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            WebP • रिस्पॉन्सिव वेरिएंट्स • EXIF क्लीनअप • 1-वर्ष कैश
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 text-xs">
          <div>
            <p className="text-[var(--admin-text-muted)]">ऑप्टिमाइज़ की गई फ़ाइलें</p>
            <p className="mt-1 text-base font-bold tabular-nums">{snap.optimizationStats.optimizedAssetCount}</p>
          </div>
          <div>
            <p className="text-[var(--admin-text-muted)]">मूल आकार (Before)</p>
            <p className="mt-1 text-base font-bold tabular-nums">{formatFileSize(snap.optimizationStats.totalOriginalBytes)}</p>
          </div>
          <div>
            <p className="text-[var(--admin-text-muted)]">ऑप्टिमाइज़ आकार (After)</p>
            <p className="mt-1 text-base font-bold tabular-nums">{formatFileSize(snap.optimizationStats.totalOptimizedBytes)}</p>
          </div>
          <div>
            <p className="text-[var(--admin-text-muted)]">कुल बचत</p>
            <p className="mt-1 text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatFileSize(snap.optimizationStats.totalSavedBytes)} ({snap.optimizationStats.averageSavingsPercent}%)
            </p>
          </div>
        </div>
      </section>

      {/* Legacy Ad Dimension Mismatch Advisory */}
      <section className="rounded-xl border border-amber-500/30 bg-[var(--admin-surface)] overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--admin-border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>विरासत विज्ञापन आयाम असंगति सलाह (Read-Only Advisory)</span>
          </h2>
          <Link
            href="/admin/cms/ads"
            className="text-xs font-semibold text-[var(--admin-accent)] hover:underline"
          >
            विज्ञापन केंद्र खोलें →
          </Link>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-b border-[var(--admin-border)]">
            <tr>
              <th className="p-3">स्लॉट</th>
              <th className="p-3">आवश्यक आयाम</th>
              <th className="p-3">वर्तमान में सक्रिय फ़ाइल</th>
              <th className="p-3">सुरक्षित कार्रवाई</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--admin-border)]">
            {snap.legacyAdMismatches.map((ad) => (
              <tr key={ad.slotId}>
                <td className="p-3 font-mono font-bold text-[var(--admin-text)]">{ad.slotId}</td>
                <td className="p-3">{ad.requiredSpec}</td>
                <td className="p-3 text-amber-700 dark:text-amber-400">{ad.currentServed}</td>
                <td className="p-3 text-[var(--admin-text-muted)]">{ad.recommendation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Timestamped Lighthouse History */}
      <section className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--admin-border)] flex items-center gap-2">
          <History className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[var(--admin-text)]">
            Lighthouse रिपोर्ट इतिहास
          </h2>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-b border-[var(--admin-border)]">
            <tr>
              <th className="p-3">लेबल</th>
              <th className="p-3">स्रोत</th>
              <th className="p-3">तिथि</th>
              <th className="p-3 text-right">Desktop Perf / LCP</th>
              <th className="p-3 text-right">Mobile Perf / LCP</th>
              <th className="p-3 text-right">Acc</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--admin-border)]">
            {snap.lighthouseHistory.map((r) => (
              <tr key={r.id}>
                <td className="p-3 font-medium text-[var(--admin-text)]">{r.label}</td>
                <td className="p-3 text-[var(--admin-text-muted)]">{sourceLabel(r.source)}</td>
                <td className="p-3 tabular-nums text-[var(--admin-text-muted)]">
                  {new Date(r.capturedAt).toLocaleDateString("en-IN")}
                </td>
                <td className="p-3 text-right tabular-nums">{r.desktop.performance} / {r.desktop.lcpSec}s</td>
                <td className="p-3 text-right tabular-nums">{r.mobile.performance} / {r.mobile.lcpSec}s</td>
                <td className="p-3 text-right tabular-nums">{r.mobile.accessibility}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Live Storage Buckets */}
      <section className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--admin-border)] flex items-center gap-2">
          <HardDrive className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[var(--admin-text)]">
            लाइव Supabase स्टोरेज ऑडिट (शीर्ष स्तर / अधिकतम 100 फ़ाइल प्रति बकेट)
          </h2>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-b border-[var(--admin-border)]">
            <tr>
              <th className="p-3">बकेट</th>
              <th className="p-3 text-right">फ़ाइलें</th>
              <th className="p-3 text-right">कुल आकार</th>
              <th className="p-3 text-right">सबसे बड़ी फ़ाइल</th>
              <th className="p-3 text-right">&gt; 200 KB</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--admin-border)]">
            {snap.storageBuckets.map((b) => (
              <tr key={b.bucketId}>
                <td className="p-3 font-mono font-semibold text-[var(--admin-text)]">{b.bucketId}</td>
                <td className="p-3 text-right tabular-nums">{b.objectCount}</td>
                <td className="p-3 text-right tabular-nums">{formatFileSize(b.totalBytes)}</td>
                <td className="p-3 text-right tabular-nums">{formatFileSize(b.maxBytes)}</td>
                <td className="p-3 text-right tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                  {b.over200Kb}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Universal Media Optimization Budgets */}
      <section className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--admin-border)] flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[var(--admin-text)]">
            यूनिवर्सल मीडिया ऑप्टिमाइज़ेशन बजट और रिस्पॉन्सिव प्रोफ़ाइल
          </h2>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-b border-[var(--admin-border)]">
            <tr>
              <th className="p-3">प्रोफ़ाइल</th>
              <th className="p-3">प्रस्तावित चौड़ाइयाँ (px)</th>
              <th className="p-3 text-right">लक्ष्य आकार सीमा</th>
              <th className="p-3 text-right">प्रारूप</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--admin-border)]">
            {Object.values(MEDIA_PROFILES).map((p) => (
              <tr key={p.id}>
                <td className="p-3 font-medium">{p.labelHi}</td>
                <td className="p-3 font-mono text-[var(--admin-text-muted)]">{p.widths.join(", ")}</td>
                <td className="p-3 text-right tabular-nums">
                  {formatFileSize(p.targetMinBytes)} – {formatFileSize(p.targetMaxBytes)}
                </td>
                <td className="p-3 text-right uppercase font-mono">{p.preferredFormat}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
