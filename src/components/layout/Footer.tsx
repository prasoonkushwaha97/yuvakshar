"use client";
import Image from "next/image";
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCms } from "@/store/CmsContext";
import { useLanguage } from "@/store/LanguageContext";

const LINK_CLASSES =
  "w-fit text-slate-600 dark:text-[#A1A1AA] hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] rounded-sm";

export default function Footer() {
  const pathname = usePathname();
  const { settings } = useCms();
  const { t } = useLanguage();

  if (
    pathname &&
    (pathname.startsWith("/admin") ||
      pathname.startsWith("/workspace") ||
      pathname.startsWith("/magazine/read/"))
  ) {
    return null;
  }

  const resolvedLogoUrl =
    !settings.appearance.logo_url || settings.appearance.logo_url === "/yuvakshar_logo_official.png"
      ? "/yuvakshar_logo_header.webp"
      : settings.appearance.logo_url;

  const currentYear = new Date().getFullYear();

  const column1Links = [
    { href: "/about", label: t("footer.about") },
    { href: "/partners", label: t("footer.partners") },
    { href: "/contact", label: t("footer.contact") },
  ];

  const column2Links = [
    { href: "/", label: t("footer.news") },
    { href: "/current-affairs", label: t("footer.currentAffairs") },
    { href: "/publications", label: t("footer.publications") },
    { href: "/community", label: t("footer.chaupal") },
  ];

  const column3Links = [
    { href: "/editorial-policy", label: t("footer.editorialPolicy") },
    { href: "/advertising-policy", label: t("footer.advertisingPolicy") },
    { href: "/privacy-policy", label: t("footer.privacyPolicy") },
    { href: "/terms-and-conditions", label: t("footer.terms") },
  ];

  return (
    <footer className="w-full bg-[#FAF8F3] dark:bg-[#151619] text-[#1E1E1E] dark:text-[#F5F5F5] border-t border-[#E7E2D8] dark:border-[#303238] pt-5 pb-4 lg:pt-10 lg:pb-7 relative z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-5 md:px-8">
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-4 lg:gap-10">
          {/* Section A — Brand Identity */}
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left">
            <Image
              src={resolvedLogoUrl}
              alt="युवाक्षर"
              loading="lazy"
              className="h-[46px] w-auto object-contain mb-1.5 lg:mb-2.5 dark:hidden"
              style={{ width: "auto" }}
              onError={(e) => {
                (e.target as HTMLImageElement).src = "/yuvakshar_logo_header.webp";
              }}
              width={103}
              height={46}
            />
            <Image
              src="/yuvakshar_logo_header_dark.webp"
              alt="युवाक्षर"
              loading="lazy"
              className="hidden dark:block h-[46px] w-auto object-contain mb-1.5 lg:mb-2.5"
              style={{ width: "auto" }}
              width={103}
              height={46}
            />
            <p className="text-slate-600 dark:text-[#A1A1AA] font-serif text-xs sm:text-sm leading-snug">
              {t("footer.tagline")}
            </p>
          </div>

          {/* Section B — Navigation Links (2-col <360px, 3-col 360–1023px, flattened 4-col grid on desktop) */}
          <div className="grid grid-cols-2 min-[360px]:grid-cols-3 items-start gap-x-2.5 gap-y-2 sm:gap-x-4 md:gap-x-8 lg:contents">
            <nav
              aria-label={t("footer.nav1")}
              className="flex flex-col items-start space-y-0.5 lg:space-y-2.5 text-[12.5px] sm:text-[13px] lg:text-[14px] font-medium leading-snug lg:pt-1.5 min-w-0"
            >
              {column1Links.map((item) => (
                <Link key={item.href} href={item.href} className={`${LINK_CLASSES} py-1 lg:py-0 break-words`}>
                  {item.label}
                </Link>
              ))}
            </nav>

            <nav
              aria-label={t("footer.nav2")}
              className="flex flex-col items-start space-y-0.5 lg:space-y-2.5 text-[12.5px] sm:text-[13px] lg:text-[14px] font-medium leading-snug lg:pt-1.5 min-w-0"
            >
              {column2Links.map((item) => (
                <Link key={item.href} href={item.href} className={`${LINK_CLASSES} py-1 lg:py-0 break-words`}>
                  {item.label}
                </Link>
              ))}
            </nav>

            <nav
              aria-label={t("footer.nav3")}
              className="col-span-2 grid grid-cols-2 gap-x-2.5 gap-y-0.5 min-[360px]:col-span-1 min-[360px]:flex min-[360px]:flex-col min-[360px]:items-start min-[360px]:space-y-0.5 lg:space-y-2.5 text-[12.5px] sm:text-[13px] lg:text-[14px] font-medium leading-snug lg:pt-1.5 min-w-0"
            >
              {column3Links.map((item) => (
                <Link key={item.href} href={item.href} className={`${LINK_CLASSES} py-1 lg:py-0 break-words`}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        {/* Section C — Divider & Centered Copyright */}
        <div className="mt-4 pt-3 lg:mt-7 lg:pt-5 border-t border-[#E7E2D8] dark:border-[#303238] text-center text-slate-600 dark:text-[#A1A1AA] text-xs lg:text-[13px] font-medium leading-relaxed">
          <p>© {currentYear} {t("footer.copyright")}</p>
        </div>
      </div>
    </footer>
  );
}
