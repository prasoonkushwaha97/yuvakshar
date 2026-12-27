import React from "react";
import { getMySessionOverview } from "@/lib/actions/sessionActions";
import SessionManagerClient from "@/components/admin/sessions/SessionManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminSessionsPage() {
  const { session, loginHistory } = await getMySessionOverview();
  return <SessionManagerClient session={session} loginHistory={loginHistory} />;
}
