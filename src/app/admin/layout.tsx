import React from "react";
import { redirect } from "next/navigation";
import { Manrope } from "next/font/google";
import {
  canPublishMagazineIssue,
  getCurrentUser,
  getCurrentUserRoles,
  hasAnyRole,
} from "@/lib/rbacService";
import { createClient } from "@/utils/supabase/server";
import { getAdminShellBadges } from "@/lib/actions/adminShellActions";
import { AdminProviders, type AdminSessionUser } from "@/components/admin/providers/AdminProviders";
import { AdminShell } from "@/components/admin/shell/AdminShell";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata = {
  title: "Yuvakshar Newsroom CMS",
  description: "Yuvakshar Enterprise Newsroom Administration Platform",
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect_to=/admin");
  }

  const isAuthorized = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isAuthorized) {
    redirect("/unauthorized");
  }

  const supabase = await createClient();
  const [roles, profileRes, badges, canPublishMag] = await Promise.all([
    getCurrentUserRoles(),
    supabase
      .from("profiles")
      .select("name, username, avatar_url, role, status")
      .eq("id", user.id)
      .maybeSingle(),
    getAdminShellBadges(),
    canPublishMagazineIssue(),
  ]);

  const roleObj = roles[0];
  if (!roleObj || !profileRes.data || (profileRes.data.status || "active").toLowerCase() !== "active") {
    redirect("/unauthorized");
  }

  const sessionUser: AdminSessionUser = {
    id: user.id,
    name: profileRes.data.name || user.email?.split("@")[0] || "Staff",
    email: user.email || "",
    username: profileRes.data.username || "",
    role: (roleObj.name as AdminSessionUser["role"]) || "Editor",
    roleSlug: (roleObj.slug as AdminSessionUser["roleSlug"]) || "editor",
    avatarUrl: profileRes.data.avatar_url || null,
    canPublishMagazine: canPublishMag,
  };

  return (
    <div className={`${manrope.variable} nola-cms-root`}>
      <AdminProviders user={sessionUser} initialBadges={badges}>
        <AdminShell>{children}</AdminShell>
      </AdminProviders>
    </div>
  );
}
