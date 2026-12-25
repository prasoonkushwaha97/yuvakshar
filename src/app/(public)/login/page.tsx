"use client";

import React, { Suspense, useEffect } from "react";
import { useCms } from "@/store/CmsContext";
import { useRouter, useSearchParams } from "next/navigation";
import { safeRelativeRedirect } from "@/lib/security/safe";
import { ShieldAlert, RotateCw } from "lucide-react";

function LoginContent() {
  const { currentUser, openAuthModal } = useCms();
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");

  const errorBanner =
    errorParam === "oauth_disabled"
      ? "Google साइन-इन बंद कर दिया गया है। कृपया अपने ईमेल और पासवर्ड से लॉगिन करें। पूर्व Google उपयोगकर्ता 'पासवर्ड भूल गए?' चुनकर पासवर्ड सेट कर सकते हैं।"
      : errorParam === "verification_failed"
        ? "ईमेल सत्यापन या पासवर्ड रीसेट लिंक अमान्य या समाप्त हो गया है। कृपया लिंक उसी ब्राउज़र में खोलें जहाँ से अनुरोध किया गया था, या 'पासवर्ड भूल गए?' से नया लिंक प्राप्त करें।"
        : "";

  useEffect(() => {
    if (currentUser) {
      const redirectTo = safeRelativeRedirect(searchParams.get("redirect_to"), "/");
      router.refresh();
      router.replace(redirectTo);
    } else {
      openAuthModal(undefined, errorBanner || "कृपया अपने ईमेल और पासवर्ड से लॉगिन करें।");
    }
  }, [currentUser, openAuthModal, router, searchParams, errorBanner]);

  return (
    <div className="min-h-[80vh] bg-[#FDFCF7] dark:bg-[#0A0F1D] flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center space-y-4">
        <h1 className="text-2xl font-bold font-serif text-slate-900 dark:text-white">
          ईमेल और पासवर्ड लॉगिन
        </h1>
        {errorBanner && (
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs sm:text-sm text-amber-800 dark:text-amber-300 flex items-start gap-2 text-left">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorBanner}</span>
          </div>
        )}
        <p className="text-sm text-slate-500">लॉगिन विंडो खोली जा रही है...</p>
        <button
          type="button"
          onClick={() => openAuthModal(undefined, errorBanner || "कृपया अपने ईमेल और पासवर्ड से लॉगिन करें।")}
          className="bg-[#f97316] hover:bg-[#ea580c] text-white px-6 py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer"
        >
          लॉगिन विंडो खोलें
        </button>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[80vh] flex items-center justify-center">
          <RotateCw className="w-6 h-6 animate-spin text-[#f97316]" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
