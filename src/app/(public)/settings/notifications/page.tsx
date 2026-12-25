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
  Bell,
  Newspaper,
  BookOpen,
  MessageSquare,
  Bookmark,
  Repeat2,
  AtSign,
  Megaphone,
  FileEdit,
  ShieldCheck,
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

  useEffect(() => {
    getMyNotificationPreferences()
      .then((data) => setPrefs(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    const res = await updateMyNotificationPreferences(prefs);
    setSaving(false);
    if (res.success && res.data) {
      setPrefs(res.data);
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
          नियंत्रित करें कि आप किन ऐच्छिक श्रेणियों की इन-ऐप सूचनाएँ प्राप्त करना चाहते हैं।
        </p>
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
            icon={MessageSquare}
            label="चौपाल चर्चा गतिविधि"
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
            icon={Newspaper}
            label="समाचार अपडेट"
            description="महत्वपूर्ण समाचार घोषणाएँ और प्रकाशित सुधार (डिफ़ॉल्ट: कम शोर हेतु बंद)।"
            checked={prefs.newsUpdates}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, newsUpdates: v }))}
          />
          <ToggleRow
            icon={BookOpen}
            label="पत्रिका अपडेट"
            description="नए प्रकाशित ई-पत्रिका अंक और विशेष रचनाएँ।"
            checked={prefs.magazineUpdates}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, magazineUpdates: v }))}
          />
          <ToggleRow
            icon={FileEdit}
            label="संपादकीय कार्यप्रवाह अपडेट"
            description="आपके प्रस्तुत लेखों की समीक्षा, संशोधन और प्रकाशन संबंधी अपडेट।"
            checked={prefs.editorialUpdates}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, editorialUpdates: v, editorial: v }))}
          />
          <ToggleRow
            icon={Megaphone}
            label="प्रशासनिक घोषणाएँ"
            description="मंच की महत्वपूर्ण सामुदायिक एवं नीति संबंधी घोषणाएँ।"
            checked={prefs.announcements}
            disabled={!prefs.inApp}
            onChange={(v) => setPrefs((p) => ({ ...p, announcements: v }))}
          />
        </div>

        <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <span className="font-bold text-slate-900 dark:text-white">आवश्यक सूचनाएँ:</span>{" "}
            खाता सुरक्षा, मॉडरेशन निर्णय, चर्चा कक्ष प्रस्ताव स्थिति, अपील और प्रशासनिक सहायता संदेश हमेशा वितरित किए जाते हैं और इन्हें बंद नहीं किया जा सकता।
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
