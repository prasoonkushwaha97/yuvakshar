import React from "react";
import { redirect } from "next/navigation";
import { hasAnyRole } from "@/lib/rbacService";
import { getPerformanceCentreSnapshot } from "@/lib/actions/performanceActions";
import { MEDIA_PROFILES } from "@/lib/media/mediaOptimizer";
import { formatFileSize } from "@/lib/ads/creativeOptimizer";
import { Activity, AlertCircle, Database, HardDrive, Image as ImageIcon } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "प्रदर्शन केंद्र | युवाक्षर",
  description: "Real storage usage, media optimization budgets, and Core Web Vitals baseline tracking.",
};

export default async function PerformanceCentrePage() {
  const allowed = await hasAnyRole(["founder", "admin"]);
  if (!allowed) redirect("/unauthorized");

  const snap = await getPerformanceCentreSnapshot();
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
    { label: "सक्रिय विज्ञापन अभियान", value: String(snap.inventory.activeAds) },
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
            लाइव स्टोरेज ऑडिट, मीडिया बजट और ऐतिहासिक PageSpeed आधार-रेखा (कोई काल्पनिक आँकड़े नहीं)।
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
          <strong>डेटा स्रोत सूचना:</strong> नीचे दिखाए गए स्टोरेज और सामग्री आँकड़े लाइव Supabase से हैं।
          Core Web Vitals स्कोर ऐतिहासिक Google PageSpeed Insights प्रयोगशाला रिपोर्ट से हैं — वास्तविक-उपयोगकर्ता (CrUX) फ़ील्ड डेटा अभी कनेक्ट नहीं है।
        </span>
      </div>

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

      {/* Historical PSI Baseline vs Targets */}
      <section className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--admin-border)] flex items-center gap-2">
          <Database className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[var(--admin-text)]">
            Core Web Vitals — ऐतिहासिक बेसलाइन बनाम लक्ष्य
          </h2>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-b border-[var(--admin-border)]">
            <tr>
              <th className="p-3">मेट्रिक</th>
              <th className="p-3 text-right">डेस्कटॉप (ऐतिहासिक)</th>
              <th className="p-3 text-right">मोबाइल (ऐतिहासिक)</th>
              <th className="p-3 text-right">इंजीनियरिंग लक्ष्य</th>
              <th className="p-3 text-right">फ़ील्ड डेटा</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--admin-border)]">
            <tr>
              <td className="p-3 font-medium">Performance स्कोर</td>
              <td className="p-3 text-right tabular-nums">{snap.baseline.desktop.performance}</td>
              <td className="p-3 text-right tabular-nums">{snap.baseline.mobile.performance}</td>
              <td className="p-3 text-right tabular-nums">98+ / 95+</td>
              <td className="p-3 text-right text-[var(--admin-text-muted)]">उपलब्ध नहीं</td>
            </tr>
            <tr>
              <td className="p-3 font-medium">Accessibility स्कोर</td>
              <td className="p-3 text-right tabular-nums">{snap.baseline.desktop.accessibility}</td>
              <td className="p-3 text-right tabular-nums">{snap.baseline.mobile.accessibility}</td>
              <td className="p-3 text-right tabular-nums">100</td>
              <td className="p-3 text-right text-[var(--admin-text-muted)]">उपलब्ध नहीं</td>
            </tr>
            <tr>
              <td className="p-3 font-medium">SEO / Best Practices</td>
              <td className="p-3 text-right tabular-nums">{snap.baseline.desktop.seo} / {snap.baseline.desktop.bestPractices}</td>
              <td className="p-3 text-right tabular-nums">{snap.baseline.mobile.seo} / {snap.baseline.mobile.bestPractices}</td>
              <td className="p-3 text-right tabular-nums">100 / 100</td>
              <td className="p-3 text-right text-[var(--admin-text-muted)]">उपलब्ध नहीं</td>
            </tr>
            <tr>
              <td className="p-3 font-medium">LCP</td>
              <td className="p-3 text-right tabular-nums">{snap.baseline.desktop.lcpSec}s</td>
              <td className="p-3 text-right tabular-nums">{snap.baseline.mobile.lcpSec}s</td>
              <td className="p-3 text-right tabular-nums">&lt;1.5s / ≤2.5s</td>
              <td className="p-3 text-right text-[var(--admin-text-muted)]">उपलब्ध नहीं</td>
            </tr>
            <tr>
              <td className="p-3 font-medium">नेटवर्क पेलोड</td>
              <td className="p-3 text-right tabular-nums">{snap.baseline.desktop.payloadMiB} MiB</td>
              <td className="p-3 text-right tabular-nums">{snap.baseline.mobile.payloadMiB} MiB</td>
              <td className="p-3 text-right tabular-nums">≤1.5 MiB</td>
              <td className="p-3 text-right text-[var(--admin-text-muted)]">उपलब्ध नहीं</td>
            </tr>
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
