"use server";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";

export async function getSystemMetrics() {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    throw new Error("Unauthorized to access system metrics");
  }

  const [
    usersRes,
    staffRes,
    auditRes,
    publishedRes,
    pendingRes,
    reportsRes,
  ] = await Promise.all([
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
    supabaseAdmin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .in("role", ["Founder", "Admin", "Editor", "founder", "admin", "editor"]),
    supabaseAdmin.from("governance_audit_logs").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("articles").select("id", { count: "exact", head: true }).eq("status", "Published"),
    supabaseAdmin
      .from("articles")
      .select("id", { count: "exact", head: true })
      .in("status", ["Submitted", "Revision Requested", "Under Review"]),
    supabaseAdmin.from("reports").select("id", { count: "exact", head: true }).ilike("status", "open"),
  ]);

  return {
    totalUsers: usersRes.count ?? 0,
    activeRolesAssigned: staffRes.count ?? 0,
    auditEvents: auditRes.count ?? 0,
    publishedArticles: publishedRes.count ?? 0,
    pendingReviews: pendingRes.count ?? 0,
    openReports: reportsRes.count ?? 0,
  };
}

export async function getFounderDashboardStats() {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    throw new Error("Unauthorized to access founder dashboard stats");
  }

  const [
    usersRes,
    articlesRes,
    pendingRes,
    groupsRes,
    commentsRes,
    auditRes,
  ] = await Promise.all([
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("articles").select("id", { count: "exact", head: true }),
    supabaseAdmin
      .from("articles")
      .select("id", { count: "exact", head: true })
      .in("status", ["Submitted", "Revision Requested", "Under Review"]),
    supabaseAdmin.from("chaupal_groups").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("comments").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("governance_audit_logs").select("id", { count: "exact", head: true }),
  ]);

  return {
    totalUsers: usersRes.count ?? 0,
    totalArticles: articlesRes.count ?? 0,
    totalCommunities: groupsRes.count ?? 0,
    totalComments: commentsRes.count ?? 0,
    totalAuditEvents: auditRes.count ?? 0,
    pendingReviews: pendingRes.count ?? 0,
  };
}
