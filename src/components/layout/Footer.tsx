"use client";
import Image from "next/image";
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCms } from "@/store/CmsContext";

const COLUMN_1_LINKS = [
  { href: "/about", label: "हमारे बारे में" },
  { href: "/partners", label: "हमारे सहयोगी" },
  { href: "/contact", label: "संपर्क करें" },
] as const;

const COLUMN_2_LINKS = [
  { href: "/", label: "समाचार" },
  { href: "/current-affairs", label: "समसामयिकी" },
  { href: "/publications", label: "प्रकाशन" },
  { href: "/community", label: "चौपाल" },
] as const;

const COLUMN_3_LINKS = [
  { href: "/editorial-policy", label: "संपादकीय नीति" },
  { href: "/advertising-policy", label: "विज्ञापन नीति" },
  { href: "/privacy-policy", label: "गोपनीयता नीति" },
  { href: "/terms-and-conditions", label: "नियम एवं शर्तें" },
] as const;

const LINK_CLASSES =
  "w-fit text-slate-600 dark:text-[#A1A1AA] hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] rounded-sm";

export default function Footer() {
  const pathname = usePathname();
  const { settings } = useCms();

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

  return (
    <footer className="w-full bg-[#FAF8F3] dark:bg-[#151619] text-[#1E1E1E] dark:text-[#F5F5F5] border-t border-[#E7E2D8] dark:border-[#303238] pt-8 pb-6 lg:pt-10 lg:pb-7 relative z-30">
      <div className="max-w-6xl mx-auto px-4 md:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 lg:gap-10">
          {/* Brand Section */}
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left">
            <Image
              src={resolvedLogoUrl}
              alt="युवाक्षर लोगो"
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
              alt="युवाक्षर लोगो"
              loading="lazy"
              className="hidden dark:block h-[40px] lg:h-[46px] w-auto object-contain mb-2.5"
              style={{ width: "auto" }}
              width={103}
              height={46}
            />
            <p className="text-slate-600 dark:text-[#A1A1AA] font-serif text-xs sm:text-sm">
              लेखन, चिंतन और परिवर्तन
            </p>
          </div>

          {/* Three Navigation Link Columns (no headings rendered) */}
          <nav
            aria-label="फ़ुटर नेविगेशन 1"
            className="flex flex-col items-center lg:items-start space-y-2.5 text-[13px] lg:text-[14px] font-medium lg:pt-1.5"
          >
            {COLUMN_1_LINKS.map((item) => (
              <Link key={item.href} href={item.href} className={LINK_CLASSES}>
                {item.label}
              </Link>
            ))}
          </nav>

          <nav
            aria-label="फ़ुटर नेविगेशन 2"
            className="flex flex-col items-center lg:items-start space-y-2.5 text-[13px] lg:text-[14px] font-medium lg:pt-1.5"
          >
            {COLUMN_2_LINKS.map((item) => (
              <Link key={item.href} href={item.href} className={LINK_CLASSES}>
                {item.label}
              </Link>
            ))}
          </nav>

          <nav
            aria-label="फ़ुटर नेविगेशन 3"
            className="flex flex-col items-center lg:items-start space-y-2.5 text-[13px] lg:text-[14px] font-medium lg:pt-1.5"
          >
            {COLUMN_3_LINKS.map((item) => (
              <Link key={item.href} href={item.href} className={LINK_CLASSES}>
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Subtle Divider & Centered Copyright Statement */}
        <div className="mt-7 pt-5 border-t border-[#E7E2D8] dark:border-[#303238] text-center text-slate-600 dark:text-[#A1A1AA] text-xs lg:text-[13px] font-medium">
          <p>© {currentYear} युवाक्षर। सर्वाधिकार सुरक्षित। भारत के युवाओं के लिए समर्पित।</p>
        </div>
      </div>
    </footer>
  );
}
