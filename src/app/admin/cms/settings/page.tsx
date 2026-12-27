"use client";
export const dynamic = "force-dynamic";

import React, { useEffect, useState } from "react";
import { getSiteSettings, updateSiteSetting } from "@/lib/actions/globalSettingsActions";
import { getFeatureFlagsList, toggleFeatureFlag, type FeatureFlagRecord } from "@/lib/actions/cmsWebsiteActions";
import { toast } from "sonner";
import { Settings, Loader2, Save, Flag } from "lucide-react";
import Link from "next/link";

type TabId = "general" | "branding" | "navigation" | "footer" | "features" | "editorial";

export default function GlobalSettingsPage() {
  const [settings, setSettings] = useState<any[]>([]);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlagRecord[]>([]);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [isObjectKey, setIsObjectKey] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("general");

  useEffect(() => {
    fetchSettings();
  }, []);

  const DEFAULT_BRANDING_SETTINGS = [
    { key: "brand_logo", value: "/yuvakshar_logo_official.png", description: "Official Yuvakshar Portal Logo URL" },
    { key: "brand_favicon", value: "/favicon.ico", description: "Website Favicon Icon URL" },
    { key: "brand_app_icon", value: "/favicon-192x192.png", description: "PWA Mobile App Icon URL (192x192)" },
    { key: "brand_default_thumbnail", value: "/yuvakshar_logo_official.png", description: "Fallback Thumbnail image URL for articles without a cover image" },
    { key: "brand_og_image", value: "/favicon-512x512.png", description: "Default Open Graph Social Sharing Image URL" },
  ];

  const serializeSettingValue = (val: unknown): { text: string; isObj: boolean } => {
    if (val !== null && typeof val === "object") {
      return { text: JSON.stringify(val, null, 2), isObj: true };
    }
    return { text: val === null || val === undefined ? "" : String(val), isObj: false };
  };

  const fetchSettings = async () => {
    try {
      const [data, flags] = await Promise.all([
        getSiteSettings(),
        getFeatureFlagsList().catch(() => [] as FeatureFlagRecord[]),
      ]);
      setFeatureFlags(flags);
      const existingKeys = new Set(data.map((s: any) => s.key));
      const combined = [...data];
      DEFAULT_BRANDING_SETTINGS.forEach((b) => {
        if (!existingKeys.has(b.key)) {
          combined.push({
            ...b,
            group_name: "branding",
            is_public: true,
            updated_at: null,
          });
        }
      });

      setSettings(combined);
      const initialForm: Record<string, string> = {};
      const objFlags: Record<string, boolean> = {};
      combined.forEach((s: any) => {
        const serialized = serializeSettingValue(s.value);
        initialForm[s.key] = serialized.text;
        objFlags[s.key] = serialized.isObj;
      });
      setFormData(initialForm);
      setIsObjectKey(objFlags);
    } catch {
      toast.error("Failed to load site settings");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    let successCount = 0;
    let errorCount = 0;

    try {
      for (const setting of settings) {
        const originalSerialized = serializeSettingValue(setting.value);
        const currentText = formData[setting.key];
        if (currentText !== originalSerialized.text) {
          let payloadValue: unknown = currentText;
          if (isObjectKey[setting.key]) {
            try {
              payloadValue = JSON.parse(currentText);
            } catch {
              toast.error(`Invalid JSON for setting "${setting.key}"`);
              errorCount++;
              continue;
            }
          }
          const res = await updateSiteSetting(setting.key, payloadValue);
          if (res.success) successCount++;
          else errorCount++;
        }
      }

      if (errorCount > 0) toast.error(`Failed to update ${errorCount} settings`);
      if (successCount > 0) toast.success(`Successfully updated ${successCount} settings`);
      else if (errorCount === 0) toast.info("No changes to save");

      await fetchSettings();
    } catch {
      toast.error("An error occurred while saving settings");
    } finally {
      setSaving(false);
    }
  };

  const tabs: { id: TabId; label: string }[] = [
    { id: "general", label: "General" },
    { id: "branding", label: "Branding & Shared Assets" },
    { id: "navigation", label: "Navigation" },
    { id: "footer", label: "Footer" },
    { id: "features", label: "Features" },
    { id: "editorial", label: "Editorial" },
  ];

  const getTabForKey = (key: string): TabId => {
    const k = key.toLowerCase();
    if (k.startsWith("brand_") || k.startsWith("logo") || k.startsWith("favicon") || k.startsWith("icon") || k.startsWith("og_") || k.startsWith("thumbnail") || k.includes("appearance")) return "branding";
    if (k.startsWith("nav_")) return "navigation";
    if (k.startsWith("footer_")) return "footer";
    if (k.startsWith("feature_") || k.startsWith("features_")) return "features";
    if (k.startsWith("editorial_") || k.startsWith("editor_")) return "editorial";
    return "general";
  };

  const filteredSettings = settings.filter((s) => getTabForKey(s.key) === activeTab);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold font-serif text-slate-900 dark:text-white flex items-center">
            <Settings className="w-6 h-6 mr-3 text-primary" />
            Global Site Settings
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage core configuration variables for the entire platform.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Changes
        </button>
      </div>

      <div className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto scrollbar-hide">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-6 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? "border-b-2 border-primary text-primary"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-6">
          <div className="space-y-6">
            {filteredSettings.map((setting) => (
              <div
                key={setting.key}
                className="flex flex-col gap-3 p-4 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800"
              >
                <div>
                  <label htmlFor={`setting-${setting.key}`} className="font-medium text-slate-900 dark:text-white font-mono text-sm">
                    {setting.key}
                  </label>
                  {setting.description && (
                    <p className="text-sm text-slate-500 mt-1">{setting.description}</p>
                  )}
                </div>
                {isObjectKey[setting.key] ? (
                  <textarea
                    id={`setting-${setting.key}`}
                    rows={6}
                    value={formData[setting.key] ?? ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [setting.key]: e.target.value }))}
                    className="w-full px-3 py-2 font-mono text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                ) : (
                  <input
                    id={`setting-${setting.key}`}
                    type="text"
                    value={formData[setting.key] ?? ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [setting.key]: e.target.value }))}
                    className="w-full sm:w-80 px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                )}
              </div>
            ))}

            {activeTab === "features" && featureFlags.length > 0 && (
              <div className="space-y-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Flag className="w-4 h-4 text-primary" />
                  Feature Flags
                </h2>
                {featureFlags.map((flag) => (
                  <div
                    key={flag.id}
                    className="flex items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{flag.name}</p>
                      <p className="text-xs font-mono text-slate-500">{flag.flag_key}</p>
                      {flag.description && <p className="text-xs text-slate-500 mt-1">{flag.description}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const next = !flag.is_enabled;
                        setFeatureFlags((prev) => prev.map((f) => (f.id === flag.id ? { ...f, is_enabled: next } : f)));
                        const res = await toggleFeatureFlag(flag.id, next);
                        if (!res.success) {
                          setFeatureFlags((prev) => prev.map((f) => (f.id === flag.id ? { ...f, is_enabled: !next } : f)));
                          toast.error(res.error || "Failed to toggle feature flag");
                        } else {
                          toast.success(`${flag.flag_key} ${next ? "enabled" : "disabled"}`);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                        flag.is_enabled
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {flag.is_enabled ? "Enabled" : "Disabled"}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "general" && (
              <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">Advertisements & Sponsorships</p>
                  <p className="text-xs text-slate-500">Manage active ad placements and campaigns.</p>
                </div>
                <Link href="/admin/cms/ads" className="text-xs font-semibold text-primary hover:underline">
                  Open Ads Manager →
                </Link>
              </div>
            )}

            {filteredSettings.length === 0 && (activeTab !== "features" || featureFlags.length === 0) && (
              <div className="text-center py-8 text-slate-500">
                No settings found in this category.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
