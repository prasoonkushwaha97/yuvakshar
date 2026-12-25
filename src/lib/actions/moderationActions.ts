"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { emitUserNotification } from "@/lib/server/notificationEmitter";
import { logGovernanceAction } from "./governanceAuditActions";
import { canManageRole, isUuid, normalizeRoleSlug } from "@/lib/security/safe";
import { notifyChaupalReportResolved, notifyChaupalPostRemoved } from "@/lib/notificationService";

export async function getOpenReports() {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .select("id, reporter_id, target_type, target_id, reason, status, created_at, updated_at")
    .in("status", ["open", "under_review"])
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    console.error("Failed to fetch reports:", error.code || error.message);
    return [];
  }
  return data || [];
}

export async function moderateReport(
  reportId: string,
  action: "dismiss" | "warn" | "hide" | "suspend" | "escalate",
  notes: string
) {
  if (!isUuid(reportId)) throw new Error("Invalid report ID");
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) throw new Error("Unauthorized");

  const allowedActions = new Set(["dismiss", "warn", "hide", "suspend", "escalate"]);
  if (!allowedActions.has(action)) throw new Error("Invalid moderation action");
  const cleanNotes = typeof notes === "string" ? notes.trim().slice(0, 1000) : "";

  const supabase = await createClient();
  const { data: report, error: fetchError } = await supabase
    .from("reports")
    .select("id, target_type, target_id, status")
    .eq("id", reportId)
    .single();

  if (fetchError || !report) throw new Error("Report not found");

  let newStatus = "resolved";
  if (action === "dismiss") newStatus = "dismissed";
  if (action === "escalate") newStatus = "open";

  const { error: reportUpdateErr } = await supabase
    .from("reports")
    .update({ status: newStatus, updated_at: new Date().toISOString() })
    .eq("id", reportId);
  if (reportUpdateErr) throw new Error("Failed to update report status");

  if (action === "hide" && report.target_type === "article" && isUuid(report.target_id)) {
    const { error } = await supabase.from("articles").update({ status: "Archived" }).eq("id", report.target_id);
    if (error) throw new Error("Failed to archive reported article");
  } else if (action === "hide" && report.target_type === "comment" && isUuid(report.target_id)) {
    const { error } = await supabase.from("comments").update({ status: "hidden" }).eq("id", report.target_id);
    if (error) throw new Error("Failed to hide reported comment");
  } else if (action === "warn" && report.target_type === "user" && isUuid(report.target_id)) {
    await emitUserNotification(
      report.target_id,
      "warning",
      "Community Guideline Warning",
      `Your account has received a warning regarding recent activity.${cleanNotes ? ` Note: ${cleanNotes}` : ""}`,
      "high",
      "community"
    );
  } else if (action === "suspend" && report.target_type === "user" && isUuid(report.target_id)) {
    const isFounder = await hasAnyRole(["founder"]);
    const { data: targetProfile } = await supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", report.target_id)
      .single();

    const targetSlug = normalizeRoleSlug(targetProfile?.role);
    if (targetSlug === "founder") {
      throw new Error("Cannot suspend a Founder account.");
    }
    if (!isFounder && targetSlug && !canManageRole("admin", targetSlug)) {
      throw new Error("Cannot suspend an equal or higher ranked account.");
    }

    const { error: banErr } = await supabaseAdmin.auth.admin.updateUserById(report.target_id, {
      ban_duration: "87600h",
    });
    if (banErr) throw new Error("Failed to ban user session.");

    const { error: profErr } = await supabaseAdmin
      .from("profiles")
      .update({ status: "suspended", updated_at: new Date().toISOString() })
      .eq("id", report.target_id);
    if (profErr) throw new Error("Failed to update user status.");

    await emitUserNotification(
      report.target_id,
      "warning",
      "Account Suspended",
      `Your account has been suspended.${cleanNotes ? ` Reason: ${cleanNotes}` : ""}`,
      "critical",
      "users"
    );
  }

  await logGovernanceAction(`report_${action}`, "moderation", reportId, {
    target_type: report.target_type,
    target_id: report.target_id,
    notes: cleanNotes,
  });

  if (action === "dismiss" || action === "escalate") {
    notifyChaupalReportResolved(reportId).catch(() => {});
  } else if (action === "hide") {
    notifyChaupalPostRemoved(report.target_id ?? reportId).catch(() => {});
  }

  revalidatePath("/admin");
  return true;
}
