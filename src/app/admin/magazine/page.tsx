import React from "react";
import Image from "next/image";
import Link from "next/link";
import { getMagazineIssues } from "@/lib/actions/magazineActions";
import { hasPermission } from "@/lib/rbacService";
import { redirect } from "next/navigation";
import CreateIssueModal from "@/components/founder/magazine/CreateIssueModal";
import { MagazineIssue } from "@/types/content";

export const dynamic = "force-dynamic";

export default async function MagazineDashboard() {
  const canAccess = await hasPermission("manage_system");
  if (!canAccess) redirect("/admin/unauthorized");

  let issues: MagazineIssue[] = [];
  try {
    issues = (await getMagazineIssues()) || [];
  } catch (err) {
    console.error("Error fetching magazine issues:", err);
  }

  const publishedCount = issues.filter((i) => i.status === "published").length;
  const draftCount = issues.filter((i) => i.status === "draft").length;
  const readyCount = issues.filter((i) => i.status === "ready").length;

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-slate-200 dark:border-slate-800 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md text-xs font-mono font-semibold uppercase tracking-wider">
              Magazine Workflow
            </span>
          </div>
          <h1 className="text-3xl font-serif font-bold text-slate-900 dark:text-white tracking-tight mt-1.5">
            Magazine Issues Catalog
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Publish digital editions, manage metadata, compile articles with Issue Builder, and attach optional PDF archives.
          </p>
        </div>

        <CreateIssueModal />
      </div>

      {/* Stats Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Editions</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{issues.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Published</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{publishedCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Ready for Review</p>
          <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">{readyCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Drafts</p>
          <p className="text-2xl font-bold text-slate-700 dark:text-slate-300 mt-1">{draftCount}</p>
        </div>
      </div>

      {/* Grid of Magazine Issues */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {issues.map((issue) => {
          const coverUrl = issue.cover_image_url || issue.cover_image;
          const pdfFileUrl = issue.pdf_url || issue.pdf_source_url;

          return (
            <div
              key={issue.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col group hover:shadow-xl transition-all duration-300"
            >
              {/* Cover Header Image */}
              <div className="h-56 bg-slate-100 dark:bg-slate-800 relative overflow-hidden flex items-center justify-center">
                {coverUrl ? (
                  <Image
                    src={coverUrl}
                    alt={issue.title}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center text-slate-400 dark:text-slate-500">
                    <svg className="w-12 h-12 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.2}
                        d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                      />
                    </svg>
                    <span className="text-xs font-semibold">No Cover Image</span>
                    <span className="text-[10px] mt-0.5 opacity-75">Click Edit Details to upload</span>
                  </div>
                )}

                {/* Status Badge */}
                <div className="absolute top-3 right-3">
                  <span
                    className={`px-3 py-1 text-xs rounded-full font-bold shadow-md backdrop-blur-md uppercase tracking-wider ${
                      issue.status === "published"
                        ? "bg-emerald-500/90 text-white"
                        : issue.status === "ready"
                        ? "bg-blue-500/90 text-white"
                        : "bg-slate-700/90 text-white"
                    }`}
                  >
                    {issue.status}
                  </span>
                </div>

                {/* PDF Pill if present */}
                {pdfFileUrl && (
                  <div className="absolute bottom-3 left-3">
                    <span className="px-2.5 py-1 text-[11px] font-semibold bg-slate-900/80 text-white rounded-lg backdrop-blur-md flex items-center gap-1 shadow">
                      <svg className="w-3.5 h-3.5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                        />
                      </svg>
                      PDF {issue.page_count ? `(${issue.page_count} Pages)` : "Attached"}
                    </span>
                  </div>
                )}
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1">
                    <span>Vol {issue.volume ?? 1}</span>
                    <span>&bull;</span>
                    <span>Issue {issue.issue_number ?? 1}</span>
                  </div>

                  <h3 className="font-serif font-bold text-lg text-slate-900 dark:text-white line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                    {issue.title}
                  </h3>

                  {issue.editorial_note && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2 italic">
                      &ldquo;{issue.editorial_note}&rdquo;
                    </p>
                  )}
                </div>

                {/* Footer Action Bar */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/admin/magazine/builder/${issue.id}`}
                      className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold rounded-lg transition shadow-sm flex items-center gap-1"
                    >
                      Open Builder &rarr;
                    </Link>

                    <Link
                      href={`/admin/magazine/edit/${issue.id}`}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg transition"
                    >
                      Edit Details
                    </Link>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono pt-1">
                    <span>Slug: /{issue.slug}</span>
                    <span>{issue.created_at ? new Date(issue.created_at).toLocaleDateString() : ""}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {issues.length === 0 && (
        <div className="text-center py-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 space-y-4 max-w-lg mx-auto shadow-sm">
          <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto text-slate-400">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-xl font-serif font-bold text-slate-900 dark:text-white">No Magazine Issues Yet</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Create your first digital magazine issue to start compiling articles and publishing monthly editions.
            </p>
          </div>
          <div className="pt-2">
            <CreateIssueModal />
          </div>
        </div>
      )}
    </div>
  );
}
