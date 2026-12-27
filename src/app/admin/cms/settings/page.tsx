"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Save } from "lucide-react";
import { getSiteSettings, updateSiteSetting } from "@/lib/actions/globalSettingsActions";
import {
  getFeatureFlagsList,
  toggleFeatureFlag,
  type FeatureFlagRecord,
} from "@/lib/actions/cmsWebsiteActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminButton,
  AdminDisclosure,
  AdminInput,
  AdminLoadingSkeleton,
  AdminPageHeader,
  AdminTextarea,
} from "@/components/admin/ui/primitives";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type TabId = "general" | "branding" | "editorial" | "features" | "navigation" | "footer";

const DEFAULT_BRANDING_SETTINGS = [
  { key: "brand_logo", value: "/yuvakshar_logo_official.png", description: "Official Yuvakshar logo URL" },
  { key: "brand_favicon", value: "/favicon.ico", description: "Browser favicon URL" },
  { key: "brand_app_icon", value: "/favicon-192x192.png", description: "Mobile app icon URL (192x192)" },
  { key: "brand_default_thumbnail", value: "/yuvakshar_logo_official.png", description: "Fallback article thumbnail URL" },
  { key: "brand_og_image", value: "/favicon-512x512.png", description: "Default social preview image URL" },
];

function serializeSettingValue(val: unknown): { text: string; isObj: boolean } {
  if (val !== null && typeof val === "object") {
    return { text: JSON.stringify(val, null, 2), isObj: true };
  }
  return { text: val === null || val === undefined ? "" : String(val), isObj: false };
}

function getTabForKey(key: string): TabId {
  const k = key.toLowerCase();
  if (
    k.startsWith("brand_") ||
    k.startsWith("logo") ||
    k.startsWith("favicon") ||
    k.startsWith("icon") ||
    k.startsWith("og_") ||
    k.startsWith("thumbnail") ||
    k.includes("appearance")
  ) {
    return "branding";
  }
  if (k.startsWith("nav_")) return "navigation";
  if (k.startsWith("footer_")) return "footer";
  if (k.startsWith("feature_") || k.startsWith("features_")) return "features";
  if (k.startsWith("editorial_") || k.startsWith("editor_")) return "editorial";
  return "general";
}

export default function GlobalSettingsPage() {
  const { t, locale } = useAdmin();
  const [settings, setSettings] = useState<Array<{ key: string; value: unknown; description?: string }>>([]);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlagRecord[]>([]);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [isObjectKey, setIsObjectKey] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("general");

  const fetchSettings = async () => {
    try {
      const [data, flags] = await Promise.all([
        getSiteSettings(),
        getFeatureFlagsList().catch(() => [] as FeatureFlagRecord[]),
      ]);
      setFeatureFlags(flags);
      const existingKeys = new Set(data.map((s: { key: string }) => s.key));
      const combined = [...data];
      for (const b of DEFAULT_BRANDING_SETTINGS) {
        if (!existingKeys.has(b.key)) {
          combined.push({ ...b, group_name: "branding", is_public: true, updated_at: null });
        }
      }
      setSettings(combined);
      const initialForm: Record<string, string> = {};
      const objFlags: Record<string, boolean> = {};
      for (const s of combined) {
        const ser = serializeSettingValue(s.value);
        initialForm[s.key] = ser.text;
        objFlags[s.key] = ser.isObj;
      }
      setFormData(initialForm);
      setIsObjectKey(objFlags);
    } catch {
      toast.error(locale === "hi" ? "सेटिंग्स लोड नहीं हो सकीं।" : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dirtyCount = settings.filter(
    (s) => formData[s.key] !== serializeSettingValue(s.value).text
  ).length;

  const handleSave = async () => {
    setSaving(true);
    let updated = 0;
    let errors = 0;
    try {
      for (const setting of settings) {
        const orig = serializeSettingValue(setting.value).text;
        const curr = formData[setting.key];
        if (curr === orig) continue;
        let payload: unknown = curr;
        if (isObjectKey[setting.key]) {
          try {
            payload = JSON.parse(curr);
          } catch {
            toast.error(`Invalid JSON: ${setting.key}`);
            errors += 1;
            continue;
          }
        }
        const res = await updateSiteSetting(setting.key, payload);
        if (res.success) updated += 1;
        else errors += 1;
      }
      if (errors > 0) toast.error(`${errors} setting(s) failed`);
      if (updated > 0) toast.success(t("common.saved"));
      await fetchSettings();
    } finally {
      setSaving(false);
    }
  };

  const navItems: Array<{ id: TabId; label: string }> = [
    { id: "general", label: locale === "hi" ? "सामान्य" : "General" },
    { id: "branding", label: locale === "hi" ? "ब्रांडिंग एवं चित्र" : "Branding" },
    { id: "editorial", label: locale === "hi" ? "संपादकीय" : "Editorial" },
    { id: "features", label: locale === "hi" ? "फ़ीचर विकल्प" : "Features" },
    { id: "navigation", label: t("nav.navigation") },
    { id: "footer", label: locale === "hi" ? "फ़ुटर" : "Footer" },
  ];

  const currentItems = settings.filter((s) => getTabForKey(s.key) === activeTab);
  const simpleItems = currentItems.filter((s) => !isObjectKey[s.key]);
  const advancedItems = currentItems.filter((s) => isObjectKey[s.key]);

  return (
    <div className="space-y-6 pb-16">
      <AdminPageHeader
        title={t("cms.settings.title")}
        subtitle={t("cms.settings.subtitle")}
        actions={
          <AdminButton variant="primary" onClick={handleSave} disabled={saving || dirtyCount === 0}>
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? t("common.saving") : dirtyCount > 0 ? `${t("common.save")} (${dirtyCount})` : t("common.saved")}
          </AdminButton>
        }
      />

      {loading ? (
        <AdminLoadingSkeleton rows={5} />
      ) : (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Left Vertical Settings Rail */}
          <nav
            aria-label="Settings categories"
            className="md:col-span-3 flex md:flex-col gap-1 overflow-x-auto scrollbar-none pb-2 md:pb-0"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "whitespace-nowrap rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors cursor-pointer",
                    active
                      ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent)]"
                      : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)]"
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Content Column */}
          <div className="md:col-span-9 space-y-6">
            {activeTab === "features" && (
              <section className="divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)]">
                {featureFlags.length === 0 ? (
                  <p className="py-6 text-xs text-[var(--admin-text-muted)]">{t("common.emptyDefault")}</p>
                ) : (
                  featureFlags.map((flag) => (
                    <div key={flag.id} className="flex items-center justify-between gap-4 py-3.5">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[var(--admin-text)]">{flag.name}</p>
                        {flag.description && (
                          <p className="mt-0.5 text-xs text-[var(--admin-text-muted)]">{flag.description}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={flag.is_enabled}
                        onClick={async () => {
                          const next = !flag.is_enabled;
                          setFeatureFlags((prev) =>
                            prev.map((f) => (f.id === flag.id ? { ...f, is_enabled: next } : f))
                          );
                          const res = await toggleFeatureFlag(flag.id, next);
                          if (!res.success) {
                            setFeatureFlags((prev) =>
                              prev.map((f) => (f.id === flag.id ? { ...f, is_enabled: !next } : f))
                            );
                            toast.error(res.error || "Update failed");
                          } else {
                            toast.success(t("common.saved"));
                          }
                        }}
                        className={cn(
                          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer",
                          flag.is_enabled ? "bg-[var(--admin-accent)]" : "bg-[var(--admin-border-strong)]"
                        )}
                      >
                        <span
                          className={cn(
                            "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                            flag.is_enabled ? "translate-x-6" : "translate-x-1"
                          )}
                        />
                      </button>
                    </div>
                  ))
                )}
              </section>
            )}

            {simpleItems.length > 0 && (
              <div className="divide-y divide-[var(--admin-border)] border-t border-[var(--admin-border)]">
                {simpleItems.map((setting) => (
                  <div key={setting.key} className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-12 sm:items-center">
                    <div className="sm:col-span-5 pr-3">
                      <label htmlFor={`setting-${setting.key}`} className="text-[13px] font-medium text-[var(--admin-text)]">
                        {setting.key.replaceAll("_", " ")}
                      </label>
                      {setting.description && (
                        <p className="mt-0.5 text-xs text-[var(--admin-text-muted)]">{setting.description}</p>
                      )}
                    </div>
                    <div className="sm:col-span-7">
                      <AdminInput
                        id={`setting-${setting.key}`}
                        value={formData[setting.key] ?? ""}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, [setting.key]: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "general" && (
              <div className="flex items-center justify-between gap-4 border-t border-[var(--admin-border)] pt-4 text-xs">
                <span className="text-[var(--admin-text-muted)]">
                  {locale === "hi"
                    ? "होमपेज, नेविगेशन, बैनर, विज्ञापन और SEO वेबसाइट अनुभाग में हैं।"
                    : "Homepage, navigation, banners, ads, and SEO are managed under Website."}
                </span>
                <Link href="/admin/cms/homepage" className="shrink-0 font-medium text-[var(--admin-accent)] hover:underline">
                  {t("nav.website")} →
                </Link>
              </div>
            )}

            {/* Advanced JSON config strictly collapsed by default */}
            {advancedItems.length > 0 && (
              <AdminDisclosure
                title={locale === "hi" ? "उन्नत कॉन्फ़िगरेशन (JSON)" : "Advanced configuration (JSON)"}
                summary={`${advancedItems.length} ${locale === "hi" ? "तकनीकी कुंजियाँ" : "structured keys"}`}
              >
                <div className="space-y-4">
                  {advancedItems.map((setting) => (
                    <div key={setting.key} className="space-y-1.5">
                      <label htmlFor={`setting-${setting.key}`} className="font-mono text-xs text-[var(--admin-text-muted)]">
                        {setting.key}
                      </label>
                      <AdminTextarea
                        id={`setting-${setting.key}`}
                        rows={5}
                        className="font-mono text-xs"
                        value={formData[setting.key] ?? ""}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, [setting.key]: e.target.value }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </AdminDisclosure>
            )}

            {currentItems.length === 0 && activeTab !== "features" && activeTab !== "general" && (
              <p className="py-6 text-xs text-[var(--admin-text-muted)]">{t("common.emptyDefault")}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
