"use client";

import React, { useState } from "react";
import {
  Bell,
  CheckCircle2,
  Loader2,
  Play,
  Send,
  Settings2,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import {
  cancelNotificationCampaign,
  createNotificationCampaign,
  getNotificationAdminOverview,
  runNotificationQueueNow,
  updateNotificationRule,
  type NotificationAdminOverview,
} from "@/lib/actions/notificationCampaignActions";
import { toast } from "sonner";

export default function AdminNotificationManager({
  initialOverview,
}: {
  initialOverview: NotificationAdminOverview;
}) {
  const [overview, setOverview] = useState(initialOverview);
  const [tab, setTab] = useState<"overview" | "create" | "history" | "rules">("overview");
  const [busy, setBusy] = useState(false);

  // Create form state
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("announcements");
  const [actionUrl, setActionUrl] = useState("/");
  const [imageUrl, setImageUrl] = useState("");
  const [targetAudience, setTargetAudience] = useState<
    "all_eligible" | "registered" | "anonymous" | "category" | "editorial" | "specific_users"
  >("all_eligible");
  const [inApp, setInApp] = useState(true);
  const [push, setPush] = useState(true);
  const [priority, setPriority] = useState<"low" | "normal" | "high" | "urgent">("normal");
  const [scheduledAt, setScheduledAt] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const refresh = async () => {
    const fresh = await getNotificationAdminOverview();
    setOverview(fresh);
  };

  const handleSubmitCampaign = async (sendImmediately: boolean) => {
    setBusy(true);
    try {
      const res = await createNotificationCampaign({
        title,
        body,
        category,
        actionUrl,
        imageUrl: imageUrl || undefined,
        targetAudience,
        channels: { in_app: inApp, push },
        priority,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        sendImmediately,
      });
      toast.success(res.message || "सहेजा गया।");
      setTitle("");
      setBody("");
      setImageUrl("");
      setScheduledAt("");
      setConfirmOpen(false);
      await refresh();
      setTab("history");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "सूचना भेजने में त्रुटि।");
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (id: string) => {
    setBusy(true);
    try {
      await cancelNotificationCampaign(id);
      toast.success("अभियान रद्द कर दिया गया।");
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "रद्द नहीं हो सका।");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleRule = async (
    rule: NotificationAdminOverview["rules"][number],
    patch: Partial<NotificationAdminOverview["rules"][number]>
  ) => {
    const next = { ...rule, ...patch };
    try {
      await updateNotificationRule({
        ruleKey: next.rule_key,
        enabled: next.enabled,
        pushEnabled: next.push_enabled,
        inAppEnabled: next.in_app_enabled,
        minIntervalMinutes: next.min_interval_minutes,
      });
      setOverview((prev) => ({
        ...prev,
        rules: prev.rules.map((r) => (r.rule_key === rule.rule_key ? next : r)),
      }));
      toast.success("नियम अद्यतन किया गया।");
    } catch {
      toast.error("नियम सहेजा नहीं जा सका।");
    }
  };

  const handleRunQueue = async () => {
    setBusy(true);
    try {
      const res = await runNotificationQueueNow();
      toast.success(
        `कतार संसाधित: ${res.jobsProcessed} कार्य, पुश स्वीकृत: ${res.pushAccepted}, इन-ऐप: ${res.inAppSent}`
      );
      await refresh();
    } catch {
      toast.error("कतार चलाने में त्रुटि।");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {!overview.pushConfigured && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-300">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Web Push VAPID कुंजियाँ अभी सेट नहीं हैं।</strong>{" "}
            इन-ऐप सूचनाएँ सक्रिय हैं; बाहरी मोबाइल/ब्राउज़र पुश वितरण के लिए Vercel में{" "}
            <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code>, <code>VAPID_PRIVATE_KEY</code> और{" "}
            <code>VAPID_SUBJECT</code> जोड़ें।
          </div>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex gap-1.5 text-xs font-semibold">
          {[
            { id: "overview", label: "अवलोकन" },
            { id: "create", label: "नई सूचना" },
            { id: "history", label: "इतिहास" },
            { id: "rules", label: "स्वचालित नियम" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3.5 py-1.5 rounded-full cursor-pointer ${
                tab === t.id
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleRunQueue}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          कतार चलाएँ
        </button>
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { label: "सक्रिय पुश सब्सक्रिप्शन", value: overview.stats.activeSubscriptions },
            { label: "पंजीकृत सब्सक्राइबर", value: overview.stats.registeredSubscribers },
            { label: "अनाम सब्सक्राइबर", value: overview.stats.anonymousSubscribers },
            { label: "कतारबद्ध कार्य", value: overview.stats.queuedJobs },
            { label: "कुल अभियान", value: overview.stats.campaignsCreated },
            { label: "पुश सेवा द्वारा स्वीकृत*", value: overview.stats.acceptedCount },
            { label: "विफल प्रयास", value: overview.stats.failedCount },
            { label: "समाप्त सब्सक्रिप्शन", value: overview.stats.expiredCount },
            { label: "दर्ज क्लिक", value: overview.stats.clickCount },
          ].map((item) => (
            <div
              key={item.label}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              <p className="text-[11px] text-slate-500">{item.label}</p>
              <p className="text-2xl font-bold mt-1">{item.value}</p>
            </div>
          ))}
          <p className="col-span-full text-[11px] text-slate-400">
            *पुश सेवा द्वारा स्वीकृति (Accepted) को अंतिम डिवाइस पर निश्चित डिस्प्ले की गारंटी नहीं माना जाता।
          </p>
        </div>
      )}

      {tab === "create" && (
        <div className="max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 text-sm">
          <h3 className="font-serif font-bold text-lg flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#EA580C]" /> नई सूचना बनाएँ
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold block mb-1">शीर्षक *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value.slice(0, 100))}
                placeholder="युवाक्षर | महत्वपूर्ण सूचना"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">श्रेणी</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              >
                <option value="announcements">महत्वपूर्ण घोषणाएँ</option>
                <option value="news">सामान्य समाचार</option>
                <option value="breaking_news">ब्रेकिंग न्यूज़</option>
                <option value="articles">नए लेख</option>
                <option value="magazine">नई पत्रिका</option>
                <option value="editorial">संपादकीय</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">संक्षिप्त विवरण *</label>
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value.slice(0, 220))}
              placeholder="सूचना का संक्षिप्त और स्पष्ट संदेश..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold block mb-1">गंतव्य URL</label>
              <input
                type="text"
                value={actionUrl}
                onChange={(e) => setActionUrl(e.target.value)}
                placeholder="/magazine"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">लक्षित दर्शक</label>
              <select
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value as typeof targetAudience)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              >
                <option value="all_eligible">सभी पात्र सब्सक्राइबर</option>
                <option value="registered">पंजीकृत उपयोगकर्ता</option>
                <option value="anonymous">अनाम सब्सक्राइबर (Push)</option>
                <option value="editorial">संपादकीय टीम</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold block mb-1">प्राथमिकता</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as typeof priority)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              >
                <option value="normal">सामान्य</option>
                <option value="high">उच्च</option>
                <option value="urgent">अत्यावश्यक (Breaking)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">निर्धारित तिथि (वैकल्पिक)</label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={inApp} onChange={(e) => setInApp(e.target.checked)} className="accent-[#EA580C]" />
              इन-ऐप सूचना
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} className="accent-[#EA580C]" />
              Web Push
            </label>
          </div>

          {/* Live Preview */}
          {(title || body) && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">पूर्वावलोकन</p>
              <p className="font-bold text-slate-900 dark:text-white">{title || "युवाक्षर"}</p>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5">{body}</p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={busy || !title.trim() || !body.trim()}
              onClick={() => handleSubmitCampaign(false)}
              className="px-4 py-2 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              {scheduledAt ? "निर्धारित करें" : "ड्राफ्ट सहेजें"}
            </button>
            <button
              type="button"
              disabled={busy || !title.trim() || !body.trim()}
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> अभी भेजें
            </button>
          </div>
        </div>
      )}

      {tab === "history" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {overview.campaigns.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">अभी कोई सूचना अभियान नहीं है।</div>
          ) : (
            overview.campaigns.map((c) => (
              <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">{c.title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                      {c.status}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{c.body}</p>
                  <p className="text-slate-400">
                    स्वीकृत: {c.accepted_count} · विफल: {c.failed_count} · समाप्त: {c.expired_count} · क्लिक: {c.click_count}
                  </p>
                </div>
                {(c.status === "scheduled" || c.status === "draft") && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCancel(c.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                  >
                    <XCircle className="w-3.5 h-3.5" /> रद्द करें
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "rules" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {overview.rules.map((r) => (
            <div key={r.rule_key} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-slate-400" />
                <div>
                  <p className="font-bold text-sm text-slate-900 dark:text-white">{r.label_hi}</p>
                  <p className="text-slate-400">न्यूनतम अंतराल: {r.min_interval_minutes} मिनट</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={(e) => handleToggleRule(r, { enabled: e.target.checked })}
                    className="accent-[#EA580C]"
                  />
                  सक्रिय
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={r.in_app_enabled}
                    onChange={(e) => handleToggleRule(r, { in_app_enabled: e.target.checked })}
                    className="accent-[#EA580C]"
                  />
                  इन-ऐप
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={r.push_enabled}
                    onChange={(e) => handleToggleRule(r, { push_enabled: e.target.checked })}
                    className="accent-[#EA580C]"
                  />
                  Web Push
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Broadcast Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-serif font-bold text-base flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#EA580C]" /> प्रसारण पुष्टि
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              क्या आप वाकई <strong>{targetAudience}</strong> दर्शकों को यह सूचना भेजना चाहते हैं?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmOpen(false)} className="px-3 py-1.5 rounded-full border text-xs cursor-pointer">रद्द</button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSubmitCampaign(true)}
                className="px-4 py-1.5 rounded-full bg-[#EA580C] text-white text-xs font-semibold cursor-pointer"
              >
                {busy ? "भेज रहे हैं..." : "पुष्टि व भेजें"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
