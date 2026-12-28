// Pure MFA step-up error & metadata helpers (zero Next.js / alias imports for unit testability).

export const MFA_REQUIRED_CODE = "MFA_REQUIRED" as const;
export const ROLE_CONFLICT_CODE = "ROLE_CONFLICT" as const;

export interface MfaActionMetadata {
  actionLabel: string;
  description?: string;
  targetName?: string;
  currentRole?: string;
  proposedRole?: string;
}

export type MfaVerificationErrorKind =
  | "invalid_code"
  | "expired_challenge"
  | "session_expired"
  | "rate_limited"
  | "network_error"
  | "no_factor"
  | "unknown";

/**
 * Strictly checks machine-readable error code (never matches Hindi/English prose strings).
 */
export function isMfaRequiredResult(result: unknown): boolean {
  if (!result || typeof result !== "object") return false;
  return (result as { code?: unknown }).code === MFA_REQUIRED_CODE;
}

/**
 * Strictly checks for stale target role conflicts detected during MFA step-up.
 */
export function isRoleConflictResult(result: unknown): boolean {
  if (!result || typeof result !== "object") return false;
  return (result as { code?: unknown }).code === ROLE_CONFLICT_CODE;
}

/**
 * Validates a 6-digit numeric TOTP authenticator code.
 */
export function isValidTotpCode(code: string): boolean {
  return /^\d{6}$/.test(code.trim());
}

/**
 * Classifies Supabase MFA verification errors into safe, localized UI categories
 * without exposing raw stack traces or sensitive secrets.
 */
export function classifySupabaseMfaError(err: unknown): MfaVerificationErrorKind {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err !== null && "message" in err
        ? String((err as { message?: unknown }).message || "")
        : String(err || "");
  const msg = raw.toLowerCase();

  if (msg.includes("rate") || msg.includes("too many") || msg.includes("429")) {
    return "rate_limited";
  }
  if (msg.includes("expired") && msg.includes("challenge")) {
    return "expired_challenge";
  }
  if (msg.includes("session") || msg.includes("jwt") || msg.includes("not authenticated") || msg.includes("401")) {
    return "session_expired";
  }
  if (msg.includes("network") || msg.includes("fetch") || msg.includes("timeout")) {
    return "network_error";
  }
  if (msg.includes("factor") && (msg.includes("not found") || msg.includes("no "))) {
    return "no_factor";
  }
  if (
    msg.includes("invalid") ||
    msg.includes("totp") ||
    msg.includes("verification failed") ||
    msg.includes("code")
  ) {
    return "invalid_code";
  }
  return "unknown";
}
