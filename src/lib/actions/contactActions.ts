"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid, sanitizePostgrestSearch } from "@/lib/security/safe";
import { checkPublicRateLimit } from "@/lib/security/rateLimit";
import {
  notifyContactMessage,
  notifyContactMessageHighPriority,
} from "@/lib/notificationService";

export interface ContactMessagePayload {
  type?: string;
  category: string;
  name: string;
  email: string;
  mobile?: string;
  subject?: string;
  content: string;
}

export interface ContactMessageRecord {
  id: string;
  type?: string | null;
  category?: string | null;
  name: string;
  email: string;
  mobile?: string | null;
  subject?: string | null;
  content: string;
  status: "NEW" | "READ" | "ARCHIVED" | "New" | "Read" | "Archived" | string;
  replies?: unknown;
  created_at: string;
}

export interface ContactMessageStats {
  total: number;
  newCount: number;
  todayCount: number;
}

const ALLOWED_CONTACT_STATUS_MAP: Record<string, "New" | "Read" | "Archived"> = {
  new: "New",
  read: "Read",
  archived: "Archived",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Save a public contact message submission into Supabase contact_messages table.
 */
export async function createContactMessage(payload: ContactMessagePayload) {
  try {
    const name = typeof payload?.name === "string" ? payload.name.trim() : "";
    const email = typeof payload?.email === "string" ? payload.email.trim().toLowerCase() : "";
    const category = typeof payload?.category === "string" ? payload.category.trim() : "";
    const content = typeof payload?.content === "string" ? payload.content.trim() : "";
    const mobile = typeof payload?.mobile === "string" ? payload.mobile.trim() : "";
    const subject = typeof payload?.subject === "string" ? payload.subject.trim() : "";

    if (!name || name.length > 150) {
      return { success: false, error: "कृपया मान्य नाम दर्ज करें (अधिकतम 150 वर्ण)।" };
    }
    if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
      return { success: false, error: "कृपया एक मान्य ईमेल पता दर्ज करें।" };
    }
    if (!category || category.length > 100) {
      return { success: false, error: "कृपया विषय श्रेणी चुनें।" };
    }
    if (!content || content.length > 5000) {
      return { success: false, error: "कृपया अपना संदेश दर्ज करें (अधिकतम 5000 वर्ण)।" };
    }
    if (mobile && mobile.length > 30) {
      return { success: false, error: "कृपया मान्य मोबाइल नंबर दर्ज करें।" };
    }

    const rate = await checkPublicRateLimit("contact", email, 5, 10 * 60 * 1000);
    if (!rate.allowed) {
      return {
        success: false,
        error: "बहुत अधिक प्रयास किए गए हैं। कृपया कुछ मिनट बाद पुनः प्रयास करें।",
      };
    }

    const cleanSubject = subject ? subject.slice(0, 200) : `संपर्क संदेश: ${category}`;

    const insertPayload = {
      type: "contact",
      category,
      name,
      email,
      mobile: mobile || null,
      subject: cleanSubject,
      content,
      status: "New",
    };

    const supabase = await createClient();
    const { error } = await supabase.from("contact_messages").insert(insertPayload);

    if (error) {
      console.error("createContactMessage database error:", error.code || error.message);
      return { success: false, error: "संदेश भेजने में विफल। कृपया पुनः प्रयास करें।" };
    }

    try {
      revalidatePath("/admin/contact-messages");
      revalidatePath("/admin");
    } catch {
      // Ignored outside Next.js request lifecycle
    }

    const isUrgent = category.toLowerCase().includes("urgent");
    if (isUrgent) {
      notifyContactMessageHighPriority("", name).catch(() => {});
    } else {
      notifyContactMessage("", name, cleanSubject).catch(() => {});
    }

    return { success: true };
  } catch (err: unknown) {
    console.error("Exception in createContactMessage:", err instanceof Error ? err.message : "unknown");
    return { success: false, error: "सर्वर त्रुटि।" };
  }
}

/**
 * Fetch contact messages (Founder/Admin only, RLS-scoped, no unauthenticated admin fallback).
 */
export async function getContactMessages(options?: {
  status?: string;
  search?: string;
}) {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) {
      return { success: false, data: [] as ContactMessageRecord[], error: "अनधिकृत पहुँच।" };
    }

    const supabase = await createClient();
    let query = supabase
      .from("contact_messages")
      .select("id, type, category, name, email, mobile, subject, content, status, replies, created_at")
      .order("created_at", { ascending: false })
      .limit(200);

    if (options?.status && options.status.toUpperCase() !== "ALL") {
      const normalized = ALLOWED_CONTACT_STATUS_MAP[options.status.trim().toLowerCase()];
      if (!normalized) {
        return { success: false, data: [] as ContactMessageRecord[], error: "अमान्य स्थिति फ़िल्टर।" };
      }
      query = query.in("status", [normalized, normalized.toUpperCase()]);
    }

    const cleanSearch = sanitizePostgrestSearch(options?.search, 100);
    if (cleanSearch) {
      const term = `%${cleanSearch}%`;
      query = query.or(
        `name.ilike.${term},email.ilike.${term},category.ilike.${term},content.ilike.${term},subject.ilike.${term}`
      );
    }

    const { data, error } = await query;

    if (error) {
      console.error("getContactMessages error:", error.code || error.message);
      return { success: false, data: [] as ContactMessageRecord[], error: "संदेश लोड करने में त्रुटि।" };
    }

    return { success: true, data: (data as ContactMessageRecord[]) || [] };
  } catch (err: unknown) {
    console.error("Exception in getContactMessages:", err instanceof Error ? err.message : "unknown");
    return { success: false, data: [] as ContactMessageRecord[], error: "त्रुटि हुई।" };
  }
}

/**
 * Update contact message status (Founder/Admin only).
 */
export async function updateContactMessageStatus(
  id: string,
  status: "NEW" | "READ" | "ARCHIVED" | "New" | "Read" | "Archived"
) {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) {
      return { success: false, error: "अनधिकृत पहुँच।" };
    }
    if (!isUuid(id)) {
      return { success: false, error: "अमान्य संदेश ID।" };
    }

    const formattedStatus = ALLOWED_CONTACT_STATUS_MAP[String(status || "").trim().toLowerCase()];
    if (!formattedStatus) {
      return { success: false, error: "अमान्य स्थिति मान।" };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("contact_messages")
      .update({ status: formattedStatus })
      .eq("id", id)
      .select("id, type, category, name, email, mobile, subject, content, status, replies, created_at")
      .maybeSingle();

    if (error || !data) {
      return { success: false, error: error ? "संदेश का अद्यतन विफल रहा।" : "संदेश नहीं मिला।" };
    }

    try {
      revalidatePath("/admin/contact-messages");
      revalidatePath("/admin");
    } catch {
      // Ignored outside Next.js request lifecycle
    }

    return { success: true, data: data as ContactMessageRecord };
  } catch (err: unknown) {
    console.error("Exception in updateContactMessageStatus:", err instanceof Error ? err.message : "unknown");
    return { success: false, error: "अद्यतन त्रुटि।" };
  }
}

/**
 * Delete a contact message (Founder/Admin only).
 */
export async function deleteContactMessage(id: string) {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) {
      return { success: false, error: "अनधिकृत पहुँच।" };
    }
    if (!isUuid(id)) {
      return { success: false, error: "अमान्य संदेश ID।" };
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from("contact_messages")
      .delete()
      .eq("id", id);

    if (error) {
      return { success: false, error: "संदेश हटाने में त्रुटि।" };
    }

    try {
      revalidatePath("/admin/contact-messages");
      revalidatePath("/admin");
    } catch {
      // Ignored outside Next.js request lifecycle
    }

    return { success: true };
  } catch (err: unknown) {
    console.error("Exception in deleteContactMessage:", err instanceof Error ? err.message : "unknown");
    return { success: false, error: "हटाने में त्रुटि।" };
  }
}

/**
 * Fetch aggregate contact message stats using SQL COUNT queries (Founder/Admin only).
 */
export async function getContactStats(): Promise<{
  success: boolean;
  stats: ContactMessageStats;
}> {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) {
      return { success: false, stats: { total: 0, newCount: 0, todayCount: 0 } };
    }

    const supabase = await createClient();
    const startOfTodayUtc = new Date();
    startOfTodayUtc.setUTCHours(0, 0, 0, 0);

    const [totalRes, newRes, todayRes] = await Promise.all([
      supabase.from("contact_messages").select("id", { count: "exact", head: true }),
      supabase.from("contact_messages").select("id", { count: "exact", head: true }).in("status", ["New", "NEW"]),
      supabase
        .from("contact_messages")
        .select("id", { count: "exact", head: true })
        .gte("created_at", startOfTodayUtc.toISOString()),
    ]);

    return {
      success: true,
      stats: {
        total: totalRes.count ?? 0,
        newCount: newRes.count ?? 0,
        todayCount: todayRes.count ?? 0,
      },
    };
  } catch (err: unknown) {
    console.error("Exception in getContactStats:", err instanceof Error ? err.message : "unknown");
    return { success: false, stats: { total: 0, newCount: 0, todayCount: 0 } };
  }
}
