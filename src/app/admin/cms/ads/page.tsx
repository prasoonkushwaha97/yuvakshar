"use client";

import React, { useEffect, useState } from "react";
import { Megaphone, Pencil } from "lucide-react";
import {
  getAllAdvertisementsForAdmin,
  updateAdvertisement,
} from "@/lib/actions/globalSettingsActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { WEBSITE_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminBadge,
  AdminButton,
  AdminDisclosure,
  AdminEmptyState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminPageHeader,
  AdminSlideOver,
  AdminTextarea,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";
import { toast } from "sonner";

interface AdRow {
  id: string;
  name: string;
  placement_id: string | null;
  ad_type: string | null;
  ad_code: string | null;
  target_url: string | null;
  is_active: boolean;
  impressions?: number | null;
  clicks?: number | null;
}

export default function AdsManagementPage() {
  const { t, locale } = useAdmin();
  const [ads, setAds] = useState<AdRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<AdRow | null>(null);
  const [busy, setBusy] = useState(false);

  const loadAds = async () => {
    setLoading(true);
    try {
      const data = (await getAllAdvertisementsForAdmin()) as AdRow[];
      setAds(data || []);
    } catch {
      toast.error(locale === "hi" ? "विज्ञापन लोड नहीं हो सके।" : "Failed to load ads.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggle = async (ad: AdRow) => {
    const next = !ad.is_active;
    setAds((prev) => prev.map((a) => (a.id === ad.id ? { ...a, is_active: next } : a)));
    const res = await updateAdvertisement(ad.id, { is_active: next });
    if (!res.success) {
      setAds((prev) => prev.map((a) => (a.id === ad.id ? { ...a, is_active: !next } : a)));
      toast.error(res.error || "Update failed");
      return;
    }
    toast.success(t("common.saved"));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      const res = await updateAdvertisement(editing.id, {
        name: editing.name,
        target_url: editing.target_url || "",
        ad_code: editing.ad_code || "",
        is_active: editing.is_active,
      });
      if (!res.success) {
        toast.error(res.error || "Save failed");
        return;
      }
      setAds((prev) => prev.map((a) => (a.id === editing.id ? editing : a)));
      setEditing(null);
      toast.success(t("common.saved"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.ads")}
        subtitle={
          locale === "hi"
            ? "सक्रिय प्रचार स्थान और लिंक नियंत्रित करें।"
            : "Manage configured ad placements and active states."
        }
      />

      <AdminWorkspaceNav tabs={WEBSITE_WORKSPACE_TABS} />

      {loading ? (
        <AdminLoadingSkeleton rows={3} />
      ) : ads.length === 0 ? (
        <AdminEmptyState
          icon={Megaphone}
          title={locale === "hi" ? "कोई विज्ञापन कॉन्फ़िगर नहीं है" : "No ad placements configured"}
          description={
            locale === "hi"
              ? "वर्तमान में कोई सक्रिय विज्ञापन स्थान नहीं है। प्रचार बैनर के लिए 'बैनर' टैब का उपयोग करें।"
              : "No advertisement slots are configured. Use the Banners tab for editorial promotional banners."
          }
        />
      ) : (
        <div className="divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)]">
          {ads.map((ad) => (
            <div key={ad.id} className="flex items-center justify-between gap-4 py-3.5 px-1">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-medium text-[var(--admin-text)] truncate">{ad.name}</span>
                  <AdminBadge
                    status={ad.is_active ? "Published" : "Archived"}
                    dot
                    label={ad.is_active ? (locale === "hi" ? "सक्रिय" : "Active") : (locale === "hi" ? "बंद" : "Paused")}
                  />
                </div>
                <p className="mt-0.5 text-xs text-[var(--admin-text-muted)] truncate">
                  {ad.ad_type || "placement"}
                  {ad.target_url ? ` · ${ad.target_url}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <AdminButton size="sm" variant="secondary" onClick={() => handleToggle(ad)}>
                  {ad.is_active ? (locale === "hi" ? "रोकें" : "Pause") : (locale === "hi" ? "चालू करें" : "Activate")}
                </AdminButton>
                <button
                  type="button"
                  onClick={() => setEditing({ ...ad })}
                  aria-label={t("common.edit")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminSlideOver
        open={Boolean(editing)}
        title={editing?.name || t("nav.ads")}
        onClose={() => setEditing(null)}
        footer={
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setEditing(null)}>{t("common.cancel")}</AdminButton>
            <AdminButton variant="primary" type="submit" form="ad-edit-form" disabled={busy}>{t("common.save")}</AdminButton>
          </div>
        }
      >
        {editing && (
          <form id="ad-edit-form" onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">{locale === "hi" ? "नाम" : "Name"}</label>
              <AdminInput
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">Target URL</label>
              <AdminInput
                type="url"
                value={editing.target_url || ""}
                onChange={(e) => setEditing({ ...editing, target_url: e.target.value })}
              />
            </div>
            <AdminDisclosure title={locale === "hi" ? "उन्नत विज्ञापन कोड" : "Advanced ad code"}>
              <AdminTextarea
                rows={4}
                value={editing.ad_code || ""}
                onChange={(e) => setEditing({ ...editing, ad_code: e.target.value })}
                className="font-mono text-xs"
              />
            </AdminDisclosure>
          </form>
        )}
      </AdminSlideOver>
    </div>
  );
}
