"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Smartphone, X } from "lucide-react";
import {
  detectPushCapability,
  getActiveBrowserSubscription,
  subscribeBrowserToPush,
} from "@/lib/notifications/clientPush";
import { toast } from "sonner";

const DISMISS_KEY = "yuvakshar_push_prompt_dismissed_at";
const DISMISS_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export default function PushPermissionPrompt() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [needsIosInstall, setNeedsIosInstall] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Never show inside distraction-free reader, compose, login, or admin pages
    if (
      pathname?.startsWith("/magazine/read/") ||
      pathname?.startsWith("/admin") ||
      pathname?.startsWith("/community/compose") ||
      pathname === "/partners" ||
      pathname === "/login" ||
      pathname === "/reset-password"
    ) {
      setVisible(false);
      return;
    }

    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
    if (!vapidKey) return;

    const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || "0");
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_COOLDOWN_MS) return;

    const cap = detectPushCapability();
    if (cap.permission === "denied") return;

    const timer = window.setTimeout(async () => {
      if (cap.needsIosHomeScreenInstall) {
        setNeedsIosInstall(true);
        setVisible(true);
        return;
      }
      if (!cap.supported) return;
      const existing = await getActiveBrowserSubscription();
      if (!existing && Notification.permission === "default") {
        setVisible(true);
      }
    }, 6000);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (!visible) return null;

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
    setVisible(false);
  };

  const handleEnable = async () => {
    setSubmitting(true);
    const res = await subscribeBrowserToPush();
    setSubmitting(false);
    if (res.ok) {
      toast.success("सूचनाएँ सफलतापूर्वक चालू हो गईं।");
      setVisible(false);
    } else if (res.needsPermission) {
      toast.error(res.error || "ब्राउज़र सेटिंग्स में अनुमति आवश्यक है।");
      handleDismiss();
    } else {
      toast.error(res.error || "सूचनाएँ चालू नहीं हो सकीं।");
    }
  };

  return (
    <div
      role="dialog"
      aria-label="युवाक्षर सूचना अनुमति"
      className="fixed bottom-20 sm:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-40 bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl shadow-xl p-4"
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#EA580C] shrink-0">
          {needsIosInstall ? <Smartphone className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
            {needsIosInstall
              ? "iPhone/iPad पर युवाक्षर की सूचनाएँ पाने के लिए Share बटन दबाकर 'Add to Home Screen' चुनें।"
              : "युवाक्षर से जुड़े रहें। महत्वपूर्ण समाचार, नए लेख, पत्रिका और अपनी पसंद की गतिविधियों की सूचना सीधे अपने मोबाइल पर प्राप्त करें।"}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {!needsIosInstall && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleEnable}
                className="px-3.5 py-1.5 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? "चालू हो रहा है..." : "सूचनाएँ चालू करें"}
              </button>
            )}
            <button
              type="button"
              onClick={handleDismiss}
              className="px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#23252A] cursor-pointer"
            >
              अभी नहीं
            </button>
            <Link
              href="/settings/notifications"
              onClick={() => setVisible(false)}
              className="text-xs font-medium text-[#EA580C] hover:underline"
            >
              प्राथमिकताएँ चुनें
            </Link>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="बंद करें"
          className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
