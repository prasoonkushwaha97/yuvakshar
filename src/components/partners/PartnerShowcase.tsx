"use client";

import React from "react";
import Link from "next/link";
import { Poppins } from "next/font/google";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/store/LanguageContext";
import type { PartnerRecord } from "@/lib/partners/types";

const poppinsExtraBold = Poppins({
  weight: ["800"],
  subsets: ["latin", "devanagari"],
  display: "swap",
});

function PartnerLogo({
  partner,
  sizeClass,
}: {
  partner: PartnerRecord;
  sizeClass: string;
}) {
  if (!partner.logoUrl) {
    return (
      <div className={`${sizeClass} flex items-center justify-center shrink-0`}>
        <span
          className={`${poppinsExtraBold.className} text-2xl sm:text-3xl font-extrabold text-zinc-700 dark:text-zinc-200 text-center leading-tight`}
        >
          {partner.name}
        </span>
      </div>
    );
  }

  const hasDarkLogo = Boolean(partner.logoDarkUrl);

  return (
    <div className={`${sizeClass} relative flex items-center justify-center shrink-0`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={partner.logoUrl}
        alt={partner.logoAlt || partner.name}
        width={180}
        height={180}
        loading="eager"
        decoding="async"
        className={`max-h-full max-w-full w-auto h-auto object-contain transition-transform duration-200 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
          hasDarkLogo ? "dark:hidden" : ""
        }`}
      />
      {hasDarkLogo && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={partner.logoDarkUrl!}
          alt={partner.logoAlt || partner.name}
          width={180}
          height={180}
          loading="eager"
          decoding="async"
          className="hidden dark:block max-h-full max-w-full w-auto h-auto object-contain transition-transform duration-200 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      )}
    </div>
  );
}

function LogoFirstPartnerCard({
  partner,
  variant = "featured",
  locale,
}: {
  partner: PartnerRecord;
  variant?: "featured" | "grid";
  locale: "hi" | "en";
}) {
  const isEn = locale === "en";
  const isFeatured = variant === "featured";

  const surfaceClasses = isFeatured
    ? "group relative block w-full rounded-2xl border border-[#E4DFD5] dark:border-[#2A2D34] bg-white dark:bg-[#191B1F] px-7 py-9 sm:px-11 sm:py-11 lg:px-14 lg:py-12 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 ease-out hover:border-[#F97316]/55 hover:shadow-[0_6px_24px_rgba(0,0,0,0.05)] dark:hover:shadow-[0_6px_24px_rgba(0,0,0,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F5F0] dark:focus-visible:ring-offset-[#111214] motion-reduce:transition-none"
    : "group relative flex h-full w-full flex-col items-center justify-center rounded-2xl border border-[#E4DFD5] dark:border-[#2A2D34] bg-white dark:bg-[#191B1F] px-6 py-8 sm:px-8 sm:py-10 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 ease-out hover:border-[#F97316]/55 hover:shadow-[0_6px_24px_rgba(0,0,0,0.05)] dark:hover:shadow-[0_6px_24px_rgba(0,0,0,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F5F0] dark:focus-visible:ring-offset-[#111214] motion-reduce:transition-none";

  const innerContent = isFeatured ? (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-10 lg:gap-12">
      <PartnerLogo
        partner={partner}
        sizeClass="w-[128px] h-[128px] sm:w-[164px] sm:h-[164px] lg:w-[180px] lg:h-[180px]"
      />
      <div className="flex flex-1 flex-col items-center justify-center text-center min-w-0">
        <h2
          className={`${poppinsExtraBold.className} text-[32px] sm:text-[46px] lg:text-[54px] font-extrabold leading-[1.15] tracking-normal text-zinc-900 dark:text-[#F5F5F5] transition-colors duration-200 motion-reduce:transition-none`}
        >
          {partner.name}
        </h2>
        {partner.tagline && (
          <p className="mt-2 sm:mt-2.5 text-[15px] sm:text-[17px] font-medium tracking-wide text-[#C2410C] dark:text-[#FB923C] leading-snug">
            {partner.tagline}
          </p>
        )}
      </div>
    </div>
  ) : (
    <div className="flex flex-col items-center justify-center gap-5 text-center">
      <PartnerLogo
        partner={partner}
        sizeClass="w-[116px] h-[116px] sm:w-[136px] sm:h-[136px]"
      />
      <div className="flex flex-col items-center justify-center min-w-0">
        <h2
          className={`${poppinsExtraBold.className} text-[28px] sm:text-[32px] font-extrabold leading-[1.18] tracking-normal text-zinc-900 dark:text-[#F5F5F5]`}
        >
          {partner.name}
        </h2>
        {partner.tagline && (
          <p className="mt-1.5 text-[14px] sm:text-[15px] font-medium tracking-wide text-[#C2410C] dark:text-[#FB923C] leading-snug">
            {partner.tagline}
          </p>
        )}
      </div>
    </div>
  );

  const indicator = partner.websiteUrl ? (
    <ArrowUpRight
      aria-hidden="true"
      strokeWidth={1.9}
      className="absolute right-4 top-4 sm:right-5 sm:top-5 h-4 w-4 text-zinc-400 dark:text-zinc-500 transition-all duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F97316] motion-reduce:transition-none"
    />
  ) : null;

  if (partner.websiteUrl) {
    const ariaLabel = isEn
      ? `Open ${partner.name} official website in a new tab`
      : `${partner.name} की आधिकारिक वेबसाइट नए टैब में खोलें`;
    return (
      <a
        href={partner.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        className={`${surfaceClasses} cursor-pointer`}
      >
        {indicator}
        {innerContent}
      </a>
    );
  }

  return <article className={surfaceClasses}>{innerContent}</article>;
}

export default function PartnerShowcase({ partners }: { partners: PartnerRecord[] }) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const isSingle = partners.length <= 1;

  return (
    <div className="min-h-[calc(100vh-180px)] bg-[#F7F5F0] dark:bg-[#111214] text-zinc-900 dark:text-[#F5F5F5] transition-colors duration-200 motion-reduce:transition-none">
      <div
        className={`mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16 space-y-8 sm:space-y-10 ${
          isSingle ? "max-w-[820px]" : "max-w-[1140px]"
        }`}
      >
        {/* Compact Page Heading Only */}
        <header className="text-center">
          <h1 className="font-serif text-[32px] sm:text-[40px] lg:text-[44px] font-bold tracking-tight leading-[1.18] text-zinc-900 dark:text-[#F5F5F5]">
            {isEn ? "Our Partners" : "हमारे सहयोगी"}
          </h1>
        </header>

        {/* Adaptive Logo-First Institutional Partner Showcase */}
        {partners.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-[#D8D1C5] dark:border-[#303238] bg-white/70 dark:bg-[#191B1F]/70 px-6 py-10 text-center">
            <p className="font-serif text-base sm:text-lg font-semibold text-zinc-700 dark:text-zinc-300">
              {isEn
                ? "Institutional partnerships will be published soon."
                : "संस्थागत साझेदारियाँ शीघ्र प्रकाशित की जाएँगी।"}
            </p>
          </section>
        ) : partners.length === 1 ? (
          <section aria-label={isEn ? "Institutional Partner" : "सहयोगी संस्थान"}>
            <LogoFirstPartnerCard partner={partners[0]} variant="featured" locale={locale} />
          </section>
        ) : partners.length === 2 ? (
          <section
            aria-label={isEn ? "Institutional Partners" : "सहयोगी संस्थान"}
            className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6 items-stretch"
          >
            {partners.map((partner) => (
              <LogoFirstPartnerCard
                key={partner.id}
                partner={partner}
                variant="grid"
                locale={locale}
              />
            ))}
          </section>
        ) : (
          <section
            aria-label={isEn ? "Institutional Partners Directory" : "सहयोगी संस्थान निर्देशिका"}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6 items-stretch"
          >
            {partners.map((partner) => (
              <LogoFirstPartnerCard
                key={partner.id}
                partner={partner}
                variant="grid"
                locale={locale}
              />
            ))}
          </section>
        )}

        {/* Compact Partnership Invitation */}
        <section className="border-t border-[#E4DFD5] dark:border-[#272A31] pt-7 sm:pt-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <p className="font-serif text-[17px] sm:text-[19px] font-semibold text-zinc-800 dark:text-zinc-200 leading-snug">
              {isEn
                ? "Would your institution like to collaborate with Yuvakshar?"
                : "क्या आपका संस्थान युवाक्षर के साथ सहयोग करना चाहता है?"}
            </p>
            <Link
              href="/contact?category=advertising_collaboration"
              className="group/cta inline-flex shrink-0 items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] active:scale-[0.985] px-6 py-2.5 text-[14px] font-semibold text-white transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F5F0] dark:focus-visible:ring-offset-[#111214] motion-reduce:transition-none"
            >
              <span>{isEn ? "Contact for Partnership" : "सहयोग के लिए संपर्क करें"}</span>
              <ArrowRight
                className="h-4 w-4 shrink-0 transition-transform duration-200 ease-out group-hover/cta:translate-x-0.5 motion-reduce:transition-none"
                strokeWidth={2}
                aria-hidden="true"
              />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
