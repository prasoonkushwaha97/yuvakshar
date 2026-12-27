"use client";

import React, { useState } from "react";
import { ShieldCheck, Loader2, XCircle } from "lucide-react";
import { setMagazinePublisherDelegation } from "@/lib/actions/magazineActions";
import { toast } from "sonner";

export interface DelegatableEditor {
  id: string;
  name: string;
  username: string;
}

interface Props {
  initialDelegatedEditorId: string | null;
  initialReason: string | null;
  activeEditors: DelegatableEditor[];
}

export default function MagazineDelegationPanel({
  initialDelegatedEditorId,
  initialReason,
  activeEditors,
}: Props) {
  const [currentId, setCurrentId] = useState<string>(initialDelegatedEditorId || "");
  const [selectedId, setSelectedId] = useState<string>(initialDelegatedEditorId || "");
  const [reason, setReason] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const currentEditor = activeEditors.find((e) => e.id === currentId);

  const handleSave = async (nextEditorId: string | null) => {
    setSaving(true);
    try {
      const res = await setMagazinePublisherDelegation(nextEditorId, reason || undefined);
      if (!res.ok) {
        toast.error(res.error || "पत्रिका प्रकाशन अधिकार अपडेट नहीं हो सका।");
        return;
      }
      setCurrentId(nextEditorId || "");
      setSelectedId(nextEditorId || "");
      setReason("");
      toast.success(
        nextEditorId
          ? "पत्रिका प्रकाशन अधिकार चयनित संपादक को सौंप दिया गया।"
          : "पत्रिका प्रकाशन अधिकार हटा दिया गया। अब केवल संस्थापक (Founder) ही प्रकाशित कर सकते हैं।"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "त्रुटि हुई।");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-labelledby="mag-delegation-heading"
      className="bg-white dark:bg-slate-900 border border-orange-200 dark:border-orange-900/60 rounded-2xl p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#C2410C] shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 id="mag-delegation-heading" className="font-serif font-bold text-base text-slate-900 dark:text-white">
              पत्रिका प्रकाशन अधिकार
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              एक समय में केवल एक सक्रिय संपादक (Editor) को पूर्ण पत्रिका अंक प्रकाशित करने का अधिकार दिया जा सकता है। प्रशासक (Admin) को यह अधिकार स्वतः नहीं मिलता।
            </p>
          </div>
        </div>
      </div>

      <div className="text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
        वर्तमान चयन:{" "}
        <strong className="text-slate-900 dark:text-white">
          {currentEditor
            ? `${currentEditor.name} (@${currentEditor.username})`
            : "कोई नहीं — केवल संस्थापक (Founder)"}
        </strong>
        {initialReason && currentId ? (
          <span className="text-slate-400"> · {initialReason}</span>
        ) : null}
      </div>

      <div className="flex flex-col sm:flex-row gap-2 text-xs">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          aria-label="सक्रिय संपादक चुनें"
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
        >
          <option value="">कोई नहीं (केवल संस्थापक)</option>
          {activeEditors.map((ed) => (
            <option key={ed.id} value={ed.id}>
              {ed.name} (@{ed.username})
            </option>
          ))}
        </select>

        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value.slice(0, 200))}
          placeholder="कारण (वैकल्पिक)"
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
        />

        <button
          type="button"
          disabled={saving || selectedId === currentId}
          onClick={() => handleSave(selectedId || null)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white font-semibold disabled:opacity-40 cursor-pointer shrink-0"
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          अधिकार सहेजें
        </button>

        {currentId && (
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(null)}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 font-semibold disabled:opacity-40 cursor-pointer shrink-0"
          >
            <XCircle className="w-3.5 h-3.5" />
            वापस लें
          </button>
        )}
      </div>
    </section>
  );
}
