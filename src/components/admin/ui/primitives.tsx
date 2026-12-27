"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Inbox,
  RefreshCw,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { formatAdminNumber, type AdminTranslationKey } from "@/lib/admin/i18n";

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
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-[var(--admin-border)] pb-5 mb-6">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[var(--admin-text)] truncate">
            {title}
          </h1>
          {meta}
        </div>
        {subtitle && (
          <p className="text-sm text-[var(--admin-text-muted)] max-w-2xl leading-relaxed">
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
        "rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)]",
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
  const toneClasses: Record<typeof tone, string> = {
    neutral: "text-[var(--admin-text-muted)] bg-[var(--admin-surface-subtle)]",
    accent: "text-[var(--admin-accent)] bg-[var(--admin-accent-soft)]",
    success: "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40",
    warning: "text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40",
    danger: "text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40",
  };

  const inner = (
    <div
      className={cn(
        "h-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4 transition-colors",
        href && "hover:border-[var(--admin-border-strong)] hover:bg-[var(--admin-surface-subtle)]/60"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[var(--admin-text-muted)] leading-snug">
          {label}
        </span>
        <span className={cn("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md", toneClasses[tone])}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <div className="mt-2.5 text-2xl font-semibold tracking-tight text-[var(--admin-text)] tabular-nums">
        {value}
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
      <Link href={href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)] rounded-lg">
        {inner}
      </Link>
    );
  }
  return inner;
}

const STATUS_STYLES: Record<string, string> = {
  Published: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
  published: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
  Approved: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900",
  Scheduled: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900",
  Submitted: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  "Under Review": "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  "Revision Requested": "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900",
  Draft: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700",
  draft: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700",
  Rejected: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900",
  Archived: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700",
  archived: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700",
  New: "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900",
  Open: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900",
  "In Progress": "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  Resolved: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
  active: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
  suspended: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900",
  pending: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  dismissed: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
};

export function AdminBadge({
  status,
  label,
  className,
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const style = STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        style,
        className
      )}
    >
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
    primary: "bg-[var(--admin-accent)] text-white hover:opacity-90 border border-transparent",
    secondary: "bg-[var(--admin-surface)] text-[var(--admin-text)] border border-[var(--admin-border)] hover:bg-[var(--admin-surface-subtle)]",
    ghost: "bg-transparent text-[var(--admin-text-muted)] border border-transparent hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)]",
    danger: "bg-red-600 text-white border border-transparent hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-600",
  };
  const sizes = {
    sm: "h-9 px-3 text-xs",
    md: "h-9 px-3.5 text-sm",
  };
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)]",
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
        "h-9 w-full rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:border-[var(--admin-accent)] focus:outline-none focus:ring-1 focus:ring-[var(--admin-accent)] disabled:opacity-50",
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
        "h-9 rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none focus:ring-1 focus:ring-[var(--admin-accent)] disabled:opacity-50",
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
              "inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)]",
              isActive
                ? "border-[var(--admin-accent)] text-[var(--admin-accent)]"
                : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
            )}
          >
            {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="ml-0.5 rounded bg-[var(--admin-surface-subtle)] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--admin-text-muted)]">
                {tab.count}
              </span>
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
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--admin-border)] bg-[var(--admin-surface)] px-6 py-12 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--admin-surface-subtle)] text-[var(--admin-text-muted)]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="text-sm font-semibold text-[var(--admin-text)]">{title}</p>
      {description && (
        <p className="mt-1 max-w-md text-xs text-[var(--admin-text-muted)]">{description}</p>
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
      className="flex flex-col items-center justify-center rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/20 px-6 py-10 text-center"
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
          className="h-12 w-full rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] animate-pulse"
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          "w-full max-h-[90vh] overflow-y-auto rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 shadow-lg",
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
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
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
  return <AdminBadge status={status} label={label} />;
}
