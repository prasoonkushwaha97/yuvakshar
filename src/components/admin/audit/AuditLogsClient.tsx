"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search, ShieldCheck } from "lucide-react";
import {
  getUnifiedAuditLogs,
  type AuditSource,
  type UnifiedAuditEntry,
} from "@/lib/actions/cmsAuditActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { ACCESS_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminEmptyState,
  AdminErrorState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminSelect,
  AdminTabs,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";
import { formatAdminDateTime } from "@/lib/admin/i18n";

export default function AuditLogsClient({
  initialData,
}: {
  initialData: { entries: UnifiedAuditEntry[]; total: number; countsBySource: Record<string, number> };
}) {
  const { t, locale } = useAdmin();
  const [source, setSource] = useState<AuditSource>("all");
  const [days, setDays] = useState<number>(30);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const [entries, setEntries] = useState<UnifiedAuditEntry[]>(initialData.entries);
  const [total, setTotal] = useState(initialData.total);
  const [counts, setCounts] = useState(initialData.countsBySource);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<UnifiedAuditEntry | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getUnifiedAuditLogs({ source, days, search: debouncedSearch, page, pageSize });
      setEntries(res.entries);
      setTotal(res.total);
      setCounts(res.countsBySource);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  }, [source, days, debouncedSearch, page]);

  useEffect(() => {
    load();
  }, [load]);

  const sourceLabels: Record<AuditSource, string> = {
    all: t("common.all"),
    governance: locale === "hi" ? "शासन" : "Governance",
    delegation: locale === "hi" ? "प्रत्यायोजन" : "Delegation",
    workflow: locale === "hi" ? "संपादकीय" : "Workflow",
    security: locale === "hi" ? "सुरक्षा" : "Security",
    system: locale === "hi" ? "सिस्टम" : "System",
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("audit.title")}
        subtitle={t("audit.subtitle")}
        actions={
          <AdminButton variant="secondary" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            {t("common.refresh")}
          </AdminButton>
        }
      />

      <AdminWorkspaceNav tabs={ACCESS_WORKSPACE_TABS} />

      <AdminTabs<AuditSource>
        active={source}
        onChange={(next) => {
          setSource(next);
          setPage(1);
        }}
        tabs={(["all", "governance", "delegation", "workflow", "security", "system"] as AuditSource[]).map((id) => ({
          id,
          label: sourceLabels[id],
          count: counts[id] ?? 0,
        }))}
      />

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
          <AdminInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={locale === "hi" ? "कार्रवाई, संसाधन या कर्ता खोजें..." : "Search action, entity, or actor..."}
            className="pl-9"
          />
        </div>
        <AdminSelect
          aria-label={t("common.date")}
          value={String(days)}
          onChange={(e) => {
            setDays(Number(e.target.value));
            setPage(1);
          }}
        >
          <option value="7">{t("analytics.range7d")}</option>
          <option value="30">{t("analytics.range30d")}</option>
          <option value="90">{t("analytics.range90d")}</option>
          <option value="0">{t("analytics.rangeAll")}</option>
        </AdminSelect>
      </div>

      {error ? (
        <AdminErrorState message={error} onRetry={load} />
      ) : loading ? (
        <AdminLoadingSkeleton rows={6} />
      ) : entries.length === 0 ? (
        <AdminEmptyState
          icon={ShieldCheck}
          title={locale === "hi" ? "कोई ऑडिट प्रविष्टि नहीं मिली" : "No audit entries found"}
          description={t("common.emptyDefault")}
        />
      ) : (
        <AdminCard padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-xs font-medium text-[var(--admin-text-muted)]">
                <tr>
                  <th className="px-4 py-3">{t("common.date")}</th>
                  <th className="px-4 py-3">{locale === "hi" ? "स्रोत" : "Source"}</th>
                  <th className="px-4 py-3">{locale === "hi" ? "कर्ता" : "Actor"}</th>
                  <th className="px-4 py-3">{locale === "hi" ? "कार्रवाई" : "Action"}</th>
                  <th className="px-4 py-3">{locale === "hi" ? "संसाधन" : "Target"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {entries.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelected(item)}
                    className="cursor-pointer transition-colors hover:bg-[var(--admin-surface-subtle)]/70"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[var(--admin-text-muted)] tabular-nums">
                      {formatAdminDateTime(item.createdAt, locale)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <AdminBadge
                        status={item.severity === "critical" ? "Rejected" : item.severity === "warning" ? "Submitted" : "Draft"}
                        label={sourceLabels[item.source]}
                      />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-[var(--admin-text)]">
                      {item.actorName}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--admin-text)]">
                      <div className="font-medium">{item.action}</div>
                      <div className="text-[11px] text-[var(--admin-text-muted)] truncate max-w-xs">{item.summary}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-mono text-[var(--admin-text-muted)]">
                      {item.entityType}
                      {item.entityId ? ` · ${item.entityId.slice(0, 8)}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-3">
            <AdminPagination page={page} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        </AdminCard>
      )}

      <AdminModal
        open={Boolean(selected)}
        title={selected?.action || ""}
        description={selected ? formatAdminDateTime(selected.createdAt, locale) : undefined}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] p-3">
              <div>
                <span className="text-[var(--admin-text-muted)]">{locale === "hi" ? "स्रोत" : "Source"}</span>
                <p className="font-medium text-[var(--admin-text)] mt-0.5">{sourceLabels[selected.source]}</p>
              </div>
              <div>
                <span className="text-[var(--admin-text-muted)]">{locale === "hi" ? "कर्ता" : "Actor"}</span>
                <p className="font-medium text-[var(--admin-text)] mt-0.5">{selected.actorName}</p>
              </div>
              <div className="col-span-2">
                <span className="text-[var(--admin-text-muted)]">{locale === "hi" ? "संसाधन ID" : "Target ID"}</span>
                <p className="font-mono text-[var(--admin-text)] mt-0.5 break-all">{selected.entityId || "—"}</p>
              </div>
            </div>
            <div>
              <span className="text-[var(--admin-text-muted)] font-medium block mb-1">
                {locale === "hi" ? "सुरक्षित मेटाडेटा" : "Sanitized Metadata"}
              </span>
              <pre className="max-h-60 overflow-auto rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] p-3 font-mono text-[11px] text-[var(--admin-text)]">
                {JSON.stringify(selected.metadata, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
