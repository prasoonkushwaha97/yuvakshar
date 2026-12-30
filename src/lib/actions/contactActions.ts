"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid, sanitizePostgrestSearch } from "@/lib/security/safe";
import { checkPublicRateLimit } from "@/lib/security/rateLimit";
import { logGovernanceAction } from "./governanceAuditActions";
import {
  formatContactReference,
  getCategoryFilterLabels,
  getContactCategoryById,
  MAX_CONTACT_EMAIL_LEN,
  MAX_CONTACT_MESSAGE_LEN,
  MAX_CONTACT_NAME_LEN,
  MAX_CONTACT_ORG_LEN,
  MAX_CONTACT_SUBJECT_LEN,
  MAX_CONTACT_URL_LEN,
  validateOptionalSafeUrl,
} from "@/lib/contact/categories";
import {
  notifyContactMessage,
  notifyContactMessageHighPriority,
} from "@/lib/notificationService";

export interface ContactMessagePayload {
  type?: string;
  categoryId?: string;
  category: string;
  name: string;
  email: string;
  mobile?: string;
  subject?: string;
  content: string;
  referenceUrl?: string;
  organization?: string;
  /** Honeypot field — must stay empty for legitimate users */
  honeypot?: string;
}

export interface ContactInternalNoteEntry {
  kind: "internal_note";
  author_id: string;
  author_name: string;
  body: string;
  created_at: string;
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
  replies?: ContactInternalNoteEntry[] | unknown;
  created_at: string;
}

export interface ContactMessageStats {
  total: number;
  newCount: number;
  inProgressCount: number;
  resolvedCount: number;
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

export async function createContactMessage(payload: ContactMessagePayload): Promise<{
  success: boolean;
  id?: string;
  referenceId?: string;
  error?: string;
}> {
  try {
    // Silent honeypot protection against automated bots
    if (typeof payload?.honeypot === "string" && payload.honeypot.trim().length > 0) {
      return { success: true, referenceId: "YK-RECEIVED" };
    }

    const name = typeof payload?.name === "string" ? payload.name.trim() : "";
    const email = typeof payload?.email === "string" ? payload.email.trim().toLowerCase() : "";
    const rawCategoryId = typeof payload?.categoryId === "string" ? payload.categoryId.trim() : "";
    const matchedCat = rawCategoryId ? getContactCategoryById(rawCategoryId) : undefined;
    const category = matchedCat?.dbLabel || (typeof payload?.category === "string" ? payload.category.trim() : "");
    const content = typeof payload?.content === "string" ? payload.content.trim() : "";
    const mobile = typeof payload?.mobile === "string" ? payload.mobile.trim() : "";
    const subject = typeof payload?.subject === "string" ? payload.subject.trim() : "";
    const rawRefUrl = typeof payload?.referenceUrl === "string" ? payload.referenceUrl.trim() : "";
    const rawOrg = typeof payload?.organization === "string" ? payload.organization.trim() : "";

    if (!name || name.length > MAX_CONTACT_NAME_LEN) {
      return { success: false, error: "कृपया मान्य नाम दर्ज करें (अधिकतम 150 वर्ण)।" };
    }
    if (!email || email.length > MAX_CONTACT_EMAIL_LEN || !EMAIL_REGEX.test(email)) {
      return { success: false, error: "कृपया एक मान्य ईमेल पता दर्ज करें।" };
    }
    if (!category || category.length > 100) {
      return { success: false, error: "कृपया विषय श्रेणी चुनें।" };
    }
    if (!content || content.length > MAX_CONTACT_MESSAGE_LEN) {
      return { success: false, error: "कृपया अपना संदेश दर्ज करें (अधिकतम 5000 वर्ण)।" };
    }
    if (subject.length > MAX_CONTACT_SUBJECT_LEN) {
      return { success: false, error: "विषय 200 वर्णों से अधिक नहीं हो सकता।" };
    }
    if (mobile && mobile.length > 30) {
      return { success: false, error: "कृपया मान्य मोबाइल नंबर दर्ज करें।" };
    }
    if (rawOrg && rawOrg.length > MAX_CONTACT_ORG_LEN) {
      return { success: false, error: "संस्था का नाम 160 वर्णों से अधिक नहीं हो सकता।" };
    }

    let safeRefUrl = "";
    if (rawRefUrl) {
      if (rawRefUrl.length > MAX_CONTACT_URL_LEN) {
        return { success: false, error: "संदर्भ URL बहुत लंबा है।" };
      }
      const checked = validateOptionalSafeUrl(rawRefUrl);
      if (!checked.valid) {
        return { success: false, error: "कृपया मान्य http:// या https:// URL दर्ज करें।" };
      }
      safeRefUrl = checked.normalized;
    }

    const rate = await checkPublicRateLimit("contact", email, 5, 10 * 60 * 1000);
    if (!rate.allowed) {
      return {
        success: false,
        error: "बहुत अधिक प्रयास किए गए हैं। कृपया कुछ मिनट बाद पुनः प्रयास करें।",
      };
    }

    // Preserve structured optional context inside content without needing any DB migration
    const contextLines: string[] = [];
    if (rawOrg) contextLines.push(`संस्था / संगठन: ${rawOrg}`);
    if (safeRefUrl) contextLines.push(`संदर्भ URL: ${safeRefUrl}`);
    const finalContent =
      contextLines.length > 0 ? `${contextLines.join("\n")}\n\n${content}` : content;

    const cleanSubject = subject ? subject.slice(0, MAX_CONTACT_SUBJECT_LEN) : `संपर्क संदेश: ${category}`;
    const insertPayload = {
      type: "contact",
      category,
      name,
      email,
      mobile: mobile || null,
      subject: cleanSubject,
      content: finalContent,
      status: "New",
    };

    const supabase = await createClient();
    const { data: inserted, error } = await supabase
      .from("contact_messages")
      .insert(insertPayload)
      .select("id, created_at")
      .single();

    if (error || !inserted) {
      console.error("createContactMessage database error:", error?.code || error?.message);
      return { success: false, error: "संदेश भेजने में विफल। कृपया पुनः प्रयास करें।" };
    }

    try {
      revalidatePath("/admin/contact-messages");
      revalidatePath("/admin");
    } catch {
      // Ignored outside request context
    }

    const isUrgent = category.toLowerCase().includes("urgent") || rawCategoryId === "correction";
    if (isUrgent) {
      notifyContactMessageHighPriority(inserted.id, name).catch(() => {});
    } else {
      notifyContactMessage(inserted.id, name, cleanSubject).catch(() => {});
    }

    return {
      success: true,
      id: inserted.id,
      referenceId: formatContactReference(inserted.id, inserted.created_at),
    };
  } catch (err: unknown) {
    console.error("Exception in createContactMessage:", err instanceof Error ? err.message : "unknown");
    return { success: false, error: "सर्वर त्रुटि।" };
  }
}

export async function getContactMessages(options?: {
  status?: string;
  category?: string;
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

    if (options?.category && options.category.toUpperCase() !== "ALL") {
      const labels = getCategoryFilterLabels(options.category);
      if (labels.length === 1) {
        query = query.eq("category", labels[0]);
      } else if (labels.length > 1) {
        query = query.in("category", labels);
      }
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

/**
 * Adds a strictly private internal administrative note to contact_messages.replies JSONB.
 * Never exposed publicly or sent automatically as an email response.
 */
export async function addContactInternalNote(
  id: string,
  noteBody: string
): Promise<{ success: boolean; data?: ContactMessageRecord; error?: string }> {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) return { success: false, error: "अनधिकृत पहुँच।" };
    if (!isUuid(id)) return { success: false, error: "अमान्य संदेश ID।" };

    const cleanNote = String(noteBody || "").trim().slice(0, 2000);
    if (!cleanNote) return { success: false, error: "कृपया टिप्पणी लिखें।" };

    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    const actorId = authData?.user?.id || "";

    let actorName = "Admin";
    if (actorId) {
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("name")
        .eq("id", actorId)
        .maybeSingle();
      if (prof?.name) actorName = prof.name;
    }

    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from("contact_messages")
      .select("id, replies")
      .eq("id", id)
      .single();

    if (fetchErr || !existing) {
      return { success: false, error: "संदेश नहीं मिला।" };
    }

    const currentReplies = Array.isArray(existing.replies) ? existing.replies : [];
    const nextReplies = [
      ...currentReplies,
      {
        kind: "internal_note",
        author_id: actorId,
        author_name: actorName,
        body: cleanNote,
        created_at: new Date().toISOString(),
      } satisfies ContactInternalNoteEntry,
    ];

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("contact_messages")
      .update({ replies: nextReplies })
      .eq("id", id)
      .select("id, type, category, name, email, mobile, subject, content, status, replies, created_at")
      .single();

    if (updateErr || !updated) {
      return { success: false, error: "आंतरिक नोट सहेजा नहीं जा सका।" };
    }

    await logGovernanceAction("CONTACT_INTERNAL_NOTE_ADDED", "contact_messages", id, {});
    revalidatePath("/admin/contact-messages");
    return { success: true, data: updated as ContactMessageRecord };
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
      return {
        success: false,
        stats: { total: 0, newCount: 0, inProgressCount: 0, resolvedCount: 0, todayCount: 0 },
      };
    }

    const istStart = new Date();
    const istDate = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Asia/Kolkata",
    }).format(istStart);
    const todayIso = new Date(`${istDate}T00:00:00+05:30`).toISOString();

    const [totalRes, newRes, inProgressRes, resolvedRes, todayRes] = await Promise.all([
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
        .eq("status", "In Progress")
        .not("category", "like", "chaupal:%"),
      supabaseAdmin
        .from("contact_messages")
        .select("id", { count: "exact", head: true })
        .eq("status", "Resolved")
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
        inProgressCount: inProgressRes.count ?? 0,
        resolvedCount: resolvedRes.count ?? 0,
        todayCount: todayRes.count ?? 0,
      },
    };
  } catch {
    return {
      success: false,
      stats: { total: 0, newCount: 0, inProgressCount: 0, resolvedCount: 0, todayCount: 0 },
    };
  }
}
