import "server-only";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * Internal server-only governance audit logger (not exposed as a public Server Action
 * so clients cannot forge audit records).
 */
export async function logGovernanceAction(
  action: string,
  entity_type: string,
  entity_id: string | null = null,
  metadata: Record<string, unknown> = {}
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

    if (!user) {
      return false;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("name")
      .eq("id", user.id)
      .maybeSingle();

    const safeMetadata: Record<string, unknown> = {
      ...metadata,
      user_name: profile?.name || "Unknown User",
    };

    const { error } = await supabaseAdmin.from("governance_audit_logs").insert([
      {
        action: String(action).slice(0, 100),
        entity_type: String(entity_type).slice(0, 100),
        entity_id,
        performed_by: user.id,
        metadata: safeMetadata,
      },
    ]);

    if (error) {
      console.error("logGovernanceAction error:", error.code || error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Exception in logGovernanceAction:", err instanceof Error ? err.message : "unknown");
    return false;
  }
}
