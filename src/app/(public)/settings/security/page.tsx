"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  getUserSettings,
  getUserLoginHistory,
  logSecurityEvent,
} from "@/lib/actions/settingsActions";
import { supabase } from "@/lib/supabaseClient";
import { useCms } from "@/store/CmsContext";
import { getRoleLabelHi, normalizeRoleSlug } from "@/lib/security/safe";
import { validateStrongPassword } from "@/lib/security/passwordPolicy";
import {
  Lock,
  Monitor,
  Clock,
  ShieldCheck,
  ShieldAlert,
  AlertCircle,
  CheckCircle2,
  RotateCw,
  Eye,
  EyeOff,
  LogOut,
  Trash2,
} from "lucide-react";
import { useLanguage } from "@/store/LanguageContext";

interface LoginHistoryItem {
  id: string;
  ip_address?: string | null;
  location?: string | null;
  device_info?: string | null;
  login_time: string;
  success?: boolean | null;
}

interface MfaFactorItem {
  id: string;
  friendly_name?: string;
  status: string;
  factor_type: string;
}

export default function SecuritySettingsPage() {
  const router = useRouter();
  const { currentUser, logoutUser, logoutAllDevices } = useCms();
  const { t, locale } = useLanguage();
  const isHi = locale !== "en";

  const [loginHistory, setLoginHistory] = useState<LoginHistoryItem[]>([]);
  const [mfaFactors, setMfaFactors] = useState<MfaFactorItem[]>([]);
  const [mfaEnrollment, setMfaEnrollment] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaMessage, setMfaMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [isRevokingSessions, setIsRevokingSessions] = useState(false);
  const [sessionMessage, setSessionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const roleSlug = normalizeRoleSlug(currentUser?.role) || "member";
  const roleLabelHi = getRoleLabelHi(currentUser?.role);
  const isPrivilegedRole = roleSlug === "founder" || roleSlug === "admin" || roleSlug === "editor";

  const loadMfaFactors = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (!error && data?.totp) {
        setMfaFactors(data.totp as MfaFactorItem[]);
      }
    } catch {
      // MFA may not be available in unauthenticated or offline state
    }
  }, []);

  useEffect(() => {
    async function load() {
      try {
        await Promise.all([
          getUserSettings().catch(() => null),
          getUserLoginHistory()
            .then((history) => setLoginHistory(history || []))
            .catch(() => setLoginHistory([])),
          loadMfaFactors(),
        ]);
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, [loadMfaFactors]);

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordError("दोनों पासवर्ड मेल नहीं खाते।");
      return;
    }
    const pwdCheck = validateStrongPassword(newPassword);
    if (!pwdCheck.valid) {
      setPasswordError(pwdCheck.errorsHi[0] || "कृपया एक मजबूत पासवर्ड चुनें।");
      return;
    }

    setIsSavingPassword(true);
    setPasswordError("");
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;

      await logSecurityEvent("PASSWORD_CHANGED", { method: "settings" });
      setPasswordSuccess(true);
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPasswordSuccess(false), 3500);
    } catch (error: unknown) {
      const msg = (error instanceof Error ? error.message : "").toLowerCase();
      if (msg.includes("same password") || msg.includes("different from the old")) {
        setPasswordError("नया पासवर्ड पुराने पासवर्ड से अलग होना चाहिए।");
      } else if (msg.includes("weak") || msg.includes("short") || msg.includes("pwned") || msg.includes("leaked")) {
        setPasswordError("कृपया कम से कम 8 अक्षरों का एक मजबूत पासवर्ड चुनें।");
      } else {
        setPasswordError("पासवर्ड अपडेट नहीं किया जा सका। कृपया पुनः प्रयास करें।");
      }
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleStartMfaEnroll = async () => {
    setMfaBusy(true);
    setMfaMessage(null);
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Yuvakshar Authenticator",
      });
      if (error || !data?.totp) {
        throw error || new Error("MFA enroll failed");
      }
      setMfaEnrollment({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
    } catch {
      setMfaMessage({
        type: "error",
        text: "टू-फैक्टर ऑथेंटिकेशन सेटअप अभी उपलब्ध नहीं है। कृपया थोड़ी देर बाद प्रयास करें या प्रशासक से संपर्क करें।",
      });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaEnrollment || mfaCode.trim().length < 6) return;
    setMfaBusy(true);
    setMfaMessage(null);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: mfaEnrollment.factorId,
        code: mfaCode.trim(),
      });
      if (error) throw error;
      await logSecurityEvent("MFA_ENROLLED", { method: "totp" });
      setMfaEnrollment(null);
      setMfaCode("");
      await loadMfaFactors();
      setMfaMessage({
        type: "success",
        text: "टू-फैक्टर ऑथेंटिकेशन (TOTP) सफलतापूर्वक सक्रिय हो गया है।",
      });
    } catch {
      setMfaMessage({
        type: "error",
        text: "सत्यापन कोड अमान्य है। कृपया ऑथेंटिकेटर ऐप से नया 6-अंकीय कोड दर्ज करें।",
      });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleRemoveMfa = async (factorId: string) => {
    setMfaBusy(true);
    setMfaMessage(null);
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw error;
      await logSecurityEvent("MFA_UNENROLLED", { method: "totp" });
      await loadMfaFactors();
      setMfaMessage({
        type: "success",
        text: "चयनित ऑथेंटिकेटर हटा दिया गया है।",
      });
    } catch {
      setMfaMessage({
        type: "error",
        text: "ऑथेंटिकेटर हटाया नहीं जा सका। कृपया पुनः प्रयास करें।",
      });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleLogoutCurrentDevice = async () => {
    setIsRevokingSessions(true);
    setSessionMessage(null);
    try {
      await logSecurityEvent("LOGOUT_CURRENT_DEVICE", { method: "settings" });
      await logoutUser();
      router.push("/");
      router.refresh();
    } catch {
      setSessionMessage({
        type: "error",
        text: "इस डिवाइस से लॉग आउट करने में त्रुटि हुई।",
      });
      setIsRevokingSessions(false);
    }
  };

  const handleLogoutOtherDevices = async () => {
    setIsRevokingSessions(true);
    setSessionMessage(null);
    try {
      const { error } = await supabase.auth.signOut({ scope: "others" });
      if (error) throw error;
      await logSecurityEvent("LOGOUT_OTHER_DEVICES", { method: "settings" });
      setSessionMessage({
        type: "success",
        text: "अन्य सभी डिवाइस के सक्रिय सत्र समाप्त कर दिए गए हैं।",
      });
    } catch {
      setSessionMessage({
        type: "error",
        text: "अन्य डिवाइस से लॉग आउट करने में त्रुटि हुई। कृपया पुनः प्रयास करें।",
      });
    } finally {
      setIsRevokingSessions(false);
    }
  };

  const handleLogoutAllDevices = async () => {
    setIsRevokingSessions(true);
    setSessionMessage(null);
    try {
      await logSecurityEvent("LOGOUT_ALL_DEVICES", { method: "settings" });
      await logoutAllDevices();
      router.push("/");
      router.refresh();
    } catch {
      setSessionMessage({
        type: "error",
        text: "सभी डिवाइस से लॉग आउट करने में त्रुटि हुई। कृपया पुनः प्रयास करें।",
      });
      setIsRevokingSessions(false);
    }
  };

  const verifiedFactors = mfaFactors.filter((f) => f.status === "verified");

  if (isLoading) {
    return (
      <div className="animate-pulse flex gap-4">
        <div className="w-8 h-8 bg-slate-200 rounded-full" />
        <div className="flex-1 bg-slate-200 h-8 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-serif font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Lock className="w-5 h-5 text-primary" />
            {t("settings.security.title")}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {t("settings.security.subtitle")}
          </p>
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-orange-50 text-[#C2410C] border border-orange-200 dark:bg-orange-950/40 dark:border-orange-900/60">
          {t("settings.security.roleLabel")}: {isHi ? roleLabelHi : roleSlug.charAt(0).toUpperCase() + roleSlug.slice(1)}
        </span>
      </div>

      <div className="space-y-6">
        {/* Password Update Form */}
        <form
          onSubmit={handlePasswordUpdate}
          className="bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl p-6"
        >
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
            {t("settings.security.passwordTitle")}
          </h3>
          <div className="space-y-4">
            <div>
              <label
                htmlFor="security-new-password"
                className="text-sm font-bold text-slate-700 dark:text-slate-300"
              >
                {t("settings.security.newPassword")}
              </label>
              <div className="relative mt-1">
                <input
                  id="security-new-password"
                  type={showNewPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-3 pr-11 focus:outline-none focus:border-primary text-slate-900 dark:text-white"
                  required
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? (isHi ? "नया पासवर्ड छिपाएँ" : "Hide new password") : (isHi ? "नया पासवर्ड दिखाएँ" : "Show new password")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:text-[#A1A1AA] dark:hover:text-slate-200"
                >
                  {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            <div>
              <label
                htmlFor="security-confirm-password"
                className="text-sm font-bold text-slate-700 dark:text-slate-300"
              >
                {t("settings.security.confirmPassword")}
              </label>
              <div className="relative mt-1">
                <input
                  id="security-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-3 pr-11 focus:outline-none focus:border-primary text-slate-900 dark:text-white"
                  required
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? (isHi ? "पुष्टि पासवर्ड छिपाएँ" : "Hide confirm password") : (isHi ? "पुष्टि पासवर्ड दिखाएँ" : "Show confirm password")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:text-[#A1A1AA] dark:hover:text-slate-200"
                >
                  {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {passwordError && (
              <div className="p-3 bg-red-50 text-red-600 rounded-xl text-sm flex items-center gap-2 border border-red-200">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <p>{passwordError}</p>
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-3">
              {passwordSuccess ? (
                <div className="flex items-center gap-2 text-green-700 font-bold text-sm bg-green-50 px-4 py-2 rounded-xl border border-green-200">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>{t("settings.security.passwordUpdated")}</span>
                </div>
              ) : (
                <div />
              )}
              <button
                type="submit"
                disabled={isSavingPassword || !newPassword}
                className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-slate-800 dark:hover:bg-slate-200 transition-all disabled:opacity-50"
              >
                {isSavingPassword ? <RotateCw className="w-5 h-5 animate-spin" /> : t("settings.security.updatePassword")}
              </button>
            </div>
          </div>
        </form>

        {/* Real Supabase TOTP MFA */}
        <div className="bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex gap-3">
              {verifiedFactors.length > 0 ? (
                <ShieldCheck className="w-6 h-6 text-green-600 mt-0.5 shrink-0" />
              ) : (
                <ShieldAlert className="w-6 h-6 text-primary mt-0.5 shrink-0" />
              )}
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  {t("settings.security.mfaTitle")}
                </h3>
                <p className="text-sm text-slate-500 mt-0.5 leading-relaxed">
                  {isPrivilegedRole && verifiedFactors.length === 0
                    ? isHi
                      ? "संस्थापक, प्रशासक और संपादक खातों के लिए दो-चरणीय सत्यापन सक्रिय करना अत्यधिक अनुशंसित है।"
                      : "Enabling two-factor authentication is strongly recommended for Founder, Admin, and Editor accounts."
                    : "Google Authenticator या किसी भी TOTP ऐप से अपने खाते में अतिरिक्त सुरक्षा परत जोड़ें।"}
                </p>
              </div>
            </div>
            {verifiedFactors.length === 0 && !mfaEnrollment && (
              <button
                type="button"
                onClick={handleStartMfaEnroll}
                disabled={mfaBusy}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-[#C2410C] text-white hover:bg-[#9A3412] transition-colors disabled:opacity-50"
              >
                {mfaBusy ? "लोड हो रहा है..." : "MFA सक्रिय करें"}
              </button>
            )}
          </div>

          {mfaMessage && (
            <div
              className={`p-3 rounded-xl text-sm border flex items-center gap-2 ${
                mfaMessage.type === "success"
                  ? "bg-green-50 text-green-700 border-green-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              {mfaMessage.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{mfaMessage.text}</span>
            </div>
          )}

          {mfaEnrollment && (
            <form onSubmit={handleVerifyMfa} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <p className="text-sm text-slate-700 dark:text-slate-200 font-medium">
                1. अपने ऑथेंटिकेटर ऐप में यह QR कोड स्कैन करें:
              </p>
              {mfaEnrollment.qrCode && (
                <div className="bg-white p-3 rounded-xl inline-block border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mfaEnrollment.qrCode}
                    alt="MFA QR Code"
                    className="w-40 h-40"
                  />
                </div>
              )}
              <p className="text-xs text-slate-500 break-all">
                मैन्युअल कुंजी: <code className="font-mono font-semibold">{mfaEnrollment.secret}</code>
              </p>
              <div className="flex flex-wrap gap-2 items-center pt-1">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-अंकीय कोड"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                  className="w-44 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101114] px-3 py-2 text-sm font-mono"
                  required
                />
                <button
                  type="submit"
                  disabled={mfaBusy || mfaCode.length < 6}
                  className="px-4 py-2 rounded-lg text-sm font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 disabled:opacity-50"
                >
                  सत्यापित करें
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMfaEnrollment(null);
                    setMfaCode("");
                  }}
                  className="px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-200 dark:text-slate-300"
                >
                  रद्द करें
                </button>
              </div>
            </form>
          )}

          {verifiedFactors.length > 0 && (
            <div className="space-y-2">
              {verifiedFactors.map((factor) => (
                <div
                  key={factor.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-green-50/70 dark:bg-green-950/30 border border-green-200 dark:border-green-900/50 text-sm"
                >
                  <span className="font-medium text-green-800 dark:text-green-200">
                    {factor.friendly_name || "TOTP Authenticator"} — सक्रिय
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveMfa(factor.id)}
                    disabled={mfaBusy}
                    className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:underline disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    हटाएँ
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Sessions */}
        <div className="bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {t("settings.security.sessionsTitle")}
            </h3>
            <p className="text-sm text-slate-500">
              {isHi
                ? "सामान्य लॉग आउट केवल इसी डिवाइस को प्रभावित करता है। संदिग्ध गतिविधि होने पर अन्य या सभी डिवाइस से लॉग आउट करें।"
                : "Default sign-out affects only this device. Use the controls below if you suspect unauthorized access."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleLogoutCurrentDevice}
              disabled={isRevokingSessions}
              className="inline-flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 px-4 py-2 rounded-lg transition-colors border border-slate-200 dark:border-slate-700 disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
              {t("settings.security.logoutCurrent")}
            </button>
            <button
              type="button"
              onClick={handleLogoutOtherDevices}
              disabled={isRevokingSessions}
              className="inline-flex items-center gap-2 text-sm font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 px-4 py-2 rounded-lg transition-colors border border-amber-200 disabled:opacity-50"
            >
              {isRevokingSessions ? <RotateCw className="w-4 h-4 animate-spin" /> : null}
              {isHi ? "अन्य सभी डिवाइस से लॉग आउट करें" : "Sign Out Other Devices"}
            </button>
            <button
              type="button"
              onClick={handleLogoutAllDevices}
              disabled={isRevokingSessions}
              className="inline-flex items-center gap-2 text-sm font-bold text-red-700 bg-red-50 hover:bg-red-100 px-4 py-2 rounded-lg transition-colors border border-red-200 disabled:opacity-50"
            >
              {t("settings.security.logoutAll")}
            </button>
          </div>

          {sessionMessage && (
            <div
              className={`p-3 rounded-xl text-sm border flex items-center gap-2 ${
                sessionMessage.type === "success"
                  ? "bg-green-50 text-green-700 border-green-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              {sessionMessage.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{sessionMessage.text}</span>
            </div>
          )}

          {/* Login History */}
          <div className="pt-4 border-t border-slate-100 dark:border-[#303238]">
            <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-400" />
              {isHi ? "हाल की लॉगिन गतिविधि" : "Recent Login Activity"}
            </h4>
            {loginHistory.length === 0 ? (
              <p className="text-sm text-slate-500">
                {isHi ? "कोई हालिया लॉगिन रिकॉर्ड उपलब्ध नहीं है।" : "No recent login records available."}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#303238]">
                {loginHistory.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Monitor className="w-4 h-4 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-white truncate">
                          {item.device_info || (isHi ? "वेब ब्राउज़र" : "Web Browser")}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {item.location || (isHi ? "अज्ञात स्थान" : "Unknown location")} · {item.ip_address || (isHi ? "IP गोपनीय" : "IP hidden")}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-slate-500 shrink-0">
                      {new Date(item.login_time).toLocaleString(isHi ? "hi-IN" : "en-IN")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
