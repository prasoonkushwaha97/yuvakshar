"use client";

import React, { useEffect, useState } from "react";
import {
  getMyNotificationPreferences,
  updateMyNotificationPreferences,
} from "@/lib/actions/userNotificationActions";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationPreferenceSettings,
} from "@/lib/notifications/registry";
import {
  detectPushCapability,
  getActiveBrowserSubscription,
  subscribeBrowserToPush,
  trackNotificationEvent,
  unsubscribeBrowserFromPush,
  type PushCapability,
} from "@/lib/notifications/clientPush";
import {
  Bell,
  BellOff,
  Newspaper,
  BookOpen,
  MessageSquare,
  Bookmark,
  Repeat2,
  AtSign,
  Megaphone,
  FileEdit,
  ShieldCheck,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";

function ToggleRow({
  label,
  description,
  icon: Icon,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  icon: React.ElementType;
  checked: boolean;
  disabled?: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between py-4 border-b border-slate-100 dark:border-slate-800 last:border-0 gap-4">
      <div className="flex gap-3">
        <div className="mt-0.5 p-2 bg-slate-50 dark:bg-slate-800 rounded-lg text-slate-600 dark:text-slate-300 shrink-0">
          <Icon className="w-4 h-4" />
        </div>
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">{label}</h3>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{description}</p>
        </div>
      </div>
      <label className={`relative inline-flex items-center shrink-0 mt-1 ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
        <input
          type="checkbox"
          className="sr-only peer"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="w-11 h-6 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-focus:ring-4 peer-focus:ring-orange-500/20 peer-checked:bg-[#f97316] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
      </label>
    </div>
  );
}

export default function NotificationsSettingsPage() {
  const [prefs, setPrefs] = useState<NotificationPreferenceSettings>(DEFAULT_NOTIFICATION_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Web Push device state
  const [pushCap, setPushCap] = useState<PushCapability | null>(null);
  const [pushActive, setPushActive] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMsg, setPushMsg] = useState<string | null>(null);
  const [quietStart, setQuietStart] = useState("22:30");
  const [quietEnd, setQuietEnd] = useState("07:00");
  const [frequency, setFrequency] = useState<"immediate" | "digest">("immediate");

  useEffect(() => {
    getMyNotificationPreferences()
      .then((data) => setPrefs(data))
      .catch(() => {})
      .finally(() => setLoading(false));

    const cap = detectPushCapability();
    setPushCap(cap);
    getActiveBrowserSubscription().then((sub) => setPushActive(Boolean(sub)));

    try {
      const savedLocal = JSON.parse(window.localStorage.getItem("yuvakshar_notif_local_opts") || "{}");
      if (savedLocal.quietStart) setQuietStart(savedLocal.quietStart);
      if (savedLocal.quietEnd) setQuietEnd(savedLocal.quietEnd);
      if (savedLocal.frequency === "digest" || savedLocal.frequency === "immediate") {
        setFrequency(savedLocal.frequency);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleTogglePush = async () => {
    setPushBusy(true);
    setPushMsg(null);
    if (pushActive) {
      await unsubscribeBrowserFromPush();
      setPushActive(false);
      setPushMsg("इस डिवाइस पर पुश सूचनाएँ बंद कर दी गई हैं।");
    } else {
      const res = await subscribeBrowserToPush({
        categories: {
          news: prefs.newsUpdates,
          breaking_news: true,
          articles: prefs.newsUpdates,
          magazine: prefs.magazineUpdates,
          chaupal: prefs.chaupalActivity,
          announcements: prefs.announcements,
        },
      });
      if (res.ok) {
        setPushActive(true);
        setPushMsg("इस डिवाइस पर पुश सूचनाएँ सफलतापूर्वक चालू हो गईं।");
      } else {
        setPushMsg(res.error || "पुश सूचनाएँ चालू नहीं हो सकीं।");
      }
      setPushCap(detectPushCapability());
    }
    setPushBusy(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    const res = await updateMyNotificationPreferences(prefs);
    setSaving(false);
    if (res.success && res.data) {
      setPrefs(res.data);
      try {
        window.localStorage.setItem(
          "yuvakshar_notif_local_opts",
          JSON.stringify({ quietStart, quietEnd, frequency })
        );
      } catch {
        // ignore
      }
      trackNotificationEvent("notification_preferences_updated");
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } else {
      setError(res.error || "प्राथमिकताएँ सहेजी नहीं जा सकीं।");
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex justify-center text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h2 className="text-xl font-serif font-bold text-slate-900 dark:text-white">
          सूचना प्राथमिकताएँ
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          मोबाइल/ब्राउज़र पुश और इन-ऐप सूचनाओं को अपनी पसंद के अनुसार नियंत्रित करें।
        </p>
      </div>

      {/* Web Push Device Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 mb-6 space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex gap-3">
            <div className="p-2.5 bg-orange-50 dark:bg-orange-950/40 rounded-xl text-[#EA580C] shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                मोबाइल एवं ब्राउज़र पुश सूचनाएँ
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                वेबसाइट बंद रहने पर भी महत्वपूर्ण समाचार, पत्रिका और चयनित अपडेट सीधे अपने डिवाइस पर पाएँ।
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={pushBusy || Boolean(pushCap?.needsIosHomeScreenInstall)}
            onClick={handleTogglePush}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
              pushActive
                ? "border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                : "bg-[#EA580C] hover:bg-[#C2410C] text-white"
            }`}
          >
            {pushBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : pushActive ? <BellOff className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
            {pushActive ? "बंद करें" : "चालू करें"}
          </button>
        </div>

        {pushCap?.needsIosHomeScreenInstall && (
          <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-xl">
            iPhone / iPad पर Web Push के लिए पहले Safari में <strong>Share</strong> बटन दबाएँ और{" "}
            <strong>Add to Home Screen</strong> चुनें, फिर ऐप को Home Screen से खोलकर सूचनाएँ चालू करें।
          </p>
        )}

        {pushCap?.permission === "denied" && (
          <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-xl">
            आपके ब्राउज़र में सूचनाएँ अवरुद्ध (Blocked) हैं। चालू करने के लिए ब्राउज़र के एड्रेस बार में ताला (🔒) आइकन → Permissions → Notifications को <strong>Allow</strong> करें।
          </p>
        )}

        {pushMsg && (
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">{pushMsg}</p>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
          <h3 className="text-xs font-bold text-[#f97316] uppercase tracking-wider mb-1">
            मुख्य नियंत्रण
          </h3>
          <ToggleRow
            icon={Bell}
            label="इन-ऐप सूचनाएँ"
            description="वेबसाइट के सूचना बेल और सूचना केंद्र में ऐच्छिक अपडेट दिखाएँ।"
            checked={prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, inApp: v }))}
          />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
          <h3 className="text-xs font-bold text-[#f97316] uppercase tracking-wider mb-1">
            ऐच्छिक सूचना श्रेणियाँ
          </h3>
          <ToggleRow
            icon={Newspaper}
            label="सामान्य समाचार एवं ब्रेकिंग न्यूज़"
            description="महत्वपूर्ण समाचार घोषणाएँ, विशेष रिपोर्ट और प्रकाशित सुधार।"
            checked={prefs.newsUpdates}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, newsUpdates: v }))}
          />
          <ToggleRow
            icon={BookOpen}
            label="नई पत्रिका"
            description="नए प्रकाशित ई-पत्रिका अंक और विशेष संस्करण।"
            checked={prefs.magazineUpdates}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, magazineUpdates: v }))}
          />
          <ToggleRow
            icon={MessageSquare}
            label="चौपाल गतिविधियाँ, टिप्पणियाँ एवं चर्चाएँ"
            description="आपकी चर्चाओं पर नई टिप्पणियाँ, उत्तर और सक्रिय चर्चाएँ।"
            checked={prefs.chaupalActivity}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, chaupalActivity: v, community: v, comments: v }))}
          />
          <ToggleRow
            icon={AtSign}
            label="उल्लेख (@Mentions)"
            description="जब कोई सदस्य किसी चर्चा या टिप्पणी में आपका उल्लेख करे।"
            checked={prefs.mentions}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, mentions: v }))}
          />
          <ToggleRow
            icon={Bookmark}
            label="बुकमार्क सामग्री गतिविधि"
            description="आपके द्वारा बुकमार्क की गई चर्चाओं, लेखों या पत्रिकाओं पर नई गतिविधि।"
            checked={prefs.bookmarkActivity}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, bookmarkActivity: v }))}
          />
          <ToggleRow
            icon={Repeat2}
            label="रीपोस्ट और संबद्ध चर्चाएँ"
            description="आपके लेखों या बुकमार्क किए गए समाचारों पर शुरू हुई चौपाल चर्चाएँ।"
            checked={prefs.repostActivity}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, repostActivity: v }))}
          />
          <ToggleRow
            icon={FileEdit}
            label="संपादकीय सूचनाएँ"
            description="आपके प्रस्तुत लेखों की समीक्षा, संशोधन और प्रकाशन संबंधी अपडेट।"
            checked={prefs.editorialUpdates}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, editorialUpdates: v, editorial: v }))}
          />
          <ToggleRow
            icon={Megaphone}
            label="महत्वपूर्ण घोषणाएँ"
            description="मंच की महत्वपूर्ण सामुदायिक एवं नीति संबंधी घोषणाएँ।"
            checked={prefs.announcements}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, announcements: v }))}
          />
        </div>

        {/* Quiet Hours & Delivery Frequency */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <h3 className="text-xs font-bold text-[#f97316] uppercase tracking-wider">
            शांत समय व आवृत्ति
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-slate-500 block mb-1">शांत समय प्रारंभ</label>
              <input
                type="time"
                value={quietStart}
                onChange={(e) => setQuietStart(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">शांत समय समाप्ति</label>
              <input
                type="time"
                value={quietEnd}
                onChange={(e) => setQuietEnd(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="notifFreq"
                checked={frequency === "immediate"}
                onChange={() => setFrequency("immediate")}
                className="accent-[#f97316]"
              />
              तत्काल वितरण
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="notifFreq"
                checked={frequency === "digest"}
                onChange={() => setFrequency("digest")}
                className="accent-[#f97316]"
              />
              समेकित सारांश (Digest)
            </label>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <span className="font-bold text-slate-900 dark:text-white">आवश्यक सूचनाएँ:</span>{" "}
            खाता सुरक्षा, मॉडरेशन निर्णय, चर्चा कक्ष प्रस्ताव स्थिति, अपील और प्रशासनिक सहायता संदेश हमेशा वितरित किए जाते हैं।
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 rounded-xl text-sm flex items-center gap-2 border border-red-200 dark:border-red-900">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          {saved ? (
            <span className="flex items-center gap-1.5 text-sm font-bold text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
              प्राथमिकताएँ सुरक्षित हो गईं
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-sm font-bold disabled:opacity-50 flex items-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            परिवर्तन सहेजें
          </button>
        </div>
      </form>
    </div>
  );
}
