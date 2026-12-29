"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Phone,
  ShieldAlert,
  RotateCw,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";
import { useCms } from "@/store/CmsContext";
import {
  MIN_PASSWORD_LENGTH,
  PASSWORD_POLICY_LABEL_HI,
  PASSWORD_POLICY_HINT_HI,
} from "@/lib/security/passwordPolicy";
import confetti from "canvas-confetti";

type AuthMode = "login" | "register" | "forgot";

/**
 * Email ID & Password exclusive authentication modal.
 * Google OAuth and external social sign-in providers are completely removed.
 * Existing Google-authenticated users can establish a password using the verified email recovery flow.
 */
export default function AuthModal() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    authModalOpen,
    closeAuthModal,
    loginUser,
    registerUser,
    resendVerificationEmail,
    authModalMessage,
    sendPasswordReset,
  } = useCms();

  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [isLoading, setIsLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [shakeKey, setShakeKey] = useState(0);
  const [resetCooldown, setResetCooldown] = useState(0);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [mobile, setMobile] = useState("");
  const [rememberMe, setRememberMe] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showResendLink, setShowResendLink] = useState(false);

  const modalRef = useRef<HTMLDivElement>(null);
  const triggerShake = () => setShakeKey((prev) => prev + 1);

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const t = window.setTimeout(() => setResetCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resetCooldown]);

  useEffect(() => {
    if (authModalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [authModalOpen]);

  const handleClose = () => {
    setErrorMessage("");
    setSuccessMessage("");
    closeAuthModal();
    if (pathname === "/login") {
      router.push("/");
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && authModalOpen) {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authModalOpen, pathname]);

  const switchMode = (next: AuthMode) => {
    setAuthMode(next);
    setErrorMessage("");
    setSuccessMessage("");
    setShowResendLink(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage("कृपया एक मान्य ईमेल पता दर्ज करें।");
      triggerShake();
      return;
    }
    if (!password) {
      setErrorMessage("कृपया अपना पासवर्ड दर्ज करें।");
      triggerShake();
      return;
    }

    setErrorMessage("");
    setShowResendLink(false);
    setIsLoading(true);
    try {
      const success = await loginUser(cleanEmail, password, rememberMe);
      if (success) {
        confetti({ particleCount: 70, spread: 55, origin: { y: 0.7 } });
        setSuccessMessage("सफलतापूर्वक लॉगिन हुआ!");
        window.setTimeout(() => {
          setSuccessMessage("");
          setEmail("");
          setPassword("");
          closeAuthModal();
        }, 900);
      } else {
        setErrorMessage(
          "ईमेल या पासवर्ड गलत है, अथवा ईमेल सत्यापित नहीं है। यदि पहले Google से खाता बनाया था, तो 'पासवर्ड भूल गए?' से नया पासवर्ड सेट करें।"
        );
        setShowResendLink(true);
        triggerShake();
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const cleanUsername = username.trim().toLowerCase();

    if (!cleanName || cleanName.length < 2) {
      setErrorMessage("कृपया अपना पूरा नाम दर्ज करें।");
      triggerShake();
      return;
    }
    if (!cleanUsername || !/^[a-z0-9_.-]{3,30}$/.test(cleanUsername)) {
      setErrorMessage("यूज़रनेम 3-30 वर्णों का होना चाहिए (a-z, 0-9, _, ., -)।");
      triggerShake();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage("कृपया एक मान्य ईमेल पता दर्ज करें।");
      triggerShake();
      return;
    }
    if (password.length < 8) {
      setErrorMessage("पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।");
      triggerShake();
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("दोनों पासवर्ड मेल नहीं खाते!");
      triggerShake();
      return;
    }

    const cleanMobile = mobile.trim();
    if (cleanMobile && !/^[0-9+\-\s()]{7,20}$/.test(cleanMobile)) {
      setErrorMessage("कृपया एक मान्य मोबाइल नंबर दर्ज करें या इसे खाली छोड़ दें।");
      triggerShake();
      return;
    }

    setErrorMessage("");
    setIsLoading(true);
    try {
      const result = await registerUser(
        cleanEmail,
        cleanUsername,
        "Normal User",
        cleanName,
        cleanMobile,
        password
      );
      if (result.ok) {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 } });
        if (result.needsEmailVerification) {
          setSuccessMessage("खाता बन गया! कृपया अपना ईमेल सत्यापित करें और लॉगिन करें।");
          setShowResendLink(true);
        } else {
          setSuccessMessage("पंजीकरण सफल! आपका खाता बन गया है और आप लॉगिन हो चुके हैं।");
          setShowResendLink(false);
          window.setTimeout(() => {
            closeAuthModal();
            router.refresh();
          }, 1200);
        }
        setPassword("");
        setConfirmPassword("");
      } else {
        setErrorMessage(result.error || "पंजीकरण पूरा नहीं हो सका। कृपया विवरण जाँचकर पुनः प्रयास करें।");
        triggerShake();
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || resetCooldown > 0) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage("कृपया एक मान्य पंजीकृत ईमेल पता दर्ज करें।");
      triggerShake();
      return;
    }

    setErrorMessage("");
    setIsLoading(true);
    try {
      const ok = await sendPasswordReset(cleanEmail);
      if (ok) {
        setSuccessMessage(
          "यदि यह ईमेल पंजीकृत है, तो पासवर्ड रीसेट लिंक भेज दिया गया है। लिंक खोलकर नया पासवर्ड सेट करें।"
        );
        setResetCooldown(60);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (isLoading || resetCooldown > 0) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage("कृपया पहले अपना ईमेल पता दर्ज करें।");
      return;
    }
    setIsLoading(true);
    try {
      const ok = await resendVerificationEmail(cleanEmail);
      if (ok) {
        setSuccessMessage("सत्यापन ईमेल पुनः भेज दिया गया है। कृपया अपना इनबॉक्स व स्पैम फ़ोल्डर देखें।");
        setResetCooldown(60);
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!authModalOpen) return null;

  const modalVariants = {
    hidden: { opacity: 0, scale: 0.96, y: 20 },
    visible: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.25 } },
    shake: { x: [0, -8, 8, -8, 8, 0], opacity: 1, scale: 1, y: 0, transition: { duration: 0.35 } },
  };

  const inputClass =
    "w-full bg-slate-50 dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-xl p-3.5 focus:outline-none focus:ring-2 focus:ring-[#f97316]/25 focus:border-[#f97316] text-slate-900 dark:text-slate-100 text-sm transition-all";

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-heading"
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        <motion.div
          ref={modalRef}
          variants={modalVariants}
          initial="hidden"
          animate={shakeKey > 0 ? "shake" : "visible"}
          exit="hidden"
          key={shakeKey}
          className="w-full max-w-[480px] bg-white dark:bg-[#101114] border border-slate-200 dark:border-[#303238] rounded-3xl overflow-hidden shadow-2xl relative my-auto text-slate-800 dark:text-slate-200"
        >
          <button
            type="button"
            onClick={handleClose}
            className="absolute right-4 top-4 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors p-2 bg-slate-50 dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-full cursor-pointer z-50 min-w-[38px] min-h-[38px] flex items-center justify-center"
            aria-label="बंद करें"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="p-6 sm:p-8 flex flex-col space-y-6">
            <div className="text-center space-y-2 pt-1">
              <div className="flex justify-center mb-4">
                <Image
                  src="/yuvakshar_logo_official.png"
                  alt="युवाक्षर"
                  className="h-[42px] w-auto object-contain drop-shadow-sm"
                  width={168}
                  height={42}
                  style={{ width: "auto" }}
                />
              </div>
              <h2 id="auth-modal-heading" className="font-serif text-2xl font-bold text-slate-900 dark:text-white">
                {authMode === "login"
                  ? "पुनः स्वागत है"
                  : authMode === "register"
                    ? "नया खाता बनाएँ"
                    : "पासवर्ड रीसेट / सेट करें"}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-[#A1A1AA] font-sans">
                {authMode === "login"
                  ? "अपने ईमेल और पासवर्ड से युवाक्षर में प्रवेश करें"
                  : authMode === "register"
                    ? "ईमेल और पासवर्ड द्वारा ज्ञान एवं संवाद के समुदाय से जुड़ें"
                    : "अपना पंजीकृत ईमेल दर्ज करें। पूर्व Google उपयोगकर्ता भी यहाँ से पासवर्ड सेट कर सकते हैं।"}
              </p>
            </div>

            {authModalMessage && authMode !== "forgot" && (
              <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-3 rounded-2xl text-center text-xs sm:text-sm text-amber-800 dark:text-amber-300 font-medium flex items-center justify-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{authModalMessage}</span>
              </div>
            )}

            {authMode !== "forgot" && (
              <div className="flex p-1 bg-slate-100 dark:bg-[#1C1E22] rounded-2xl select-none" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === "login"}
                  onClick={() => switchMode("login")}
                  className={`flex-1 py-2.5 text-sm font-bold rounded-xl transition-all cursor-pointer ${
                    authMode === "login"
                      ? "bg-white dark:bg-slate-800 text-[#f97316] shadow-sm"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  लॉगिन
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === "register"}
                  onClick={() => switchMode("register")}
                  className={`flex-1 py-2.5 text-sm font-bold rounded-xl transition-all cursor-pointer ${
                    authMode === "register"
                      ? "bg-white dark:bg-slate-800 text-[#f97316] shadow-sm"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  साइन अप
                </button>
              </div>
            )}

            {successMessage && (
              <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 rounded-2xl flex items-start gap-2.5 text-xs sm:text-sm text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
                <p className="font-medium leading-relaxed">{successMessage}</p>
              </div>
            )}

            {errorMessage && (
              <div role="alert" className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-3.5 rounded-2xl flex items-start gap-2.5 text-xs sm:text-sm text-red-700 dark:text-red-300">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="font-medium leading-relaxed">{errorMessage}</p>
              </div>
            )}

            {authMode === "login" && (
              <form onSubmit={handleEmailLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="auth-login-email" className="text-slate-700 dark:text-slate-300 font-medium text-sm flex items-center gap-2">
                    <Mail className="w-4 h-4 text-slate-400" />
                    <span>ईमेल पता</span>
                  </label>
                  <input
                    id="auth-login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    autoComplete="email"
                    placeholder="you@example.com"
                    className={inputClass}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="auth-login-password" className="text-slate-700 dark:text-slate-300 font-medium text-sm flex items-center gap-2">
                    <Lock className="w-4 h-4 text-slate-400" />
                    <span>पासवर्ड</span>
                  </label>
                  <div className="relative">
                    <input
                      id="auth-login-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isLoading}
                      autoComplete="current-password"
                      className={`${inputClass} pr-12`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "पासवर्ड छुपाएँ" : "पासवर्ड दिखाएँ"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm text-slate-600 dark:text-[#A1A1AA] pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="accent-[#f97316] w-4 h-4 rounded border-slate-300"
                    />
                    <span>मुझे याद रखें</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="text-[#f97316] hover:underline font-semibold cursor-pointer"
                  >
                    पासवर्ड भूल गए?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-[#f97316] hover:bg-[#ea580c] text-white py-3.5 rounded-xl font-bold text-sm transition-colors shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isLoading && <RotateCw className="w-4 h-4 animate-spin" />}
                  <span>{isLoading ? "प्रवेश हो रहा है..." : "लॉगिन करें"}</span>
                </button>

                {showResendLink && (
                  <button
                    type="button"
                    disabled={isLoading || resetCooldown > 0}
                    onClick={handleResendVerification}
                    className="w-full text-xs font-semibold text-slate-500 hover:text-[#f97316] underline cursor-pointer disabled:opacity-50"
                  >
                    {resetCooldown > 0
                      ? `सत्यापन ईमेल पुनः भेजें (${resetCooldown}s)`
                      : "ईमेल सत्यापन लिंक पुनः भेजें"}
                  </button>
                )}
              </form>
            )}

            {authMode === "register" && (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label htmlFor="auth-reg-name" className="text-slate-700 dark:text-slate-300 font-medium text-sm flex items-center gap-1.5">
                      <User className="w-4 h-4 text-slate-400" />
                      <span>पूरा नाम</span>
                    </label>
                    <input
                      id="auth-reg-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={isLoading}
                      autoComplete="name"
                      className={inputClass}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="auth-reg-username" className="text-slate-700 dark:text-slate-300 font-medium text-sm flex items-center gap-1.5">
                      <User className="w-4 h-4 text-slate-400" />
                      <span>यूज़रनेम</span>
                    </label>
                    <input
                      id="auth-reg-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      disabled={isLoading}
                      autoComplete="username"
                      placeholder="a-z, 0-9, _"
                      className={inputClass}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="auth-reg-email" className="text-slate-700 dark:text-slate-300 font-medium text-sm flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-slate-400" />
                    <span>ईमेल पता</span>
                  </label>
                  <input
                    id="auth-reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    autoComplete="email"
                    placeholder="you@example.com"
                    className={inputClass}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="auth-reg-mobile" className="text-slate-700 dark:text-slate-300 font-medium text-sm flex items-center gap-1.5">
                    <Phone className="w-4 h-4 text-slate-400" />
                    <span>मोबाइल नंबर (वैकल्पिक)</span>
                  </label>
                  <input
                    id="auth-reg-mobile"
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    disabled={isLoading}
                    autoComplete="tel"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label htmlFor="auth-reg-password" className="text-slate-700 dark:text-slate-300 font-medium text-sm flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-slate-400" />
                      <span>{PASSWORD_POLICY_LABEL_HI}</span>
                    </label>
                    <div className="relative">
                      <input
                        id="auth-reg-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={isLoading}
                        minLength={MIN_PASSWORD_LENGTH}
                        autoComplete="new-password"
                        className={`${inputClass} pr-11`}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "पासवर्ड छुपाएँ" : "पासवर्ड दिखाएँ"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="auth-reg-confirm" className="text-slate-700 dark:text-slate-300 font-medium text-sm flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-slate-400" />
                      <span>पुष्टि करें</span>
                    </label>
                    <div className="relative">
                      <input
                        id="auth-reg-confirm"
                        type={showConfirmPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        disabled={isLoading}
                        minLength={MIN_PASSWORD_LENGTH}
                        autoComplete="new-password"
                        className={`${inputClass} pr-11`}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label={showConfirmPassword ? "पासवर्ड छुपाएँ" : "पासवर्ड दिखाएँ"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#A1A1AA] leading-snug -mt-1">
                  {PASSWORD_POLICY_HINT_HI}
                </p>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-[#f97316] hover:bg-[#ea580c] text-white py-3.5 rounded-xl font-bold text-sm transition-colors shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isLoading && <RotateCw className="w-4 h-4 animate-spin" />}
                  <span>{isLoading ? "खाता बन रहा है..." : "साइन अप करें"}</span>
                </button>

                {showResendLink && (
                  <button
                    type="button"
                    disabled={isLoading || resetCooldown > 0}
                    onClick={handleResendVerification}
                    className="w-full text-xs font-semibold text-slate-500 hover:text-[#f97316] underline cursor-pointer disabled:opacity-50"
                  >
                    {resetCooldown > 0
                      ? `सत्यापन ईमेल पुनः भेजें (${resetCooldown}s)`
                      : "ईमेल सत्यापन लिंक पुनः भेजें"}
                  </button>
                )}
              </form>
            )}

            {authMode === "forgot" && (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="auth-forgot-email" className="text-slate-700 dark:text-slate-300 font-medium text-sm flex items-center gap-2">
                    <Mail className="w-4 h-4 text-slate-400" />
                    <span>पंजीकृत ईमेल पता</span>
                  </label>
                  <input
                    id="auth-forgot-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    autoComplete="email"
                    placeholder="you@example.com"
                    className={inputClass}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading || resetCooldown > 0}
                  className="w-full bg-[#f97316] hover:bg-[#ea580c] text-white py-3.5 rounded-xl font-bold text-sm transition-colors shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isLoading && <RotateCw className="w-4 h-4 animate-spin" />}
                  <span>
                    {resetCooldown > 0
                      ? `पुनः भेजने के लिए ${resetCooldown}s प्रतीक्षा करें`
                      : "पासवर्ड रीसेट लिंक भेजें"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-[#A1A1AA] hover:text-[#f97316] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>लॉगिन पर वापस जाएँ</span>
                </button>
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
