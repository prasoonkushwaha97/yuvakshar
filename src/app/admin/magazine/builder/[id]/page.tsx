import { getMagazineIssueById } from "@/lib/actions/magazineActions";
import { getIssueBlocks, getComposerRevisions, getComposerComments, getComposerActivity } from "@/lib/actions/magazineComposerActions";
import { getArticles, getAuthorsForSelect } from "@/lib/actions/articleActions";
import { getCategories } from "@/lib/actions/categoryActions";
import { hasPermission } from "@/lib/rbacService";
import { redirect } from "next/navigation";
import DigitalMagazineComposer from "@/components/founder/magazine/composer/DigitalMagazineComposer";

export const dynamic = "force-dynamic";

export default async function MagazineBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const canAccess = await hasPermission("manage_system");
  if (!canAccess) redirect("/admin/unauthorized");

  const { id } = await params;
  const issue = await getMagazineIssueById(id);
  if (!issue) redirect("/admin/magazine");

  // Fetch relational data for Digital Magazine Composer
  const [initialBlocks, categories, authors, articleRes, initialRevisions, initialComments, initialActivity] = await Promise.all([
    getIssueBlocks(id),
    getCategories().catch(() => []),
    getAuthorsForSelect().catch(() => []),
    getArticles({}, { page: 1, limit: 100, sortBy: "created_at", sortOrder: "desc" }).catch(() => ({ data: [] })),
    getComposerRevisions(id).catch(() => []),
    getComposerComments(id).catch(() => []),
    getComposerActivity(id).catch(() => []),
  ]);

  const availableArticles = (articleRes as any)?.data || (Array.isArray(articleRes) ? articleRes : []);

  return (
    <DigitalMagazineComposer
      initialIssue={issue}
      initialBlocks={initialBlocks}
      categories={categories}
      authors={authors}
      availableArticles={availableArticles}
      initialRevisions={initialRevisions}
      initialComments={initialComments}
      initialActivity={initialActivity}
    />
  );
}
