"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { NavigationLink } from "@/config/navigation.config";

interface FloatingCapsuleNavProps {
  links: NavigationLink[];
  pathname: string | null;
  locale: string;
}

/**
 * Determine which primary navigation index matches the current route,
 * including nested article, category, publication, magazine, and community paths.
 */
export function resolveActiveNavIndex(links: NavigationLink[], pathname: string | null): number {
  if (!pathname) return 0;
  const cleanPath = pathname.split("?")[0] || "/";

  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    if (link.href === "/") {
      if (cleanPath === "/") return i;
      continue;
    }

    if (cleanPath === link.href || cleanPath.startsWith(`${link.href}/`)) {
      return i;
    }

    // Nested route ownership
    if (
      link.href === "/current-affairs" &&
      (cleanPath.startsWith("/articles/") || cleanPath.startsWith("/category/"))
    ) {
      return i;
    }
    if (link.href === "/publications" && cleanPath.startsWith("/magazine")) {
      return i;
    }

    if (link.subLinks?.some((sub) => {
      const subPath = sub.href.split("?")[0];
      return subPath !== "/" && (cleanPath === subPath || cleanPath.startsWith(`${subPath}/`));
    })) {
      return i;
    }
  }

  return -1;
}

/**
 * Modern Floating Capsule Navigation for Yuvakshar desktop public header.
 * Zero heavy animation libraries — uses compositor-friendly CSS transform/width
 * transitions respecting prefers-reduced-motion.
 */
export default function FloatingCapsuleNav({
  links,
  pathname,
  locale,
}: FloatingCapsuleNavProps) {
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const closeTimerRef = useRef<number | null>(null);
  const dropdownRefs = useRef<Array<HTMLDivElement | null>>([]);

  const [openDropdownIdx, setOpenDropdownIdx] = useState<number | null>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const activeIndex = useMemo(() => resolveActiveNavIndex(links, pathname), [links, pathname]);

  // Measure active item for smooth sliding capsule indicator
  const updateIndicator = useCallback(() => {
    if (activeIndex < 0) {
      setIndicator((prev) => ({ ...prev, ready: false }));
      return;
    }
    const el = itemRefs.current[activeIndex];
    const container = navRef.current;
    if (!el || !container) return;

    const left = el.offsetLeft;
    const width = el.offsetWidth;
    setIndicator((prev) =>
      prev.left === left && prev.width === width && prev.ready
        ? prev
        : { left, width, ready: true }
    );
  }, [activeIndex]);

  useLayoutEffect(() => {
    updateIndicator();
  }, [updateIndicator, links, locale]);

  useEffect(() => {
    const container = navRef.current;
    if (!container) return;

    const onResize = () => updateIndicator();
    window.addEventListener("resize", onResize);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateIndicator);
      ro.observe(container);
    }

    // Re-measure after webfonts settle for exact Devanagari label width
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(updateIndicator).catch(() => {});
    }

    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [updateIndicator]);

  // Close open dropdown on route change
  useEffect(() => {
    setOpenDropdownIdx(null);
  }, [pathname]);

  // Outside click & Escape-key dismissal
  useEffect(() => {
    if (openDropdownIdx === null) return;

    const onPointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdownIdx(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenDropdownIdx(null);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openDropdownIdx]);

  const cancelCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenDropdownIdx(null);
    }, 110);
  };

  useEffect(() => () => cancelCloseTimer(), []);

  return (
    <nav
      ref={navRef}
      aria-label={locale === "hi" ? "मुख्य नेविगेशन" : "Primary navigation"}
      className="hidden lg:inline-flex items-center relative rounded-full bg-stone-100/90 dark:bg-slate-900/90 border border-stone-200/80 dark:border-slate-800/90 p-1 select-none"
    >
      {/* Smooth sliding active capsule indicator (respects prefers-reduced-motion) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-white dark:bg-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-[0_1px_4px_rgba(0,0,0,0.45)] transition-[transform,width,opacity] duration-[190ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          indicator.ready ? "opacity-100" : "opacity-0"
        }`}
        style={{
          transform: `translateX(${indicator.left}px)`,
          width: `${indicator.width}px`,
        }}
      />

      {links.map((link, idx) => {
        const isActive = idx === activeIndex;
        const hasDropdown = Boolean(link.subLinks && link.subLinks.length > 0);
        const isOpen = openDropdownIdx === idx;
        const subLinks = link.subLinks || [];
        const isMultiCol = subLinks.length > 6;
        const label = locale === "hi" ? link.labelHi : link.labelEn;

        return (
          <div
            key={link.href}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            className="relative z-10"
            onMouseEnter={() => {
              if (!hasDropdown) return;
              cancelCloseTimer();
              setOpenDropdownIdx(idx);
            }}
            onMouseLeave={() => {
              if (!hasDropdown) return;
              scheduleClose();
            }}
          >
            <Link
              href={link.href}
              aria-current={isActive ? "page" : undefined}
              aria-haspopup={hasDropdown ? "true" : undefined}
              aria-expanded={hasDropdown ? isOpen : undefined}
              onClick={() => setOpenDropdownIdx(null)}
              onKeyDown={(e) => {
                if (hasDropdown && e.key === "ArrowDown") {
                  e.preventDefault();
                  setOpenDropdownIdx(idx);
                  window.requestAnimationFrame(() => {
                    const firstLink = dropdownRefs.current[idx]?.querySelector<HTMLElement>("a[href]");
                    firstLink?.focus();
                  });
                }
              }}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3.5 xl:px-4 py-1.5 text-[13.5px] font-medium leading-[1.35] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] active:scale-[0.98] motion-reduce:active:scale-100 ${
                isActive
                  ? "text-[#ea580c] dark:text-[#fb923c] font-semibold"
                  : isOpen
                    ? "text-stone-950 dark:text-white bg-stone-200/55 dark:bg-slate-800/60"
                    : "text-stone-700 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-200/45 dark:hover:bg-slate-800/45"
              }`}
            >
              <span>{label}</span>
              {hasDropdown && (
                <ChevronDown
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 shrink-0 opacity-70 transition-transform duration-150 ease-out motion-reduce:transition-none ${
                    isOpen ? "rotate-180 opacity-100" : ""
                  }`}
                />
              )}
            </Link>

            {/* Compact Opaque Dropdown Menu */}
            {hasDropdown && isOpen && (
              <div
                ref={(el) => {
                  dropdownRefs.current[idx] = el;
                }}
                onMouseEnter={cancelCloseTimer}
                onMouseLeave={scheduleClose}
                className={`absolute top-full left-1/2 -translate-x-1/2 pt-2.5 z-[70] ${
                  isMultiCol ? "w-[360px]" : "w-[224px]"
                }`}
              >
                <div
                  role="menu"
                  aria-label={label}
                  className={`rounded-2xl bg-white dark:bg-[#0F172A] border border-stone-200 dark:border-slate-800 shadow-[0_14px_38px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_16px_42px_-10px_rgba(0,0,0,0.65)] p-2 ${
                    isMultiCol ? "grid grid-cols-2 gap-1" : "flex flex-col gap-0.5"
                  }`}
                >
                  {subLinks.map((sub) => {
                    const subPath = sub.href.split("?")[0];
                    const isSubActive =
                      pathname === sub.href ||
                      (subPath !== "/" && pathname === subPath && !sub.href.includes("?"));
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        role="menuitem"
                        onClick={() => setOpenDropdownIdx(null)}
                        className={`block rounded-xl px-3 py-2 text-[13px] leading-snug transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] ${
                          isSubActive
                            ? "bg-orange-50 dark:bg-orange-950/35 text-[#ea580c] dark:text-[#fb923c] font-semibold"
                            : "text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800/80 hover:text-[#ea580c] dark:hover:text-[#fb923c] font-medium"
                        }`}
                      >
                        {locale === "hi" ? sub.labelHi : sub.labelEn}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
