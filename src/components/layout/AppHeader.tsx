"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Search, Sun, Moon } from "lucide-react";
import { useCms } from "@/store/CmsContext";
import { useLanguage } from "@/store/LanguageContext";
import { primaryLinks } from "@/config/navigation.config";
import FloatingCapsuleNav from "./FloatingCapsuleNav";
import AppDrawer from "./AppDrawer";
import SearchModal from "./SearchModal";
import { ROUTES } from "@/utils/routes";
import Avatar from "@/components/shared/Avatar";
import NotificationBell from "@/components/notifications/NotificationBell";

export default function AppHeader({ categories = [] }: { categories?: any[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale } = useLanguage();
  const { currentUser, openAuthModal, logoutUser } = useCms();

  // Navigation Drawers/Overlay States
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"navigation" | "profile">("navigation");
  const [searchOpen, setSearchOpen] = useState(false);

  // Theme State (respects existing document dark class / system theme)
  const [theme, setTheme] = useState<"light" | "dark">("light");

  // Scroll collapsing state
  const [visible, setVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isAtTop, setIsAtTop] = useState(true);

  useEffect(() => {
    const isDark = document.documentElement.classList.contains("dark");
    setTheme(isDark ? "dark" : "light");

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setIsAtTop(currentScrollY < 20);

      if (currentScrollY < 10) {
        setVisible(true);
      } else if (currentScrollY > lastScrollY && currentScrollY > 60) {
        setVisible(false);
      } else {
        setVisible(true);
      }
      setLastScrollY(currentScrollY);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScrollY]);

  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);

    try {
      localStorage.setItem("theme_preference", newTheme);
    } catch {
      // Ignore storage errors
    }

    if (newTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const handleProfileClick = () => {
    if (!currentUser) {
      openAuthModal();
    } else {
      setDrawerMode("profile");
      setDrawerOpen(true);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    router.refresh();
  };

  // Memoize primary navigation with deduplicated active DB categories under समाचार
  const desktopNavLinks = useMemo(() => {
    const navLinks = primaryLinks.slice(0, 6).map((l) => ({ ...l }));
    const newsIdx = navLinks.findIndex((l) => l.href === "/current-affairs");
    if (newsIdx !== -1 && categories.length > 0) {
      const baseSubLinks = navLinks[newsIdx].subLinks || [];
      const seen = new Set(baseSubLinks.map((s) => s.href));
      const dynamicCats = categories
        .filter((c) => c.is_active && !c.parent_id && c.slug)
        .map((c) => ({
          labelHi: c.name_hi,
          labelEn: c.name_en,
          href: `/category/${c.slug}`,
        }))
        .filter((item) => {
          if (seen.has(item.href)) return false;
          seen.add(item.href);
          return true;
        });

      navLinks[newsIdx].subLinks = [...baseSubLinks, ...dynamicCats];
    }
    return navLinks;
  }, [categories]);

  if (pathname?.startsWith("/magazine/read/")) {
    return null;
  }

  return (
    <>
      {/* 1. Header Layout Frame */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-200 h-[52px] lg:h-[72px] ${
          isAtTop
            ? "bg-transparent dark:bg-[#151619] border-b border-transparent dark:border-[#303238]/60 shadow-none"
            : "bg-[#FDFCF7]/95 dark:bg-[#151619] border-b border-gray-150 dark:border-[#303238] shadow-sm dark:shadow-none backdrop-blur-md"
        }`}
        style={{
          transform: visible ? "translateY(0)" : "translateY(-100%)",
        }}
      >
        <div className="max-w-[1400px] mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-4">
          {/* Official Yuvakshar Logo (theme-aware variant, zero glow, exact proportions) */}
          <div className="flex items-center shrink-0">
            <Link
              href="/"
              className="flex items-center shrink-0 hover:opacity-90 transition-opacity duration-200 cursor-pointer"
              title="युवाक्षर"
            >
              <Image
                src="/yuvakshar_logo_header.webp"
                alt="युवाक्षर"
                width={130}
                height={58}
                className="h-[42px] md:h-[48px] lg:h-[58px] w-auto object-contain dark:hidden"
                style={{ width: "auto" }}
                priority
                fetchPriority="high"
                sizes="(max-width: 768px) 94px, (max-width: 1024px) 108px, 130px"
              />
              <Image
                src="/yuvakshar_logo_header_dark.webp"
                alt="युवाक्षर"
                width={130}
                height={58}
                className="hidden dark:block h-[42px] md:h-[48px] lg:h-[58px] w-auto object-contain"
                style={{ width: "auto" }}
                priority
                fetchPriority="high"
                sizes="(max-width: 768px) 94px, (max-width: 1024px) 108px, 130px"
              />
              <span className="sr-only">युवाक्षर</span>
            </Link>
          </div>

          {/* Modern Floating Capsule Navigation (Desktop) */}
          <FloatingCapsuleNav
            links={desktopNavLinks}
            pathname={pathname}
            locale={locale}
          />

          {/* Actions toolbar: Write | Search | Notifications | Theme | Profile */}
          <div className="flex items-center space-x-2 shrink-0">
            {currentUser && (
              <Link
                href={ROUTES.ARTICLE_EDITOR}
                className="hidden lg:flex items-center space-x-1.5 px-4 py-1.5 rounded-full bg-[#F97316] hover:bg-[#ea580c] text-white font-semibold text-sm transition-colors duration-150"
              >
                <span>✍️ लिखें</span>
              </Link>
            )}

            <button
              onClick={() => setSearchOpen(true)}
              className="p-2.5 rounded-full hover:bg-gray-100 dark:hover:bg-[#23252A] text-gray-500 dark:text-[#A1A1AA] hover:text-[#F97316] dark:hover:text-[#F5F5F5] transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Trigger search overlay"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={2.2} />
            </button>

            <NotificationBell />

            <button
              onClick={toggleTheme}
              className="hidden lg:flex p-2.5 rounded-full hover:bg-gray-100 dark:hover:bg-[#23252A] text-gray-500 dark:text-[#A1A1AA] hover:text-[#F97316] dark:hover:text-[#F5F5F5] transition-colors cursor-pointer min-h-[44px] min-w-[44px] items-center justify-center"
              aria-label="Toggle dark mode"
            >
              {theme === "light" ? (
                <Moon className="w-[18px] h-[18px]" strokeWidth={2.2} />
              ) : (
                <Sun className="w-[18px] h-[18px]" strokeWidth={2.2} />
              )}
            </button>

            {/* Profile Dropdown/Drawer trigger */}
            <div className="relative">
              <button
                onClick={handleProfileClick}
                className="p-2.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-900 text-gray-500 hover:text-[#f97316] transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Open profile actions"
              >
                <Avatar
                  url={currentUser?.avatar_url}
                  name={currentUser?.name}
                  alt="Profile"
                  className="h-10 w-10 md:h-10 md:w-10 sm:h-9 sm:w-9 flex-shrink-0"
                />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Spacer block under fixed header */}
      <div className="w-full shrink-0 h-[52px] lg:h-[72px]" />

      {/* 2. Unified Navigation Drawer */}
      <AppDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        mode={drawerMode}
        onLogout={handleLogout}
        categories={categories}
      />

      {/* 3. Universal Search Modal */}
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
