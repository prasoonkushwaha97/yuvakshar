"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { User, Palette, Bell, Shield, Globe, Lock, Menu, X, ArrowLeft } from "lucide-react";
import { useCms } from "@/store/CmsContext";
import { useLanguage } from "@/store/LanguageContext";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { currentUser } = useCms();
  const { t, locale } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const navItems = [
    { href: "/settings/account", label: t("settings.nav.account"), icon: User },
    { href: "/settings/appearance", label: t("settings.nav.appearance"), icon: Palette },
    { href: "/settings/notifications", label: t("settings.nav.notifications"), icon: Bell },
    { href: "/settings/privacy", label: t("settings.nav.privacy"), icon: Shield },
    { href: "/settings/language", label: t("settings.nav.language"), icon: Globe },
    { href: "/settings/security", label: t("settings.nav.security"), icon: Lock },
  ];

  const isActivePath = (href: string) =>
    pathname === href || (pathname === "/settings" && href === "/settings/account");

  return (
    <div
      className={`min-h-screen bg-[#FDFCF7] pb-20 text-zinc-900 dark:bg-[#101114] dark:text-[#F5F5F5] ${
        locale === "hi" ? "font-hindi" : "font-sans"
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-8 lg:px-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              aria-label={t("settings.backHome")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:border-[#303238] dark:bg-[#1C1E22] dark:text-[#A1A1AA] dark:hover:bg-[#23252A] dark:hover:text-[#F5F5F5]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <h1 className="font-serif text-2xl font-bold text-zinc-900 dark:text-[#F5F5F5]">
              {t("settings.title")}
            </h1>
          </div>

          <button
            type="button"
            aria-label={t("settings.menuTitle")}
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 md:hidden dark:border-[#303238] dark:bg-[#1C1E22] dark:text-[#F5F5F5]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-6 md:flex-row">
          {/* Desktop Compact Left Navigation */}
          <aside className="hidden w-60 shrink-0 md:block">
            <nav
              aria-label={t("settings.menuTitle")}
              className="sticky top-20 flex flex-col gap-1"
            >
              {navItems.map((item) => {
                const isActive = isActivePath(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm transition-colors ${
                      isActive
                        ? "bg-[#F97316]/12 font-semibold text-[#EA580C] dark:bg-[#F97316]/18 dark:text-[#F97316]"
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

          {/* Mobile Opaque Drawer */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
              <div
                className="fixed inset-0 bg-black/50"
                onClick={() => setMobileMenuOpen(false)}
              />
              <div className="relative flex h-full w-4/5 max-w-xs flex-col border-r border-zinc-200 bg-white shadow-2xl dark:border-[#303238] dark:bg-[#151619]">
                <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-[#303238]">
                  <h2 className="font-serif text-base font-bold text-zinc-900 dark:text-[#F5F5F5]">
                    {t("settings.menuTitle")}
                  </h2>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-[#A1A1AA] dark:hover:bg-[#23252A]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex flex-col gap-1 overflow-y-auto p-3">
                  {navItems.map((item) => {
                    const isActive = isActivePath(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        aria-current={isActive ? "page" : undefined}
                        className={`flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-sm transition-colors ${
                          isActive
                            ? "bg-[#F97316] font-semibold text-white"
                            : "text-zinc-700 hover:bg-zinc-100 dark:text-[#F5F5F5] dark:hover:bg-[#23252A]"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Main Content Area */}
          <main className="min-w-0 flex-1 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-7 dark:border-[#303238] dark:bg-[#1C1E22]">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
