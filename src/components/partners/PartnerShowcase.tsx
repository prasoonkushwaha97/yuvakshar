"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { useLanguage } from "@/store/LanguageContext";
import { getCollaborationLabel, type PartnerRecord } from "@/lib/partners/types";

function PartnerLogo({
  partner,
  sizeClass,
}: {
  partner: PartnerRecord;
  sizeClass: string;
}) {
  if (!partner.logoUrl) {
    return (
      <div
        className={`${sizeClass} flex items-center justify-center rounded-xl border border-[#E4DFD5] dark:border-[#272A31] bg-[#F7F5F0] dark:bg-[#141518]`}
      >
        <span className="font-serif text-lg font-semibold text-zinc-700 dark:text-zinc-200 px-3 text-center">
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
        width={192}
        height={192}
        loading="eager"
        decoding="async"
        className={`max-h-full max-w-full w-auto h-auto object-contain transition-transform duration-200 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
          hasDarkLogo ? "dark:hidden" : ""
        }`}
      />
      {hasDarkLogo && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={partner.logoDarkUrl!}
          alt={partner.logoAlt || partner.name}
          width={192}
          height={192}
          loading="eager"
          decoding="async"
          className="hidden dark:block max-h-full max-w-full w-auto h-auto object-contain transition-transform duration-200 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      )}
    </div>
  );
}

function FeaturedPartnerCard({
  partner,
  locale,
}: {
  partner: PartnerRecord;
  locale: "hi" | "en";
}) {
  const isEn = locale === "en";
  const description = isEn
    ? partner.descriptionEn || partner.descriptionHi
    : partner.descriptionHi || partner.descriptionEn;

  return (
    <article className="group rounded-2xl border border-[#E4DFD5] dark:border-[#272A31] bg-white dark:bg-[#191B1F] p-6 sm:p-8 lg:p-9 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors duration-200 hover:border-[#F97316]/45 motion-reduce:transition-none">
      <div className="flex flex-col md:flex-row md:items-center gap-6 md:gap-9 lg:gap-11">
        {/* Authentic Logo — preserve exact colors & aspect ratio via object-contain */}
        <div className="flex items-center justify-center md:justify-start shrink-0">
          <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#141518] border border-[#EBE6DC] dark:border-[#262930] p-4 sm:p-5 flex items-center justify-center">
            <PartnerLogo
              partner={partner}
              sizeClass="w-[144px] h-[144px] sm:w-[168px] sm:h-[168px] lg:w-[188px] lg:h-[188px]"
            />
          </div>
        </div>

        {/* Editorial Content */}
        <div className="flex-1 min-w-0 space-y-3.5 text-center md:text-left">
          <div className="space-y-1">
            <h2 className="font-serif text-[32px] sm:text-[36px] lg:text-[40px] font-bold tracking-tight leading-[1.15] text-zinc-900 dark:text-[#F5F5F5]">
              {partner.name}
            </h2>
            {partner.tagline && (
              <p className="text-[15px] sm:text-base font-medium text-[#C2410C] dark:text-[#FB923C]">
                {partner.tagline}
              </p>
            )}
          </div>

          {description && (
            <p className="text-[14.5px] sm:text-[15.5px] leading-[1.7] text-zinc-700 dark:text-zinc-300 max-w-[64ch] mx-auto md:mx-0">
              {description}
            </p>
          )}

          {partner.websiteUrl && (
            <div className="pt-1">
              <a
                href={partner.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-zinc-900 dark:text-[#F5F5F5] underline decoration-[#F97316]/70 decoration-[1.5px] underline-offset-4 hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded-sm motion-reduce:transition-none"
              >
                <span>{isEn ? "Official Website" : "आधिकारिक वेबसाइट"}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Compact Editorial Collaboration Areas (zero checkmarks, zero bulky cards) */}
      {partner.collaborationTypes.length > 0 && (
        <div className="mt-7 pt-5 border-t border-[#ECE7DD] dark:border-[#272A31]">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3 text-center md:text-left">
            {partner.collaborationTypes.map((typeId) => (
              <div
                key={typeId}
                className="text-[13.5px] sm:text-[14px] font-medium text-zinc-800 dark:text-zinc-200 leading-snug"
              >
                <span className="inline-block mr-2 h-1.5 w-1.5 rounded-full bg-[#F97316] align-middle" aria-hidden="true" />
                <span className="align-middle">{getCollaborationLabel(typeId, locale)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

function DirectoryPartnerCard({
  partner,
  locale,
}: {
  partner: PartnerRecord;
  locale: "hi" | "en";
}) {
  const isEn = locale === "en";
  const description = isEn
    ? partner.descriptionEn || partner.descriptionHi
    : partner.descriptionHi || partner.descriptionEn;

  return (
    <article className="group flex flex-col h-full rounded-2xl border border-[#E4DFD5] dark:border-[#272A31] bg-white dark:bg-[#191B1F] p-5 sm:p-6 transition-colors duration-200 hover:border-[#F97316]/45 motion-reduce:transition-none">
      <div className="flex items-center gap-4">
        <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#141518] border border-[#EBE6DC] dark:border-[#262930] p-2.5 shrink-0">
          <PartnerLogo partner={partner} sizeClass="w-16 h-16 sm:w-[76px] sm:h-[76px]" />
        </div>
        <div className="min-w-0">
          <h2 className="font-serif text-xl sm:text-2xl font-bold leading-snug text-zinc-900 dark:text-[#F5F5F5]">
            {partner.name}
          </h2>
          {partner.tagline && (
            <p className="mt-0.5 text-xs sm:text-[13px] font-medium text-[#C2410C] dark:text-[#FB923C]">
              {partner.tagline}
            </p>
          )}
        </div>
      </div>

      {description && (
        <p className="mt-4 text-[13.5px] sm:text-[14px] leading-relaxed text-zinc-700 dark:text-zinc-300 line-clamp-4">
          {description}
        </p>
      )}

      {partner.collaborationTypes.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] font-medium text-zinc-600 dark:text-zinc-300">
          {partner.collaborationTypes.map((typeId) => (
            <span key={typeId} className="inline-flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-[#F97316]" aria-hidden="true" />
              {getCollaborationLabel(typeId, locale)}
            </span>
          ))}
        </div>
      )}

      {partner.websiteUrl && (
        <div className="mt-auto pt-4 border-t border-[#ECE7DD] dark:border-[#272A31]">
          <a
            href={partner.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-zinc-900 dark:text-[#F5F5F5] hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded-sm"
          >
            <span>{isEn ? "Official Website" : "आधिकारिक वेबसाइट"}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          </a>
        </div>
      )}
    </article>
  );
}

export default function PartnerShowcase({ partners }: { partners: PartnerRecord[] }) {
  const { locale } = useLanguage();
  const isEn = locale === "en";

  return (
    <div className="min-h-[calc(100vh-160px)] bg-[#F7F5F0] dark:bg-[#111214] text-zinc-900 dark:text-[#F5F5F5]">
      <div className="mx-auto max-w-[1140px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-12 space-y-8 lg:space-y-10">
        {/* Compact Institutional Header (no oversized hero or watermark) */}
        <header className="max-w-3xl space-y-2.5">
          <h1 className="font-serif text-[32px] sm:text-[38px] lg:text-[42px] font-bold tracking-tight leading-[1.15] text-zinc-900 dark:text-[#F5F5F5]">
            {isEn ? "Our Partners" : "हमारे सहयोगी"}
          </h1>
          <div className="h-[2px] w-12 rounded-full bg-[#F97316]" aria-hidden="true" />
          <p className="pt-0.5 text-[15px] sm:text-[16px] leading-[1.68] text-zinc-600 dark:text-[#A1A1AA]">
            {isEn
              ? "Yuvakshar collaborates with institutions and organizations committed to independent journalism, knowledge, and social responsibility."
              : "युवाक्षर उन संस्थानों और संगठनों के साथ कार्य करता है जो स्वतंत्र पत्रकारिता, ज्ञान और सामाजिक उत्तरदायित्व के मूल्यों को आगे बढ़ाने के लिए प्रतिबद्ध हैं।"}
          </p>
        </header>

        {/* Adaptive Partner Directory */}
        {partners.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-[#D8D1C5] dark:border-[#303238] bg-white/70 dark:bg-[#191B1F]/70 p-8 sm:p-10 text-center space-y-2">
            <p className="font-serif text-lg font-semibold text-zinc-800 dark:text-zinc-200">
              {isEn
                ? "Institutional partnerships are being updated."
                : "संस्थागत साझेदारियाँ शीघ्र प्रकाशित की जाएँगी।"}
            </p>
            <p className="text-sm text-zinc-600 dark:text-[#A1A1AA]">
              {isEn
                ? "Organizations interested in collaborating may reach out through our Communication Centre."
                : "सहयोग के इच्छुक संस्थान हमारे संवाद केंद्र के माध्यम से संपर्क कर सकते हैं।"}
            </p>
          </section>
        ) : partners.length === 1 ? (
          <section aria-label={isEn ? "Featured Partner" : "प्रमुख सहयोगी"}>
            <FeaturedPartnerCard partner={partners[0]} locale={locale} />
          </section>
        ) : partners.length === 2 ? (
          <section
            aria-label={isEn ? "Institutional Partners" : "सहयोगी संस्थान"}
            className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6 items-stretch"
          >
            {partners.map((partner) => (
              <DirectoryPartnerCard key={partner.id} partner={partner} locale={locale} />
            ))}
          </section>
        ) : (
          <section
            aria-label={isEn ? "Institutional Partners Directory" : "सहयोगी संस्थान निर्देशिका"}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6 items-stretch"
          >
            {partners.map((partner) => (
              <DirectoryPartnerCard key={partner.id} partner={partner} locale={locale} />
            ))}
          </section>
        )}

        {/* Compact Editorial Partnership Invitation */}
        <section className="rounded-2xl border border-[#E4DFD5] dark:border-[#272A31] bg-white dark:bg-[#191B1F] px-6 py-6 sm:px-8 sm:py-7 lg:px-10 lg:py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="font-serif text-[22px] sm:text-[26px] font-bold tracking-tight text-zinc-900 dark:text-[#F5F5F5]">
                {isEn ? "Move forward together." : "साथ मिलकर आगे बढ़ें।"}
              </h2>
              <p className="text-[14px] sm:text-[15px] leading-relaxed text-zinc-600 dark:text-[#A1A1AA]">
                {isEn
                  ? "We welcome meaningful institutional partnerships across media, education, research, culture, and social welfare."
                  : "मीडिया, शिक्षा, शोध, संस्कृति और समाजहित के क्षेत्र में सार्थक संस्थागत साझेदारी का स्वागत है।"}
              </p>
            </div>
            <Link
              href="/contact?category=advertising_collaboration"
              className="inline-flex shrink-0 items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] active:scale-[0.985] px-6 py-2.5 text-[14px] font-semibold text-white transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#191B1F] motion-reduce:transition-none"
            >
              <span>{isEn ? "Contact for Partnership" : "सहयोग के लिए संपर्क करें"}</span>
              <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
