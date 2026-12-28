"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AlertCircle, ArrowRight, Loader2, ShieldCheck, X } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import {
  classifySupabaseMfaError,
  isMfaRequiredResult,
  isValidTotpCode,
  type MfaActionMetadata,
} from "@/lib/security/mfaError";
import { type AdminLocale } from "@/lib/admin/i18n";

interface VerifiedFactor {
  id: string;
  friendlyName: string;
}

interface PendingMfaRequest {
  meta: MfaActionMetadata;
  resolve: (verified: boolean) => void;
}

interface MfaStepUpContextValue {
  requestStepUp: (meta: MfaActionMetadata) => Promise<boolean>;
  runWithMfaRetry: <T>(
    meta: MfaActionMetadata,
    action: () => Promise<T>
  ) => Promise<T | { success: false; cancelled: true; ok?: false; error?: undefined; errorEn?: undefined }>;
}

const MfaStepUpContext = createContext<MfaStepUpContextValue | null>(null);

export function useMfaStepUp(): MfaStepUpContextValue {
  const ctx = useContext(MfaStepUpContext);
  if (!ctx) {
    throw new Error("useMfaStepUp must be used inside <MfaStepUpProvider>.");
  }
  return ctx;
}

export function MfaStepUpProvider({
  locale,
  children,
}: {
  locale: AdminLocale;
  children: React.ReactNode;
}) {
  const hi = locale === "hi";
  const [request, setRequest] = useState<PendingMfaRequest | null>(null);
  const [factors, setFactors] = useState<VerifiedFactor[]>([]);
  const [selectedFactorId, setSelectedFactorId] = useState<string>("");
  const [loadingFactors, setLoadingFactors] = useState(false);
  const [noFactorEnrolled, setNoFactorEnrolled] = useState(false);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const inFlightRef = useRef(false);

  const settle = useCallback((verified: boolean) => {
    setCode("");
    setErrorMsg(null);
    setVerifying(false);
    inFlightRef.current = false;
    setRequest((prev) => {
      prev?.resolve(verified);
      return null;
    });
  }, []);

  const requestStepUp = useCallback((meta: MfaActionMetadata): Promise<boolean> => {
    return new Promise((resolve) => {
      setCode("");
      setErrorMsg(null);
      setNoFactorEnrolled(false);
      setFactors([]);
      setSelectedFactorId("");
      setRequest({ meta, resolve });
    });
  }, []);

  // Load verified TOTP factors whenever the dialog opens
  useEffect(() => {
    if (!request) return;
    let active = true;
    const loadFactors = async () => {
      setLoadingFactors(true);
      try {
        const aalRes = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (!active) return;
        if (aalRes.data?.currentLevel === "aal2") {
          settle(true);
          return;
        }
        const { data, error } = await supabase.auth.mfa.listFactors();
        if (!active) return;
        if (error) {
          setErrorMsg(
            hi
              ? "प्रमाणक कारक लोड नहीं किए जा सके। कृपया पुनः प्रयास करें।"
              : "Could not load authenticator factors. Please try again."
          );
          return;
        }
        const verified = (data?.totp || [])
          .filter((f) => f.status === "verified")
          .map((f, idx) => ({
            id: f.id,
            friendlyName:
              f.friendly_name ||
              (hi ? `ऑथेंटिकेटर ऐप ${idx + 1}` : `Authenticator App ${idx + 1}`),
          }));
        if (verified.length === 0) {
          setNoFactorEnrolled(true);
          return;
        }
        setFactors(verified);
        setSelectedFactorId(verified[0].id);
        window.requestAnimationFrame(() => inputRef.current?.focus());
      } catch {
        if (!active) return;
        setErrorMsg(
          hi
            ? "नेटवर्क त्रुटि। कृपया अपना कनेक्शन जांचें और पुनः प्रयास करें।"
            : "Network error. Please check your connection and try again."
        );
      } finally {
        if (active) setLoadingFactors(false);
      }
    };
    loadFactors();
    return () => {
      active = false;
    };
  }, [request, hi, settle]);

  // Escape key dismissal
  useEffect(() => {
    if (!request) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !verifying) {
        e.preventDefault();
        settle(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [request, verifying, settle]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current || verifying) return;
    const trimmed = code.trim();
    if (!isValidTotpCode(trimmed)) {
      setErrorMsg(
        hi
          ? "कृपया अपने ऑथेंटिकेटर ऐप से 6 अंकों का वैध कोड दर्ज करें।"
          : "Please enter a valid 6-digit code from your authenticator app."
      );
      inputRef.current?.focus();
      return;
    }
    if (!selectedFactorId) {
      setErrorMsg(
        hi
          ? "कोई सत्यापित ऑथेंटिकेटर उपलब्ध नहीं है।"
          : "No verified authenticator factor is selected."
      );
      return;
    }

    inFlightRef.current = true;
    setVerifying(true);
    setErrorMsg(null);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: selectedFactorId,
        code: trimmed,
      });

      if (error) {
        const kind = classifySupabaseMfaError(error);
        const messages: Record<string, { hi: string; en: string }> = {
          invalid_code: {
            hi: "गलत या समाप्त कोड। कृपया अपने ऑथेंटिकेटर ऐप का नया 6-अंकीय कोड दर्ज करें।",
            en: "Incorrect or expired code. Please enter the latest 6-digit code from your authenticator app.",
          },
          expired_challenge: {
            hi: "सत्यापन सत्र समाप्त हो गया। कृपया नया कोड दर्ज कर पुनः प्रयास करें।",
            en: "Verification challenge expired. Please try again with a fresh code.",
          },
          session_expired: {
            hi: "आपका लॉगिन सत्र समाप्त हो गया है। कृपया पुनः साइन-इन करें।",
            en: "Your login session has expired. Please sign in again.",
          },
          rate_limited: {
            hi: "बहुत अधिक प्रयास किए गए। कृपया कुछ देर प्रतीक्षा कर पुनः प्रयास करें।",
            en: "Too many attempts. Please wait a moment before trying again.",
          },
          network_error: {
            hi: "नेटवर्क त्रुटि। कृपया अपना कनेक्शन जांचकर पुनः प्रयास करें।",
            en: "Network error. Please check your connection and try again.",
          },
          no_factor: {
            hi: "कोई सत्यापित ऑथेंटिकेटर नहीं मिला। कृपया सुरक्षा सेटिंग्स जांचें।",
            en: "No verified authenticator factor found. Please check security settings.",
          },
          unknown: {
            hi: "सत्यापन विफल रहा। कृपया नया 6-अंकीय कोड दर्ज कर पुनः प्रयास करें।",
            en: "Verification failed. Please try again with a fresh 6-digit code.",
          },
        };
        setErrorMsg(messages[kind][hi ? "hi" : "en"]);
        setCode("");
        inputRef.current?.focus();
        return;
      }

      // Sync updated AAL2 session tokens so subsequent Server Actions see AAL2 immediately
      await supabase.auth.getSession();
      const { data: aalAfter } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalAfter?.currentLevel !== "aal2") {
        setErrorMsg(
          hi
            ? "सत्र AAL2 स्तर पर सत्यापित नहीं हुआ। कृपया पुनः प्रयास करें।"
            : "Session did not reach AAL2 assurance. Please try again."
        );
        return;
      }

      settle(true);
    } catch (err) {
      const kind = classifySupabaseMfaError(err);
      setErrorMsg(
        kind === "network_error"
          ? hi
            ? "नेटवर्क त्रुटि। कृपया अपना कनेक्शन जांचें।"
            : "Network error. Please check your connection."
          : hi
            ? "सत्यापन के दौरान त्रुटि हुई। कृपया पुनः प्रयास करें।"
            : "An error occurred during verification. Please try again."
      );
    } finally {
      setVerifying(false);
      inFlightRef.current = false;
    }
  };

  const runWithMfaRetry = useCallback(
    async <T,>(
      meta: MfaActionMetadata,
      action: () => Promise<T>
    ): Promise<T | { success: false; cancelled: true; ok?: false }> => {
      const first = await action();
      if (!isMfaRequiredResult(first)) {
        return first;
      }
      const verified = await requestStepUp(meta);
      if (!verified) {
        return { success: false, ok: false, cancelled: true };
      }
      // Execute the confirmed pending action exactly once after verified AAL2
      return await action();
    },
    [requestStepUp]
  );

  const meta = request?.meta;

  return (
    <MfaStepUpContext.Provider value={{ requestStepUp, runWithMfaRetry }}>
      {children}

      {request &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mfa-stepup-heading"
            style={{ zIndex: "var(--admin-z-modal, 50)" }}
            className="fixed inset-0 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
            onClick={() => {
              if (!verifying) settle(false);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] shadow-2xl overflow-hidden"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[var(--admin-border)] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--admin-accent-soft)] text-[var(--admin-accent)]">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2
                      id="mfa-stepup-heading"
                      className="font-serif text-base font-bold text-[var(--admin-text)]"
                    >
                      {hi ? "सुरक्षा सत्यापन (MFA)" : "Security Verification (MFA)"}
                    </h2>
                    <p className="text-xs text-[var(--admin-text-muted)]">
                      {hi
                        ? "इस संवेदनशील कार्रवाई को पूरा करने के लिए अपनी पहचान सत्यापित करें।"
                        : "Verify your identity to complete this sensitive action."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => settle(false)}
                  aria-label={hi ? "बंद करें" : "Close"}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] disabled:opacity-50 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="px-5 py-4 space-y-4">
                {meta && (
                  <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/70 p-3 text-xs space-y-1.5">
                    <p className="font-semibold text-[var(--admin-text)]">{meta.actionLabel}</p>
                    {meta.targetName && (
                      <p className="text-[var(--admin-text-muted)]">
                        {hi ? "लक्षित सदस्य:" : "Target user:"}{" "}
                        <span className="font-medium text-[var(--admin-text)]">{meta.targetName}</span>
                      </p>
                    )}
                    {meta.currentRole && meta.proposedRole && (
                      <div className="flex items-center gap-1.5 pt-0.5 font-medium text-[var(--admin-text)]">
                        <span className="rounded bg-[var(--admin-surface)] px-2 py-0.5 border border-[var(--admin-border)]">
                          {meta.currentRole}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" aria-hidden="true" />
                        <span className="rounded bg-[var(--admin-accent-soft)] px-2 py-0.5 text-[var(--admin-accent)] border border-[var(--admin-accent)]/25">
                          {meta.proposedRole}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {loadingFactors ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-xs text-[var(--admin-text-muted)]">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{hi ? "प्रमाणक जांच रहे हैं..." : "Checking authenticators..."}</span>
                  </div>
                ) : noFactorEnrolled ? (
                  <div className="space-y-3 text-xs text-[var(--admin-text-muted)]">
                    <p className="leading-relaxed">
                      {hi
                        ? "आपके खाते पर कोई सत्यापित टू-फैक्टर ऑथेंटिकेटर (TOTP) सक्रिय नहीं मिला। सुरक्षा सेटिंग्स में MFA जोड़ने के बाद कृपया इस कार्रवाई को पुनः करें।"
                        : "No verified two-factor authenticator (TOTP) was found on your account. Please enroll MFA in Security Settings and retry this action."}
                    </p>
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => settle(false)}
                        className="h-9 rounded-lg border border-[var(--admin-border)] px-3.5 text-xs font-medium text-[var(--admin-text)] hover:bg-[var(--admin-surface-subtle)] cursor-pointer"
                      >
                        {hi ? "रद्द करें" : "Cancel"}
                      </button>
                      <Link
                        href="/settings/security"
                        onClick={() => settle(false)}
                        className="inline-flex h-9 items-center rounded-lg bg-[var(--admin-accent)] px-3.5 text-xs font-medium text-white hover:opacity-92"
                      >
                        {hi ? "सुरक्षा सेटिंग्स खोलें" : "Open Security Settings"}
                      </Link>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleVerify} className="space-y-4">
                    {factors.length > 1 && (
                      <div className="space-y-1">
                        <label
                          htmlFor="mfa-factor-select"
                          className="text-xs font-medium text-[var(--admin-text-muted)]"
                        >
                          {hi ? "ऑथेंटिकेटर चुनें" : "Select authenticator"}
                        </label>
                        <select
                          id="mfa-factor-select"
                          value={selectedFactorId}
                          onChange={(e) => setSelectedFactorId(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]/15"
                        >
                          {factors.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.friendlyName}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label
                        htmlFor="mfa-totp-input"
                        className="text-xs font-medium text-[var(--admin-text)]"
                      >
                        {hi
                          ? "ऑथेंटिकेटर ऐप का 6-अंकीय कोड"
                          : "6-digit authenticator code"}
                      </label>
                      <input
                        ref={inputRef}
                        id="mfa-totp-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder="000000"
                        value={code}
                        onChange={(e) => {
                          setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                          if (errorMsg) setErrorMsg(null);
                        }}
                        className="h-11 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 text-center font-mono text-xl tracking-[0.4em] text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)]/50 focus:border-[var(--admin-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]/20"
                      />
                      <p className="text-[11px] text-[var(--admin-text-muted)]">
                        {hi
                          ? "यदि आपका ऑथेंटिकेटर उपलब्ध नहीं है, तो खाता सुरक्षा सेटिंग्स देखें या अन्य अधिकृत प्रशासक से संपर्क करें।"
                          : "If your authenticator is unavailable, check account security settings or contact another authorized administrator."}
                      </p>
                    </div>

                    {errorMsg && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => settle(false)}
                        className="h-9 rounded-lg border border-[var(--admin-border)] px-3.5 text-xs font-medium text-[var(--admin-text)] hover:bg-[var(--admin-surface-subtle)] disabled:opacity-50 cursor-pointer"
                      >
                        {hi ? "रद्द करें" : "Cancel"}
                      </button>
                      <button
                        type="submit"
                        disabled={verifying || code.length !== 6}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--admin-accent)] px-4 text-xs font-semibold text-white hover:opacity-92 disabled:opacity-50 cursor-pointer"
                      >
                        {verifying && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                        <span>{hi ? "सत्यापित करें और आगे बढ़ें" : "Verify and Continue"}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </MfaStepUpContext.Provider>
  );
}
