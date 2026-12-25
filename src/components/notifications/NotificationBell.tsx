"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck, Loader2, ShieldAlert, MessageSquare, Newspaper, BookOpen, LifeBuoy, UserCheck, FileEdit } from "lucide-react";
import { useCms } from "@/store/CmsContext";
import { useGlobalNotifications } from "@/hooks/useGlobalNotifications";
import { formatRelativeTimeHi } from "@/lib/chaupal/codec";
import type { UnifiedNotificationCategory } from "@/lib/notifications/registry";

export function NotificationCategoryIcon({ category, className = "w-4 h-4" }: { category: UnifiedNotificationCategory; className?: string }) {
  switch (category) {
    case "chaupal":
      return <MessageSquare className={`${className} text-orange-600`} />;
    case "news":
      return <Newspaper className={`${className} text-blue-600`} />;
    case "magazine":
      return <BookOpen className={`${className} text-purple-600`} />;
    case "editorial":
      return <FileEdit className={`${className} text-emerald-600`} />;
    case "security":
      return <ShieldAlert className={`${className} text-red-600`} />;
    case "support":
      return <LifeBuoy className={`${className} text-teal-600`} />;
    case "account":
      return <UserCheck className={`${className} text-indigo-600`} />;
    default:
      return <Bell className={`${className} text-slate-600`} />;
  }
}

export default function NotificationBell() {
  const { currentUser } = useCms();
  const { items, unreadCount, isLoading, error, refresh, markRead, markAllRead } = useGlobalNotifications();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  if (!currentUser) return null;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) refresh();
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={toggle}
        aria-label={unreadCount > 0 ? `सूचनाएँ (${unreadCount} अपठित)` : "सूचनाएँ"}
        aria-expanded={open}
        aria-haspopup="menu"
        className="relative p-2.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-900 text-gray-600 dark:text-gray-300 hover:text-[#f97316] transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
      >
        <Bell className="w-[18px] h-[18px]" strokeWidth={2.2} />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#f97316] text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-sm">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-[320px] sm:w-[360px] max-w-[calc(100vw-24px)] bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-50"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">सूचनाएँ</h3>
              {unreadCount > 0 && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
                  {unreadCount} नई
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllRead()}
                className="text-xs font-semibold text-[#f97316] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                सभी पढ़ें
              </button>
            )}
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {isLoading && items.length === 0 ? (
              <div className="py-10 flex items-center justify-center text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : error ? (
              <div className="px-4 py-6 text-center text-xs text-red-600 dark:text-red-400">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => refresh()}
                  className="mt-2 font-bold text-[#f97316] hover:underline cursor-pointer"
                >
                  पुनः प्रयास करें
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Bell className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">कोई नई सूचना नहीं</p>
                <p className="text-xs text-slate-500 mt-0.5">नए संवाद, संपादकीय या खाता अपडेट यहाँ दिखेंगे।</p>
              </div>
            ) : (
              items.slice(0, 8).map((item) => {
                const href = item.actionUrl || "/notifications";
                return (
                  <div
                    key={item.id}
                    className={`flex items-start gap-3 px-4 py-3 transition-colors ${
                      item.isRead
                        ? "bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        : "bg-orange-50/40 dark:bg-orange-950/15 hover:bg-orange-50/70 dark:hover:bg-orange-950/25"
                    }`}
                  >
                    <div className="mt-0.5 w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                      <NotificationCategoryIcon category={item.category} />
                    </div>
                    <Link
                      href={href}
                      onClick={() => {
                        if (!item.isRead) markRead(item.id);
                        setOpen(false);
                      }}
                      className="flex-1 min-w-0"
                    >
                      <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">{item.title}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5 leading-relaxed">
                        {item.message}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">{formatRelativeTimeHi(item.createdAt)}</p>
                    </Link>
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(item.id)}
                        title="पढ़ा हुआ चिह्नित करें"
                        aria-label="पढ़ा हुआ चिह्नित करें"
                        className="p-1.5 rounded-full hover:bg-slate-200/60 dark:hover:bg-slate-700/60 text-slate-400 hover:text-[#f97316] shrink-0 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-2.5 flex items-center justify-between bg-slate-50/60 dark:bg-slate-900/60">
            <Link
              href="/settings/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              प्राथमिकताएँ
            </Link>
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-bold text-[#f97316] hover:underline"
            >
              सभी सूचनाएँ देखें →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
