import React from "react";
import { getMagazineIssueById } from "@/lib/actions/magazineActions";
import { hasPermission } from "@/lib/rbacService";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import IssueBuilder from "@/components/founder/magazine/IssueBuilder";

export const dynamic = "force-dynamic";

export default async function MagazineBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const canAccess = await hasPermission("manage_system");
  if (!canAccess) redirect("/unauthorized");

  const { id } = await params;
  const issue = await getMagazineIssueById(id);
  if (!issue) redirect("/admin/magazine");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--admin-border)] pb-5">
        <div className="space-y-1.5">
          <Link
            href="/admin/magazine"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>पत्रिका स्टूडियो / Magazine Studio</span>
          </Link>
          <h1 className="font-serif text-2xl font-semibold text-[var(--admin-text)]">
            {issue.title}
          </h1>
          <p className="text-sm text-[var(--admin-text-muted)]">
            अनुभाग व्यवस्थित करें और विषय-सूची तैयार करें।
          </p>
        </div>
        <span className="inline-flex w-fit items-center rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-3 py-1 text-xs font-medium text-[var(--admin-text)] capitalize">
          {issue.status.replace("_", " ")}
        </span>
      </div>

      <IssueBuilder initialIssue={issue} />
    </div>
  );
}
