import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, hasAnyRole } from "@/lib/rbacService";

/**
 * Server-side fail-closed authorization guard for privileged /admin subtrees.
 * Direct URL navigation by unauthorized or suspended accounts always redirects server-side.
 */
export async function requireAdminRoles(
  allowedRoles: Array<"founder" | "admin" | "editor">,
  redirectTo = "/admin"
) {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?redirect_to=${encodeURIComponent(redirectTo)}`);
  }
  const allowed = await hasAnyRole(allowedRoles);
  if (!allowed) {
    redirect("/unauthorized");
  }
  return user;
}
