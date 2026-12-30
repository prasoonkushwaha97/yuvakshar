"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileText,
  Handshake,
  Loader2,
  Mail,
  Megaphone,
  MessageSquare,
  MoreHorizontal,
  Send,
  Shield,
  Wrench,
} from "lucide-react";
import { useCms } from "@/store/CmsContext";
import { useLanguage } from "@/store/LanguageContext";
import { createContactMessage } from "@/lib/actions/contactActions";
import {
  CONTACT_CATEGORIES,
  CONTACT_FAQS,
  MAX_CONTACT_EMAIL_LEN,
  MAX_CONTACT_MESSAGE_LEN,
  MAX_CONTACT_NAME_LEN,
  MAX_CONTACT_ORG_LEN,
  MAX_CONTACT_SUBJECT_LEN,
  MAX_CONTACT_URL_LEN,
  OFFICIAL_CONTACT_EMAIL,
  validateOptionalSafeUrl,
  type ContactCategoryId,
} from "@/lib/contact/categories";
import { GuestPrivacyComplaintCard } from "@/components/privacy/GuestPrivacyComplaintCard";

const CATEGORY_ICONS: Record<ContactCategoryId, React.ElementType> = {
  editorial: FileText,
  news_tip: MessageSquare,
  publication: BookOpen,
  advertising: Megaphone,
  collaboration: Handshake,
  technical: Wrench,
  correction: AlertTriangle,
  privacy: Shield,
  other: MoreHorizontal,
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function ContactPage() {
  const { currentUser } = useCms();
  const { locale } = useLanguage();
  const isEn = locale === "en";

  const [categoryId, setCategoryId] = useState<ContactCategoryId>("editorial");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [extraValue, setExtraValue] = useState("");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [successRefId, setSuccessRefId] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const extraRef = useRef<HTMLInputElement>(null);

  // Prefill authenticated user identity
  useEffect(() => {
    if (!currentUser) return;
    setName((prev) => prev || currentUser.name || "");
    setEmail((prev) => prev || currentUser.email || "");
  }, [currentUser]);

  const activeCategory = useMemo(
    () => CONTACT_CATEGORIES.find((c) => c.id === categoryId) || CONTACT_CATEGORIES[0],
    [categoryId]
  );

  const hasUnsavedContent = Boolean(
    !successRefId && (subject.trim() || message.trim() || extraValue.trim())
  );

  useEffect(() => {
    if (!hasUnsavedContent) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedContent]);

  const handleCopy = async (text: string, target: "email" | "ref") => {
    try {
      await navigator.clipboard.writeText(text);
      if (target === "email") {
        setCopiedEmail(true);
        setTimeout(() => setCopiedEmail(false), 2000);
      } else {
        setCopiedRef(true);
        setTimeout(() => setCopiedRef(false), 2000);
      }
    } catch {
      // Clipboard API unavailable — user can still select text manually
    }
  };

  const handleCategoryChange = (nextId: ContactCategoryId) => {
    setCategoryId(nextId);
    setSubmitError("");
    setErrors((prev) => {
      if (!prev.extra) return prev;
      const next = { ...prev };
      delete next.extra;
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError("");

    const nextErrors: Record<string, string> = {};
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();
    const cleanExtra = extraValue.trim();

    if (!cleanName || cleanName.length > MAX_CONTACT_NAME_LEN) {
      nextErrors.name = isEn
        ? "Please enter your name (max 150 characters)."
        : "कृपया अपना मान्य नाम दर्ज करें (अधिकतम 150 वर्ण)।";
    }
    if (!cleanEmail || cleanEmail.length > MAX_CONTACT_EMAIL_LEN || !EMAIL_REGEX.test(cleanEmail)) {
      nextErrors.email = isEn
        ? "Please enter a valid email address."
        : "कृपया एक मान्य ईमेल पता दर्ज करें।";
    }
    if (cleanSubject.length > MAX_CONTACT_SUBJECT_LEN) {
      nextErrors.subject = isEn
        ? "Subject cannot exceed 200 characters."
        : "विषय 200 वर्णों से अधिक नहीं हो सकता।";
    }
    if (activeCategory.extraField?.kind === "url" && cleanExtra) {
      if (cleanExtra.length > MAX_CONTACT_URL_LEN || !validateOptionalSafeUrl(cleanExtra).valid) {
        nextErrors.extra = isEn
          ? "Please enter a valid http:// or https:// URL."
          : "कृपया मान्य http:// या https:// URL दर्ज करें।";
      }
    }
    if (activeCategory.extraField?.kind === "org" && cleanExtra.length > MAX_CONTACT_ORG_LEN) {
      nextErrors.extra = isEn
        ? "Organization name cannot exceed 160 characters."
        : "संस्था का नाम 160 वर्णों से अधिक नहीं हो सकता।";
    }
    if (!cleanMessage || cleanMessage.length > MAX_CONTACT_MESSAGE_LEN) {
      nextErrors.message = isEn
        ? "Please enter your message (max 5000 characters)."
        : "कृपया अपना संदेश दर्ज करें (अधिकतम 5000 वर्ण)।";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.extra) extraRef.current?.focus();
      else if (nextErrors.message) messageRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createContactMessage({
        type: "contact",
        categoryId: activeCategory.id,
        category: activeCategory.dbLabel,
        name: cleanName,
        email: cleanEmail,
        subject: cleanSubject || undefined,
        content: cleanMessage,
        referenceUrl: activeCategory.extraField?.kind === "url" ? cleanExtra : undefined,
        organization: activeCategory.extraField?.kind === "org" ? cleanExtra : undefined,
        honeypot,
      });

      if (!res.success) {
        setSubmitError(
          res.error ||
            (isEn
              ? "Could not send your message. Please try again."
              : "संदेश भेजने में समस्या आई। कृपया पुनः प्रयास करें।")
        );
        return;
      }

      setSuccessRefId(res.referenceId || "YK-RECEIVED");
      setSubject("");
      setExtraValue("");
      setMessage("");
      setErrors({});
    } catch {
      setSubmitError(
        isEn
          ? "Network error while sending your message. Your text is preserved — please retry."
          : "नेटवर्क त्रुटि के कारण संदेश नहीं भेजा जा सका। आपका संदेश सुरक्षित है — कृपया पुनः प्रयास करें।"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputCls =
    "w-full min-h-[42px] rounded-xl border border-zinc-300 dark:border-[#303238] bg-white dark:bg-[#151619] px-3.5 py-2.5 text-sm text-zinc-900 dark:text-[#F5F5F5] placeholder:text-zinc-400 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] transition-colors duration-150 motion-reduce:transition-none";

  return (
    <div className="min-h-screen bg-[#FDFCF7] dark:bg-[#101114] text-zinc-900 dark:text-[#F5F5F5]">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 sm:space-y-10">
        {/* Compact Editorial Introduction */}
        <header className="max-w-2xl space-y-2">
          <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-zinc-900 dark:text-[#F5F5F5]">
            {isEn ? "Let's Connect." : "आइए, संवाद करें।"}
          </h1>
          <p className="text-sm sm:text-[15px] leading-relaxed text-zinc-600 dark:text-[#A1A1AA]">
            {isEn
              ? "Your questions, suggestions and perspectives matter to us. Choose the appropriate subject to contact Yuvakshar."
              : "आपके सुझाव, प्रश्न और विचार हमारे लिए महत्वपूर्ण हैं। युवाक्षर से संपर्क करने के लिए उपयुक्त विषय चुनें।"}
          </p>
        </header>

        {/* Responsive Editorial Layout: Single-column Mobile, Two-column Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Primary Column — Purpose Selector + Dynamic Form */}
          <div className="lg:col-span-8 space-y-5">
            {/* Purpose Selector */}
            <section aria-labelledby="contact-purpose-heading" className="space-y-3">
              <h2
                id="contact-purpose-heading"
                className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A1A1AA]"
              >
                {isEn ? "Select purpose" : "संवाद का विषय चुनें"}
              </h2>
              <div
                role="radiogroup"
                aria-labelledby="contact-purpose-heading"
                className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5"
              >
                {CONTACT_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.id];
                  const selected = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        if (successRefId) setSuccessRefId(null);
                        handleCategoryChange(cat.id);
                      }}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left min-h-[48px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] motion-reduce:transition-none cursor-pointer ${
                        selected
                          ? "border-[#F97316] bg-orange-50/80 text-[#9A3412] dark:bg-[#F97316]/15 dark:text-[#FB923C]"
                          : "border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-600"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          selected ? "text-[#C2410C] dark:text-[#FB923C]" : "text-zinc-400"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-xs sm:text-[13px] font-medium leading-tight break-words">
                        {isEn ? cat.labelEn : cat.labelHi}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Privacy Redirect / Guest Complaint Workflow */}
            {activeCategory.redirectTo ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] p-5 sm:p-6 space-y-3">
                  <div className="flex items-start gap-3">
                    <Shield className="h-5 w-5 shrink-0 text-[#C2410C] dark:text-[#FB923C] mt-0.5" aria-hidden="true" />
                    <div className="space-y-1">
                      <h3 className="font-serif text-lg font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                        {isEn ? "Privacy & Data Rights Centre" : "गोपनीयता एवं डेटा अधिकार केंद्र"}
                      </h3>
                      <p className="text-sm text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
                        {isEn
                          ? "For data access, correction, export, or deletion requests tied to your account, please use the dedicated Data Rights Centre."
                          : "अपने खाते से संबंधित डेटा पहुँच, सुधार, निर्यात या हटाने के अनुरोध के लिए कृपया गोपनीयता एवं डेटा अधिकार केंद्र का उपयोग करें।"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <Link
                      href={activeCategory.redirectTo}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                    >
                      <span>{isEn ? "Open Data Rights Centre" : "डेटा अधिकार केंद्र खोलें"}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/privacy-policy"
                      className="inline-flex items-center rounded-xl border border-zinc-200 dark:border-[#303238] px-4 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#F97316]"
                    >
                      {isEn ? "Privacy Policy" : "गोपनीयता नीति"}
                    </Link>
                  </div>
                </div>
                <GuestPrivacyComplaintCard />
              </div>
            ) : successRefId ? (
              /* Confirmed Submission Screen */
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-[#1C1E22] p-6 sm:p-8 text-center space-y-4"
              >
                <CheckCircle2
                  className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <div className="space-y-1.5">
                  <h2 className="font-serif text-xl sm:text-2xl font-bold text-zinc-900 dark:text-[#F5F5F5]">
                    {isEn ? "Your message has been received." : "आपका संदेश प्राप्त हुआ।"}
                  </h2>
                  <p className="mx-auto max-w-md text-sm text-zinc-600 dark:text-[#A1A1AA]">
                    {isEn
                      ? "Thank you for contacting Yuvakshar. Your message is now available for review."
                      : "युवाक्षर से संवाद करने के लिए धन्यवाद। आपका संदेश समीक्षा के लिए उपलब्ध है।"}
                  </p>
                </div>

                <div className="mx-auto inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-[#303238] bg-zinc-50 dark:bg-[#151619] px-4 py-2">
                  <span className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                    {isEn ? "Reference" : "संदर्भ क्रमांक"}:
                  </span>
                  <span className="font-mono text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                    {successRefId}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(successRefId, "ref")}
                    aria-label={isEn ? "Copy reference number" : "संदर्भ क्रमांक कॉपी करें"}
                    className="rounded-md p-1 text-zinc-500 hover:text-[#C2410C] dark:text-[#A1A1AA] dark:hover:text-[#FB923C]"
                  >
                    {copiedRef ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSuccessRefId(null)}
                    className="rounded-xl bg-[#F97316] hover:bg-[#EA580C] px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                  >
                    {isEn ? "Send another message" : "नया संदेश भेजें"}
                  </button>
                  <Link
                    href="/"
                    className="rounded-xl border border-zinc-200 dark:border-[#303238] px-5 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#F97316]"
                  >
                    {isEn ? "Return Home" : "मुख्य पृष्ठ पर जाएँ"}
                  </Link>
                </div>
              </div>
            ) : (
              /* Dynamic Category-Aware Contact Form */
              <form
                onSubmit={handleSubmit}
                noValidate
                className="rounded-2xl border border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] p-4 sm:p-6 space-y-4"
              >
                {/* Invisible honeypot against automated spam */}
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                />

                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs sm:text-sm text-red-700 dark:text-red-300"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-1">
                      <p>{submitError}</p>
                      <p className="text-xs opacity-90">
                        {isEn ? "Alternative: " : "वैकल्पिक माध्यम: "}
                        <a href={`mailto:${OFFICIAL_CONTACT_EMAIL}`} className="underline font-medium">
                          {OFFICIAL_CONTACT_EMAIL}
                        </a>
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label htmlFor="contact-name" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      {isEn ? "Full Name" : "पूरा नाम"} <span className="text-red-500">*</span>
                    </label>
                    <input
                      ref={nameRef}
                      id="contact-name"
                      type="text"
                      autoComplete="name"
                      maxLength={MAX_CONTACT_NAME_LEN}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errors.name) setErrors((p) => ({ ...p, name: "" }));
                      }}
                      placeholder={isEn ? "Your name" : "आपका नाम"}
                      className={`${inputCls} ${errors.name ? "border-red-500" : ""}`}
                      required
                    />
                    {errors.name && <p className="text-xs text-red-600 dark:text-red-400">{errors.name}</p>}
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="contact-email" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      {isEn ? "Email Address" : "ईमेल पता"} <span className="text-red-500">*</span>
                    </label>
                    <input
                      ref={emailRef}
                      id="contact-email"
                      type="email"
                      autoComplete="email"
                      maxLength={MAX_CONTACT_EMAIL_LEN}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errors.email) setErrors((p) => ({ ...p, email: "" }));
                      }}
                      placeholder="name@example.com"
                      className={`${inputCls} ${errors.email ? "border-red-500" : ""}`}
                      required
                    />
                    {errors.email && <p className="text-xs text-red-600 dark:text-red-400">{errors.email}</p>}
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="contact-subject" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    {isEn ? "Subject (optional)" : "विषय (वैकल्पिक)"}
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    maxLength={MAX_CONTACT_SUBJECT_LEN}
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      if (errors.subject) setErrors((p) => ({ ...p, subject: "" }));
                    }}
                    placeholder={isEn ? activeCategory.labelEn : activeCategory.labelHi}
                    className={`${inputCls} ${errors.subject ? "border-red-500" : ""}`}
                  />
                  {errors.subject && <p className="text-xs text-red-600 dark:text-red-400">{errors.subject}</p>}
                </div>

                {/* Category-Specific Optional Field */}
                {activeCategory.extraField && (
                  <div className="space-y-1">
                    <label htmlFor="contact-extra" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      {isEn ? activeCategory.extraField.labelEn : activeCategory.extraField.labelHi}
                    </label>
                    <input
                      ref={extraRef}
                      id="contact-extra"
                      type={activeCategory.extraField.kind === "url" ? "url" : "text"}
                      maxLength={
                        activeCategory.extraField.kind === "url"
                          ? MAX_CONTACT_URL_LEN
                          : MAX_CONTACT_ORG_LEN
                      }
                      value={extraValue}
                      onChange={(e) => {
                        setExtraValue(e.target.value);
                        if (errors.extra) setErrors((p) => ({ ...p, extra: "" }));
                      }}
                      placeholder={
                        isEn
                          ? activeCategory.extraField.placeholderEn
                          : activeCategory.extraField.placeholderHi
                      }
                      className={`${inputCls} ${errors.extra ? "border-red-500" : ""}`}
                    />
                    {errors.extra && <p className="text-xs text-red-600 dark:text-red-400">{errors.extra}</p>}
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="contact-message" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      {isEn ? "Message" : "संदेश"} <span className="text-red-500">*</span>
                    </label>
                    <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-[#A1A1AA]">
                      {message.length}/{MAX_CONTACT_MESSAGE_LEN}
                    </span>
                  </div>
                  <textarea
                    ref={messageRef}
                    id="contact-message"
                    rows={5}
                    maxLength={MAX_CONTACT_MESSAGE_LEN}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (errors.message) setErrors((p) => ({ ...p, message: "" }));
                    }}
                    placeholder={
                      isEn ? "Write your message here..." : "अपना संदेश यहाँ लिखें..."
                    }
                    className={`${inputCls} resize-y leading-relaxed ${errors.message ? "border-red-500" : ""}`}
                    required
                  />
                  {errors.message && <p className="text-xs text-red-600 dark:text-red-400">{errors.message}</p>}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-zinc-200/80 dark:border-[#303238]">
                  <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-[#A1A1AA]">
                    {isEn ? (
                      <>
                        Your details are used only to respond to this inquiry.{" "}
                        <Link href="/privacy-policy" className="underline hover:text-[#C2410C]">
                          Privacy Policy
                        </Link>
                      </>
                    ) : (
                      <>
                        आपकी जानकारी केवल इस संवाद के संदर्भ में उपयोग की जाती है।{" "}
                        <Link href="/privacy-policy" className="underline hover:text-[#C2410C]">
                          गोपनीयता नीति
                        </Link>
                      </>
                    )}
                  </p>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{isEn ? "Send Message" : "संदेश भेजें"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Secondary Column — Verified Official Contact & Institutional Links */}
          <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
            <div className="rounded-2xl border border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A1A1AA]">
                <Mail className="h-4 w-4 text-[#C2410C] dark:text-[#FB923C]" aria-hidden="true" />
                <span>{isEn ? "Official Editorial Email" : "आधिकारिक संपादकीय ईमेल"}</span>
              </div>
              <a
                href={`mailto:${OFFICIAL_CONTACT_EMAIL}`}
                className="block break-all font-mono text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5] hover:text-[#C2410C] dark:hover:text-[#FB923C]"
              >
                {OFFICIAL_CONTACT_EMAIL}
              </a>
              <button
                type="button"
                onClick={() => handleCopy(OFFICIAL_CONTACT_EMAIL, "email")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-[#303238] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#F97316] hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
              >
                {copiedEmail ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>{isEn ? "Copied" : "कॉपी हो गया"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? "Copy Email" : "ईमेल कॉपी करें"}</span>
                  </>
                )}
              </button>
            </div>

            <div className="rounded-2xl border border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] p-5 space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A1A1AA]">
                {isEn ? "Helpful Links" : "उपयोगी लिंक"}
              </h2>
              <ul className="space-y-1.5 text-sm">
                <li>
                  <Link href="/workspace/articles/new" className="text-zinc-700 dark:text-zinc-200 hover:text-[#C2410C] dark:hover:text-[#FB923C]">
                    {isEn ? "Submit an Article" : "लेख भेजें"}
                  </Link>
                </li>
                <li>
                  <Link href="/editorial-policy" className="text-zinc-700 dark:text-zinc-200 hover:text-[#C2410C] dark:hover:text-[#FB923C]">
                    {isEn ? "Editorial Policy" : "संपादकीय नीति"}
                  </Link>
                </li>
                <li>
                  <Link href="/advertising-policy" className="text-zinc-700 dark:text-zinc-200 hover:text-[#C2410C] dark:hover:text-[#FB923C]">
                    {isEn ? "Advertising Policy" : "विज्ञापन नीति"}
                  </Link>
                </li>
                <li>
                  <Link href="/settings/privacy" className="text-zinc-700 dark:text-zinc-200 hover:text-[#C2410C] dark:hover:text-[#FB923C]">
                    {isEn ? "Privacy & Data Rights" : "गोपनीयता एवं डेटा अधिकार"}
                  </Link>
                </li>
              </ul>
            </div>
          </aside>
        </div>

        {/* Compact Accessible FAQ Accordion */}
        <section aria-labelledby="contact-faq-heading" className="space-y-3 pt-2 border-t border-zinc-200/80 dark:border-[#303238]">
          <h2
            id="contact-faq-heading"
            className="font-serif text-xl sm:text-2xl font-bold text-zinc-900 dark:text-[#F5F5F5]"
          >
            {isEn ? "Frequently Asked Questions" : "अक्सर पूछे जाने वाले प्रश्न"}
          </h2>
          <div className="divide-y divide-zinc-200 dark:divide-[#303238] rounded-2xl border border-zinc-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] overflow-hidden">
            {CONTACT_FAQS.map((faq, idx) => (
              <details key={idx} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-sm font-medium text-zinc-900 dark:text-[#F5F5F5] hover:bg-zinc-50 dark:hover:bg-[#23252A]/60 select-none">
                  <span>{isEn ? faq.qEn : faq.qHi}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </summary>
                <div className="px-4 sm:px-5 pb-4 text-sm leading-relaxed text-zinc-600 dark:text-[#A1A1AA] space-y-2">
                  <p>{isEn ? faq.aEn : faq.aHi}</p>
                  {faq.linkHref && (
                    <Link
                      href={faq.linkHref}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline"
                    >
                      <span>{isEn ? faq.linkLabelEn : faq.linkLabelHi}</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
