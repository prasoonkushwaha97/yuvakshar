"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRightLeft,
  Ban,
  CheckCircle2,
  Eye,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import {
  activateUser,
  changeEditorialRole,
  checkIfCurrentUserIsFounder,
  deleteUser,
  getAdminUsersList,
  getCommunityUsersList,
  promoteUserToAdmin,
  promoteUserToEditor,
  removeEditorialRole,
  suspendUser,
  type AdminUserRecord,
} from "@/lib/actions/userManagementActions";
import { UserDetailDrawer } from "@/components/founder/UserDetailDrawer";
import { AddMemberModal } from "@/components/founder/AddMemberModal";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { useMfaStepUp } from "@/components/admin/security/MfaStepUpProvider";
import { isRoleConflictResult } from "@/lib/security/mfaError";
import { ACCESS_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminBadge,
  AdminButton,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminMenu,
  AdminPageHeader,
  AdminPagination,
  AdminPopover,
  AdminSelect,
  AdminTabs,
  AdminWorkspaceNav,
  type AdminMenuItem,
} from "@/components/admin/ui/primitives";
import { formatAdminDate } from "@/lib/admin/i18n";
import { toast } from "sonner";
import Avatar from "@/components/shared/Avatar";

type UserTab = "team" | "community" | "roles";

type PendingConfirm = {
  title: string;
  description: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
};

const ROLE_MATRIX: Array<{ capabilityHi: string; capabilityEn: string; Founder: boolean; Admin: boolean; Editor: boolean; Member: boolean }> = [
  { capabilityHi: "लेख लिखना और ड्राफ्ट सहेजना", capabilityEn: "Create & edit articles", Founder: true, Admin: true, Editor: true, Member: true },
  { capabilityHi: "प्रस्तुत लेखों की समीक्षा व प्रकाशन", capabilityEn: "Review & publish submissions", Founder: true, Admin: true, Editor: true, Member: false },
  { capabilityHi: "लेख संग्रह या अप्रकाशित करना", capabilityEn: "Archive or unpublish stories", Founder: true, Admin: true, Editor: false, Member: false },
  { capabilityHi: "पत्रिका प्रारूप तैयार करना", capabilityEn: "Prepare magazine issues", Founder: true, Admin: true, Editor: true, Member: false },
  { capabilityHi: "अंतिम पत्रिका प्रकाशन (या प्रत्यायोजित संपादक)", capabilityEn: "Final magazine publish (or delegated)", Founder: true, Admin: false, Editor: false, Member: false },
  { capabilityHi: "चौपाल मॉडरेशन और उपयोगकर्ता प्रबंधन", capabilityEn: "Moderate Chaupal & manage users", Founder: true, Admin: true, Editor: false, Member: false },
  { capabilityHi: "वेबसाइट, सेटिंग्स और ऑडिट लॉग", capabilityEn: "Website CMS, settings & audit logs", Founder: true, Admin: true, Editor: false, Member: false },
];

export default function UsersManagementPage() {
  const { t, locale } = useAdmin();
  const { runWithMfaRetry } = useMfaStepUp();
  const [tab, setTab] = useState<UserTab>("team");
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [communityUsers, setCommunityUsers] = useState<AdminUserRecord[]>([]);
  const [totalCommunityUsers, setTotalCommunityUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [communityLoading, setCommunityLoading] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [isFounderCaller, setIsFounderCaller] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 350);
    return () => clearTimeout(id);
  }, [searchTerm]);

  const fetchTeam = useCallback(async () => {
    setLoading(true);
    try {
      const [data, callerIsFounder] = await Promise.all([
        getAdminUsersList(),
        checkIfCurrentUserIsFounder(),
      ]);
      setUsers(data);
      setIsFounderCaller(callerIsFounder);
    } catch {
      toast.error(locale === "hi" ? "उपयोगकर्ता सूची लोड नहीं हुई।" : "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [locale]);

  const fetchCommunity = useCallback(async () => {
    setCommunityLoading(true);
    try {
      const { data, count } = await getCommunityUsersList({
        page,
        perPage: pageSize,
        search: debouncedSearch,
        statusFilter,
      });
      setCommunityUsers(data as AdminUserRecord[]);
      setTotalCommunityUsers(count);
    } catch {
      toast.error(locale === "hi" ? "सदस्य सूची लोड नहीं हुई।" : "Failed to load community users.");
    } finally {
      setCommunityLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, locale]);

  useEffect(() => {
    fetchTeam();
  }, [fetchTeam]);

  useEffect(() => {
    if (tab === "community") fetchCommunity();
  }, [tab, fetchCommunity]);

  const filteredTeam = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return users.filter((u) => {
      const isStaff = u.roles.some((r) => ["founder", "admin", "editor"].includes(r.slug.toLowerCase()));
      if (!isStaff) return false;
      if (roleFilter !== "All" && !u.roles.some((r) => r.slug === roleFilter)) return false;
      if (statusFilter !== "All" && u.status !== statusFilter) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.username.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, debouncedSearch, roleFilter, statusFilter]);

  const displayedList =
    tab === "community"
      ? communityUsers
      : filteredTeam.slice((page - 1) * pageSize, page * pageSize);

  const totalCount = tab === "community" ? totalCommunityUsers : filteredTeam.length;
  const activeFilterCount = (roleFilter !== "All" && tab === "team" ? 1 : 0) + (statusFilter !== "All" ? 1 : 0);

  const runConfirmed = async () => {
    if (!pendingConfirm) return;
    setConfirmBusy(true);
    try {
      await pendingConfirm.onConfirm();
      setPendingConfirm(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const formatActionError = (res: { error?: string; errorEn?: string }) =>
    (locale === "hi" ? res.error : res.errorEn || res.error) || (locale === "hi" ? "कार्रवाई विफल हुई।" : "Action failed.");

  const buildRowActions = (u: AdminUserRecord): AdminMenuItem[] => {
    const isTargetFounder = u.roles?.some((r) => r.slug === "founder");
    const isTargetAdmin = u.roles?.some((r) => r.slug === "admin");
    const isTargetEditor = u.roles?.some((r) => r.slug === "editor");
    const currentRoleSlug = u.roles?.[0]?.slug || "member";
    const currentRoleLabel = isTargetAdmin ? "Admin" : isTargetEditor ? "Editor" : "Member";

    const items: AdminMenuItem[] = [
      {
        label: locale === "hi" ? "विवरण देखें" : "View details",
        icon: Eye,
        onSelect: () => {
          setSelectedUser(u);
          setDrawerOpen(true);
        },
      },
    ];

    if (isTargetFounder) return items;

    if (tab === "community") {
      items.push({
        label: locale === "hi" ? "संपादक बनाएँ" : "Promote to Editor",
        icon: Shield,
        dividerBefore: true,
        onSelect: () =>
          setPendingConfirm({
            title: locale === "hi" ? "संपादक बनाएँ?" : "Promote to Editor?",
            description: `${u.name}`,
            onConfirm: async () => {
              const res = await runWithMfaRetry(
                {
                  actionLabel: locale === "hi" ? "संपादक भूमिका प्रदान करें" : "Promote to Editor",
                  targetName: u.name,
                  currentRole: currentRoleLabel,
                  proposedRole: "Editor",
                },
                () => promoteUserToEditor(u.id, currentRoleSlug)
              );
              if ("cancelled" in res && res.cancelled) return;
              if (!res.success) {
                if (isRoleConflictResult(res)) {
                  toast.warning(formatActionError(res));
                  await Promise.all([fetchTeam(), fetchCommunity()]);
                  return;
                }
                toast.error(formatActionError(res));
              } else {
                toast.success(t("common.saved"));
                setCommunityUsers((prev) => prev.filter((x) => x.id !== u.id));
                await fetchTeam();
              }
            },
          }),
      });
      if (isFounderCaller) {
        items.push({
          label: locale === "hi" ? "प्रशासक बनाएँ" : "Promote to Admin",
          icon: Shield,
          onSelect: () =>
            setPendingConfirm({
              title: locale === "hi" ? "प्रशासक बनाएँ?" : "Promote to Admin?",
              description: `${u.name}`,
              onConfirm: async () => {
                const res = await runWithMfaRetry(
                  {
                    actionLabel: locale === "hi" ? "प्रशासक भूमिका प्रदान करें" : "Promote to Admin",
                    targetName: u.name,
                    currentRole: currentRoleLabel,
                    proposedRole: "Admin",
                  },
                  () => promoteUserToAdmin(u.id, currentRoleSlug)
                );
                if ("cancelled" in res && res.cancelled) return;
                if (!res.success) {
                  if (isRoleConflictResult(res)) {
                    toast.warning(formatActionError(res));
                    await Promise.all([fetchTeam(), fetchCommunity()]);
                    return;
                  }
                  toast.error(formatActionError(res));
                } else {
                  toast.success(t("common.saved"));
                  setCommunityUsers((prev) => prev.filter((x) => x.id !== u.id));
                  await fetchTeam();
                }
              },
            }),
        });
      }
    } else if (isFounderCaller) {
      if (isTargetEditor) {
        items.push({
          label: locale === "hi" ? "प्रशासक में बदलें" : "Change to Admin",
          icon: ArrowRightLeft,
          dividerBefore: true,
          onSelect: () =>
            setPendingConfirm({
              title: locale === "hi" ? "भूमिका बदलें?" : "Change role to Admin?",
              description: `${u.name}`,
              onConfirm: async () => {
                const res = await runWithMfaRetry(
                  {
                    actionLabel: locale === "hi" ? "प्रशासक में भूमिका बदलें" : "Change role to Admin",
                    targetName: u.name,
                    currentRole: "Editor",
                    proposedRole: "Admin",
                  },
                  () => changeEditorialRole(u.id, "admin", currentRoleSlug)
                );
                if ("cancelled" in res && res.cancelled) return;
                if (!res.success) {
                  if (isRoleConflictResult(res)) {
                    toast.warning(formatActionError(res));
                    await fetchTeam();
                    return;
                  }
                  toast.error(formatActionError(res));
                } else {
                  toast.success(t("common.saved"));
                  await fetchTeam();
                }
              },
            }),
        });
      }
      if (isTargetAdmin) {
        items.push({
          label: locale === "hi" ? "संपादक में बदलें" : "Change to Editor",
          icon: ArrowRightLeft,
          dividerBefore: true,
          onSelect: () =>
            setPendingConfirm({
              title: locale === "hi" ? "भूमिका बदलें?" : "Change role to Editor?",
              description: `${u.name}`,
              onConfirm: async () => {
                const res = await runWithMfaRetry(
                  {
                    actionLabel: locale === "hi" ? "संपादक में भूमिका बदलें" : "Change role to Editor",
                    targetName: u.name,
                    currentRole: "Admin",
                    proposedRole: "Editor",
                  },
                  () => changeEditorialRole(u.id, "editor", currentRoleSlug)
                );
                if ("cancelled" in res && res.cancelled) return;
                if (!res.success) {
                  if (isRoleConflictResult(res)) {
                    toast.warning(formatActionError(res));
                    await fetchTeam();
                    return;
                  }
                  toast.error(formatActionError(res));
                } else {
                  toast.success(t("common.saved"));
                  await fetchTeam();
                }
              },
            }),
        });
      }
      items.push({
        label: locale === "hi" ? "टीम भूमिका हटाएँ" : "Remove team role",
        icon: UserMinus,
        onSelect: () =>
          setPendingConfirm({
            title: locale === "hi" ? "भूमिका हटाएँ?" : "Remove editorial role?",
            description: locale === "hi" ? `${u.name} सामान्य सदस्य बन जाएंगे।` : `${u.name} will become a Member.`,
            danger: true,
            onConfirm: async () => {
              const res = await runWithMfaRetry(
                {
                  actionLabel: locale === "hi" ? "संपादकीय भूमिका हटाएँ" : "Remove editorial role",
                  targetName: u.name,
                  currentRole: currentRoleLabel,
                  proposedRole: "Member",
                },
                () => removeEditorialRole(u.id, currentRoleSlug)
              );
              if ("cancelled" in res && res.cancelled) return;
              if (!res.success) {
                if (isRoleConflictResult(res)) {
                  toast.warning(formatActionError(res));
                  await fetchTeam();
                  return;
                }
                toast.error(formatActionError(res));
              } else {
                toast.success(t("common.saved"));
                await fetchTeam();
              }
            },
          }),
      });
    }

    const isSuspended = u.status === "suspended";
    items.push({
      label: isSuspended ? (locale === "hi" ? "खाता सक्रिय करें" : "Reactivate") : (locale === "hi" ? "निलंबित करें" : "Suspend"),
      icon: isSuspended ? CheckCircle2 : Ban,
      dividerBefore: true,
      onSelect: () =>
        setPendingConfirm({
          title: isSuspended ? (locale === "hi" ? "खाता सक्रिय करें?" : "Reactivate account?") : (locale === "hi" ? "खाता निलंबित करें?" : "Suspend account?"),
          description: `${u.name}`,
          danger: !isSuspended,
          onConfirm: async () => {
            const res = isSuspended
              ? await activateUser(u.id)
              : await runWithMfaRetry(
                  {
                    actionLabel: locale === "hi" ? "उपयोगकर्ता खाता निलंबित करें" : "Suspend user account",
                    targetName: u.name,
                    currentRole: currentRoleLabel,
                  },
                  () => suspendUser(u.id)
                );
            if ("cancelled" in res && res.cancelled) return;
            if (!res.success) toast.error(formatActionError(res));
            else {
              toast.success(t("common.saved"));
              if (tab === "team") await fetchTeam();
              else await fetchCommunity();
            }
          },
        }),
    });

    if (isFounderCaller) {
      items.push({
        label: t("common.delete"),
        icon: Trash2,
        danger: true,
        onSelect: () =>
          setPendingConfirm({
            title: locale === "hi" ? "खाता हटाएँ?" : "Delete user?",
            description: locale === "hi" ? `${u.name} का खाता स्थायी रूप से हट जाएगा।` : `Permanently delete ${u.name}?`,
            danger: true,
            onConfirm: async () => {
              const res = await deleteUser(u.id);
              if (!res.success) toast.error(res.error || "Failed");
              else {
                toast.success(locale === "hi" ? "खाता हटाया गया।" : "User deleted.");
                if (tab === "team") setUsers((prev) => prev.filter((x) => x.id !== u.id));
                else setCommunityUsers((prev) => prev.filter((x) => x.id !== u.id));
              }
            },
          }),
      });
    }

    return items;
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.usersAccess")}
        subtitle={
          locale === "hi"
            ? "संपादकीय टीम, समुदाय सदस्य, भूमिकाएँ और सुरक्षा पहुँच"
            : "Editorial team, community members, and canonical permissions"
        }
        actions={
          <AdminButton variant="primary" onClick={() => setAddOpen(true)}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {locale === "hi" ? "सदस्य जोड़ें" : "Add Member"}
          </AdminButton>
        }
      />

      <AdminWorkspaceNav tabs={ACCESS_WORKSPACE_TABS} />

      <AdminTabs<UserTab>
        active={tab}
        onChange={(next) => {
          setTab(next);
          setPage(1);
        }}
        tabs={[
          { id: "team", label: t("nav.team") },
          { id: "community", label: t("nav.communityTab") },
          { id: "roles", label: t("nav.roles") },
        ]}
      />

      {tab === "roles" ? (
        <div className="space-y-4">
          <div className="overflow-x-auto border-t border-[var(--admin-border)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--admin-border)] text-[var(--admin-text-muted)]">
                <tr>
                  <th className="py-3 pr-4">{locale === "hi" ? "क्षमता" : "Capability"}</th>
                  <th className="py-3 px-3 text-center">Founder</th>
                  <th className="py-3 px-3 text-center">Admin</th>
                  <th className="py-3 px-3 text-center">Editor</th>
                  <th className="py-3 pl-3 text-center">Member</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {ROLE_MATRIX.map((row) => (
                  <tr key={row.capabilityEn}>
                    <td className="py-3 pr-4 font-medium text-[var(--admin-text)]">
                      {locale === "hi" ? row.capabilityHi : row.capabilityEn}
                    </td>
                    {(["Founder", "Admin", "Editor", "Member"] as const).map((r) => (
                      <td key={r} className="py-3 px-3 text-center">
                        {row[r] ? (
                          <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-label="Allowed" />
                        ) : (
                          <span className="text-[var(--admin-text-muted)]/50">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[var(--admin-text-muted)]">
            {locale === "hi" ? "पत्रिका प्रत्यायोजन बदलने हेतु " : "To delegate magazine publishing, visit "}
            <Link href="/admin/magazine" className="text-[var(--admin-accent)] hover:underline">
              {t("nav.magazineStudio")}
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
              <AdminInput
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={locale === "hi" ? "नाम, यूज़रनेम या ईमेल..." : "Search accounts..."}
                className="pl-9"
              />
            </div>

            <AdminPopover triggerLabel={t("common.filter")} icon={SlidersHorizontal} activeCount={activeFilterCount}>
              {(close) => (
                <div className="space-y-3">
                  {tab === "team" && (
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[var(--admin-text-muted)]">{locale === "hi" ? "भूमिका" : "Role"}</label>
                      <AdminSelect value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-full">
                        <option value="All">{t("common.all")}</option>
                        <option value="founder">Founder</option>
                        <option value="admin">Admin</option>
                        <option value="editor">Editor</option>
                      </AdminSelect>
                    </div>
                  )}
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--admin-text-muted)]">{t("common.status")}</label>
                    <AdminSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full">
                      <option value="All">{t("common.all")}</option>
                      <option value="active">{locale === "hi" ? "सक्रिय" : "Active"}</option>
                      <option value="suspended">{locale === "hi" ? "निलंबित" : "Suspended"}</option>
                    </AdminSelect>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[var(--admin-border)]">
                    <button
                      type="button"
                      onClick={() => {
                        setRoleFilter("All");
                        setStatusFilter("All");
                      }}
                      className="text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] cursor-pointer"
                    >
                      {locale === "hi" ? "रीसेट" : "Reset"}
                    </button>
                    <AdminButton size="sm" variant="secondary" onClick={close}>{locale === "hi" ? "लागू" : "Done"}</AdminButton>
                  </div>
                </div>
              )}
            </AdminPopover>
          </div>

          {(tab === "team" ? loading : communityLoading) ? (
            <AdminLoadingSkeleton rows={5} />
          ) : displayedList.length === 0 ? (
            <AdminEmptyState icon={Users} title={t("common.emptyDefault")} />
          ) : (
            <div>
              <div className="admin-scroll overflow-x-auto border-t border-[var(--admin-border)]">
                <table className="w-full text-left">
                  <thead className="border-b border-[var(--admin-border)] text-[11px] font-medium uppercase tracking-wide text-[var(--admin-text-muted)]">
                    <tr>
                      <th className="py-3 pr-4">{locale === "hi" ? "सदस्य" : "User"}</th>
                      <th className="py-3 px-3">{locale === "hi" ? "भूमिका" : "Role"}</th>
                      <th className="hidden sm:table-cell py-3 px-3">{t("common.status")}</th>
                      <th className="hidden md:table-cell py-3 px-3">{locale === "hi" ? "शामिल तिथि" : "Joined"}</th>
                      <th className="w-12 py-3 pl-2 text-right"><span className="sr-only">{t("common.actions")}</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--admin-border)]">
                    {displayedList.map((u) => {
                      const primaryRole = u.roles?.[0]?.name || "Member";
                      return (
                        <tr
                          key={u.id}
                          onClick={() => {
                            setSelectedUser(u);
                            setDrawerOpen(true);
                          }}
                          className="cursor-pointer hover:bg-[var(--admin-surface-subtle)]/50 transition-colors"
                        >
                          <td className="py-3 pr-4 min-w-[200px]">
                            <div className="flex items-center gap-3">
                              <div className="h-9 w-9 overflow-hidden rounded-full border border-[var(--admin-border)] shrink-0">
                                <Avatar url={u.avatar_url} alt={u.name} name={u.name} className="h-full w-full" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-medium text-[var(--admin-text)]">{u.name}</p>
                                <p className="truncate text-xs text-[var(--admin-text-muted)]">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <AdminBadge status={primaryRole} dot label={primaryRole} />
                          </td>
                          <td className="hidden sm:table-cell py-3 px-3 whitespace-nowrap">
                            <AdminBadge
                              status={u.status === "suspended" ? "suspended" : "active"}
                              label={u.status === "suspended" ? (locale === "hi" ? "निलंबित" : "Suspended") : (locale === "hi" ? "सक्रिय" : "Active")}
                            />
                          </td>
                          <td className="hidden md:table-cell py-3 px-3 whitespace-nowrap text-xs tabular-nums text-[var(--admin-text-muted)]">
                            {formatAdminDate(u.created_at, locale)}
                          </td>
                          <td className="py-3 pl-2 text-right" onClick={(e) => e.stopPropagation()}>
                            <AdminMenu items={buildRowActions(u)} label={t("common.actions")} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <AdminPagination page={page} total={totalCount} pageSize={pageSize} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}

      <UserDetailDrawer open={drawerOpen} onOpenChange={setDrawerOpen} user={selectedUser} />
      <AddMemberModal open={addOpen} onOpenChange={setAddOpen} onSuccess={() => fetchTeam()} />

      <AdminConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title || t("common.confirm")}
        description={pendingConfirm?.description || ""}
        danger={pendingConfirm?.danger}
        busy={confirmBusy}
        onConfirm={runConfirmed}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
