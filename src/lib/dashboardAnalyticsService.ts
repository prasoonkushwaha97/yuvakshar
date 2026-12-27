import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getCurrentUser, getCurrentUserRoles } from "@/lib/rbacService";
import { ArticleStatus } from "@/types/content";

export interface DashboardStats {
  roleSlug: "founder" | "admin" | "editor";
  publishedArticles: number;
  draftArticles: number;
  submittedArticles: number;
  underReviewArticles: number;
  pendingReview: number;
  needsRevision: number;
  approvedArticles: number;
  scheduledArticles: number;
  rejectedArticles: number;
  archivedArticles: number;
  featuredArticles: number;
  priorityAssignments: number;

  magazineIssues: number;
  magazinePublishedIssues: number;
  delegatedEditorName: string | null;

  totalUsers: number;
  editorialTeamMembers: number;
  communityUsers: number;
  suspendedUsers: number;

  openReports: number;
  newContactMessages: number;
  auditEvents: number;
  securityEvents: number;

  myDrafts: number;
  myRecentArticles: Array<{
    id: string;
    title: string;
    status: string;
    updated_at: string;
  }>;
  recentAudit: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
  }>;
  recentNotifications: Array<{
    id: string;
    title: string;
    message: string;
    type: string;
    is_read: boolean;
    created_at: string;
  }>;
  upcomingScheduled: Array<{
    id: string;
    title: string;
    scheduled_for: string;
    status: string;
  }>;
  missingImageArticles: number;
  publicationDates: string[];
}

export const dashboardAnalyticsService = {
  async getDashboardStats(): Promise<DashboardStats> {
    const user = await getCurrentUser();
    const roles = await getCurrentUserRoles();
    const rawSlug = roles[0]?.slug || "editor";
    const roleSlug: DashboardStats["roleSlug"] =
      rawSlug === "founder" ? "founder" : rawSlug === "admin" ? "admin" : "editor";
    const isAdminOrFounder = roleSlug === "founder" || roleSlug === "admin";
    const isFounder = roleSlug === "founder";

    const countStatus = async (status: string) => {
      const { count } = await supabaseAdmin
        .from("articles")
        .select("id", { count: "exact", head: true })
        .eq("status", status);
      return count ?? 0;
    };

    const [
      publishedArticles,
      draftArticles,
      submittedArticles,
      underReviewArticles,
      needsRevision,
      approvedArticles,
      scheduledArticles,
      rejectedArticles,
      archivedArticles,
      featuredRes,
      assignmentsRes,
      magAllRes,
      magPubRes,
      delegationRes,
      usersRes,
      staffRes,
      suspendedRes,
      reportsRes,
      messagesRes,
      auditRes,
      securityRes,
      myDraftsRes,
      myRecentRes,
      recentAuditRes,
      recentNotifRes,
      upcomingRes,
      missingImageRes,
      pubDatesRes,
    ] = await Promise.all([
      countStatus(ArticleStatus.Published),
      countStatus(ArticleStatus.Draft),
      countStatus(ArticleStatus.Submitted),
      countStatus(ArticleStatus.UnderReview),
      countStatus(ArticleStatus.RevisionRequested),
      countStatus(ArticleStatus.Approved),
      countStatus(ArticleStatus.Scheduled),
      countStatus(ArticleStatus.Rejected),
      countStatus(ArticleStatus.Archived),
      supabaseAdmin.from("articles").select("id", { count: "exact", head: true }).eq("featured", true),
      supabaseAdmin
        .from("editorial_assignments")
        .select("id", { count: "exact", head: true })
        .neq("status", "Completed"),
      supabaseAdmin.from("magazine_issues").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("magazine_issues").select("id", { count: "exact", head: true }).eq("status", "published"),
      supabaseAdmin.from("magazine_publisher_delegation").select("editor_id").eq("id", 1).maybeSingle(),
      isAdminOrFounder
        ? supabaseAdmin.from("profiles").select("id", { count: "exact", head: true })
        : Promise.resolve({ count: 0 }),
      isAdminOrFounder
        ? supabaseAdmin
            .from("profiles")
            .select("id", { count: "exact", head: true })
            .in("role", ["Founder", "Admin", "Editor"])
        : Promise.resolve({ count: 0 }),
      isAdminOrFounder
        ? supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).eq("status", "suspended")
        : Promise.resolve({ count: 0 }),
      isAdminOrFounder
        ? supabaseAdmin.from("moderation_reports").select("id", { count: "exact", head: true }).eq("status", "pending")
        : Promise.resolve({ count: 0 }),
      isAdminOrFounder
        ? supabaseAdmin
            .from("contact_messages")
            .select("id", { count: "exact", head: true })
            .in("status", ["New", "NEW"])
            .not("category", "like", "chaupal:%")
        : Promise.resolve({ count: 0 }),
      isFounder
        ? supabaseAdmin.from("governance_audit_logs").select("id", { count: "exact", head: true })
        : Promise.resolve({ count: 0 }),
      isFounder
        ? supabaseAdmin.from("security_events").select("id", { count: "exact", head: true })
        : Promise.resolve({ count: 0 }),
      user
        ? supabaseAdmin
            .from("articles")
            .select("id", { count: "exact", head: true })
            .eq("author_id", user.id)
            .eq("status", ArticleStatus.Draft)
        : Promise.resolve({ count: 0 }),
      user
        ? supabaseAdmin
            .from("articles")
            .select("id, title, status, updated_at")
            .eq("author_id", user.id)
            .order("updated_at", { ascending: false })
            .limit(5)
        : Promise.resolve({ data: [] }),
      isFounder
        ? supabaseAdmin
            .from("governance_audit_logs")
            .select("id, action_type, entity_type, created_at")
            .order("created_at", { ascending: false })
            .limit(6)
        : Promise.resolve({ data: [] }),
      user
        ? supabaseAdmin
            .from("notifications")
            .select("id, title, message, type, is_read, created_at")
            .eq("recipient_id", user.id)
            .order("created_at", { ascending: false })
            .limit(5)
        : Promise.resolve({ data: [] }),
      supabaseAdmin
        .from("articles")
        .select("id, title, scheduled_for, status")
        .not("scheduled_for", "is", null)
        .in("status", [ArticleStatus.Scheduled, ArticleStatus.Approved])
        .order("scheduled_for", { ascending: true })
        .limit(5),
      supabaseAdmin
        .from("articles")
        .select("id", { count: "exact", head: true })
        .eq("status", ArticleStatus.Published)
        .or("featured_image.is.null,featured_image.eq."),
      supabaseAdmin
        .from("articles")
        .select("published_at, created_at")
        .eq("status", ArticleStatus.Published)
        .order("published_at", { ascending: false })
        .limit(300),
    ]);

    let delegatedEditorName: string | null = null;
    if (delegationRes.data?.editor_id) {
      const { data: ed } = await supabaseAdmin
        .from("profiles")
        .select("name, username")
        .eq("id", delegationRes.data.editor_id)
        .maybeSingle();
      delegatedEditorName = ed?.name || ed?.username || null;
    }

    const totalUsers = usersRes.count ?? 0;
    const editorialTeamMembers = staffRes.count ?? 0;

    return {
      roleSlug,
      publishedArticles,
      draftArticles,
      submittedArticles,
      underReviewArticles,
      pendingReview: submittedArticles + underReviewArticles + needsRevision,
      needsRevision,
      approvedArticles,
      scheduledArticles,
      rejectedArticles,
      archivedArticles,
      featuredArticles: featuredRes.count ?? 0,
      priorityAssignments: assignmentsRes.count ?? 0,
      magazineIssues: magAllRes.count ?? 0,
      magazinePublishedIssues: magPubRes.count ?? 0,
      delegatedEditorName,
      totalUsers,
      editorialTeamMembers,
      communityUsers: Math.max(0, totalUsers - editorialTeamMembers),
      suspendedUsers: suspendedRes.count ?? 0,
      openReports: reportsRes.count ?? 0,
      newContactMessages: messagesRes.count ?? 0,
      auditEvents: auditRes.count ?? 0,
      securityEvents: securityRes.count ?? 0,
      myDrafts: myDraftsRes.count ?? 0,
      myRecentArticles: (myRecentRes.data || []).map((a) => ({
        id: String(a.id),
        title: String(a.title || "Untitled"),
        status: String(a.status || "Draft"),
        updated_at: String(a.updated_at || ""),
      })),
      recentAudit: (recentAuditRes.data || []).map((a) => ({
        id: String(a.id),
        action: String(a.action_type || ""),
        entityType: String(a.entity_type || ""),
        createdAt: String(a.created_at || ""),
      })),
      recentNotifications: (recentNotifRes.data || []).map((n) => ({
        id: String(n.id),
        title: String(n.title || ""),
        message: String(n.message || ""),
        type: String(n.type || "info"),
        is_read: Boolean(n.is_read),
        created_at: String(n.created_at || ""),
      })),
      upcomingScheduled: (upcomingRes.data || []).map((s) => ({
        id: String(s.id),
        title: String(s.title || ""),
        scheduled_for: String(s.scheduled_for || ""),
        status: String(s.status || "Scheduled"),
      })),
      missingImageArticles: missingImageRes.count ?? 0,
      publicationDates: (pubDatesRes.data || [])
        .map((r) => String(r.published_at || r.created_at || ""))
        .filter(Boolean),
    };
  },
};
