import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * Legacy `/magazine` listing now redirects to the unified `/publications` hub
 * filtered to the `magazine` category so existing links never break.
 * Individual reader URLs (`/magazine/[issue]` and `/magazine/read/[issue]`) remain intact.
 */
export default function LegacyMagazineRedirectPage() {
  redirect("/publications?category=magazine");
}
