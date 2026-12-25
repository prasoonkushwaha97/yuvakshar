import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { ArticleStatus } from "@/types/content";

export interface DashboardStats {
  publishedArticles: number;
  draftArticles: number;
  pendingReview: number;
  needsRevision: number;
  rejectedArticles: number;
  archivedArticles: number;
  featuredArticles: number;
  priorityAssignments: number;
  
  magazineIssues: number;
  
  totalUsers: number;
  editorialTeamMembers: number;
  communityUsers: number;
}

export const dashboardAnalyticsService = {
  async getDashboardStats(): Promise<DashboardStats> {
    const countStatus = async (status: string) => {
      const { count } = await supabaseAdmin.from('articles').select('id', { count: 'exact', head: true }).eq('status', status);
      return count || 0;
    };
    
    const countPendingReview = async () => {
      const { count } = await supabaseAdmin.from('articles').select('id', { count: 'exact', head: true }).in('status', [ArticleStatus.Submitted, ArticleStatus.RevisionRequested, ArticleStatus.UnderReview]);
      return count || 0;
    };

    const countFeatured = async () => {
      const { count } = await supabaseAdmin.from('articles').select('id', { count: 'exact', head: true }).eq('featured', true);
      return count || 0;
    };

    const countPriority = async () => {
      return 0;
    };
    
    const countMagazines = async () => {
      const { count } = await supabaseAdmin.from('magazine_issues').select('id', { count: 'exact', head: true });
      return count || 0;
    };
    
    const countTotalUsers = async () => {
      const { count } = await supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true });
      return count || 0;
    };

    const getEditorialCount = async () => {
      // Canonical RBAC source (migration 040): count from profiles.role instead of legacy user_roles
      const { count, error } = await supabaseAdmin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .in('role', ['Founder', 'Admin', 'Editor', 'founder', 'admin', 'editor']);
      if (error) return 0;
      return count || 0;
    };

    const [
      publishedArticles,
      draftArticles,
      pendingReview,
      needsRevision,
      rejectedArticles,
      archivedArticles,
      featuredArticles,
      priorityAssignments,
      magazineIssues,
      totalUsers,
      editorialTeamMembers
    ] = await Promise.all([
      countStatus(ArticleStatus.Published),
      countStatus(ArticleStatus.Draft),
      countPendingReview(),
      countStatus(ArticleStatus.RevisionRequested),
      countStatus(ArticleStatus.Rejected),
      countStatus(ArticleStatus.Archived),
      countFeatured(),
      countPriority(),
      countMagazines(),
      countTotalUsers(),
      getEditorialCount()
    ]);

    const communityUsers = Math.max(0, totalUsers - editorialTeamMembers);

    return {
      publishedArticles,
      draftArticles,
      pendingReview,
      needsRevision,
      rejectedArticles,
      archivedArticles,
      featuredArticles,
      priorityAssignments,
      magazineIssues,
      totalUsers,
      editorialTeamMembers,
      communityUsers
    };
  }
};
