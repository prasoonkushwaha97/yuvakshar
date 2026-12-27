"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import {
  getCommunityUsersList,
  promoteUserToAdmin,
  promoteUserToEditor,
  type AdminUserRecord,
} from "@/lib/actions/userManagementActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { AdminButton, AdminInput, AdminModal } from "@/components/admin/ui/primitives";
import { toast } from "sonner";
import Avatar from "@/components/shared/Avatar";

interface AddMemberModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (user: AdminUserRecord) => void;
}

export function AddMemberModal({ open, onOpenChange, onSuccess }: AddMemberModalProps) {
  const { locale } = useAdmin();
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [results, setResults] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [promotingId, setPromotingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchTerm(searchTerm), 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    if (!open) {
      setSearchTerm("");
      setResults([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !debouncedSearchTerm.trim()) {
      setResults([]);
      return;
    }
    let active = true;
    setLoading(true);
    getCommunityUsersList({ search: debouncedSearchTerm, perPage: 6, statusFilter: "active" })
      .then(({ data }) => {
        if (active) setResults((data as AdminUserRecord[]) || []);
      })
      .catch(() => {
        if (active) setResults([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedSearchTerm, open]);

  const handlePromote = async (user: AdminUserRecord, role: "admin" | "editor") => {
    setPromotingId(user.id);
    try {
      const res =
        role === "admin"
          ? await promoteUserToAdmin(user.id)
          : await promoteUserToEditor(user.id);
      if (res.success) {
        toast.success(
          locale === "hi"
            ? `${user.name} को ${role === "admin" ? "प्रशासक" : "संपादक"} बनाया गया।`
            : `${user.name} promoted to ${role === "admin" ? "Admin" : "Editor"}.`
        );
        onSuccess({
          ...user,
          roles: [{ id: role, name: role === "admin" ? "Admin" : "Editor", slug: role }],
        });
        onOpenChange(false);
      } else {
        toast.error(res.error || "Failed to update role");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally {
      setPromotingId(null);
    }
  };

  return (
    <AdminModal
      open={open}
      title={locale === "hi" ? "टीम में सदस्य जोड़ें" : "Add team member"}
      description={
        locale === "hi"
          ? "किसी मौजूदा सदस्य को खोजकर संपादक या प्रशासक भूमिका दें।"
          : "Search an existing community member to assign Editor or Admin access."
      }
      onClose={() => onOpenChange(false)}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
          <AdminInput
            placeholder={locale === "hi" ? "नाम, यूज़रनेम या ईमेल..." : "Name, username, or email..."}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-[var(--admin-border)]">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--admin-text-muted)]" aria-hidden="true" />
            </div>
          ) : results.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--admin-text-muted)]">
              {searchTerm.trim()
                ? locale === "hi"
                  ? "कोई मिलान खाता नहीं मिला।"
                  : "No matching accounts found."
                : locale === "hi"
                  ? "खोजने के लिए नाम या ईमेल लिखें।"
                  : "Start typing to search members."}
            </p>
          ) : (
            results.map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 overflow-hidden rounded-full border border-[var(--admin-border)] shrink-0">
                    <Avatar url={u.avatar_url} alt={u.name} name={u.name} className="h-full w-full" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[var(--admin-text)]">{u.name}</p>
                    <p className="truncate text-xs text-[var(--admin-text-muted)]">@{u.username}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    disabled={promotingId === u.id}
                    onClick={() => handlePromote(u, "editor")}
                  >
                    {locale === "hi" ? "संपादक" : "Editor"}
                  </AdminButton>
                  <AdminButton
                    size="sm"
                    variant="primary"
                    disabled={promotingId === u.id}
                    onClick={() => handlePromote(u, "admin")}
                  >
                    {locale === "hi" ? "प्रशासक" : "Admin"}
                  </AdminButton>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AdminModal>
  );
}
