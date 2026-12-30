"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  Globe,
  Lock,
  Palette,
  Shield,
  User,
} from "lucide-react";
import { useCms } from "@/store/CmsContext";
import { useLanguage } from "@/store/LanguageContext";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/settings";
  const { currentUser } = useCms();
  const { t, locale } = useLanguage();
  const isEn = locale === "en";

  if (!currentUser) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#FDFCF7] p-4 dark:bg-[#101114]">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-[#303238] dark:bg-[#1C1E22]">
          <Lock className="mx-auto mb-3 h-10 w-10 text-[#F97316]" aria-hidden="true" />
          <h2 className="mb-2 font-serif text-xl font-bold text-zinc-900 dark:text-[#F5F5F5]">
            {t("settings.loginRequired")}
          </h2>
          <p className="mb-5 text-sm text-zinc-600 dark:text-[#A1A1AA]">
            {t("settings.loginDesc")}
          </p>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#F97316] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#EA580C]"
          >
            {t("settings.backHome")}
          </Link>
        </div>
      </div>
    );
  }

  // Canonical 6-module Settings architecture
  const navItems = [
    {
      href: "/settings/account",
      label: t("settings.nav.account"),
      desc: isEn ? "Photo, banner, bio, username & links" : "फ़ोटो, बैनर, परिचय, यूज़रनेम और लिंक",
      icon: User,
    },
    {
      href: "/settings/security",
      label: t("settings.nav.security"),
      desc: isEn ? "Password, 2FA & active session" : "पासवर्ड, 2FA और वर्तमान सत्र",
      icon: Lock,
    },
    {
      href: "/settings/privacy",
      label: t("settings.nav.privacy"),
      desc: isEn ? "Visibility, consent & data rights" : "गोपनीयता, सहमति और डेटा अधिकार",
      icon: Shield,
    },
    {
      href: "/settings/notifications",
      label: t("settings.nav.notifications"),
      desc: isEn ? "In-app, email & push alerts" : "इन-ऐप, ईमेल और पुश सूचनाएँ",
      icon: Bell,
    },
    {
      href: "/settings/language",
      label: t("settings.nav.language"),
      desc: isEn ? "Switch between Hindi & English" : "हिंदी और अंग्रेज़ी भाषा चुनें",
      icon: Globe,
    },
    {
      href: "/settings/appearance",
      label: t("settings.nav.appearance"),
      desc: isEn ? "Theme, font size & reading width" : "थीम, फ़ॉन्ट आकार और पठन चौड़ाई",
      icon: Palette,
    },
  ];

  const isOverview = pathname === "/settings" || pathname === "/settings/";
  const backHref = isOverview ? "/" : "/settings";
  const backLabel = isOverview
    ? t("settings.backHome")
    : isEn
      ? "Back to Settings"
      : "सेटिंग्स पर लौटें";

  return (
    <div
      className={`min-h-screen bg-[#FDFCF7] pb-24 md:pb-16 text-zinc-900 dark:bg-[#101114] dark:text-[#F5F5F5] ${
        locale === "hi" ? "font-hindi" : "font-sans"
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 md:py-8 lg:px-8">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              href={backHref}
              aria-label={backLabel}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] dark:border-[#303238] dark:bg-[#1C1E22] dark:text-[#A1A1AA] dark:hover:bg-[#23252A] dark:hover:text-[#F5F5F5]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <h1 className="font-serif text-xl sm:text-2xl font-bold text-zinc-900 dark:text-[#F5F5F5]">
              {t("settings.title")}
            </h1>
          </div>
        </div>

        <div className="flex flex-col gap-6 md:flex-row">
          {/* Desktop Persistent Left Navigation */}
          <aside className="hidden w-64 shrink-0 md:block">
            <nav
              aria-label={t("settings.menuTitle")}
              className="sticky top-20 flex flex-col gap-1"
            >
              {navItems.map((item) => {
                const isActive = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] motion-reduce:transition-none ${
                      isActive
                        ? "bg-[#F97316]/12 font-semibold text-[#C2410C] dark:bg-[#F97316]/18 dark:text-[#FB923C]"
                        : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-[#A1A1AA] dark:hover:bg-[#23252A] dark:hover:text-[#F5F5F5]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>

          {/* Main Content Area (or Compact 6-Module Mobile Overview on /settings) */}
          <main className="min-w-0 flex-1">
            {isOverview ? (
              <div className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:divide-[#303238] dark:border-[#303238] dark:bg-[#1C1E22]">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center justify-between gap-3 px-4 py-4 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F97316] dark:hover:bg-[#23252A]/70 min-h-[68px]"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-[#C2410C] dark:bg-[#23252A] dark:text-[#FB923C]">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                            {item.label}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-[#A1A1AA]">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-6 md:p-7 dark:border-[#303238] dark:bg-[#1C1E22]">
                {children}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
