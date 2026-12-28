import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * Legacy `/admin/magazine` now redirects to the unified `/admin/publications` workspace
 * so there is one single management listing, create button, and workflow.
 */
export default function AdminMagazineRedirectPage() {
  redirect("/admin/publications");
}
