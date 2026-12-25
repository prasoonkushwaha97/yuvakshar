import { redirect } from "next/navigation";

/** D-08: Never expose legacy private group content through public routes. */
export default function DeprecatedGroupDetailPage() {
  redirect("/community/discussion");
}
