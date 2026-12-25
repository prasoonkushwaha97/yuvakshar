"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck, Loader2, Settings, RefreshCw } from "lucide-react";
import { useCms } from "@/store/CmsContext";
import {
  getMyNotifications,
  markAllMyNotificationsRead,
  markMyNotificationRead,
} from "@/lib/actions/userNotificationActions";
import {
  UNIFIED_NOTIFICATION_CATEGORIES,
  type UnifiedNotificationCategory,
} from "@/lib/notifications/registry";
import type { UnifiedNotificationDTO } from "@/lib/server/notificationEmitter";
import { formatRelativeTimeHi } from "@/lib/chaupal/codec";
import { NotificationCategoryIcon } from "./NotificationBell";
import { useGlobalNotifications } from "@/hooks/useGlobalNotifications";

const PAGE_SIZE = 20;

export default function NotificationCentre() {
  const { currentUser, openAuthModal } = useCms();
  const globalCtx = useGlobalNotifications();

  const [filter, setFilter] = useState<"all" | "unread" | UnifiedNotificationCategory>("all");
  const [items, setItems] = useState<UnifiedNotificationDTO[]>([]);
  const [isStaff, setIsStaff] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(
    async (nextOffset: number, append: boolean) => {
      if (!currentUser) {
        setLoading(false);
        return;
      }
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await getMyNotifications({
          filter,
          limit: PAGE_SIZE,
          offset: nextOffset,
        });
        if (!res.success) {
          setError(res.error || "सूचनाएँ लोड नहीं हो सकीं।");
          return;
        }
        setItems((prev) => (append ? [...prev, ...res.data] : res.data));
        setUnreadCount(res.unreadCount);
        setHasMore(res.hasMore);
        setIsStaff(res.isStaff);
        setOffset(nextOffset + res.data.length);
      } catch {
        setError("नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [currentUser, filter]
  );

  useEffect(() => {
    setOffset(0);
    loadPage(0, false);
  }, [loadPage]);

  const handleMarkRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    await markMyNotificationRead(id);
    globalCtx.refresh().catch(() => {});
  };

  const handleMarkAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await markAllMyNotificationsRead();
    globalCtx.refresh().catch(() => {});
  };

  if (!currentUser) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <Bell className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
        <h1 className="font-serif text-2xl font-bold text-slate-900 dark:text-white mb-2">सूचना केंद्र</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
          अपनी व्यक्तिगत, संपादकीय और चौपाल सूचनाएँ देखने के लिए कृपया लॉगिन करें।
        </p>
        <button
          type="button"
          onClick={() => openAuthModal(undefined, "सूचना केंद्र देखने के लिए कृपया लॉगिन करें।")}
          className="px-6 py-2.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white font-bold text-sm cursor-pointer"
        >
          लॉगिन करें
        </button>
      </div>
    );
  }

  const visibleTabs = UNIFIED_NOTIFICATION_CATEGORIES.filter((c) => !c.staffOnly || isStaff);

  return (
    <div className="max-w-[760px] mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            सूचना केंद्र
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {unreadCount > 0 ? `${unreadCount} अपठित सूचनाएँ` : "सभी सूचनाएँ पढ़ी जा चुकी हैं"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadPage(0, false)}
            aria-label="ताज़ा करें"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              सभी पठित करें
            </button>
          )}
          <Link
            href="/settings/notifications"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            <Settings className="w-4 h-4" />
            सेटिंग्स
          </Link>
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-4 scrollbar-none">
        {visibleTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? "bg-[#f97316] text-white"
                  : "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {tab.labelHi}
            </button>
          );
        })}
      </div>

      {/* Notification List */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <div className="py-16 flex justify-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : error ? (
          <div className="py-12 px-4 text-center">
            <p className="text-sm text-red-600 dark:text-red-400 mb-3">{error}</p>
            <button
              type="button"
              onClick={() => loadPage(0, false)}
              className="text-xs font-bold text-[#f97316] hover:underline cursor-pointer"
            >
              पुनः प्रयास करें
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 px-4 text-center">
            <Bell className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
            <h2 className="font-serif font-bold text-lg text-slate-900 dark:text-white mb-1">
              कोई सूचना नहीं मिली
            </h2>
            <p className="text-sm text-slate-500">इस श्रेणी में अभी कोई सूचना उपलब्ध नहीं है।</p>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className={`flex items-start gap-3.5 px-4 sm:px-5 py-4 transition-colors ${
                item.isRead
                  ? "hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  : "bg-orange-50/40 dark:bg-orange-950/15 hover:bg-orange-50/70"
              }`}
            >
              <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                <NotificationCategoryIcon category={item.category} className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {UNIFIED_NOTIFICATION_CATEGORIES.find((c) => c.id === item.category)?.labelHi || item.category}
                  </span>
                  <span className="text-[11px] text-slate-400">· {formatRelativeTimeHi(item.createdAt)}</span>
                  {!item.isRead && (
                    <span className="w-2 h-2 rounded-full bg-[#f97316]" aria-label="अपठित" />
                  )}
                </div>

                {item.actionUrl ? (
                  <Link
                    href={item.actionUrl}
                    onClick={() => {
                      if (!item.isRead) handleMarkRead(item.id);
                    }}
                    className="block group"
                  >
                    <p className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#f97316] transition-colors">
                      {item.title}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      {item.message}
                    </p>
                  </Link>
                ) : (
                  <>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      {item.message}
                    </p>
                  </>
                )}
              </div>

              {!item.isRead && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(item.id)}
                  title="पठित चिह्नित करें"
                  aria-label="पठित चिह्नित करें"
                  className="p-2 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-400 hover:text-[#f97316] shrink-0 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {hasMore && (
        <div className="mt-6 text-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => loadPage(offset, true)}
            className="px-6 py-2.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-50 cursor-pointer"
          >
            {loadingMore ? "लोड हो रहा है..." : "और सूचनाएँ देखें"}
          </button>
        </div>
      )}
    </div>
  );
}
