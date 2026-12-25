"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid } from "@/lib/security/safe";
import { logGovernanceAction } from "./governanceAuditActions";

export async function getAnnouncements() {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("announcements")
    .select("id, title, content, status, is_pinned, expires_at, published_at, created_by, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Failed to fetch announcements:", error.code || error.message);
    return [];
  }
  return data || [];
}

export async function createAnnouncement(
  title: string,
  content: string,
  status: "draft" | "published",
  isPinned: boolean,
  expiresAt: string | null
) {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Only Founders and Admins can create platform announcements.");

  const cleanTitle = typeof title === "string" ? title.trim().slice(0, 200) : "";
  const cleanContent = typeof content === "string" ? content.trim().slice(0, 5000) : "";
  if (!cleanTitle || !cleanContent) throw new Error("Title and content are required.");
  if (status !== "draft" && status !== "published") throw new Error("Invalid announcement status.");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!authData?.user) throw new Error("Unauthenticated");

  const { data, error } = await supabase
    .from("announcements")
    .insert([
      {
        title: cleanTitle,
        content: cleanContent,
        status,
        is_pinned: Boolean(isPinned),
        expires_at: expiresAt || null,
        published_at: status === "published" ? new Date().toISOString() : null,
        created_by: authData.user.id,
      },
    ])
    .select("id")
    .single();

  if (error || !data) {
    throw new Error("Database error while creating announcement");
  }

  await logGovernanceAction("announcement_created", "announcement", data.id, {
    title: cleanTitle,
    status,
    isPinned: Boolean(isPinned),
  });

  revalidatePath("/admin");
  return true;
}

export async function updateAnnouncementStatus(id: string, newStatus: "draft" | "published" | "archived") {
  if (!isUuid(id)) throw new Error("Invalid announcement ID");
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized action.");
  if (!["draft", "published", "archived"].includes(newStatus)) {
    throw new Error("Invalid status.");
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!authData?.user) throw new Error("Unauthenticated");

  const updatePayload: Record<string, unknown> = { status: newStatus };
  if (newStatus === "published") {
    updatePayload.published_at = new Date().toISOString();
  }

  const { error } = await supabase.from("announcements").update(updatePayload).eq("id", id);
  if (error) throw new Error("Failed to update announcement");

  await logGovernanceAction("announcement_status_updated", "announcement", id, { newStatus });
  revalidatePath("/admin");
  return true;
}
