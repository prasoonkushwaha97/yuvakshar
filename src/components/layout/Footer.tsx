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
    <footer className="w-full bg-[#FAF8F3] dark:bg-[#151619] text-[#1E1E1E] dark:text-[#F5F5F5] border-t border-[#E7E2D8] dark:border-[#303238] pt-8 pb-6 lg:pt-10 lg:pb-7 relative z-30">
      <div className="max-w-6xl mx-auto px-4 md:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 lg:gap-10">
          {/* Brand Section */}
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left">
            <Image
              src={resolvedLogoUrl}
              alt="युवाक्षर"
              loading="lazy"
              className="h-[40px] lg:h-[46px] w-auto object-contain mb-2.5 dark:hidden"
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
              className="hidden dark:block h-[40px] lg:h-[46px] w-auto object-contain mb-2.5"
              style={{ width: "auto" }}
              width={103}
              height={46}
            />
            <p className="text-slate-600 dark:text-[#A1A1AA] font-serif text-xs sm:text-sm">
              {t("footer.tagline")}
            </p>
          </div>

          <nav
            aria-label={t("footer.nav1")}
            className="flex flex-col items-center lg:items-start space-y-2.5 text-[13px] lg:text-[14px] font-medium lg:pt-1.5"
          >
            {column1Links.map((item) => (
              <Link key={item.href} href={item.href} className={LINK_CLASSES}>
                {item.label}
              </Link>
            ))}
          </nav>

          <nav
            aria-label={t("footer.nav2")}
            className="flex flex-col items-center lg:items-start space-y-2.5 text-[13px] lg:text-[14px] font-medium lg:pt-1.5"
          >
            {column2Links.map((item) => (
              <Link key={item.href} href={item.href} className={LINK_CLASSES}>
                {item.label}
              </Link>
            ))}
          </nav>

          <nav
            aria-label={t("footer.nav3")}
            className="flex flex-col items-center lg:items-start space-y-2.5 text-[13px] lg:text-[14px] font-medium lg:pt-1.5"
          >
            {column3Links.map((item) => (
              <Link key={item.href} href={item.href} className={LINK_CLASSES}>
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-7 pt-5 border-t border-[#E7E2D8] dark:border-[#303238] text-center text-slate-600 dark:text-[#A1A1AA] text-xs lg:text-[13px] font-medium">
          <p>© {currentYear} {t("footer.copyright")}</p>
        </div>
      </div>
    </footer>
  );
}
