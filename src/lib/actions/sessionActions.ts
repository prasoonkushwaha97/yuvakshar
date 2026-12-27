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

export interface LoginHistoryRow {
  id: string;
  loginTime: string;
  success: boolean;
  deviceInfo: string;
  location: string;
}

export async function getMySessionOverview(): Promise<{
  session: CurrentSessionInfo | null;
  loginHistory: LoginHistoryRow[];
}> {
  const user = await getCurrentUser();
  if (!user) return { session: null, loginHistory: [] };
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) return { session: null, loginHistory: [] };

  const supabase = await createClient();
  const [aal, factorsRes, historyRes] = await Promise.all([
    getAuthAssuranceLevel(),
    supabase.auth.mfa.listFactors().catch(() => ({ data: { totp: [] } })),
    supabase
      .from("user_login_history")
      .select("id, login_time, success, device_info, location")
      .eq("user_id", user.id)
      .order("login_time", { ascending: false })
      .limit(20),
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
    loginHistory: (historyRes.data || []).map((row) => ({
      id: String(row.id),
      loginTime: String(row.login_time || ""),
      success: Boolean(row.success),
      deviceInfo: String(row.device_info || "—"),
      location: String(row.location || "—"),
    })),
  };
}
