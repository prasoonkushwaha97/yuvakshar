"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCms } from "@/store/CmsContext";
import { useLanguage } from "@/store/LanguageContext";
import { bottomNavLinks } from "@/config/navigation.config";
import { designTokens } from "@/config/designTokens";
import { Plus } from "lucide-react";
import { openCreateSheet } from "./GlobalCreateSheet";

export default function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, t } = useLanguage();
  const { currentUser } = useCms();

  const [visible, setVisible] = useState(true);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY < 10) {
        setVisible(true);
      } else if (currentScrollY > lastScrollYRef.current && currentScrollY > 80) {
        setVisible(false);
      } else {
        setVisible(true);
      }
      lastScrollYRef.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setVisible(true);
  }, [pathname]);

  if (
    pathname?.startsWith("/admin") ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname?.startsWith("/workspace/articles/new") ||
    pathname?.startsWith("/community/compose") ||
    pathname?.startsWith("/magazine/read/")
  ) {
    return null;
  }

  const isChaupal = pathname?.startsWith("/community");

  const renderNavLink = (link: (typeof bottomNavLinks)[number]) => {
    const Icon = link.icon;
    const isActive = link.href === "/" ? pathname === "/" : pathname?.startsWith(link.href);

    return (
      <Link
        key={link.href}
        href={link.href}
        aria-current={isActive ? "page" : undefined}
        className="relative flex-1 flex flex-col items-center justify-center gap-0.5 min-h-[44px] group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#f97316]"
        aria-label={locale === "hi" ? link.labelHi : link.labelEn}
      >
        <span
          className={`absolute top-0 left-1/2 -translate-x-1/2 h-[2px] rounded-b-full transition-all duration-200 ${
            isActive ? "w-6 bg-[#f97316]" : "w-0 bg-transparent"
          }`}
        />

        <Icon
          className={`w-[19px] h-[19px] transition-colors ${
            isActive
              ? "text-[#C2410C] dark:text-[#FB923C]"
              : "text-slate-600 dark:text-[#A1A1AA] group-hover:text-slate-900 dark:group-hover:text-white"
          }`}
          strokeWidth={isActive ? 2.2 : 1.75}
        />

        <span
          className={`text-[10px] leading-none transition-colors ${
            isActive
              ? "font-semibold text-[#C2410C] dark:text-[#FB923C]"
              : "font-medium text-slate-600 dark:text-[#A1A1AA]"
          }`}
        >
          {locale === "hi" ? link.labelHi : link.labelEn}
        </span>
      </Link>
    );
  };

  return (
    <nav
      aria-label={t("mobileNav.aria")}
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#101114]/95 border-t border-slate-200/80 dark:border-[#303238] backdrop-blur-md transition-transform duration-200"
      style={{
        transform: visible ? "translateY(0)" : "translateY(100%)",
        paddingBottom: designTokens.spacing.safeAreaBottom,
      }}
    >
      <div className="flex items-center justify-around h-[58px] relative">
        {bottomNavLinks.slice(0, 2).map(renderNavLink)}

        {/* Refined, context-aware central create action */}
        <div className="relative flex-1 flex items-center justify-center h-full">
          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                router.push(isChaupal ? "/login?redirect_to=%2Fcommunity%2Fcompose" : "/login");
              } else {
                openCreateSheet();
              }
            }}
            className="flex items-center justify-center w-11 h-11 bg-[#f97316] hover:bg-[#ea580c] text-white rounded-full shadow-sm active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#f97316] cursor-pointer"
            aria-label={isChaupal ? t("mobileNav.createChaupal") : t("mobileNav.create")}
          >
            <Plus className="w-5 h-5" strokeWidth={2.25} />
          </button>
        </div>

        {bottomNavLinks.slice(2, 4).map(renderNavLink)}
      </div>
    </nav>
  );
}
