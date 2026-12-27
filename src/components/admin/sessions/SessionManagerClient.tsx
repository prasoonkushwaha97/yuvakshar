"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Info, KeyRound, LogOut, Shield, ShieldAlert } from "lucide-react";
import { type CurrentSessionInfo, type LoginHistoryRow } from "@/lib/actions/sessionActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { ACCESS_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminPageHeader,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";
import { formatAdminDateTime } from "@/lib/admin/i18n";
import { supabase } from "@/lib/supabaseClient";
import { toast } from "sonner";

export default function SessionManagerClient({
  session,
  loginHistory,
}: {
  session: CurrentSessionInfo | null;
  loginHistory: LoginHistoryRow[];
}) {
  const router = useRouter();
  const { t, locale } = useAdmin();
  const [confirmGlobal, setConfirmGlobal] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSignOut = async (scope: "local" | "global") => {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signOut({ scope });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(
        scope === "global"
          ? locale === "hi"
            ? "सभी डिवाइस से लॉगआउट हो गया।"
            : "Signed out from all devices."
          : locale === "hi"
            ? "इस डिवाइस से लॉगआउट हो गया।"
            : "Signed out from this device."
      );
      router.push("/login");
      router.refresh();
    } finally {
      setBusy(false);
      setConfirmGlobal(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={t("sessions.title")}
        subtitle={t("sessions.subtitle")}
        actions={
          <>
            <AdminButton variant="secondary" onClick={() => handleSignOut("local")} disabled={busy}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {t("shell.signOutDevice")}
            </AdminButton>
            <AdminButton variant="danger" onClick={() => setConfirmGlobal(true)} disabled={busy}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {t("shell.signOutAll")}
            </AdminButton>
          </>
        }
      />

      <AdminWorkspaceNav tabs={ACCESS_WORKSPACE_TABS} />

      {session && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <AdminCard>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--admin-text)] mb-3">
              <KeyRound className="h-4 w-4 text-[var(--admin-accent)]" aria-hidden="true" />
              {locale === "hi" ? "वर्तमान सक्रिय सत्र" : "Current Active Session"}
            </div>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-text-muted)]">{locale === "hi" ? "खाता ईमेल" : "Account Email"}</dt>
                <dd className="font-medium text-[var(--admin-text)] truncate">{session.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-text-muted)]">{locale === "hi" ? "अंतिम लॉगिन" : "Last Sign-In"}</dt>
                <dd className="text-[var(--admin-text)] tabular-nums">{formatAdminDateTime(session.lastSignInAt, locale)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-text-muted)]">{locale === "hi" ? "ईमेल सत्यापन" : "Email Verified"}</dt>
                <dd>
                  {session.emailConfirmedAt ? (
                    <AdminBadge status="Published" label={locale === "hi" ? "सत्यापित" : "Verified"} />
                  ) : (
                    <AdminBadge status="Draft" label={locale === "hi" ? "असत्यापित" : "Unverified"} />
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-text-muted)]">{locale === "hi" ? "खाता निर्माण" : "Account Created"}</dt>
                <dd className="text-[var(--admin-text)] tabular-nums">{formatAdminDateTime(session.createdAt, locale)}</dd>
              </div>
            </dl>
          </AdminCard>

          <AdminCard>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--admin-text)] mb-3">
              {session.verifiedMfaCount > 0 ? (
                <Shield className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
              )}
              {locale === "hi" ? "टू-फैक्टर सुरक्षा (MFA / AAL)" : "Multi-Factor Security (MFA / AAL)"}
            </div>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-text-muted)]">{locale === "hi" ? "वर्तमान स्तर" : "Current Assurance"}</dt>
                <dd className="font-mono font-medium uppercase text-[var(--admin-text)]">{session.currentAal || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--admin-text-muted)]">{locale === "hi" ? "सत्यापित TOTP डिवाइस" : "Verified TOTP Factors"}</dt>
                <dd className="font-semibold text-[var(--admin-text)]">{session.verifiedMfaCount}</dd>
              </div>
            </dl>
            <div className="mt-4 pt-3 border-t border-[var(--admin-border)]">
              <Link
                href="/settings/security"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--admin-accent)] hover:underline"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {locale === "hi" ? "खाता सुरक्षा और MFA सेटिंग्स खोलें" : "Open account security & MFA settings"}
              </Link>
            </div>
          </AdminCard>
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] p-4 text-xs text-[var(--admin-text-muted)]">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-[var(--admin-text-muted)]" aria-hidden="true" />
        <p className="leading-relaxed">{t("sessions.limitationNote")}</p>
      </div>

      <div className="space-y-3">
        <h2 className="font-serif text-base font-semibold text-[var(--admin-text)]">
          {locale === "hi" ? "दर्ज लॉगिन इतिहास" : "Recorded Login History"}
        </h2>
        {loginHistory.length === 0 ? (
          <AdminEmptyState
            icon={KeyRound}
            title={locale === "hi" ? "अभी कोई लॉगिन इतिहास दर्ज नहीं है" : "No login history recorded yet"}
            description={
              locale === "hi"
                ? "लॉगिन प्रविष्टियाँ जैसे-जैसे दर्ज होंगी, यहाँ दिखाई देंगी।"
                : "Sign-in events will appear here as they are recorded."
            }
          />
        ) : (
          <AdminCard padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-xs font-medium text-[var(--admin-text-muted)]">
                  <tr>
                    <th className="px-4 py-3">{t("common.date")}</th>
                    <th className="px-4 py-3">{t("common.status")}</th>
                    <th className="px-4 py-3">{locale === "hi" ? "डिवाइस" : "Device"}</th>
                    <th className="px-4 py-3">{locale === "hi" ? "स्थान" : "Location"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border)]">
                  {loginHistory.map((row) => (
                    <tr key={row.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-[var(--admin-text-muted)]">
                        {formatAdminDateTime(row.loginTime, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <AdminBadge
                          status={row.success ? "Published" : "Rejected"}
                          label={row.success ? (locale === "hi" ? "सफल" : "Success") : (locale === "hi" ? "विफल" : "Failed")}
                        />
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--admin-text)] truncate max-w-xs">{row.deviceInfo}</td>
                      <td className="px-4 py-3 text-xs text-[var(--admin-text-muted)]">{row.location}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminCard>
        )}
      </div>

      <AdminConfirmDialog
        open={confirmGlobal}
        title={t("shell.signOutAll")}
        description={
          locale === "hi"
            ? "यह आपके सभी ब्राउज़र और डिवाइस से सक्रिय सत्र तुरंत समाप्त कर देगा।"
            : "This immediately revokes all active sessions across your browsers and devices."
        }
        danger
        busy={busy}
        onCancel={() => setConfirmGlobal(false)}
        onConfirm={() => handleSignOut("global")}
      />
    </div>
  );
}
