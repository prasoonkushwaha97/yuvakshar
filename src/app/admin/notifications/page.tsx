import React from "react";
import { getAdminNotifications } from "@/lib/actions/notificationActions";
import { getNotificationAdminOverview } from "@/lib/actions/notificationCampaignActions";
import NotificationsManager from "@/components/founder/notifications/NotificationsManager";
import AdminNotificationManager from "@/components/notifications/AdminNotificationManager";
import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentUserRoles } from "@/lib/rbacService";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Notifications – Yuvakshar Admin",
  description: "Unified notifications inbox, campaigns, and delivery rules.",
};

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect_to=/admin/notifications");

  const roles = await getCurrentUserRoles();
  const roleSlug = roles.length > 0 ? roles[0].slug : "";
  if (!["founder", "admin", "editor"].includes(roleSlug)) {
    redirect("/unauthorized");
  }

  const [{ data: notifications, count }, overview] = await Promise.all([
    getAdminNotifications({ limit: 25, sort: "newest" }),
    getNotificationAdminOverview().catch(() => null),
  ]);

  return (
    <div className="space-y-8">
      <NotificationsManager
        initialNotifications={notifications || []}
        userRole={roleSlug}
        totalCount={count ?? 0}
      />

      {overview && <AdminNotificationManager initialOverview={overview} />}
    </div>
  );
}
