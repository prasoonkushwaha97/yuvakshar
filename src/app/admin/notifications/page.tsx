import React from "react";
import { getAdminNotifications } from "@/lib/actions/notificationActions";
import { getNotificationAdminOverview } from "@/lib/actions/notificationCampaignActions";
import NotificationsManager from "@/components/founder/notifications/NotificationsManager";
import AdminNotificationManager from "@/components/notifications/AdminNotificationManager";
import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentUserRoles } from "@/lib/rbacService";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "सूचना प्रबंधन – Yuvakshar Admin",
  description: "केंद्रीकृत सूचना प्रबंधन केंद्र — Web Push, इन-ऐप सूचनाएँ, अभियान और नियम।",
};

export default async function NotificationsPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?redirect_to=/admin/notifications");
  }

  const roles = await getCurrentUserRoles();
  const roleSlug = roles.length > 0 ? roles[0].slug : "";

  // Strictly allow active founder, admin, editor only (fail closed)
  if (!["founder", "admin", "editor"].includes(roleSlug)) {
    redirect("/unauthorized");
  }

  const [{ data: notifications, count }, overview] = await Promise.all([
    getAdminNotifications({ limit: 20, sort: "newest" }),
    getNotificationAdminOverview().catch(() => null),
  ]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 max-w-[1400px] mx-auto space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 dark:text-white">
          सूचना प्रबंधन
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          वेब पुश, इन-ऐप सूचनाएँ, निर्धारित अभियान और स्वचालित नियम।
        </p>
      </div>

      {overview && <AdminNotificationManager initialOverview={overview} />}

      <div className="border-t border-slate-200 dark:border-slate-800 pt-6">
        <NotificationsManager
          initialNotifications={notifications || []}
          userRole={roleSlug}
          totalCount={count ?? 0}
        />
      </div>
    </div>
  );
}
