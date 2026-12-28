"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Lock,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { useMfaStepUp } from "@/components/admin/security/MfaStepUpProvider";
import { ACCESS_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminBadge,
  AdminButton,
  AdminEmptyState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminPageHeader,
  AdminSelect,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";
import {
  getAdminPrivacyRequestEvents,
  getAdminPrivacyRequests,
  updateAdminPrivacyRequest,
  type PrivacyRequestAdminDTO,
  type PrivacyRequestEventDTO,
} from "@/lib/actions/privacyActions";
import {
  PRIVACY_REQUEST_STATUSES,
  PRIVACY_REQUEST_TYPE_LABELS,
  PRIVACY_REQUEST_TYPES,
  PRIVACY_STATUS_LABELS,
  type PrivacyRequestStatus,
  type PrivacyRequestType,
} from "@/lib/privacy/privacyCore";
import { formatAdminDateTime } from "@/lib/admin/i18n";

export default function AdminPrivacyRequestsPage() {
  const { t, locale, user } = useAdmin();
  const { runWithMfaRetry } = useMfaStepUp();
  const hi = locale === "hi";

  const isAuthorized = user.roleSlug === "founder" || user.roleSlug === "admin";

  const [requests, setRequests] = useState<PrivacyRequestAdminDTO[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({ total: 0, pending: 0 });
  const [loading, setLoading] = useState(true);
  const [migrationPending, setMigrationPending] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  // Detail modal / drawer state
  const [selected, setSelected] = useState<PrivacyRequestAdminDTO | null>(null);
  const [events, setEvents] = useState<PrivacyRequestEventDTO[]>([]);
  const [nextStatus, setNextStatus] = useState<PrivacyRequestStatus>("under_review");
  const [identityVerified, setIdentityVerified] = useState(false);
  const [publicResponse, setPublicResponse] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await getAdminPrivacyRequests({
        status: statusFilter,
        requestType: typeFilter,
        search,
      });
      if (!res.ok || !res.data) {
        toast.error(hi ? res.error || "लोड विफल" : res.errorEn || "Failed to load");
        return;
      }
      setRequests(res.data.requests);
      setCounts(res.data.counts);
      setMigrationPending(res.data.migrationPending);
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, statusFilter, typeFilter, search, hi]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadList();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadList]);

  const openDetail = async (req: PrivacyRequestAdminDTO) => {
    setSelected(req);
    setNextStatus(req.status);
    setIdentityVerified(req.identity_verified);
    setPublicResponse(req.public_response || "");
    setInternalNotes(req.internal_notes || "");
    setRejectionReason(req.rejection_reason || "");
    const ev = await getAdminPrivacyRequestEvents(req.id);
    setEvents(ev.ok && ev.data ? ev.data : []);
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await runWithMfaRetry(
        {
          actionLabel: hi ? "गोपनीयता अनुरोध निर्णय सहेजें" : "Update privacy request",
          targetName: `${selected.reference_code} — ${selected.requester_name}`,
          currentRole: PRIVACY_STATUS_LABELS[selected.status]?.[hi ? "hi" : "en"],
          proposedRole: PRIVACY_STATUS_LABELS[nextStatus]?.[hi ? "hi" : "en"],
        },
        () =>
          updateAdminPrivacyRequest({
            requestId: selected.id,
            nextStatus,
            identityVerified,
            publicResponse,
            internalNotes,
            rejectionReason: nextStatus === "rejected" ? rejectionReason : undefined,
          })
      );
      if ("cancelled" in res && res.cancelled) return;
      if (!res.ok) {
        toast.error(hi ? res.error || "अद्यतन विफल" : res.errorEn || res.error || "Update failed");
        return;
      }
      toast.success(hi ? "गोपनीयता अनुरोध सफलतापूर्वक अद्यतन हुआ।" : "Privacy request updated.");
      setSelected(null);
      await loadList();
    } finally {
      setSaving(false);
    }
  };

  const statusTone = (status: PrivacyRequestStatus): "default" | "success" | "warning" | "danger" | "info" => {
    if (status === "completed" || status === "approved" || status === "partially_completed") return "success";
    if (status === "rejected") return "danger";
    if (status === "identity_verification_required" || status === "additional_info_required") return "warning";
    if (status === "submitted" || status === "under_review" || status === "in_progress") return "info";
    return "default";
  };

  if (!isAuthorized) {
    return (
      <div className="space-y-5">
        <AdminPageHeader
          title={t("nav.privacyRequests")}
          subtitle={hi ? "केवल संस्थापक और अधिकृत प्रशासकों हेतु" : "Restricted to Founder and authorized Admins"}
        />
        <AdminEmptyState
          icon={Lock}
          title={hi ? "पहुँच प्रतिबंधित है" : "Access restricted"}
          description={
            hi
              ? "गोपनीयता अनुरोध गोपनीय व्यक्तिगत जानकारी से संबंधित हैं। संपादकों को स्वतः पहुँच प्रदान नहीं की जाती।"
              : "Privacy requests involve confidential personal data and are not accessible to Editors."
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.privacyRequests")}
        subtitle={
          hi
            ? `कुल ${counts.total || 0} अनुरोध • ${counts.pending || 0} प्रतीक्षित`
            : `${counts.total || 0} total • ${counts.pending || 0} pending review`
        }
      />

      <AdminWorkspaceNav tabs={ACCESS_WORKSPACE_TABS} />

      {migrationPending && (
        <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            {hi
              ? "Migration 063 अभी उत्पादन डेटाबेस में लागू नहीं हुआ है। कृपया स्वीकृति के बाद लागू करें।"
              : "Migration 063 is not yet applied to the database. Apply it after owner approval to activate storage."}
          </p>
        </div>
      )}

      {/* Compact Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" />
          <AdminInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={hi ? "संदर्भ कोड, नाम, ईमेल या विषय..." : "Search ref, name, email..."}
            className="pl-9"
          />
        </div>
        <AdminSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Status filter">
          <option value="all">{hi ? "सभी स्थितियाँ" : "All statuses"}</option>
          {PRIVACY_REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PRIVACY_STATUS_LABELS[s][hi ? "hi" : "en"]}
            </option>
          ))}
        </AdminSelect>
        <AdminSelect value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Type filter">
          <option value="all">{hi ? "सभी प्रकार" : "All types"}</option>
          {PRIVACY_REQUEST_TYPES.map((rt) => (
            <option key={rt} value={rt}>
              {PRIVACY_REQUEST_TYPE_LABELS[rt][hi ? "hi" : "en"]}
            </option>
          ))}
        </AdminSelect>
      </div>

      {/* Table */}
      {loading ? (
        <AdminLoadingSkeleton rows={4} />
      ) : requests.length === 0 ? (
        <AdminEmptyState
          icon={ShieldCheck}
          title={hi ? "कोई गोपनीयता अनुरोध नहीं मिला" : "No privacy requests found"}
          description={
            hi
              ? "चयनित फ़िल्टर के अनुसार कोई अनुरोध उपलब्ध नहीं है।"
              : "No requests match the current filters."
          }
        />
      ) : (
        <div className="overflow-x-auto border-t border-[var(--admin-border)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--admin-border)] text-[var(--admin-text-muted)]">
              <tr>
                <th className="py-3 pr-4">{hi ? "संदर्भ" : "Reference"}</th>
                <th className="py-3 px-3">{hi ? "अनुरोधकर्ता" : "Requester"}</th>
                <th className="py-3 px-3">{hi ? "प्रकार" : "Type"}</th>
                <th className="py-3 px-3">{hi ? "स्थिति" : "Status"}</th>
                <th className="py-3 px-3">{hi ? "सत्यापन" : "Identity"}</th>
                <th className="py-3 px-3">{hi ? "तिथि" : "Submitted"}</th>
                <th className="py-3 pl-3 text-right">{hi ? "कार्रवाई" : "Action"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-border)]">
              {requests.map((r) => (
                <tr key={r.id} className="hover:bg-[var(--admin-surface-hover)]">
                  <td className="py-3 pr-4 font-mono text-[11px] text-[var(--admin-text)]">{r.reference_code}</td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-[var(--admin-text)]">{r.requester_name}</div>
                    <div className="text-[11px] text-[var(--admin-text-muted)]">{r.requester_email}</div>
                  </td>
                  <td className="py-3 px-3 text-[var(--admin-text)]">
                    {PRIVACY_REQUEST_TYPE_LABELS[r.request_type as PrivacyRequestType]?.[hi ? "hi" : "en"] || r.request_type}
                  </td>
                  <td className="py-3 px-3">
                    <AdminBadge
                      status={statusTone(r.status) === "success" ? "published" : statusTone(r.status) === "danger" ? "rejected" : statusTone(r.status) === "warning" ? "pending" : "draft"}
                      label={PRIVACY_STATUS_LABELS[r.status]?.[hi ? "hi" : "en"] || r.status}
                    />
                  </td>
                  <td className="py-3 px-3">
                    {r.identity_verified ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {hi ? "सत्यापित" : "Verified"}
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400">{hi ? "असत्यापित" : "Pending"}</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-[var(--admin-text-muted)] whitespace-nowrap">
                    {formatAdminDateTime(r.created_at, locale)}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <AdminButton variant="secondary" size="sm" onClick={() => openDetail(r)}>
                      <Eye className="h-3.5 w-3.5" />
                      {hi ? "समीक्षा" : "Review"}
                    </AdminButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail Slide-over Drawer */}
      {selected && (
        <div className="fixed inset-0 z-[var(--admin-z-modal)] flex justify-end">
          <div className="fixed inset-0 bg-black/45 backdrop-blur-[1px]" onClick={() => setSelected(null)} />
          <div className="relative z-10 w-full max-w-lg bg-[var(--admin-surface)] border-l border-[var(--admin-border)] shadow-2xl h-full overflow-y-auto admin-scroll p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--admin-border)] pb-4">
              <div>
                <p className="font-mono text-xs text-[var(--admin-text-muted)]">{selected.reference_code}</p>
                <h2 className="text-base font-bold text-[var(--admin-text)] mt-0.5">{selected.subject}</h2>
                <p className="text-xs text-[var(--admin-text-muted)]">
                  {selected.requester_name} ({selected.requester_email})
                  {selected.is_guest_submission ? (hi ? " • अतिथि" : " • Guest") : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label={hi ? "बंद करें" : "Close"}
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg hover:bg-[var(--admin-surface-hover)] text-[var(--admin-text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p className="font-semibold text-[var(--admin-text)]">{hi ? "विवरण" : "Description"}</p>
              <p className="text-[var(--admin-text-muted)] whitespace-pre-line leading-relaxed bg-[var(--admin-bg)] p-3 rounded-xl border border-[var(--admin-border)]">
                {selected.description}
              </p>
              {selected.target_reference && (
                <p className="text-[11px] text-[var(--admin-text-muted)]">
                  {hi ? "संदर्भ लिंक: " : "Reference: "} {selected.target_reference}
                </p>
              )}
            </div>

            <div className="space-y-3 border-t border-[var(--admin-border)] pt-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--admin-text)] mb-1">
                  {hi ? "स्थिति" : "Status"}
                </label>
                <AdminSelect value={nextStatus} onChange={(e) => setNextStatus(e.target.value as PrivacyRequestStatus)} className="w-full">
                  {PRIVACY_REQUEST_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {PRIVACY_STATUS_LABELS[s][hi ? "hi" : "en"]}
                    </option>
                  ))}
                </AdminSelect>
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--admin-text)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={identityVerified}
                  onChange={(e) => setIdentityVerified(e.target.checked)}
                  className="accent-[var(--admin-accent)]"
                />
                <span>{hi ? "अनुरोधकर्ता की पहचान सत्यापित है" : "Requester identity verified"}</span>
              </label>

              <div>
                <label className="block text-xs font-semibold text-[var(--admin-text)] mb-1">
                  {hi ? "उपयोगकर्ता को दिखने वाली प्रतिक्रिया" : "User-facing response (visible to requester)"}
                </label>
                <textarea
                  rows={3}
                  value={publicResponse}
                  onChange={(e) => setPublicResponse(e.target.value)}
                  className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-bg)] px-3 py-2 text-xs text-[var(--admin-text)]"
                  placeholder={hi ? "यह संदेश उपयोगकर्ता को दिखाई देगा..." : "This message is shown to the requester..."}
                />
              </div>

              {nextStatus === "rejected" && (
                <div>
                  <label className="block text-xs font-semibold text-rose-600 mb-1">
                    {hi ? "अस्वीकृति का कारण" : "Rejection reason"}
                  </label>
                  <textarea
                    rows={2}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    className="w-full rounded-xl border border-rose-300 dark:border-rose-800 bg-[var(--admin-bg)] px-3 py-2 text-xs text-[var(--admin-text)]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
                  {hi ? "आंतरिक प्रशासनिक टिप्पणी (केवल एडमिन/संस्थापक)" : "Internal notes (admin-only, never shown to user)"}
                </label>
                <textarea
                  rows={3}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  className="w-full rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 px-3 py-2 text-xs text-[var(--admin-text)]"
                  placeholder={hi ? "गोपनीय आंतरिक समीक्षा टिप्पणी..." : "Confidential internal review note..."}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <AdminButton variant="secondary" onClick={() => setSelected(null)}>
                  {hi ? "रद्द करें" : "Cancel"}
                </AdminButton>
                <AdminButton variant="primary" disabled={saving} onClick={handleSave}>
                  {saving ? (hi ? "सहेजा जा रहा है..." : "Saving...") : hi ? "निर्णय सहेजें" : "Save update"}
                </AdminButton>
              </div>
            </div>

            {events.length > 0 && (
              <div className="border-t border-[var(--admin-border)] pt-4 space-y-2">
                <p className="text-xs font-semibold text-[var(--admin-text)]">{hi ? "ऑडिट इतिहास" : "Audit timeline"}</p>
                {events.map((ev) => (
                  <div key={ev.id} className="text-[11px] text-[var(--admin-text-muted)] flex flex-col gap-0.5 border-l-2 border-[var(--admin-border)] pl-3">
                    <span>
                      {formatAdminDateTime(ev.created_at, locale)} • {ev.actor_role || "system"}
                      {ev.is_internal ? (hi ? " • आंतरिक" : " • Internal") : ""}
                    </span>
                    <span className="text-[var(--admin-text)]">{ev.message || ev.event_type}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
