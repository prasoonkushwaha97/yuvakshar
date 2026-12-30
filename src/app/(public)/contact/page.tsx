"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  FilePenLine,
  Loader2,
  Mail,
  Send,
  Shield,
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const INSTITUTIONAL_LINKS = [
  { href: "/editorial-policy", labelHi: "संपादकीय नीति", labelEn: "Editorial Policy" },
  { href: "/advertising-policy", labelHi: "विज्ञापन नीति", labelEn: "Advertising Policy" },
  { href: "/privacy-policy", labelHi: "गोपनीयता नीति", labelEn: "Privacy Policy" },
  { href: "/about", labelHi: "हमारे बारे में", labelEn: "About Us" },
] as const;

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
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const extraRef = useRef<HTMLInputElement>(null);
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);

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

  const handleCategoryChange = useCallback((nextId: ContactCategoryId) => {
    setCategoryId(nextId);
    setSubmitError("");
    setSuccessRefId((prev) => (prev ? null : prev));
    setErrors((prev) => {
      if (!prev.extra) return prev;
      const next = { ...prev };
      delete next.extra;
      return next;
    });
  }, []);

  const handleChipKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = CONTACT_CATEGORIES.length;
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIndex = (index + 1) % count;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIndex = (index - 1 + count) % count;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = count - 1;
    }
    if (nextIndex !== null) {
      e.preventDefault();
      const target = CONTACT_CATEGORIES[nextIndex];
      handleCategoryChange(target.id);
      chipRefs.current[nextIndex]?.focus();
    }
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

  const hasExtraField = Boolean(activeCategory.extraField);
  const isOrgExtra = activeCategory.extraField?.kind === "org";
  const messageUsagePct = Math.min(100, (message.length / MAX_CONTACT_MESSAGE_LEN) * 100);

  const inputBaseCls =
    "w-full min-h-[44px] rounded-xl border border-transparent bg-[#F4F1EB] dark:bg-[#131519] px-3.5 py-2.5 text-[14px] text-zinc-900 dark:text-[#F5F5F5] placeholder:text-zinc-500 dark:placeholder:text-zinc-500 focus:border-[#F97316] focus:bg-white dark:focus:bg-[#15171C] focus:outline-none focus:ring-2 focus:ring-[#F97316]/15 transition-all duration-150 motion-reduce:transition-none";

  const errorInputCls =
    "!border-red-500/80 bg-red-50/50 dark:bg-red-950/20 focus:!ring-red-500/20";

  return (
    <div className="min-h-screen bg-[#F7F5F0] dark:bg-[#111214] text-zinc-900 dark:text-[#F5F5F5]">
      <div className="mx-auto max-w-[1220px] px-4 sm:px-6 lg:px-8 py-5 sm:py-8 lg:py-10 space-y-10 lg:space-y-14">
        {/* Asymmetrical Bento Workspace:
            Mobile: Single column (Signature Card → Studio Composer → Assistance Bento)
            Desktop: 38% Left Anchor Column / 62% Right Studio Composer */}
        <section
          aria-label={isEn ? "Yuvakshar Communication Studio" : "युवाक्षर संवाद स्टूडियो"}
          className="grid grid-cols-1 lg:grid-cols-[minmax(320px,38%)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] gap-4 sm:gap-5 lg:gap-6 items-start"
        >
          {/* 1. Signature Institutional Communication Card */}
          <div className="order-1 lg:col-start-1 lg:row-start-1 relative overflow-hidden rounded-[24px] bg-[#1A1A1D] dark:bg-[#22252C] text-[#FAF9F6] border border-[#2A2A2F] dark:border-[#353944] p-6 sm:p-7 lg:p-8 shadow-[0_18px_40px_-28px_rgba(0,0,0,0.55)]">
            {/* Ultra-lightweight CSS editorial dot-grid texture */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-45"
              style={{
                backgroundImage:
                  "radial-gradient(rgba(250, 249, 246, 0.08) 1px, transparent 1px)",
                backgroundSize: "18px 18px",
              }}
            />

            <div className="relative z-10 flex flex-col justify-between gap-6 sm:gap-8">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="inline-block h-[3px] w-7 rounded-full bg-[#F97316]"
                  />
                  <span className="text-[12px] font-medium tracking-wide text-[#D4D4D8]">
                    {isEn ? "Yuvakshar Desk" : "युवाक्षर संवाद"}
                  </span>
                </div>

                <h1 className="font-serif text-[28px] sm:text-[34px] lg:text-[40px] font-bold leading-[1.15] tracking-tight text-[#FAF9F6]">
                  {isEn ? "Let's Connect." : "आइए, संवाद करें।"}
                </h1>

                <p className="max-w-[34ch] text-[14px] sm:text-[15px] leading-[1.65] text-[#C8C8CE]">
                  {isEn
                    ? "Your questions, suggestions and perspectives matter to us."
                    : "आपके सुझाव, प्रश्न और विचार हमारे लिए महत्वपूर्ण हैं।"}
                </p>
              </div>

              {/* Integrated Official Email Contact — single authoritative occurrence */}
              <div className="border-t border-white/10 pt-5 space-y-2.5">
                <div className="flex items-center gap-2 text-[12px] font-medium text-[#A8A8B2]">
                  <Mail className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
                  <span>{isEn ? "Official Editorial Email" : "आधिकारिक संपादकीय ईमेल"}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={`mailto:${OFFICIAL_CONTACT_EMAIL}`}
                    className="break-all text-[14px] sm:text-[15px] font-medium text-[#FAF9F6] hover:text-[#FB923C] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded"
                  >
                    {OFFICIAL_CONTACT_EMAIL}
                  </a>

                  <button
                    type="button"
                    onClick={() => handleCopy(OFFICIAL_CONTACT_EMAIL, "email")}
                    aria-label={
                      copiedEmail
                        ? isEn
                          ? "Email copied"
                          : "ईमेल कॉपी हो गया"
                        : isEn
                          ? "Copy email address"
                          : "ईमेल पता कॉपी करें"
                    }
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-all duration-150 active:scale-[0.97] motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                      copiedEmail
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-white/10 text-[#E4E4E7] hover:bg-white/18"
                    }`}
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? "Copied" : "कॉपी हो गया"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? "Copy" : "कॉपी करें"}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Contextual Assistance Bento Cards (below composer on mobile, anchored under signature card on desktop) */}
          <div className="order-3 lg:col-start-1 lg:row-start-2 space-y-3 sm:space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Link
                href="/workspace/articles/new"
                className="group flex flex-col justify-between gap-4 rounded-[20px] bg-[#EFECE5] dark:bg-[#191B1F] border border-[#E4DFD5] dark:border-[#2A2D34] p-4 sm:p-5 transition-all duration-200 hover:border-[#D3CBBF] dark:hover:border-[#3A3E48] hover:-translate-y-[1px] motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
              >
                <div className="flex items-center justify-between gap-2">
                  <FilePenLine
                    className="h-4 w-4 text-[#C2410C] dark:text-[#FB923C]"
                    aria-hidden="true"
                  />
                  <ArrowUpRight
                    className="h-4 w-4 text-zinc-500 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-900 dark:group-hover:text-[#F5F5F5] motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </div>
                <div className="space-y-1">
                  <h2 className="text-[14px] font-semibold leading-snug text-zinc-900 dark:text-[#F5F5F5]">
                    {isEn ? "Writing Studio" : "लेखन कार्यक्षेत्र"}
                  </h2>
                  <p className="text-[12px] leading-relaxed text-zinc-600 dark:text-[#A1A1AA]">
                    {isEn ? "Submit an article for review." : "समीक्षा हेतु अपना लेख भेजें।"}
                  </p>
                </div>
              </Link>

              <Link
                href="/settings/privacy"
                className="group flex flex-col justify-between gap-4 rounded-[20px] bg-[#EAE7DF] dark:bg-[#191B1F] border border-[#E0DBD0] dark:border-[#2A2D34] p-4 sm:p-5 transition-all duration-200 hover:border-[#CEC6B8] dark:hover:border-[#3A3E48] hover:-translate-y-[1px] motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
              >
                <div className="flex items-center justify-between gap-2">
                  <Shield
                    className="h-4 w-4 text-[#C2410C] dark:text-[#FB923C]"
                    aria-hidden="true"
                  />
                  <ArrowUpRight
                    className="h-4 w-4 text-zinc-500 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-900 dark:group-hover:text-[#F5F5F5] motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </div>
                <div className="space-y-1">
                  <h2 className="text-[14px] font-semibold leading-snug text-zinc-900 dark:text-[#F5F5F5]">
                    {isEn ? "Data Rights" : "डेटा अधिकार"}
                  </h2>
                  <p className="text-[12px] leading-relaxed text-zinc-600 dark:text-[#A1A1AA]">
                    {isEn ? "Privacy & account requests." : "गोपनीयता एवं खाता अनुरोध।"}
                  </p>
                </div>
              </Link>
            </div>

            {/* Institutional Links Card */}
            <nav
              aria-label={isEn ? "Policies and institutional links" : "नीतियाँ एवं संस्थागत लिंक"}
              className="rounded-[20px] bg-white/75 dark:bg-[#181A1E] border border-[#E7E3DA] dark:border-[#272A31] px-4 py-3.5 sm:px-5 sm:py-4"
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {INSTITUTIONAL_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-zinc-700 dark:text-zinc-300 hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded"
                  >
                    <span>{isEn ? item.labelEn : item.labelHi}</span>
                  </Link>
                ))}
              </div>
            </nav>
          </div>

          {/* 3. Right Studio Workspace: Interactive Topic Chips + Integrated Message Composer */}
          <div className="order-2 lg:col-start-2 lg:row-start-1 lg:row-span-2 rounded-[24px] bg-white dark:bg-[#191B1F] border border-[#E7E3DA] dark:border-[#2A2D34] p-5 sm:p-6 lg:p-8 shadow-[0_1px_2px_rgba(16,17,20,0.03),0_16px_44px_-28px_rgba(16,17,20,0.14)] dark:shadow-none space-y-6">
            {/* Compact Interactive Topic Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="contact-purpose-heading"
                  className="text-[13px] font-semibold text-zinc-900 dark:text-[#F5F5F5]"
                >
                  {isEn ? "Select a topic" : "संवाद का विषय चुनें"}
                </h2>
                <span className="inline-flex items-center gap-1.5 text-[12px] text-zinc-500 dark:text-[#A1A1AA]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[#F97316]"
                  />
                  <span>{isEn ? activeCategory.labelEn : activeCategory.labelHi}</span>
                </span>
              </div>

              <div
                role="radiogroup"
                aria-labelledby="contact-purpose-heading"
                className="flex flex-wrap gap-2"
              >
                {CONTACT_CATEGORIES.map((cat, index) => {
                  const selected = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      ref={(el) => {
                        chipRefs.current[index] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={selected ? 0 : -1}
                      onKeyDown={(e) => handleChipKeyDown(e, index)}
                      onClick={() => handleCategoryChange(cat.id)}
                      className={`inline-flex items-center gap-2 min-h-[40px] rounded-full px-3.5 py-2 text-[13px] font-medium transition-all duration-200 active:scale-[0.97] motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#191B1F] ${
                        selected
                          ? "bg-[#1A1A1D] text-[#FAF9F6] dark:bg-[#F5F5F5] dark:text-[#141518] shadow-sm"
                          : "bg-[#F4F1EB] text-zinc-700 hover:bg-[#EAE5DC] hover:text-zinc-900 dark:bg-[#23262C] dark:text-zinc-300 dark:hover:bg-[#2C3038] dark:hover:text-[#F5F5F5]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full transition-all duration-200 motion-reduce:transition-none ${
                          selected
                            ? "bg-[#F97316] scale-100 opacity-100"
                            : "bg-zinc-400/60 dark:bg-zinc-500 scale-75 opacity-60"
                        }`}
                      />
                      <span className="leading-tight">{isEn ? cat.labelEn : cat.labelHi}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#ECE8E0] dark:border-[#272A31]" />

            {/* Workspace Body: Privacy Workflow | Confirmation | Integrated Message Composer */}
            {activeCategory.redirectTo ? (
              <div
                key="privacy-panel"
                className="space-y-4 transition-opacity duration-200 motion-reduce:transition-none"
              >
                <div className="rounded-2xl bg-[#F7F5F0] dark:bg-[#131519] border border-[#E7E3DA] dark:border-[#272A31] p-5 sm:p-6 space-y-3.5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F97316]/12 text-[#C2410C] dark:text-[#FB923C]">
                      <Shield className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <h3 className="font-serif text-[18px] font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                        {isEn ? "Privacy & Data Rights Centre" : "गोपनीयता एवं डेटा अधिकार केंद्र"}
                      </h3>
                      <p className="text-[14px] leading-relaxed text-zinc-600 dark:text-[#A1A1AA]">
                        {isEn
                          ? "For data access, correction, export, or deletion requests tied to your account, please use the dedicated Data Rights Centre."
                          : "अपने खाते से संबंधित डेटा पहुँच, सुधार, निर्यात या हटाने के अनुरोध के लिए कृपया गोपनीयता एवं डेटा अधिकार केंद्र का उपयोग करें।"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <Link
                      href={activeCategory.redirectTo}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#F97316] hover:bg-[#EA580C] active:scale-[0.98] px-5 py-2.5 text-[13px] font-semibold text-white transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2"
                    >
                      <span>{isEn ? "Open Data Rights Centre" : "डेटा अधिकार केंद्र खोलें"}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/privacy-policy"
                      className="inline-flex items-center rounded-full bg-white dark:bg-[#23262C] border border-[#E2DDD2] dark:border-[#343842] px-5 py-2.5 text-[13px] font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#F97316] transition-colors duration-150"
                    >
                      {isEn ? "Privacy Policy" : "गोपनीयता नीति"}
                    </Link>
                  </div>
                </div>
                <GuestPrivacyComplaintCard />
              </div>
            ) : successRefId ? (
              /* Premium Confirmation Experience */
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col items-center justify-center text-center py-8 sm:py-12 px-2 space-y-5"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-8 w-8"
                    aria-hidden="true"
                  >
                    <path
                      d="M5 12.5l4.5 4.5L19 7.5"
                      className="motion-reduce:!animate-none motion-reduce:[stroke-dashoffset:0]"
                      style={{
                        strokeDasharray: 28,
                        strokeDashoffset: 28,
                        animation: "drawStroke 320ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
                      }}
                    />
                  </svg>
                </div>

                <div className="space-y-2 max-w-md">
                  <h3 className="font-serif text-[22px] sm:text-[26px] font-bold tracking-tight text-zinc-900 dark:text-[#F5F5F5]">
                    {isEn ? "Your message has been received." : "आपका संदेश प्राप्त हुआ।"}
                  </h3>
                  <p className="text-[14px] leading-relaxed text-zinc-600 dark:text-[#A1A1AA]">
                    {isEn
                      ? "Thank you for writing to Yuvakshar. Your inquiry has been saved for review by our team."
                      : "युवाक्षर को लिखने के लिए धन्यवाद। आपका संदेश हमारी टीम द्वारा समीक्षा के लिए सुरक्षित रूप से दर्ज कर लिया गया है।"}
                  </p>
                </div>

                <div className="inline-flex items-center gap-2.5 rounded-full bg-[#F4F1EB] dark:bg-[#131519] border border-[#E7E3DA] dark:border-[#2A2D34] pl-4 pr-2 py-1.5">
                  <span className="text-[12px] text-zinc-500 dark:text-[#A1A1AA]">
                    {isEn ? "Reference" : "संदर्भ क्रमांक"}
                  </span>
                  <span className="font-mono text-[13px] font-semibold tracking-wide text-zinc-900 dark:text-[#F5F5F5]">
                    {successRefId}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(successRefId, "ref")}
                    aria-label={isEn ? "Copy reference number" : "संदर्भ क्रमांक कॉपी करें"}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium transition-all duration-150 cursor-pointer ${
                      copiedRef
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-white dark:bg-[#23262C] text-zinc-700 dark:text-zinc-200 hover:text-[#C2410C] dark:hover:text-[#FB923C]"
                    }`}
                  >
                    {copiedRef ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {copiedRef
                        ? isEn
                          ? "Copied"
                          : "कॉपी"
                        : isEn
                          ? "Copy"
                          : "कॉपी"}
                    </span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSuccessRefId(null)}
                    className="rounded-full bg-[#F97316] hover:bg-[#EA580C] active:scale-[0.98] px-6 py-2.5 text-[14px] font-semibold text-white transition-all duration-150 cursor-pointer"
                  >
                    {isEn ? "Send another message" : "नया संदेश भेजें"}
                  </button>
                  <Link
                    href="/"
                    className="rounded-full border border-[#DFDBD0] dark:border-[#323640] px-6 py-2.5 text-[14px] font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#F97316] transition-colors duration-150"
                  >
                    {isEn ? "Return Home" : "मुख्य पृष्ठ पर जाएँ"}
                  </Link>
                </div>
              </div>
            ) : (
              /* Integrated Message Composer */
              <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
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
                    className="flex items-start gap-2.5 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3.5 text-[13px] text-red-700 dark:text-red-300"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-1">
                      <p>{submitError}</p>
                      <p className="text-[12px] opacity-90">
                        {isEn
                          ? "You may also reach us directly via the official email shown on this page."
                          : "आप इस पृष्ठ पर दिए गए आधिकारिक ईमेल के माध्यम से भी सीधे संपर्क कर सकते हैं।"}
                      </p>
                    </div>
                  </div>
                )}

                {/* Name & Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="contact-name"
                      className="block text-[13px] font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      {isEn ? "Full Name" : "पूरा नाम"}{" "}
                      <span className="text-[#C2410C] dark:text-[#FB923C]" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      ref={nameRef}
                      id="contact-name"
                      type="text"
                      autoComplete="name"
                      maxLength={MAX_CONTACT_NAME_LEN}
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? "contact-name-error" : undefined}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errors.name) setErrors((p) => ({ ...p, name: "" }));
                      }}
                      placeholder={isEn ? "Your full name" : "आपका पूरा नाम"}
                      className={`${inputBaseCls} ${errors.name ? errorInputCls : ""}`}
                      required
                    />
                    {errors.name && (
                      <p id="contact-name-error" className="text-[12px] text-red-600 dark:text-red-400">
                        {errors.name}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="contact-email"
                      className="block text-[13px] font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      {isEn ? "Email Address" : "ईमेल पता"}{" "}
                      <span className="text-[#C2410C] dark:text-[#FB923C]" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      ref={emailRef}
                      id="contact-email"
                      type="email"
                      autoComplete="email"
                      maxLength={MAX_CONTACT_EMAIL_LEN}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? "contact-email-error" : undefined}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errors.email) setErrors((p) => ({ ...p, email: "" }));
                      }}
                      placeholder="name@example.com"
                      className={`${inputBaseCls} ${errors.email ? errorInputCls : ""}`}
                      required
                    />
                    {errors.email && (
                      <p id="contact-email-error" className="text-[12px] text-red-600 dark:text-red-400">
                        {errors.email}
                      </p>
                    )}
                  </div>
                </div>

                {/* Subject + Smooth Dynamic Category Context Field */}
                <div
                  className={`grid grid-cols-1 gap-4 ${
                    isOrgExtra ? "sm:grid-cols-2" : ""
                  }`}
                >
                  <div className="space-y-1.5">
                    <label
                      htmlFor="contact-subject"
                      className="block text-[13px] font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      {isEn ? "Subject" : "विषय"}{" "}
                      <span className="text-[12px] font-normal text-zinc-500 dark:text-[#A1A1AA]">
                        ({isEn ? "optional" : "वैकल्पिक"})
                      </span>
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      maxLength={MAX_CONTACT_SUBJECT_LEN}
                      aria-invalid={Boolean(errors.subject)}
                      aria-describedby={errors.subject ? "contact-subject-error" : undefined}
                      value={subject}
                      onChange={(e) => {
                        setSubject(e.target.value);
                        if (errors.subject) setErrors((p) => ({ ...p, subject: "" }));
                      }}
                      placeholder={isEn ? activeCategory.labelEn : activeCategory.labelHi}
                      className={`${inputBaseCls} ${errors.subject ? errorInputCls : ""}`}
                    />
                    {errors.subject && (
                      <p id="contact-subject-error" className="text-[12px] text-red-600 dark:text-red-400">
                        {errors.subject}
                      </p>
                    )}
                  </div>

                  {/* Animated expand/collapse container for dynamic field */}
                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
                      hasExtraField ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 hidden"
                    }`}
                  >
                    <div className="overflow-hidden">
                      {activeCategory.extraField && (
                        <div className="space-y-1.5">
                          <label
                            htmlFor="contact-extra"
                            className="block text-[13px] font-medium text-zinc-800 dark:text-zinc-200"
                          >
                            {isEn
                              ? activeCategory.extraField.labelEn
                              : activeCategory.extraField.labelHi}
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
                            aria-invalid={Boolean(errors.extra)}
                            aria-describedby={errors.extra ? "contact-extra-error" : undefined}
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
                            className={`${inputBaseCls} ${errors.extra ? errorInputCls : ""}`}
                          />
                          {errors.extra && (
                            <p id="contact-extra-error" className="text-[12px] text-red-600 dark:text-red-400">
                              {errors.extra}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Elevated Message Writing Zone */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="contact-message"
                      className="block text-[13px] font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      {isEn ? "Message" : "संदेश"}{" "}
                      <span className="text-[#C2410C] dark:text-[#FB923C]" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <span
                      className={`text-[12px] tabular-nums transition-colors duration-150 ${
                        messageUsagePct >= 95
                          ? "text-[#C2410C] dark:text-[#FB923C] font-medium"
                          : "text-zinc-500 dark:text-[#A1A1AA]"
                      }`}
                    >
                      {message.length} / {MAX_CONTACT_MESSAGE_LEN}
                    </span>
                  </div>
                  <textarea
                    ref={messageRef}
                    id="contact-message"
                    rows={5}
                    maxLength={MAX_CONTACT_MESSAGE_LEN}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? "contact-message-error" : undefined}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (errors.message) setErrors((p) => ({ ...p, message: "" }));
                    }}
                    placeholder={
                      isEn
                        ? "Share your question, story lead, or feedback clearly..."
                        : "अपना प्रश्न, सुझाव या विवरण स्पष्ट रूप से लिखें..."
                    }
                    className={`${inputBaseCls} min-h-[144px] resize-y leading-[1.65] ${
                      errors.message ? errorInputCls : ""
                    }`}
                    required
                  />
                  {errors.message && (
                    <p id="contact-message-error" className="text-[12px] text-red-600 dark:text-red-400">
                      {errors.message}
                    </p>
                  )}
                </div>

                {/* Submission Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#ECE8E0] dark:border-[#272A31]">
                  <p className="text-[12px] leading-relaxed text-zinc-500 dark:text-[#A1A1AA]">
                    {isEn ? (
                      <>
                        Used solely to address your inquiry.{" "}
                        <Link
                          href="/privacy-policy"
                          className="underline decoration-zinc-300 dark:decoration-zinc-600 underline-offset-2 hover:text-[#C2410C] dark:hover:text-[#FB923C]"
                        >
                          Privacy Policy
                        </Link>
                      </>
                    ) : (
                      <>
                        आपकी जानकारी केवल इस संवाद हेतु उपयोग होगी।{" "}
                        <Link
                          href="/privacy-policy"
                          className="underline decoration-zinc-300 dark:decoration-zinc-600 underline-offset-2 hover:text-[#C2410C] dark:hover:text-[#FB923C]"
                        >
                          गोपनीयता नीति
                        </Link>
                      </>
                    )}
                  </p>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 min-h-[46px] rounded-full bg-[#F97316] hover:bg-[#EA580C] active:scale-[0.985] px-7 py-2.5 text-[14px] font-semibold text-white shadow-[0_6px_20px_-10px_rgba(249,115,22,0.75)] transition-all duration-150 motion-reduce:transition-none disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#191B1F]"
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
        </section>

        {/* Compact Editorial FAQ Accordion (Typography-led, zero card bloat) */}
        <section
          aria-labelledby="contact-faq-heading"
          className="grid grid-cols-1 lg:grid-cols-[minmax(260px,38%)_minmax(0,1fr)] gap-5 lg:gap-10 pt-8 border-t border-[#E4DFD5] dark:border-[#272A31]"
        >
          <div className="space-y-2">
            <h2
              id="contact-faq-heading"
              className="font-serif text-[22px] sm:text-[26px] font-bold tracking-tight text-zinc-900 dark:text-[#F5F5F5]"
            >
              {isEn ? "Frequently Asked Questions" : "अक्सर पूछे जाने वाले प्रश्न"}
            </h2>
            <p className="text-[13px] sm:text-[14px] leading-relaxed text-zinc-600 dark:text-[#A1A1AA]">
              {isEn
                ? "Quick answers on article submissions, corrections, advertising, and privacy."
                : "लेख प्रस्तुति, सुधार, विज्ञापन और गोपनीयता से जुड़े प्रमुख प्रश्न।"}
            </p>
          </div>

          <div className="divide-y divide-[#E4DFD5] dark:divide-[#272A31] border-t border-b border-[#E4DFD5] dark:border-[#272A31]">
            {CONTACT_FAQS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `contact-faq-panel-${idx}`;
              const triggerId = `contact-faq-trigger-${idx}`;
              return (
                <div key={idx}>
                  <h3>
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left text-[14px] sm:text-[15px] font-medium text-zinc-900 dark:text-[#F5F5F5] hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded"
                    >
                      <span>{isEn ? faq.qEn : faq.qHi}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-[220ms] motion-reduce:transition-none ${
                          isOpen ? "rotate-180 text-[#C2410C] dark:text-[#FB923C]" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </h3>
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    className={`grid transition-[grid-template-rows,opacity] duration-[220ms] ease-out motion-reduce:transition-none ${
                      isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="pb-4 pr-6 text-[13px] sm:text-[14px] leading-[1.7] text-zinc-600 dark:text-[#A1A1AA] space-y-2">
                        <p>{isEn ? faq.aEn : faq.aHi}</p>
                        {faq.linkHref && (
                          <Link
                            href={faq.linkHref}
                            className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline"
                          >
                            <span>{isEn ? faq.linkLabelEn : faq.linkLabelHi}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
