"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LifeBuoy, Loader2, Lock, Send, CheckCircle2 } from "lucide-react";
import {
  getMySupportMessages,
  submitAdminSupportMessage,
  type AdminSupportCategory,
  type SupportTicketItem,
} from "@/lib/actions/chaupalSupportActions";
import { useCms } from "@/store/CmsContext";
import { formatRelativeTimeHi } from "@/lib/chaupal/codec";
import { toast } from "sonner";

const CATEGORIES: { id: AdminSupportCategory; labelHi: string }[] = [
  { id: "support", labelHi: "तकनीकी सहायता" },
  { id: "room_proposal", labelHi: "नए चर्चा कक्ष का प्रस्ताव" },
  { id: "complaint", labelHi: "शिकायत / रिपोर्ट अनुवर्ती" },
  { id: "appeal", labelHi: "मॉडरेशन निर्णय के विरुद्ध अपील" },
  { id: "security", labelHi: "सुरक्षा संबंधी चिंता" },
  { id: "privacy", labelHi: "गोपनीयता अनुरोध" },
  { id: "suggestion", labelHi: "सुझाव" },
  { id: "general", labelHi: "सामान्य प्रशासनिक सहायता" },
];

export default function ChaupalSupportPage() {
  const { currentUser, openAuthModal } = useCms();
  const sp = useSearchParams();
  const initialCat = (sp?.get("category") as AdminSupportCategory) || "support";

  const [category, setCategory] = useState<AdminSupportCategory>(
    CATEGORIES.some((c) => c.id === initialCat) ? initialCat : "support"
  );
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTickets = () => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getMySupportMessages()
      .then(setTickets)
      .catch(() => setTickets([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTickets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      openAuthModal(undefined, "प्रशासन को संदेश भेजने के लिए कृपया लॉगिन करें।");
      return;
    }
    setSubmitting(true);
    try {
      await submitAdminSupportMessage({
        category,
        subject,
        message,
        targetPostId: sp?.get("post") || null,
      });
      toast.success("आपका संदेश सुरक्षित रूप से प्रशासन को भेजा गया।");
      setSubject("");
      setMessage("");
      loadTickets();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "संदेश भेजने में त्रुटि हुई।");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
        <h2 className="font-serif font-bold text-xl text-slate-900 dark:text-white flex items-center gap-2">
          <LifeBuoy className="w-5 h-5 text-[#f97316]" />
          प्रशासनिक संवाद, प्रस्ताव एवं अपील
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          यह संदेश केवल आपके और अधिकृत युवाक्षर प्रशासन के बीच निजी रहता है। (सदस्य-से-सदस्य निजी चैट उपलब्ध नहीं है।)
        </p>
      </div>

      {!currentUser ? (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            अनुरोध, अपील या चर्चा कक्ष का प्रस्ताव भेजने के लिए कृपया लॉगिन करें।
          </p>
          <button
            type="button"
            onClick={() => openAuthModal(undefined, "कृपया लॉगिन करें।")}
            className="px-6 py-2.5 rounded-full bg-[#f97316] text-white text-sm font-bold cursor-pointer"
          >
            लॉगिन करें
          </button>
        </div>
      ) : (
        <>
          <form onSubmit={handleSubmit} className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">श्रेणी</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AdminSupportCategory)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.labelHi}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">विषय</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={180}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={category === "room_proposal" ? "प्रस्तावित चर्चा कक्ष का नाम..." : "संक्षिप्त विषय लिखें..."}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">विवरण</label>
              <textarea
                required
                minLength={10}
                maxLength={3500}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  category === "room_proposal"
                    ? "इस कक्ष का उद्देश्य, अपेक्षित विषय और नियम लिखें..."
                    : "कृपया अपनी बात स्पष्ट और संक्षेप में लिखें..."
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                प्रशासन को भेजें
              </button>
            </div>
          </form>

          <section className="space-y-3">
            <h3 className="font-serif font-bold text-base text-slate-900 dark:text-white px-1">
              मेरे पिछले अनुरोध ({tickets.length})
            </h3>
            {loading ? (
              <div className="py-8 flex justify-center text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : tickets.length === 0 ? (
              <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-500">
                अभी कोई प्रशासनिक अनुरोध दर्ज नहीं है।
              </div>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">{t.subject}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                      {t.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-line">{t.content}</p>
                  <p className="text-[11px] text-slate-400">{formatRelativeTimeHi(t.createdAt)}</p>
                  {t.replies.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      {t.replies.map((r, i) => (
                        <div key={i} className="bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 rounded-xl p-2.5 text-xs">
                          <p className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1 mb-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {r.author}
                          </p>
                          <p className="text-slate-700 dark:text-slate-300">{r.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </section>
        </>
      )}
    </div>
  );
}
