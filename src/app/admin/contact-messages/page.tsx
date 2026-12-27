import { redirect } from "next/navigation";
import { hasPermission } from "@/domains/users/permissions";
import { getCurrentUserRoles } from "@/lib/rbacService";
import ContactMessagesClient from "./ContactMessagesClient";

export const dynamic = "force-dynamic";

export default async function ContactMessagesPage() {
  const roles = await getCurrentUserRoles();
  const canManageContactMessages = roles.some((role) =>
    hasPermission(role.name, "manage_contact_messages")
  );

  if (!canManageContactMessages) {
    redirect("/unauthorized");
  }

  return <ContactMessagesClient />;
}
