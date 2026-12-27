"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, RotateCw, ArrowLeft } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { validateStrongPassword } from "@/lib/security/passwordPolicy";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [status, setStatus] = useState<"checking" | "ready" | "success" | "invalid">("checking");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    async function verifyRecoverySession() {
      try {
        // 1. Handle token_hash + type=recovery query parameters
        const tokenHash = searchParams.get("token_hash");
        const type = searchParams.get("type");
        if (tokenHash && type === "recovery") {
          const { error: otpErr } = await supabase.auth.verifyOtp({
            type: "recovery",
            token_hash: tokenHash,
          });
          if (!otpErr && active) {
            setStatus("ready");
            return;
          }
        }

        // 2. Handle PKCE code query parameter if landed directly on /reset-password
        const code = searchParams.get("code");
        if (code) {
          const { error: codeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (!codeErr && active) {
            setStatus("ready");
            return;
          }
        }

        // 3. Check if an active recovery session already exists (from /auth/callback or hash tokens)
        const { data } = await supabase.auth.getSession();
        if (data?.session && active) {
          setStatus("ready");
          return;
        }

        if (active) setStatus("invalid");
      } catch {
        if (active) setStatus("invalid");
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session && active) {
        setStatus("ready");
      }
    });

    verifyRecoverySession();
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const pwdCheck = validateStrongPassword(newPassword);
    if (!pwdCheck.valid) {
      setError(pwdCheck.errorsHi[0] || "कृपया एक मजबूत पासवर्ड चुनें।");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("दोनों पासवर्ड मेल नहीं खाते।");
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) {
        const msg = String(updateErr.message || "").toLowerCase();
        if (msg.includes("same password") || msg.includes("different from the old")) {
          setError("नया पासवर्ड पुराने पासवर्ड से अलग होना चाहिए।");
        } else if (
          msg.includes("password should contain") ||
          msg.includes("character of each") ||
          msg.includes("weak") ||
          msg.includes("pwned") ||
          msg.includes("leaked")
        ) {
          setError(
            "पासवर्ड में कम से कम 10 अक्षर, एक बड़ा अक्षर (A–Z), एक छोटा अक्षर (a–z), एक अंक (0–9) और एक विशेष चिह्न (!@#$%^&*) होना चाहिए।"
          );
        } else {
          setError("पासवर्ड अपडेट करने में त्रुटि हुई। कृपया नया रीसेट लिंक मँगवाएँ।");
        }
        return;
      }
      setStatus("success");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 2500);
    } catch {
      setError("सर्वर त्रुटि। कृपया पुनः प्रयास करें।");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-[#FDFCF7] dark:bg-[#0B0F19] flex items-center justify-center p-4">
      <div className="w-full max-w-[460px] bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-4">
            <Image
              src="/yuvakshar_logo_official.png"
              alt="युवाक्षर"
              width={160}
              height={40}
              className="h-[40px] w-auto object-contain"
              style={{ width: "auto" }}
            />
          </div>
          <h1 className="font-serif text-2xl font-bold text-slate-900 dark:text-white">
            नया पासवर्ड सेट करें
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            अपने युवाक्षर खाते के लिए सुरक्षित पासवर्ड बनाएँ।
          </p>
        </div>

        {status === "checking" && (
          <div className="py-10 flex flex-col items-center gap-3 text-slate-500 text-sm">
            <RotateCw className="w-6 h-6 animate-spin text-[#f97316]" />
            <span>रीसेट लिंक सत्यापित किया जा रहा है...</span>
          </div>
        )}

        {status === "invalid" && (
          <div className="space-y-4 text-center py-4">
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 text-sm flex items-start gap-2 text-left">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>
                यह पासवर्ड रीसेट लिंक अमान्य या समाप्त हो चुका है। कृपया लॉगिन स्क्रीन पर &ldquo;पासवर्ड भूल गए?&rdquo; चुनकर नया लिंक प्राप्त करें।
              </span>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 w-full bg-[#f97316] hover:bg-[#ea580c] text-white py-3 rounded-xl font-bold text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              लॉगिन पर वापस जाएँ
            </Link>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-4 text-center py-4">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="font-bold text-lg text-emerald-700 dark:text-emerald-400">
              पासवर्ड सफलतापूर्वक सेट हो गया!
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              अब आप अपने ईमेल और नए पासवर्ड से लॉगिन कर सकते हैं। आपको मुख्य पृष्ठ पर भेजा जा रहा है...
            </p>
            <Link href="/" className="inline-block text-sm font-bold text-[#f97316] hover:underline">
              तुरंत आगे बढ़ें →
            </Link>
          </div>
        )}

        {status === "ready" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="new-password" className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-400" />
                <span>नया पासवर्ड (कम से कम 8 अक्षर)</span>
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]/30 focus:border-[#f97316]"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? "पासवर्ड छुपाएँ" : "पासवर्ड दिखाएँ"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="confirm-password" className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-400" />
                <span>पासवर्ड की पुष्टि करें</span>
              </label>
              <div className="relative">
                <input
                  id="confirm-password"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]/30 focus:border-[#f97316]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? "पासवर्ड छुपाएँ" : "पासवर्ड दिखाएँ"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#f97316] hover:bg-[#ea580c] text-white py-3.5 rounded-xl font-bold text-sm transition-colors shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {submitting && <RotateCw className="w-4 h-4 animate-spin" />}
              <span>{submitting ? "सहेजा जा रहा है..." : "पासवर्ड सहेजें"}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[80vh] flex items-center justify-center">
          <RotateCw className="w-6 h-6 animate-spin text-[#f97316]" />
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
