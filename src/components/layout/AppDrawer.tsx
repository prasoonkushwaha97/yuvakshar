"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronDown, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLanguage } from "@/store/LanguageContext";
import { useCms } from "@/store/CmsContext";
import { primaryLinks, profileActions } from "@/config/navigation.config";
import { getCanonicalProfileUrl } from "@/utils/username";
import {
  canAccessNewsroomCms,
  getCanonicalRoleName,
  getRoleLabelHi,
} from "@/lib/security/safe";
import Avatar from "@/components/shared/Avatar";
import ThemeSwitcher from "@/components/shared/ThemeSwitcher";
import { useGlobalNotifications } from "@/hooks/useGlobalNotifications";

interface AppDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "navigation" | "profile";
  onLogout?: () => void;
  categories?: any[];
}

export default function AppDrawer({
  isOpen,
  onClose,
  mode,
  onLogout,
  categories = [],
}: AppDrawerProps) {
  const { locale } = useLanguage();
  const { currentUser } = useCms();
  const { unreadCount } = useGlobalNotifications();
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();

  const drawerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const firstActionRef = useRef<HTMLAnchorElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(max-width: 639px)");
    setIsMobile(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const isProfileMode = mode === "profile";
  const canOpenCms = Boolean(currentUser && canAccessNewsroomCms(currentUser.role));
  const roleLabel = currentUser
    ? locale === "hi"
      ? getRoleLabelHi(currentUser.role)
      : getCanonicalRoleName(currentUser.role) || "Member"
    : "";

  // Scroll lock (always on mobile sheets and navigation drawer), Escape dismiss, focus trap & focus restore
  useEffect(() => {
    if (!isOpen) return;

    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const shouldLockScroll = !isProfileMode || isMobile;
    const prevOverflow = document.body.style.overflow;
    if (shouldLockScroll) {
      document.body.style.overflow = "hidden";
    }

    const focusTimer = window.setTimeout(() => {
      if (isProfileMode && firstActionRef.current) {
        firstActionRef.current.focus();
      } else {
        closeBtnRef.current?.focus();
      }
    }, 25);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !drawerRef.current.contains(document.activeElement)) {
            last.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === last || !drawerRef.current.contains(document.activeElement)) {
            first.focus();
            e.preventDefault();
          }
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      if (shouldLockScroll) {
        document.body.style.overflow = prevOverflow;
      }
      document.removeEventListener("keydown", handleKeyDown);
      if (prevFocusRef.current && typeof prevFocusRef.current.focus === "function") {
        prevFocusRef.current.focus();
      }
    };
  }, [isOpen, onClose, isProfileMode, isMobile]);

  const panelTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const };

  const backdropTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.16, ease: "easeOut" as const };

  const primaryAccountItems = profileActions.filter((a) => {
    if (a.href === "#logout") return false;
    if (a.staffOnly && !canOpenCms) return false;
    return true;
  });
  const logoutAction = profileActions.find((a) => a.href === "#logout");

  // --- COMPACT ACCOUNT PANEL (Desktop floating popover / Mobile bottom sheet) ---
  if (isProfileMode) {
    return (
      <AnimatePresence>
        {isOpen && (
          <div
            className="fixed inset-0 z-50"
            role="dialog"
            aria-modal="true"
            aria-label={locale === "hi" ? "खाता मेनू" : "Account menu"}
          >
            {/* Subtle backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={backdropTransition}
              onClick={onClose}
              className="fixed inset-0 bg-black/25 sm:bg-black/15 backdrop-blur-[1px]"
              aria-hidden="true"
            />

            {/* Content-sized panel: anchored bottom sheet on mobile, floating popover on desktop */}
            <motion.div
              ref={drawerRef}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : isMobile
                  ? { y: "100%", opacity: 0.9 }
                  : { y: -8, scale: 0.97, opacity: 0 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : isMobile
                  ? { y: 0, opacity: 1 }
                  : { y: 0, scale: 1, opacity: 1 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : isMobile
                  ? { y: "100%", opacity: 0.85 }
                  : { y: -6, scale: 0.97, opacity: 0 }
              }
              transition={panelTransition}
              className="fixed z-10 inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-auto sm:top-[60px] lg:top-[76px] sm:right-4 md:right-8 w-full sm:w-[304px] h-auto max-h-[82vh] sm:max-h-[calc(100vh-5.5rem)] overflow-y-auto overflow-x-hidden rounded-t-2xl sm:rounded-2xl bg-[#FDFCF7] dark:bg-[#1C1E22] border-t sm:border border-stone-200/90 dark:border-[#303238]/90 shadow-[0_-12px_36px_-12px_rgba(15,23,42,0.22)] sm:shadow-[0_14px_42px_-12px_rgba(15,23,42,0.2)] dark:shadow-[0_18px_50px_-12px_rgba(0,0,0,0.65)]"
              style={{
                paddingBottom: isMobile ? "max(0.5rem, env(safe-area-inset-bottom))" : "0.5rem",
              }}
            >
              {/* Subtle mobile sheet drag handle */}
              <div className="sm:hidden flex justify-center pt-2.5 pb-1" aria-hidden="true">
                <span className="w-9 h-1 rounded-full bg-stone-300 dark:bg-stone-700" />
              </div>

              {/* Compact Identity Header */}
              {currentUser && (
                <div className="px-4 pt-3 pb-3 sm:pt-3.5 border-b border-stone-200/75 dark:border-[#303238]/80 flex items-center gap-3">
                  <Avatar
                    url={currentUser.avatar_url}
                    name={currentUser.name || currentUser.email}
                    alt={currentUser.name || "Profile"}
                    className="w-9 h-9 shrink-0 rounded-full ring-1 ring-stone-200/80 dark:ring-stone-700/80"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <p className="font-serif font-semibold text-[14px] leading-snug text-stone-900 dark:text-stone-100 truncate">
                        {currentUser.name || currentUser.email?.split("@")[0] || "User"}
                      </p>
                      {roleLabel && (
                        <span
                          className={`shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-md leading-none ${
                            canOpenCms
                              ? "bg-[#C2410C]/10 text-[#C2410C] dark:bg-[#FB923C]/15 dark:text-[#FB923C]"
                              : "bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-[#A1A1AA]"
                          }`}
                        >
                          {roleLabel}
                        </span>
                      )}
                    </div>
                    {currentUser.email && (
                      <p className="text-[11.5px] text-stone-500 dark:text-[#A1A1AA] truncate mt-0.5">
                        {currentUser.email}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Content-Sized Menu Items (Zero empty tail, zero copyright footer) */}
              <nav className="p-1.5 space-y-0.5">
                {primaryAccountItems.map((action, idx) => {
                  const Icon = action.icon;
                  let finalHref = action.href;
                  if (action.href === "/u") {
                    finalHref = currentUser
                      ? getCanonicalProfileUrl(currentUser) ?? `/u/${currentUser.id}`
                      : "/u";
                  }

                  const isActive =
                    action.href === "/admin"
                      ? pathname?.startsWith("/admin")
                      : action.href === "/u"
                      ? pathname?.startsWith("/u/")
                      : pathname === action.href || pathname?.startsWith(`${action.href}/`);

                  const isCmsEntry = action.href === "/admin";
                  const showUnreadBadge = action.href === "/notifications" && unreadCount > 0;

                  return (
                    <React.Fragment key={action.href}>
                      <Link
                        ref={idx === 0 ? firstActionRef : undefined}
                        href={finalHref}
                        onClick={onClose}
                        className={`group flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13.5px] leading-snug transition-colors min-h-[40px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]/50 ${
                          isActive
                            ? "bg-[#C2410C]/10 text-[#C2410C] dark:bg-[#FB923C]/12 dark:text-[#FB923C] font-semibold"
                            : isCmsEntry
                            ? "text-stone-900 dark:text-stone-100 hover:bg-[#C2410C]/8 hover:text-[#C2410C] dark:hover:bg-[#FB923C]/10 dark:hover:text-[#FB923C] font-semibold"
                            : "text-stone-700 dark:text-stone-300 hover:bg-stone-100/90 dark:hover:bg-[#23252A]/70 hover:text-stone-950 dark:hover:text-stone-50 font-medium"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-[17px] h-[17px] shrink-0 transition-colors ${
                              isActive || isCmsEntry
                                ? "text-[#C2410C] dark:text-[#FB923C]"
                                : "text-stone-400 dark:text-stone-500 group-hover:text-stone-700 dark:group-hover:text-stone-200"
                            }`}
                            strokeWidth={1.65}
                          />
                          <span className="truncate">
                            {locale === "hi" ? action.labelHi : action.labelEn}
                          </span>
                        </span>

                        {showUnreadBadge && (
                          <span className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C2410C] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                            {unreadCount > 99 ? "99+" : unreadCount}
                          </span>
                        )}
                      </Link>

                      {isCmsEntry && idx < primaryAccountItems.length - 1 && (
                        <div className="my-1 mx-2.5 border-t border-stone-200/70 dark:border-[#303238]/70" />
                      )}
                    </React.Fragment>
                  );
                })}

                <div className="pt-1.5 mt-1 px-1.5 border-t border-stone-200/75 dark:border-[#303238]/80">
                  <ThemeSwitcher />
                </div>

                {logoutAction && (
                  <div className="pt-1 mt-1 border-t border-stone-200/75 dark:border-[#303238]/80">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLogout?.();
                      }}
                      className="group w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium leading-snug text-stone-600 dark:text-[#A1A1AA] hover:bg-red-50/80 hover:text-red-600 dark:hover:bg-red-950/25 dark:hover:text-red-400 transition-colors min-h-[40px] text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40"
                    >
                      <logoutAction.icon
                        className="w-[17px] h-[17px] shrink-0 text-stone-400 dark:text-stone-500 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors"
                        strokeWidth={1.65}
                      />
                      <span>{locale === "hi" ? logoutAction.labelHi : logoutAction.labelEn}</span>
                    </button>
                  </div>
                )}
              </nav>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    );
  }

  // --- NAVIGATION DRAWER (Full-height side drawer preserved cleanly) ---
  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={locale === "hi" ? "नेविगेशन मेनू" : "Navigation menu"}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={backdropTransition}
            onClick={onClose}
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.div
            ref={drawerRef}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={panelTransition}
            className="relative z-10 w-[min(320px,calc(100vw-2rem))] sm:w-[320px] h-full bg-[#FDFCF7] dark:bg-[#1C1E22] border-l border-stone-200/80 dark:border-[#303238]/80 shadow-xl flex flex-col overflow-x-hidden"
            style={{
              paddingTop: "env(safe-area-inset-top)",
              paddingBottom: "env(safe-area-inset-bottom)",
            }}
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-3 shrink-0">
              <Link
                href="/"
                onClick={onClose}
                className="flex items-center shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Image
                  src="/yuvakshar_logo_header.webp"
                  alt="युवाक्षर"
                  width={72}
                  height={32}
                  loading="lazy"
                  className="h-[30px] w-auto object-contain"
                  style={{ width: "auto" }}
                />
              </Link>

              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                className="w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center text-stone-500 dark:text-[#A1A1AA] hover:bg-stone-200/60 dark:hover:bg-[#23252A]/70 hover:text-stone-900 dark:hover:text-stone-100 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]/60"
                aria-label={locale === "hi" ? "मेनू बंद करें" : "Close menu"}
              >
                <X className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto scrollbar-none px-4 py-3 space-y-2 border-t border-stone-200/75 dark:border-[#303238]/80">
              {(() => {
                const navLinks = [...primaryLinks];
                const newsLinkIndex = navLinks.findIndex((l) => l.href === "/current-affairs");

                if (newsLinkIndex !== -1 && categories.length > 0) {
                  const newsLink = { ...navLinks[newsLinkIndex] };
                  newsLink.subLinks = [
                    ...(newsLink.subLinks || []),
                    ...categories
                      .filter((c) => c.is_active && !c.parent_id)
                      .map((c) => ({
                        labelHi: c.name_hi,
                        labelEn: c.name_en,
                        href: `/category/${c.slug}`,
                      })),
                  ];
                  navLinks[newsLinkIndex] = newsLink;
                }

                return navLinks.map((link) => {
                  const Icon = link.icon;
                  const isExpanded = expandedItem === link.href;
                  const hasSubLinks = link.subLinks && link.subLinks.length > 0;

                  return (
                    <div key={link.href} className="flex flex-col">
                      <div
                        className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-stone-100 dark:hover:bg-[#23252A]/70 text-stone-700 hover:text-[#C2410C] dark:text-stone-300 dark:hover:text-[#FB923C] transition-colors min-h-[42px] cursor-pointer"
                        onClick={() => {
                          if (hasSubLinks) {
                            setExpandedItem(isExpanded ? null : link.href);
                          } else {
                            onClose();
                          }
                        }}
                      >
                        {hasSubLinks ? (
                          <button
                            type="button"
                            className="flex-1 flex items-center gap-3 text-sm font-medium text-left cursor-pointer"
                          >
                            <Icon className="w-[18px] h-[18px] shrink-0 opacity-80" strokeWidth={1.7} />
                            <span>{locale === "hi" ? link.labelHi : link.labelEn}</span>
                          </button>
                        ) : (
                          <Link
                            href={link.href}
                            onClick={onClose}
                            className="flex-1 flex items-center gap-3 text-sm font-medium"
                          >
                            <Icon className="w-[18px] h-[18px] shrink-0 opacity-80" strokeWidth={1.7} />
                            <span>{locale === "hi" ? link.labelHi : link.labelEn}</span>
                          </Link>
                        )}

                        {hasSubLinks && (
                          <ChevronDown
                            className={`w-4 h-4 opacity-60 transition-transform duration-200 ${
                              isExpanded ? "rotate-180 text-[#C2410C]" : ""
                            }`}
                          />
                        )}
                      </div>

                      {hasSubLinks && (
                        <AnimatePresence>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
                              className="overflow-hidden ml-8 border-l border-stone-200 dark:border-[#303238]"
                            >
                              <div className="flex flex-col py-1 space-y-0.5">
                                {link.subLinks!.map((sub) => (
                                  <Link
                                    key={sub.href}
                                    href={sub.href}
                                    onClick={onClose}
                                    className="block px-3.5 py-2 text-[13px] font-medium text-stone-600 dark:text-[#A1A1AA] hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors"
                                  >
                                    {locale === "hi" ? sub.labelHi : sub.labelEn}
                                  </Link>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      )}
                    </div>
                  );
                });
              })()}
            </nav>

            <div className="shrink-0 border-t border-stone-200/75 dark:border-[#303238]/80 px-4 py-3">
              <ThemeSwitcher />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
