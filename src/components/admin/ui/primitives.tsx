"use client";

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Inbox,
  MoreHorizontal,
  RefreshCw,
  UploadCloud,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { formatAdminNumber, type AdminTranslationKey } from "@/lib/admin/i18n";
import type { AdminWorkspaceTab } from "@/config/adminNav";
import { normalizeRoleSlug } from "@/lib/security/safe";
import { computeFloatingPosition, type FloatingPositionResult } from "@/lib/admin/floatingPosition";
import { WORKSPACE_TRANSITIONS } from "@/lib/motion/workspaceMotion";
import { AnimatedNumber } from "@/components/admin/ui/AnimatedNumber";

export function AdminPageHeader({
  title,
  subtitle,
  actions,
  meta,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--admin-border)] pb-5 mb-6">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-serif text-2xl sm:text-[26px] font-semibold tracking-tight text-[var(--admin-text)] truncate">
            {title}
          </h1>
          {meta}
        </div>
        {subtitle && (
          <p className="text-[13px] sm:text-sm text-[var(--admin-text-muted)] max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

/**
 * Horizontal workspace sub-navigation bar for multi-screen areas
 * (Editorial Desk, Website, Users & Access, Magazine Studio, Chaupal).
 */
export function AdminWorkspaceNav({
  tabs,
  className,
}: {
  tabs: AdminWorkspaceTab[];
  className?: string;
}) {
  const pathname = usePathname();
  const navId = useId();
  const { user, t } = useAdmin();
  const slug = normalizeRoleSlug(user.role);

  const visibleTabs = tabs.filter((tab) => {
    if (!tab.allowedRoles) return true;
    return slug && tab.allowedRoles.includes(slug as "founder" | "admin" | "editor");
  });

  if (visibleTabs.length <= 1) return null;

  return (
    <nav
      aria-label="Workspace sections"
      className={cn(
        "mb-6 flex items-center gap-1 overflow-x-auto border-b border-[var(--admin-border)] scrollbar-none",
        className
      )}
    >
      {visibleTabs.map((tab) => {
        const active = tab.exact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative inline-flex items-center whitespace-nowrap px-3.5 py-2.5 text-[13px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)] motion-reduce:transition-none",
              active
                ? "text-[var(--admin-text)]"
                : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
            )}
          >
            {t(tab.labelKey)}
            {active && (
              <motion.span
                layoutId={`workspace-nav-indicator-${navId}`}
                transition={WORKSPACE_TRANSITIONS.tabIndicator}
                className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--admin-accent)]"
                aria-hidden="true"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminCard({
  children,
  className,
  padded = true,
}: {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] transition-colors duration-150 motion-reduce:transition-none",
        padded && "p-4 sm:p-5",
        className
      )}
    >
      {children}
    </div>
  );
}

export function AdminStatCard({
  label,
  value,
  hint,
  icon: Icon,
  href,
  tone = "neutral",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  href?: string;
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
}) {
  const { locale } = useAdmin();
  const toneClasses: Record<typeof tone, string> = {
    neutral: "text-[var(--admin-text-muted)] bg-[var(--admin-surface-subtle)]",
    accent: "text-[var(--admin-accent)] bg-[var(--admin-accent-soft)]",
    success: "text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/40",
    warning: "text-amber-700 dark:text-amber-400 bg-amber-50/80 dark:bg-amber-950/40",
    danger: "text-red-700 dark:text-red-400 bg-red-50/80 dark:bg-red-950/40",
  };

  const inner = (
    <div
      className={cn(
        "h-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4 transition-all duration-150 ease-out motion-reduce:transition-none",
        href && "hover:-translate-y-0.5 hover:border-[var(--admin-border-strong)] hover:bg-[var(--admin-surface-subtle)]/50 motion-reduce:hover:translate-y-0"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[var(--admin-text-muted)] leading-snug">
          {label}
        </span>
        <span className={cn("inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md", toneClasses[tone])}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
      <div className="mt-2 font-serif text-2xl font-semibold tracking-tight text-[var(--admin-text)] tabular-nums">
        {typeof value === "number" ? (
          <AnimatedNumber value={value} locale={locale} />
        ) : (
          value
        )}
      </div>
      {hint && (
        <p className="mt-1 text-xs text-[var(--admin-text-muted)] truncate">
          {hint}
        </p>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)] rounded-xl">
        {inner}
      </Link>
    );
  }
  return inner;
}

const STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  Published: {
    badge: "bg-emerald-50/90 text-emerald-800 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
    dot: "bg-emerald-500",
  },
  published: {
    badge: "bg-emerald-50/90 text-emerald-800 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
    dot: "bg-emerald-500",
  },
  Approved: {
    badge: "bg-teal-50/90 text-teal-800 border-teal-200/80 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900",
    dot: "bg-teal-500",
  },
  Scheduled: {
    badge: "bg-sky-50/90 text-sky-800 border-sky-200/80 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900",
    dot: "bg-sky-500",
  },
  scheduled: {
    badge: "bg-sky-50/90 text-sky-800 border-sky-200/80 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900",
    dot: "bg-sky-500",
  },
  Submitted: {
    badge: "bg-amber-50/90 text-amber-800 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
    dot: "bg-amber-500",
  },
  "Under Review": {
    badge: "bg-amber-50/90 text-amber-800 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
    dot: "bg-amber-500",
  },
  "Revision Requested": {
    badge: "bg-orange-50/90 text-orange-800 border-orange-200/80 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900",
    dot: "bg-orange-500",
  },
  Draft: {
    badge: "bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-[var(--admin-border)]",
    dot: "bg-stone-400",
  },
  draft: {
    badge: "bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-[var(--admin-border)]",
    dot: "bg-stone-400",
  },
  Rejected: {
    badge: "bg-red-50/90 text-red-700 border-red-200/80 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900",
    dot: "bg-red-500",
  },
  Archived: {
    badge: "bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-[var(--admin-border)]",
    dot: "bg-stone-400",
  },
  archived: {
    badge: "bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-[var(--admin-border)]",
    dot: "bg-stone-400",
  },
  New: {
    badge: "bg-[var(--admin-accent-soft)] text-[var(--admin-accent)] border-[var(--admin-accent)]/25",
    dot: "bg-[var(--admin-accent)]",
  },
  Open: {
    badge: "bg-sky-50/90 text-sky-800 border-sky-200/80 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900",
    dot: "bg-sky-500",
  },
  "In Progress": {
    badge: "bg-amber-50/90 text-amber-800 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
    dot: "bg-amber-500",
  },
  Resolved: {
    badge: "bg-emerald-50/90 text-emerald-800 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
    dot: "bg-emerald-500",
  },
  active: {
    badge: "bg-emerald-50/90 text-emerald-800 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
    dot: "bg-emerald-500",
  },
  suspended: {
    badge: "bg-red-50/90 text-red-700 border-red-200/80 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900",
    dot: "bg-red-500",
  },
  pending: {
    badge: "bg-amber-50/90 text-amber-800 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
    dot: "bg-amber-500",
  },
  dismissed: {
    badge: "bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-[var(--admin-border)]",
    dot: "bg-stone-400",
  },
  resolved: {
    badge: "bg-emerald-50/90 text-emerald-800 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
    dot: "bg-emerald-500",
  },
  Founder: {
    badge: "bg-[var(--admin-accent-soft)] text-[var(--admin-accent)] border-[var(--admin-accent)]/25",
    dot: "bg-[var(--admin-accent)]",
  },
  Admin: {
    badge: "bg-sky-50/90 text-sky-800 border-sky-200/80 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900",
    dot: "bg-sky-500",
  },
  Editor: {
    badge: "bg-emerald-50/90 text-emerald-800 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
    dot: "bg-emerald-500",
  },
  Member: {
    badge: "bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-[var(--admin-border)]",
    dot: "bg-stone-400",
  },
};

export function AdminBadge({
  status,
  label,
  dot = false,
  className,
}: {
  status: string;
  label?: string;
  dot?: boolean;
  className?: string;
}) {
  const style = STATUS_STYLES[status] || {
    badge: "bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)] border-[var(--admin-border)]",
    dot: "bg-stone-400",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        style.badge,
        className
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", style.dot)} aria-hidden="true" />}
      {label ?? status}
    </span>
  );
}

export function AdminButton({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
}) {
  const variants = {
    primary: "bg-[var(--admin-accent)] text-white hover:opacity-92 border border-transparent shadow-xs",
    secondary: "bg-[var(--admin-surface)] text-[var(--admin-text)] border border-[var(--admin-border)] hover:border-[var(--admin-border-strong)] hover:bg-[var(--admin-surface-subtle)]",
    ghost: "bg-transparent text-[var(--admin-text-muted)] border border-transparent hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)]",
    danger: "bg-red-600 text-white border border-transparent hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-600",
  };
  const sizes = {
    sm: "h-8 px-3 text-xs",
    md: "h-9 px-3.5 text-[13px]",
  };
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)]",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export function AdminInput({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:border-[var(--admin-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]/15 disabled:opacity-50 transition-colors",
        className
      )}
      {...props}
    />
  );
}

export function AdminTextarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 py-2 text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:border-[var(--admin-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]/15 disabled:opacity-50 transition-colors",
        className
      )}
      {...props}
    />
  );
}

export function AdminSelect({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-9 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]/15 disabled:opacity-50 transition-colors",
        className
      )}
      {...props}
    />
  );
}

export function AdminTabs<T extends string>({
  tabs,
  active,
  onChange,
  className,
}: {
  tabs: Array<{ id: T; label: string; count?: number; icon?: LucideIcon }>;
  active: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  const tablistId = useId();
  return (
    <div
      role="tablist"
      className={cn(
        "flex items-center gap-1 overflow-x-auto border-b border-[var(--admin-border)] scrollbar-none",
        className
      )}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-2.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)] motion-reduce:transition-none",
              isActive
                ? "text-[var(--admin-text)]"
                : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
            )}
          >
            {Icon && <Icon className={cn("h-3.5 w-3.5 shrink-0", isActive ? "text-[var(--admin-accent)]" : "")} aria-hidden="true" />}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={cn(
                  "ml-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
                  isActive
                    ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent)]"
                    : "bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)]"
                )}
              >
                {tab.count}
              </span>
            )}
            {isActive && (
              <motion.span
                layoutId={`admin-tabs-indicator-${tablistId}`}
                transition={WORKSPACE_TRANSITIONS.tabIndicator}
                className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--admin-accent)]"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function AdminEmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--admin-border)] bg-[var(--admin-surface)] px-6 py-12 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="font-serif text-[15px] font-medium text-[var(--admin-text)]">{title}</p>
      {description && (
        <p className="mt-1 max-w-md text-xs text-[var(--admin-text-muted)] leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function AdminErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  const { t } = useAdmin();
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/60 dark:bg-red-950/20 px-6 py-10 text-center"
    >
      <AlertCircle className="mb-2 h-6 w-6 text-red-600 dark:text-red-400" aria-hidden="true" />
      <p className="text-sm font-semibold text-red-800 dark:text-red-300">{t("common.errorTitle")}</p>
      {message && <p className="mt-1 max-w-md text-xs text-red-700/90 dark:text-red-300/80">{message}</p>}
      {onRetry && (
        <AdminButton variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          {t("common.errorRetry")}
        </AdminButton>
      )}
    </div>
  );
}

export function AdminLoadingSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-12 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] animate-pulse"
        />
      ))}
    </div>
  );
}

export function AdminPagination({
  page,
  total,
  pageSize,
  onPageChange,
}: {
  page: number;
  total: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}) {
  const { locale, t } = useAdmin();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1 && total <= pageSize) {
    return (
      <div className="flex items-center justify-between pt-3 text-xs text-[var(--admin-text-muted)]">
        <span className="tabular-nums">
          {formatAdminNumber(total, locale)} {t("common.results")}
        </span>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--admin-border)] pt-3 text-xs text-[var(--admin-text-muted)]">
      <span className="tabular-nums">
        {t("common.page")} {formatAdminNumber(page, locale)} {t("common.of")} {formatAdminNumber(totalPages, locale)} · {formatAdminNumber(total, locale)} {t("common.results")}
      </span>
      <div className="flex items-center gap-1.5">
        <AdminButton
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label={t("common.previous")}
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{t("common.previous")}</span>
        </AdminButton>
        <AdminButton
          size="sm"
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label={t("common.next")}
        >
          <span className="hidden sm:inline">{t("common.next")}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </AdminButton>
      </div>
    </div>
  );
}

export function AdminModal({
  open,
  title,
  description,
  onClose,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          "os-overlay-opaque w-full max-h-[90vh] overflow-y-auto rounded-xl border border-[var(--admin-border)] p-5 shadow-2xl",
          maxWidth
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[var(--admin-border)] pb-3">
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-semibold text-[var(--admin-text)]">{title}</h2>
            {description && (
              <p className="mt-0.5 text-xs text-[var(--admin-text-muted)]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * Right-hand editorial slide-over inspector drawer used by Media Library,
 * Article Editor, Users & Access, and Homepage Visual Editor.
 */
export function AdminSlideOver({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  widthClass = "max-w-md",
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  widthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[115] flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          "os-overlay-opaque flex h-full w-full flex-col border-l border-[var(--admin-border)] shadow-2xl",
          widthClass
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--admin-border)] px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-semibold text-[var(--admin-text)] truncate">{title}</h2>
            {description && (
              <p className="mt-0.5 text-xs text-[var(--admin-text-muted)]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-[var(--admin-border)] bg-[var(--admin-surface)] px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Calm editorial drag-and-drop upload zone with contextual validation guidance.
 */
export function AdminDropzone({
  accept,
  label,
  hint,
  onFiles,
  busy,
  multiple = false,
  className,
}: {
  accept?: string;
  label: string;
  hint?: string;
  onFiles: (files: File[]) => void;
  busy?: boolean;
  multiple?: boolean;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (busy) return;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) onFiles(files);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!busy) setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
      onClick={() => !busy && inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !busy) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition-colors cursor-pointer",
        dragActive
          ? "border-[var(--admin-accent)] bg-[var(--admin-accent-soft)]"
          : "border-[var(--admin-border-strong)] bg-[var(--admin-surface-subtle)]/40 hover:border-[var(--admin-accent)]/60 hover:bg-[var(--admin-surface-subtle)]",
        busy && "opacity-60 cursor-wait",
        className
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length > 0) onFiles(files);
          e.target.value = "";
        }}
      />
      <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--admin-surface)] border border-[var(--admin-border)] text-[var(--admin-accent)]">
        <UploadCloud className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="text-[13px] font-medium text-[var(--admin-text)]">{label}</p>
      {hint && <p className="mt-1 text-xs text-[var(--admin-text-muted)]">{hint}</p>}
    </div>
  );
}

export function AdminConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  danger,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useAdmin();
  return (
    <AdminModal open={open} title={title} onClose={onCancel} maxWidth="max-w-md">
      <p className="text-sm text-[var(--admin-text-muted)] leading-relaxed">{description}</p>
      <div className="mt-5 flex items-center justify-end gap-2">
        <AdminButton variant="secondary" onClick={onCancel} disabled={busy}>
          {t("common.cancel")}
        </AdminButton>
        <AdminButton variant={danger ? "danger" : "primary"} onClick={onConfirm} disabled={busy}>
          {confirmLabel ?? t("common.confirm")}
        </AdminButton>
      </div>
    </AdminModal>
  );
}

export function AdminStatusText({ status }: { status: string }) {
  const { t } = useAdmin();
  const key = `status.${status}` as AdminTranslationKey;
  const translated = t(key);
  const label = translated === key ? status : translated;
  return <AdminBadge status={status} label={label} dot />;
}

export interface AdminMenuItem {
  label: string;
  onSelect: () => void;
  icon?: LucideIcon;
  danger?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
}

function useFloatingPortal({
  open,
  triggerRef,
  panelRef,
  align,
  offset = 6,
  padding = 12,
}: {
  open: boolean;
  triggerRef: React.RefObject<HTMLElement | null>;
  panelRef: React.RefObject<HTMLElement | null>;
  align: "left" | "right";
  offset?: number;
  padding?: number;
}): FloatingPositionResult | null {
  const [pos, setPos] = useState<FloatingPositionResult | null>(null);

  const update = useCallback(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel) return;
    const anchor = trigger.getBoundingClientRect();
    const floating = {
      width: panel.offsetWidth || 180,
      height: panel.scrollHeight || panel.offsetHeight || 160,
    };
    const viewport = {
      width: window.innerWidth,
      height: window.innerHeight,
    };
    setPos(computeFloatingPosition({ anchor, floating, viewport, align, offset, padding }));
  }, [triggerRef, panelRef, align, offset, padding]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    update();
    const raf = window.requestAnimationFrame(update);
    const onScrollOrResize = () => update();
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(update);
      if (triggerRef.current) ro.observe(triggerRef.current);
      if (panelRef.current) ro.observe(panelRef.current);
      ro.observe(document.documentElement);
    }
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
      ro?.disconnect();
    };
  }, [open, update, triggerRef, panelRef]);

  return pos;
}

/**
 * Compact three-dot contextual action menu rendered via a body portal so it is
 * never clipped inside scrollable tables or overflow-hidden containers.
 */
export function AdminMenu({
  items,
  label = "More actions",
  align = "right",
  className,
}: {
  items: AdminMenuItem[];
  label?: string;
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const pos = useFloatingPortal({ open, triggerRef, panelRef, align, offset: 6, padding: 12 });

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu(true);
        return;
      }
      const panel = panelRef.current;
      if (!panel) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
        const focusables = Array.from(
          panel.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)')
        );
        if (focusables.length === 0) return;
        e.preventDefault();
        const currentIdx = focusables.indexOf(document.activeElement as HTMLButtonElement);
        let nextIdx = 0;
        if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = focusables.length - 1;
        else if (e.key === "ArrowDown") nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % focusables.length;
        else nextIdx = currentIdx <= 0 ? focusables.length - 1 : currentIdx - 1;
        focusables[nextIdx]?.focus();
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("touchstart", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("touchstart", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, closeMenu]);

  if (items.length === 0) return null;

  return (
    <div className={cn("relative inline-flex", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((p) => !p);
        }}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)]"
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            role="menu"
            data-placement={pos?.placement || "bottom"}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: pos ? `${pos.top}px` : "-9999px",
              left: pos ? `${pos.left}px` : "-9999px",
              maxHeight: pos ? `${pos.maxHeight}px` : undefined,
              zIndex: 125,
              visibility: pos ? "visible" : "hidden",
            }}
            className="os-overlay-opaque admin-scroll min-w-[188px] max-w-[calc(100vw-24px)] overflow-y-auto rounded-xl border border-[var(--admin-border)] p-1 shadow-2xl"
          >
            {items.map((item, idx) => {
              const Icon = item.icon;
              return (
                <React.Fragment key={`${item.label}-${idx}`}>
                  {item.dividerBefore && <div className="my-1 border-t border-[var(--admin-border)]" />}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      closeMenu(false);
                      item.onSelect();
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus-visible:bg-[var(--admin-surface-subtle)]",
                      item.danger
                        ? "text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 focus-visible:bg-red-50 dark:focus-visible:bg-red-950/30"
                        : "text-[var(--admin-text)] hover:bg-[var(--admin-surface-subtle)]"
                    )}
                  >
                    {Icon && <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />}
                    <span className="truncate">{item.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}

/**
 * Compact filter / options popover rendered via a body portal with viewport-aware
 * flipping and horizontal collision avoidance.
 */
export function AdminPopover({
  triggerLabel,
  icon: Icon,
  activeCount = 0,
  children,
  align = "right",
  widthClass = "w-72",
}: {
  triggerLabel: string;
  icon?: LucideIcon;
  activeCount?: number;
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
  align?: "left" | "right";
  widthClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const pos = useFloatingPortal({ open, triggerRef, panelRef, align, offset: 8, padding: 12 });

  const closePopover = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      closePopover(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closePopover(true);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("touchstart", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("touchstart", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, closePopover]);

  return (
    <div className="relative inline-flex">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)]",
          activeCount > 0 || open
            ? "border-[var(--admin-accent)]/40 bg-[var(--admin-accent-soft)] text-[var(--admin-accent)]"
            : "border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text)] hover:border-[var(--admin-border-strong)] hover:bg-[var(--admin-surface-subtle)]"
        )}
      >
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
        <span>{triggerLabel}</span>
        {activeCount > 0 && (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--admin-accent)] px-1 text-[10px] font-semibold text-white tabular-nums">
            {activeCount}
          </span>
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            data-placement={pos?.placement || "bottom"}
            style={{
              position: "fixed",
              top: pos ? `${pos.top}px` : "-9999px",
              left: pos ? `${pos.left}px` : "-9999px",
              maxHeight: pos ? `${pos.maxHeight}px` : undefined,
              zIndex: 120,
              visibility: pos ? "visible" : "hidden",
            }}
            className={cn(
              "os-overlay-opaque admin-scroll max-w-[calc(100vw-24px)] overflow-y-auto rounded-xl border border-[var(--admin-border)] p-4 shadow-2xl",
              widthClass
            )}
          >
            {typeof children === "function" ? children(() => setOpen(false)) : children}
          </div>,
          document.body
        )}
    </div>
  );
}

/**
 * Calm collapsible section for progressive disclosure of advanced settings and rarely used panels.
 */
export function AdminDisclosure({
  title,
  summary,
  defaultOpen = false,
  children,
  className,
}: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cn("rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]", className)}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--admin-surface-subtle)]/60 rounded-xl cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)]"
      >
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-[var(--admin-text)]">{title}</p>
          {summary && !open && (
            <p className="mt-0.5 truncate text-xs text-[var(--admin-text-muted)]">{summary}</p>
          )}
        </div>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-[var(--admin-text-muted)] transition-transform duration-150", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div className="border-t border-[var(--admin-border)] px-4 py-4">
          {children}
        </div>
      )}
    </div>
  );
}
