"use server";

import { createClient } from "@/utils/supabase/server";
import { getAuthAssuranceLevel, getCurrentUser, hasAnyRole } from "@/lib/rbacService";

export interface CurrentSessionInfo {
  userId: string;
  email: string;
  emailConfirmedAt: string | null;
  lastSignInAt: string | null;
  createdAt: string | null;
  currentAal: string | null;
  nextAal: string | null;
  verifiedMfaCount: number;
}

export async function getMySessionOverview(): Promise<{
  session: CurrentSessionInfo | null;
}> {
  const user = await getCurrentUser();
  if (!user) return { session: null };
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) return { session: null };

  const supabase = await createClient();
  const [aal, factorsRes] = await Promise.all([
    getAuthAssuranceLevel(),
    supabase.auth.mfa.listFactors().catch(() => ({ data: { totp: [] } })),
  ]);

  const totpFactors = factorsRes?.data?.totp || [];
  const verifiedMfaCount = totpFactors.filter((f) => f.status === "verified").length;

  return {
    session: {
      userId: user.id,
      email: user.email || "",
      emailConfirmedAt: user.email_confirmed_at || null,
      lastSignInAt: user.last_sign_in_at || null,
      createdAt: user.created_at || null,
      currentAal: aal.currentLevel,
      nextAal: aal.nextLevel,
      verifiedMfaCount,
    },
  };
}
