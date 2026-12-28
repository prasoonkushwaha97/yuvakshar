"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, RotateCw, Shield } from "lucide-react";
import { submitGuestPrivacyComplaint } from "@/lib/actions/privacyActions";
import {
  PRIVACY_COMPLAINT_CATEGORIES,
  PRIVACY_COMPLAINT_CATEGORY_LABELS,
  PRIVACY_CONTACT_EMAIL,
  type PrivacyComplaintCategory,
} from "@/lib/privacy/privacyCore";

export function GuestPrivacyComplaintCard() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState<PrivacyComplaintCategory>("data_processing");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [refCode, setRefCode] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setRefCode(null);
    const res = await submitGuestPrivacyComplaint({ name, email, category, subject, description });
    setBusy(false);
    if (!res.ok || !res.data) {
      setErr(res.error || "शिकायत दर्ज नहीं हो सकी।");
      return;
    }
    setRefCode(res.data.referenceCode);
    setName("");
    setEmail("");
    setSubject("");
    setDescription("");
  };

  return (
    <section
      id="privacy-complaint"
      className="mt-10 rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#c2410c]" />
            गोपनीयता अनुरोध एवं शिकायत
          </h2>
          <p className="text-sm text-stone-600 dark:text-slate-400">
            बिना खाता बनाए भी आप गोपनीयता संबंधी शिकायत या प्रश्न दर्ज कर सकते हैं। पंजीकृत सदस्य{" "}
            <Link href="/settings/privacy" className="text-[#c2410c] underline">
              गोपनीयता एवं डेटा अधिकार
            </Link>{" "}
            अनुभाग का उपयोग करें या{" "}
            <a href={`mailto:${PRIVACY_CONTACT_EMAIL}`} className="text-[#c2410c] underline">
              {PRIVACY_CONTACT_EMAIL}
            </a>{" "}
            पर लिखें।
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="px-4 py-2 rounded-xl border border-stone-300 dark:border-slate-700 text-sm font-semibold hover:bg-stone-50 dark:hover:bg-slate-800"
        >
          {open ? "फ़ॉर्म बंद करें" : "गोपनीयता शिकायत दर्ज करें"}
        </button>
      </div>

      {refCode && (
        <div role="status" className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200 text-sm flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            आपकी शिकायत दर्ज हो गई है। संदर्भ संख्या: <strong className="font-mono">{refCode}</strong>। कृपया इसे सुरक्षित रखें।
          </p>
        </div>
      )}

      {open && (
        <form onSubmit={handleSubmit} className="space-y-4 pt-3 border-t border-stone-200 dark:border-slate-800">
          <p className="text-xs text-stone-500">
            कृपया इस फ़ॉर्म में पासवर्ड, OTP, MFA कोड, रिकवरी कोड या अनावश्यक पहचान पत्र साझा न करें।
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="आपका नाम"
              className="rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="आपका ईमेल पता"
              className="rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PrivacyComplaintCategory)}
              className="rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm"
            >
              {PRIVACY_COMPLAINT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {PRIVACY_COMPLAINT_CATEGORY_LABELS[c].hi}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              maxLength={200}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="शिकायत का संक्षिप्त विषय"
              className="rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm"
            />
          </div>
          <textarea
            required
            rows={4}
            maxLength={3000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="अपनी गोपनीयता शिकायत या अनुरोध का स्पष्ट विवरण लिखें..."
            className="w-full rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm"
          />
          {err && (
            <p role="alert" className="text-xs text-rose-600 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" /> {err}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="bg-[#c2410c] text-white px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-50"
          >
            {busy && <RotateCw className="w-4 h-4 animate-spin" />}
            शिकायत प्रस्तुत करें
          </button>
        </form>
      )}
    </section>
  );
}
