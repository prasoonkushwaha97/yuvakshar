"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useCms } from "@/store/CmsContext";
import {
  getMyNotifications,
  getMyUnreadNotificationCount,
  markAllMyNotificationsRead,
  markMyNotificationRead,
} from "@/lib/actions/userNotificationActions";
import type { UnifiedNotificationDTO } from "@/lib/server/notificationEmitter";

interface GlobalNotificationsContextValue {
  items: UnifiedNotificationDTO[];
  unreadCount: number;
  isLoading: boolean;
  isStaff: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const GlobalNotificationsContext = createContext<GlobalNotificationsContextValue>({
  items: [],
  unreadCount: 0,
  isLoading: false,
  isStaff: false,
  error: null,
  refresh: async () => {},
  markRead: async () => {},
  markAllRead: async () => {},
});

const BROADCAST_CHANNEL_NAME = "yuvakshar-notifications-sync";

export function GlobalNotificationProvider({ children }: { children: React.ReactNode }) {
  const { currentUser } = useCms();
  const userId = currentUser?.id ?? null;

  const [items, setItems] = useState<UnifiedNotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bcRef = useRef<BroadcastChannel | null>(null);
  const lastFetchedRef = useRef(0);

  const refresh = useCallback(async () => {
    if (!userId) {
      setItems([]);
      setUnreadCount(0);
      setIsStaff(false);
      setError(null);
      return;
    }
    setIsLoading(true);
    try {
      const res = await getMyNotifications({ limit: 15, offset: 0 });
      if (res.success) {
        setItems(res.data);
        setUnreadCount(res.unreadCount);
        setIsStaff(res.isStaff);
        setError(null);
      } else {
        setError(res.error || "सूचनाएँ लोड नहीं हो सकीं।");
      }
      lastFetchedRef.current = Date.now();
    } catch {
      setError("सूचनाएँ प्राप्त करने में त्रुटि हुई।");
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  const markRead = useCallback(
    async (id: string) => {
      if (!userId) return;
      let wasUnread = false;
      setItems((prev) =>
        prev.map((n) => {
          if (n.id === id && !n.isRead) {
            wasUnread = true;
            return { ...n, isRead: true, readAt: new Date().toISOString() };
          }
          return n;
        })
      );
      if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));

      const res = await markMyNotificationRead(id);
      if (res.success) {
        bcRef.current?.postMessage({ type: "mark_read", id, userId });
      } else {
        await refresh();
      }
    },
    [userId, refresh]
  );

  const markAllRead = useCallback(async () => {
    if (!userId) return;
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true, readAt: new Date().toISOString() })));
    setUnreadCount(0);

    const res = await markAllMyNotificationsRead();
    if (res.success) {
      bcRef.current?.postMessage({ type: "mark_all_read", userId });
    } else {
      await refresh();
    }
  }, [userId, refresh]);

  // Initial load + logout cleanup
  useEffect(() => {
    if (!userId) {
      setItems([]);
      setUnreadCount(0);
      setIsStaff(false);
      setError(null);
      return;
    }
    refresh();
  }, [userId, refresh]);

  // Cross-tab read-state synchronization via BroadcastChannel
  useEffect(() => {
    if (!userId || typeof window === "undefined" || !("BroadcastChannel" in window)) return;
    const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    bcRef.current = bc;
    bc.onmessage = (evt) => {
      const msg = evt.data;
      if (!msg || msg.userId !== userId) return;
      if (msg.type === "mark_read" && msg.id) {
        setItems((prev) => prev.map((n) => (n.id === msg.id ? { ...n, isRead: true } : n)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } else if (msg.type === "mark_all_read") {
        setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      }
    };
    return () => {
      bc.close();
      bcRef.current = null;
    };
  }, [userId]);

  // Single recipient-scoped Supabase Realtime subscription + visibility fallback (NO high-frequency polling)
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`user-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
        },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          const rowRecipient =
            (typeof row.target_user === "string" && row.target_user) ||
            (typeof row.recipient_id === "string" && row.recipient_id) ||
            null;
          // Strict client-side recipient gate matching server RLS
          if (rowRecipient !== userId) return;
          refresh();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
        },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          const rowRecipient =
            (typeof row.target_user === "string" && row.target_user) ||
            (typeof row.recipient_id === "string" && row.recipient_id) ||
            null;
          if (rowRecipient !== userId) return;
          if (row.is_read) {
            setItems((prev) => prev.map((n) => (n.id === String(row.id) ? { ...n, isRead: true } : n)));
          }
          getMyUnreadNotificationCount().then(setUnreadCount).catch(() => {});
        }
      )
      .subscribe();

    const onVisibility = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetchedRef.current > 60_000) {
        getMyUnreadNotificationCount().then(setUnreadCount).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  return (
    <GlobalNotificationsContext.Provider
      value={{ items, unreadCount, isLoading, isStaff, error, refresh, markRead, markAllRead }}
    >
      {children}
    </GlobalNotificationsContext.Provider>
  );
}

export function useGlobalNotifications() {
  return useContext(GlobalNotificationsContext);
}
