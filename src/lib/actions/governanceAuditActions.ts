import "server-only";
import { createClient } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isUuid } from "@/lib/security/safe";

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

    const REDACTED_KEYS = new Set(["password", "token", "access_token", "refresh_token", "secret", "api_key", "authorization", "cookie"]);
    const sanitizedEntries = Object.entries(metadata || {}).filter(
      ([key]) => !REDACTED_KEYS.has(key.toLowerCase())
    );
    const safeDetails: Record<string, unknown> = {
      ...Object.fromEntries(sanitizedEntries),
      actor_name: profile?.name || "Unknown User",
    };
    // `entity_id` is a uuid column; keys such as "global" or a slot code go into details.
    const entityUuid = entity_id && isUuid(entity_id) ? entity_id : null;
    if (entity_id && !entityUuid) safeDetails.entity_ref = entity_id;

    const { error } = await supabaseAdmin.from("governance_audit_logs").insert([
      {
        actor_id: user.id,
        action_type: String(action).slice(0, 100),
        entity_type: String(entity_type).slice(0, 100),
        entity_id: entityUuid,
        details: safeDetails,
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
