"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid, sanitizePostgrestSearch } from "@/lib/security/safe";
import { checkPublicRateLimit } from "@/lib/security/rateLimit";
import { logGovernanceAction } from "./governanceAuditActions";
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
  // Matches live CHECK constraint: ('New', 'Open', 'In Progress', 'Resolved', 'Archived')
  status: "New" | "Open" | "In Progress" | "Resolved" | "Archived" | string;
  replies?: unknown;
  created_at: string;
}

export interface ContactMessageStats {
  total: number;
  newCount: number;
  todayCount: number;
}

const ALLOWED_CONTACT_STATUS_MAP: Record<string, "New" | "Open" | "In Progress" | "Resolved" | "Archived"> = {
  new: "New",
  open: "Open",
  read: "Open", // Backwards-compatible mapping because DB CHECK rejects 'Read'
  "in progress": "In Progress",
  in_progress: "In Progress",
  resolved: "Resolved",
  archived: "Archived",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
      // Ignored outside request context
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

export async function getContactMessages(options?: {
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  success: boolean;
  data: ContactMessageRecord[];
  total: number;
  error?: string;
}> {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) {
      return { success: false, data: [], total: 0, error: "अनधिकृत पहुँच।" };
    }

    const page = Math.max(1, Math.floor(Number(options?.page) || 1));
    const pageSize = Math.min(100, Math.max(10, Math.floor(Number(options?.pageSize) || 25)));
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = supabaseAdmin
      .from("contact_messages")
      .select("id, type, category, name, email, mobile, subject, content, status, replies, created_at", { count: "exact" })
      .not("category", "like", "chaupal:%")
      .order("created_at", { ascending: false })
      .range(from, to);

    if (options?.status && options.status.toUpperCase() !== "ALL") {
      const normalized = ALLOWED_CONTACT_STATUS_MAP[options.status.trim().toLowerCase()];
      if (!normalized) {
        return { success: false, data: [], total: 0, error: "अमान्य स्थिति फ़िल्टर।" };
      }
      query = query.eq("status", normalized);
    }

    const cleanSearch = sanitizePostgrestSearch(options?.search, 100);
    if (cleanSearch) {
      const term = `%${cleanSearch}%`;
      query = query.or(
        `name.ilike.${term},email.ilike.${term},category.ilike.${term},content.ilike.${term},subject.ilike.${term}`
      );
    }

    const { data, count, error } = await query;

    if (error) {
      console.error("getContactMessages error:", error.code || error.message);
      return { success: false, data: [], total: 0, error: "संदेश लोड करने में त्रुटि।" };
    }

    return { success: true, data: (data as ContactMessageRecord[]) || [], total: count ?? 0 };
  } catch (err: unknown) {
    console.error("Exception in getContactMessages:", err instanceof Error ? err.message : "unknown");
    return { success: false, data: [], total: 0, error: "त्रुटि हुई।" };
  }
}

export async function updateContactMessageStatus(
  id: string,
  status: string
): Promise<{ success: boolean; data?: ContactMessageRecord; error?: string }> {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) return { success: false, error: "अनधिकृत पहुँच।" };
    if (!isUuid(id)) return { success: false, error: "अमान्य संदेश ID।" };

    const formattedStatus = ALLOWED_CONTACT_STATUS_MAP[String(status || "").trim().toLowerCase()];
    if (!formattedStatus) return { success: false, error: "अमान्य स्थिति मान।" };

    const { data, error } = await supabaseAdmin
      .from("contact_messages")
      .update({ status: formattedStatus })
      .eq("id", id)
      .select("id, type, category, name, email, mobile, subject, content, status, replies, created_at")
      .single();

    if (error || !data) {
      console.error("updateContactMessageStatus error:", error?.code || error?.message);
      return { success: false, error: "स्थिति अद्यतन विफल रहा।" };
    }

    await logGovernanceAction("CONTACT_STATUS_UPDATED", "contact_messages", id, {
      status: formattedStatus,
    });

    revalidatePath("/admin/contact-messages");
    revalidatePath("/admin");
    return { success: true, data: data as ContactMessageRecord };
  } catch {
    return { success: false, error: "सर्वर त्रुटि।" };
  }
}

export async function deleteContactMessage(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) return { success: false, error: "अनधिकृत पहुँच।" };
    if (!isUuid(id)) return { success: false, error: "अमान्य संदेश ID।" };

    const { error } = await supabaseAdmin.from("contact_messages").delete().eq("id", id);
    if (error) {
      console.error("deleteContactMessage error:", error.code || error.message);
      return { success: false, error: "संदेश हटाने में विफल।" };
    }

    await logGovernanceAction("CONTACT_DELETED", "contact_messages", id, {});
    revalidatePath("/admin/contact-messages");
    revalidatePath("/admin");
    return { success: true };
  } catch {
    return { success: false, error: "सर्वर त्रुटि।" };
  }
}

export async function getContactStats(): Promise<{ success: boolean; stats: ContactMessageStats }> {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) {
      return { success: false, stats: { total: 0, newCount: 0, todayCount: 0 } };
    }

    const istStart = new Date();
    const istDate = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Asia/Kolkata",
    }).format(istStart);
    const todayIso = new Date(`${istDate}T00:00:00+05:30`).toISOString();

    const [totalRes, newRes, todayRes] = await Promise.all([
      supabaseAdmin
        .from("contact_messages")
        .select("id", { count: "exact", head: true })
        .not("category", "like", "chaupal:%"),
      supabaseAdmin
        .from("contact_messages")
        .select("id", { count: "exact", head: true })
        .eq("status", "New")
        .not("category", "like", "chaupal:%"),
      supabaseAdmin
        .from("contact_messages")
        .select("id", { count: "exact", head: true })
        .gte("created_at", todayIso)
        .not("category", "like", "chaupal:%"),
    ]);

    return {
      success: true,
      stats: {
        total: totalRes.count ?? 0,
        newCount: newRes.count ?? 0,
        todayCount: todayRes.count ?? 0,
      },
    };
  } catch {
    return { success: false, stats: { total: 0, newCount: 0, todayCount: 0 } };
  }
}
