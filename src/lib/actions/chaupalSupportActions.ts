"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid } from "@/lib/security/safe";
import { checkPublicRateLimit } from "@/lib/security/rateLimit";
import { emitNotificationEvent, emitRoleNotification } from "@/lib/server/notificationEmitter";
import { detectCoverImageFormat } from "@/lib/profile/coverPhoto";

export type AdminSupportCategory =
  | "support"
  | "complaint"
  | "appeal"
  | "security"
  | "privacy"
  | "suggestion"
  | "room_proposal"
  | "general";

export interface SupportTicketItem {
  id: string;
  category: string;
  subject: string;
  content: string;
  status: string;
  replies: Array<{ author: string; isAdmin: boolean; message: string; createdAt: string }>;
  createdAt: string;
}

const VALID_SUPPORT_CATEGORIES = new Set<AdminSupportCategory>([
  "support",
  "complaint",
  "appeal",
  "security",
  "privacy",
  "suggestion",
  "room_proposal",
  "general",
]);

/**
 * D-19: Administrative Messaging Only (NO member-to-member private messaging!).
 * Stores private member ↔ admin communication in `contact_messages` (scoped to logged-in email)
 * so it works immediately on pre-052 production AND post-052 staging without exposing private data!
 */
export async function submitAdminSupportMessage(input: {
  category: AdminSupportCategory;
  subject: string;
  message: string;
  targetPostId?: string | null;
}) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const user = authData?.user;
  if (!user) throw new Error("कृपया पहले लॉगिन करें।");

  const rate = await checkPublicRateLimit("support_msg", user.id, 6, 10 * 60 * 1000);
  if (!rate.allowed) throw new Error("कृपया कुछ मिनट बाद पुनः प्रयास करें।");

  const category = VALID_SUPPORT_CATEGORIES.has(input.category) ? input.category : "support";
  const subject = String(input.subject || "").trim().slice(0, 180);
  const message = String(input.message || "").trim().slice(0, 3500);
  if (subject.length < 3 || message.length < 10) {
    throw new Error("कृपया विषय और संदेश विस्तार से लिखें।");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("name")
    .eq("id", user.id)
    .maybeSingle();

  const dbType =
    category === "complaint" || category === "appeal"
      ? "report"
      : category === "suggestion" || category === "room_proposal"
        ? "suggestion"
        : "contact";

  const taggedContent = input.targetPostId && isUuid(input.targetPostId)
    ? `[संदर्भ पोस्ट ID: ${input.targetPostId}]\n\n${message}`
    : message;

  const { data: created, error } = await supabaseAdmin
    .from("contact_messages")
    .insert({
      type: dbType,
      category: `chaupal:${category}`,
      name: profile?.name || user.email?.split("@")[0] || "सदस्य",
      email: user.email || "member@yuvakshar.tech",
      subject,
      content: taggedContent,
      status: "New",
      replies: [],
    })
    .select("id")
    .single();

  if (error || !created) {
    console.error("submitAdminSupportMessage error:", error?.code || error?.message);
    throw new Error("संदेश भेजने में त्रुटि हुई।");
  }

  // Emit confirmation to member + alert to admins
  emitNotificationEvent({
    eventKey:
      category === "appeal"
        ? "support.appeal_received"
        : category === "room_proposal"
          ? "chaupal.room_proposal_status"
          : "support.request_received",
    recipientId: user.id,
    title:
      category === "room_proposal"
        ? "चर्चा कक्ष प्रस्ताव प्राप्त"
        : category === "appeal"
          ? "आपकी अपील प्राप्त हुई"
          : "प्रशासनिक अनुरोध प्राप्त",
    message: `"${subject}" सफलतापूर्वक प्रशासन को भेज दिया गया है।`,
    actionUrl: "/community/support",
    entityType: "support",
    entityId: created.id,
    dedupKey: `support.received:${created.id}`,
  }).catch(() => {});

  emitRoleNotification(["founder", "admin"], {
    eventKey:
      category === "room_proposal"
        ? "admin.new_room_proposal"
        : category === "appeal"
          ? "admin.new_appeal"
          : "admin.new_support_request",
    actorId: user.id,
    title:
      category === "room_proposal"
        ? "नया चर्चा कक्ष प्रस्ताव"
        : category === "appeal"
          ? "नई मॉडरेशन अपील"
          : "नया सहायता/शिकायत संदेश",
    message: `${subject}`,
    actionUrl: "/admin/community",
    entityType: "support",
    entityId: created.id,
    dedupPrefix: `admin.support:${created.id}`,
  }).catch(() => {});

  revalidatePath("/community/support");
  revalidatePath("/admin/community");
  return { success: true, id: created.id };
}

/** Member views ONLY their own administrative support requests / proposals / appeals. */
export async function getMySupportMessages(): Promise<SupportTicketItem[]> {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const user = authData?.user;
  if (!user?.email) return [];

  const { data, error } = await supabaseAdmin
    .from("contact_messages")
    .select("id, category, subject, content, status, replies, created_at")
    .eq("email", user.email)
    .like("category", "chaupal:%")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    category: String(row.category || "chaupal:support").replace(/^chaupal:/, ""),
    subject: String(row.subject || ""),
    content: String(row.content || ""),
    status: String(row.status || "New"),
    replies: Array.isArray(row.replies) ? row.replies : [],
    createdAt: row.created_at,
  }));
}

/** Admin Dashboard: list moderation reports, room proposals, appeals, and support requests. */
export async function getAdminChaupalDashboard() {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized");

  const [reportsRes, supportRes, extendedRoomsRes] = await Promise.all([
    supabaseAdmin
      .from("moderation_reports")
      .select("id, content_type, content_id, reporter_id, reason, status, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    supabaseAdmin
      .from("contact_messages")
      .select("id, type, category, name, email, subject, content, status, replies, created_at")
      .like("category", "chaupal:%")
      .order("created_at", { ascending: false })
      .limit(100),
    supabaseAdmin
      .from("chaupal_rooms")
      .select(
        "id, title, slug, description, rules, type, cover_image_url, cover_alt, cover_credit, cover_source, display_order, is_active, created_at"
      )
      .neq("type", "group")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  let rooms = extendedRoomsRes.data || [];
  let hasRoomMetadataSchema = !extendedRoomsRes.error;
  if (extendedRoomsRes.error) {
    hasRoomMetadataSchema = false;
    const baseRoomsRes = await supabaseAdmin
      .from("chaupal_rooms")
      .select("id, title, description, type, created_at")
      .neq("type", "group")
      .order("created_at", { ascending: true });
    rooms = (baseRoomsRes.data || []).map((r) => ({
      ...r,
      slug: null,
      rules: null,
      cover_image_url: null,
      cover_alt: null,
      cover_credit: null,
      cover_source: null,
      display_order: 0,
      is_active: true,
    }));
  }

  return {
    reports: reportsRes.data || [],
    supportItems: supportRes.data || [],
    rooms,
    hasRoomMetadataSchema,
  };
}

/** Admin replies to a support/appeal/proposal request & updates status + notifies member. */
export async function respondToSupportRequest(input: {
  id: string;
  replyMessage: string;
  status: "In Progress" | "Resolved" | "Archived";
}) {
  if (!isUuid(input.id)) throw new Error("अमान्य अनुरोध ID।");
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const actorId = authData?.user?.id;

  const { data: ticket } = await supabaseAdmin
    .from("contact_messages")
    .select("id, email, category, subject, replies")
    .eq("id", input.id)
    .single();
  if (!ticket) throw new Error("अनुरोध नहीं मिला।");

  const cleanReply = String(input.replyMessage || "").trim().slice(0, 2000);
  const existingReplies = Array.isArray(ticket.replies) ? ticket.replies : [];
  const nextReplies = cleanReply
    ? [
        ...existingReplies,
        {
          author: "युवाक्षर प्रशासन",
          isAdmin: true,
          message: cleanReply,
          createdAt: new Date().toISOString(),
        },
      ]
    : existingReplies;

  const { error } = await supabaseAdmin
    .from("contact_messages")
    .update({ status: input.status, replies: nextReplies })
    .eq("id", input.id);
  if (error) throw new Error("अपडेट विफल रहा।");

  // Look up member user ID by email safely via auth admin to notify them
  if (ticket.email) {
    const { data: usersPage } = await supabaseAdmin.auth.admin.listUsers({ perPage: 200 });
    const member = usersPage?.users?.find((u) => u.email?.toLowerCase() === String(ticket.email).toLowerCase());
    if (member) {
      const cat = String(ticket.category || "").replace(/^chaupal:/, "");
      emitNotificationEvent({
        eventKey:
          cat === "room_proposal"
            ? "chaupal.room_proposal_status"
            : cat === "appeal"
              ? "support.appeal_decision"
              : input.status === "Resolved"
                ? "support.request_resolved"
                : "support.admin_response",
        recipientId: member.id,
        actorId: actorId || null,
        title: `आपके अनुरोध पर प्रशासन का उत्तर: ${ticket.subject}`,
        message: cleanReply || `स्थिति अपडेट: ${input.status}`,
        actionUrl: "/community/support",
        entityType: "support",
        entityId: ticket.id,
        dedupKey: `support.reply:${ticket.id}:${nextReplies.length}`,
      }).catch(() => {});
    }
  }

  revalidatePath("/admin/community");
  revalidatePath("/community/support");
  return { success: true };
}

/** Admin creates a new permanent public discussion room. */
export async function createDiscussionRoom(input: { title: string; description: string }) {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("केवल व्यवस्थापक नया चर्चा कक्ष बना सकते हैं।");

  const title = String(input.title || "").trim().slice(0, 120);
  const description = String(input.description || "").trim().slice(0, 500);
  if (title.length < 2) throw new Error("कक्ष का शीर्षक आवश्यक है।");

  const { data, error } = await supabaseAdmin
    .from("chaupal_rooms")
    .insert({ title, description, type: "public" })
    .select("id, title, description, type, created_at")
    .single();
  if (error) throw new Error("चर्चा कक्ष बनाने में त्रुटि हुई।");

  revalidatePath("/community/discussion");
  revalidatePath("/admin/community");
  return data;
}

/** Admin updates an existing discussion room's metadata, cover, rules, order, or visibility. */
export async function updateDiscussionRoom(input: {
  id: string;
  title: string;
  description?: string | null;
  rules?: string | null;
  coverImageUrl?: string | null;
  coverAlt?: string | null;
  coverCredit?: string | null;
  coverSource?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}) {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("केवल व्यवस्थापक चर्चा कक्ष अपडेट कर सकते हैं।");
  if (!isUuid(input.id)) throw new Error("अमान्य चर्चा कक्ष ID।");

  const title = String(input.title || "").trim().slice(0, 120);
  if (title.length < 2) throw new Error("कक्ष का शीर्षक आवश्यक है।");

  const description = typeof input.description === "string"
    ? input.description.trim().slice(0, 500)
    : null;
  const rules = typeof input.rules === "string"
    ? input.rules.trim().slice(0, 2000) || null
    : undefined;
  const coverImageUrl = typeof input.coverImageUrl === "string" && input.coverImageUrl.trim()
    ? input.coverImageUrl.trim().slice(0, 1000)
    : input.coverImageUrl === null || input.coverImageUrl === ""
      ? null
      : undefined;
  const coverAlt = typeof input.coverAlt === "string"
    ? input.coverAlt.trim().slice(0, 300) || null
    : undefined;
  const coverCredit = typeof input.coverCredit === "string"
    ? input.coverCredit.trim().slice(0, 200) || null
    : undefined;
  const coverSource = typeof input.coverSource === "string"
    ? input.coverSource.trim().slice(0, 200) || null
    : undefined;

  if (coverImageUrl && !/^(\/|https?:\/\/)/i.test(coverImageUrl)) {
    throw new Error("अमान्य कवर इमेज URL।");
  }

  const extendedUpdate: Record<string, unknown> = {
    title,
    description,
    updated_at: new Date().toISOString(),
  };
  if (rules !== undefined) extendedUpdate.rules = rules;
  if (coverImageUrl !== undefined) extendedUpdate.cover_image_url = coverImageUrl;
  if (coverAlt !== undefined) extendedUpdate.cover_alt = coverAlt;
  if (coverCredit !== undefined) extendedUpdate.cover_credit = coverCredit;
  if (coverSource !== undefined) extendedUpdate.cover_source = coverSource;
  if (typeof input.displayOrder === "number" && Number.isFinite(input.displayOrder)) {
    extendedUpdate.display_order = Math.max(0, Math.floor(input.displayOrder));
  }
  if (typeof input.isActive === "boolean") {
    extendedUpdate.is_active = input.isActive;
  }

  const { data, error } = await supabaseAdmin
    .from("chaupal_rooms")
    .update(extendedUpdate)
    .eq("id", input.id)
    .select("id, title, description, type, created_at")
    .single();

  if (error) {
    // Graceful base update if Migration 070 columns aren't applied yet in production
    const baseRes = await supabaseAdmin
      .from("chaupal_rooms")
      .update({ title, description, updated_at: new Date().toISOString() })
      .eq("id", input.id)
      .select("id, title, description, type, created_at")
      .single();
    if (baseRes.error) {
      throw new Error("चर्चा कक्ष अपडेट करने में त्रुटि हुई।");
    }
    revalidatePath("/community/discussion");
    revalidatePath(`/community/discussion/${input.id}`);
    revalidatePath("/admin/community");
    return {
      ...baseRes.data,
      migrationPending: true,
    };
  }

  revalidatePath("/community/discussion");
  revalidatePath(`/community/discussion/${input.id}`);
  revalidatePath("/admin/community");
  return { ...data, migrationPending: false };
}

const ROOM_COVER_BUCKET = "yuvakshar-media";
const MAX_ROOM_COVER_BYTES = 8 * 1024 * 1024;
const ALLOWED_ROOM_COVER_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

/**
 * Founder/Admin only: validates, EXIF-rotates, crops to 16:9 (960x540 WebP),
 * and uploads a Chaupal discussion room cover photo into existing `yuvakshar-media` storage.
 */
export async function uploadDiscussionRoomCover(
  formData: FormData
): Promise<{ ok: boolean; publicUrl?: string; sizeBytes?: number; error?: string }> {
  try {
    const isAuthorized = await hasAnyRole(["founder", "admin"]);
    if (!isAuthorized) {
      return { ok: false, error: "केवल व्यवस्थापक चर्चा कक्ष की तस्वीर बदल सकते हैं।" };
    }

    const roomId = String(formData.get("roomId") || "").trim();
    if (!isUuid(roomId)) {
      return { ok: false, error: "अमान्य चर्चा कक्ष ID।" };
    }

    const rawFile = formData.get("file");
    if (!(rawFile instanceof File) || rawFile.size <= 0) {
      return { ok: false, error: "कृपया एक मान्य छवि फ़ाइल चुनें।" };
    }
    if (rawFile.size > MAX_ROOM_COVER_BYTES) {
      return { ok: false, error: "छवि का आकार 8 MB से कम होना चाहिए।" };
    }
    if (!ALLOWED_ROOM_COVER_MIMES.has(rawFile.type)) {
      return { ok: false, error: "केवल JPEG, PNG या WebP छवियाँ स्वीकार्य हैं।" };
    }

    const inputBuffer = Buffer.from(await rawFile.arrayBuffer());
    const detectedFormat = detectCoverImageFormat(new Uint8Array(inputBuffer));
    if (!detectedFormat) {
      return { ok: false, error: "अमान्य छवि फ़ाइल। कृपया सही JPEG, PNG या WebP छवि अपलोड करें।" };
    }

    let outputBuffer = inputBuffer;
    let contentType = detectedFormat === "jpeg" ? "image/jpeg" : `image/${detectedFormat}`;
    let ext = detectedFormat === "jpeg" ? "jpg" : detectedFormat;

    try {
      const sharpMod = await import("sharp");
      const sharpFn = sharpMod.default;
      outputBuffer = await sharpFn(inputBuffer)
        .rotate()
        .resize(960, 540, { fit: "cover", position: "attention" })
        .webp({ quality: 84 })
        .toBuffer();
      contentType = "image/webp";
      ext = "webp";
    } catch {
      // Fallback to validated original buffer if sharp is unavailable in runtime
    }

    const objectPath = `chaupal-rooms/${roomId}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
    const { error: uploadErr } = await supabaseAdmin.storage
      .from(ROOM_COVER_BUCKET)
      .upload(objectPath, outputBuffer, {
        contentType,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadErr) {
      console.error("uploadDiscussionRoomCover storage error:", uploadErr.message);
      return { ok: false, error: "तस्वीर अपलोड करने में त्रुटि हुई।" };
    }

    const { data: pub } = supabaseAdmin.storage.from(ROOM_COVER_BUCKET).getPublicUrl(objectPath);
    return {
      ok: true,
      publicUrl: pub.publicUrl,
      sizeBytes: outputBuffer.byteLength,
    };
  } catch (err) {
    console.error("uploadDiscussionRoomCover error:", err);
    return { ok: false, error: "तस्वीर संसाधित करने में त्रुटि हुई।" };
  }
}

/** Admin resolves a moderation report (never auto-removes solely from report count!). */
export async function resolveChaupalReport(input: {
  reportId: string;
  decision: "dismiss" | "hide_post" | "restore_post";
  notes: string;
}) {
  if (!isUuid(input.reportId)) throw new Error("अमान्य रिपोर्ट ID।");
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const moderatorId = authData?.user?.id ?? null;

  const { data: report } = await supabaseAdmin
    .from("moderation_reports")
    .select("id, content_type, content_id, reporter_id, status")
    .eq("id", input.reportId)
    .single();
  if (!report) throw new Error("रिपोर्ट नहीं मिली।");

  const cleanNotes = String(input.notes || "").trim().slice(0, 600);
  const nextStatus = input.decision === "dismiss" ? "dismissed" : "resolved";

  await supabaseAdmin
    .from("moderation_reports")
    .update({ status: nextStatus })
    .eq("id", input.reportId);

  let targetAuthorId: string | null = null;
  if (report.content_type === "chaupal_post" && isUuid(report.content_id)) {
    const { data: post } = await supabaseAdmin
      .from("chaupal_posts")
      .select("author_id")
      .eq("id", report.content_id)
      .maybeSingle();
    targetAuthorId = post?.author_id ?? null;

    if (input.decision === "hide_post") {
      await supabaseAdmin.from("chaupal_posts").update({ is_hidden: true }).eq("id", report.content_id);
    } else if (input.decision === "restore_post") {
      await supabaseAdmin.from("chaupal_posts").update({ is_hidden: false }).eq("id", report.content_id);
    }
  }

  await supabaseAdmin.from("moderation_actions").insert({
    report_id: report.id,
    content_type: report.content_type,
    content_id: report.content_id,
    action_taken: input.decision,
    moderator_id: moderatorId,
    notes: cleanNotes || null,
  });

  if (report.reporter_id) {
    emitNotificationEvent({
      eventKey: "chaupal.moderation_status",
      recipientId: report.reporter_id,
      actorId: moderatorId,
      title: "आपकी रिपोर्ट की समीक्षा पूर्ण हुई",
      message: cleanNotes || `स्थिति: ${nextStatus}`,
      actionUrl: "/notifications",
      entityType: "moderation_report",
      entityId: report.id,
      dedupKey: `mod.reporter:${report.id}:${input.decision}`,
    }).catch(() => {});
  }

  if (targetAuthorId && input.decision !== "dismiss") {
    emitNotificationEvent({
      eventKey: "chaupal.moderation_status",
      recipientId: targetAuthorId,
      actorId: moderatorId,
      title: input.decision === "hide_post" ? "आपकी पोस्ट प्रतिबंधित की गई" : "आपकी पोस्ट पुनः बहाल की गई",
      message: cleanNotes || "विस्तार या अपील हेतु सहायता केंद्र से संपर्क करें।",
      actionUrl: "/community/support",
      entityType: "chaupal_post",
      entityId: report.content_id,
      dedupKey: `mod.author:${report.id}:${input.decision}`,
    }).catch(() => {});
  }

  revalidatePath("/admin/community");
  revalidatePath("/community");
  return { success: true };
}
