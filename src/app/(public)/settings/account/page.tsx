"use client";

import React, { useState, useEffect } from "react";
import { useCms } from "@/store/CmsContext";
import { updateUserAccount } from "@/lib/actions/settingsActions";
import { AlertCircle, CheckCircle2, RotateCw, MapPin } from "lucide-react";
import AvatarUploader from "@/components/yuvakshar/AvatarUploader";
import BannerUploader from "@/components/yuvakshar/BannerUploader";
import { validateUsername, RESERVED_USERNAMES } from "@/utils/username";
import { SOCIAL_PLATFORMS } from "@/config/socialPlatforms";
import { useLanguage } from "@/store/LanguageContext";

export default function AccountSettingsPage() {
  const { currentUser, users } = useCms();
  const { t } = useLanguage();
  
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState("");
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});
  const [customBannerUrl, setCustomBannerUrl] = useState("");
  const [selectedGalleryBannerId, setSelectedGalleryBannerId] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [usernameError, setUsernameError] = useState("");
  const [usernameSuccess, setUsernameSuccess] = useState("");
  const [showWarning, setShowWarning] = useState(false);

  const validateAndCheck = (val: string) => {
    setUsernameSuccess("");
    
    if (!val) {
      setUsernameError("Username is required.");
      return;
    }
    
    const valRes = validateUsername(val);
    if (!valRes.valid) {
      setUsernameError(valRes.error || "Invalid username.");
      return;
    }
    
    const lower = val.toLowerCase();
    if (currentUser && currentUser.username && currentUser.username.toLowerCase() === lower) {
      setUsernameError("");
      setUsernameSuccess("✓ Username available");
      return;
    }
    
    const isTaken = users.some(
      (u: any) => u.id !== currentUser?.id && u.username && u.username.toLowerCase() === lower
    );
    
    if (isTaken) {
      setUsernameError("Username already taken");
    } else {
      setUsernameError("");
      setUsernameSuccess("✓ Username available");
    }
  };

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name || "");
      setBio(currentUser.bio || "");
      setCity(currentUser.city || "");
      setState(currentUser.state || "");
      setCountry(currentUser.country || "");
      setCustomBannerUrl(currentUser.custom_banner_url || currentUser.cover_url || "");
      setSelectedGalleryBannerId(currentUser.selected_gallery_banner_id || "");
      const initialSocial: Record<string, string> = {};
      SOCIAL_PLATFORMS.forEach((platform) => {
        let val = "";
        if (currentUser.social_links && typeof currentUser.social_links === "object") {
          for (const fk of platform.fieldKeys) {
            if (currentUser.social_links[fk]) {
              val = currentUser.social_links[fk];
              break;
            }
          }
        }
        if (!val) {
          for (const fk of platform.fieldKeys) {
            if ((currentUser as any)[fk]) {
              val = (currentUser as any)[fk];
              break;
            }
          }
        }
        initialSocial[platform.key] = val || "";
      });
      setSocialLinks(initialSocial);

      if (!currentUser.username) {
        setShowWarning(true);
        // Automatically generate a username from name
        const baseName = currentUser.name || "user";
        let base = baseName
          .toLowerCase()
          .replace(/[^a-z0-9_.-]/g, '-')
          .replace(/[-_.]+/g, '-')
          .replace(/^-+|-+$/g, '');
        if (base.length < 3) base = base.padEnd(3, '0');
        if (base.length > 25) base = base.substring(0, 25);
        
        let test = base;
        let counter = 2;
        const existingUsernames = new Set(users.map((u: any) => u.username?.toLowerCase()).filter(Boolean));
        
        while (existingUsernames.has(test) || RESERVED_USERNAMES.includes(test)) {
          test = `${base}-${counter}`;
          counter++;
        }
        
        setUsername(test);
        validateAndCheck(test);
      } else {
        setShowWarning(false);
        setUsername(currentUser.username);
        validateAndCheck(currentUser.username);
      }
    }
  }, [currentUser, users]);

  if (!currentUser) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsLoading(true);
    setErrorMsg("");
    try {
      await updateUserAccount({
        name: name.trim(),
        username: username.trim(),
        bio: bio.trim(),
        city: city.trim(),
        state: state.trim(),
        country: country.trim(),
        social_links: socialLinks,
        custom_banner_url: customBannerUrl,
        selected_gallery_banner_id: selectedGalleryBannerId,
        cover_url: customBannerUrl,
      });
      setIsSuccess(true);
      setShowWarning(false);
      setTimeout(() => setIsSuccess(false), 3000);
    } catch (error: any) {
      console.error(error);
      setErrorMsg(error.message || "Failed to save changes.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <div className="mb-5 border-b border-zinc-200 pb-4 dark:border-[#303238]">
        <h2 className="font-serif text-xl font-bold text-zinc-900 dark:text-[#F5F5F5]">
          {t("settings.account.title")}
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-[#A1A1AA]">
          {t("settings.account.subtitle")}
        </p>
      </div>

      {showWarning && (
        <div className="mb-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-300">
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-500" />
          <div>
            <p className="font-semibold">{t("settings.account.incompleteTitle")}</p>
            <p className="mt-0.5 text-xs">{t("settings.account.incompleteDesc")}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        {/* 1. Avatar Upload System */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-zinc-800 dark:text-[#F5F5F5]">
            {t("settings.account.photo")}
          </label>
          <AvatarUploader currentAvatarUrl={currentUser.avatar_url || ""} />
        </div>

        {/* 2. Profile Banner Section (3:1 preserved) */}
        <div className="space-y-2 border-t border-zinc-200 pt-4 dark:border-[#303238]">
          <BannerUploader
            customBannerUrl={customBannerUrl}
            selectedGalleryBannerId={selectedGalleryBannerId}
            onChange={(data) => {
              setCustomBannerUrl(data.customBannerUrl || "");
              setSelectedGalleryBannerId(data.selectedGalleryBannerId || "");
            }}
          />
        </div>

        {/* Name Field */}
        <div className="space-y-1.5 border-t border-zinc-200 pt-4 dark:border-[#303238]">
          <label className="block text-sm font-semibold text-zinc-800 dark:text-[#F5F5F5]">
            {t("settings.account.displayName")} *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
            placeholder={t("settings.account.displayNamePlaceholder")}
            required
          />
        </div>

        {/* Username Field */}
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-zinc-800 dark:text-[#F5F5F5]">
            {t("settings.account.username")} *
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-zinc-400">@</span>
            <input
              type="text"
              value={username}
              onChange={(e) => {
                const val = e.target.value;
                setUsername(val);
                validateAndCheck(val);
              }}
              className={`w-full rounded-xl border bg-white py-2.5 pl-8 pr-3 font-mono text-sm text-zinc-900 focus:outline-none focus:ring-1 dark:bg-[#23252A] dark:text-[#F5F5F5] ${
                usernameError
                  ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                  : usernameSuccess
                  ? "border-emerald-500 focus:border-emerald-500 focus:ring-emerald-500"
                  : "border-zinc-300 focus:border-[#F97316] focus:ring-[#F97316] dark:border-[#303238]"
              }`}
              placeholder="username"
              required
            />
          </div>

          <div className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
            {t("settings.account.publicProfile")}:{" "}
            <span className="select-all break-all font-mono font-semibold text-[#F97316]">
              https://www.yuvakshar.tech/u/{username.trim() ? username.toLowerCase() : "username"}
            </span>
          </div>

          {usernameError && (
            <p className="flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-red-500" />
              {usernameError}
            </p>
          )}
          {usernameSuccess && (
            <p className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {usernameSuccess}
            </p>
          )}
        </div>

        {/* Bio Field */}
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-zinc-800 dark:text-[#F5F5F5]">
            {t("settings.account.bio")}
          </label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="h-24 w-full rounded-xl border border-zinc-300 bg-white p-3 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
            placeholder={t("settings.account.bioPlaceholder")}
          />
        </div>

        {/* Location Section */}
        <div className="space-y-3 border-t border-zinc-200 pt-4 dark:border-[#303238]">
          <label className="flex items-center gap-2 text-sm font-semibold text-zinc-800 dark:text-[#F5F5F5]">
            <MapPin className="h-4 w-4 text-[#F97316]" aria-hidden="true" />
            <span>{t("settings.account.location")}</span>
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-600 dark:text-[#A1A1AA]">
                {t("settings.account.country")}
              </label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
                placeholder={t("settings.account.countryPlaceholder")}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-600 dark:text-[#A1A1AA]">
                {t("settings.account.state")}
              </label>
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
                placeholder={t("settings.account.statePlaceholder")}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-600 dark:text-[#A1A1AA]">
                {t("settings.account.city")}
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
                placeholder={t("settings.account.cityPlaceholder")}
              />
            </div>
          </div>
        </div>

        {/* Social Links */}
        <div className="space-y-3 border-t border-zinc-200 pt-4 dark:border-[#303238]">
          <label className="block text-sm font-semibold text-zinc-800 dark:text-[#F5F5F5]">
            {t("settings.account.socialLinks")}
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SOCIAL_PLATFORMS.map((platform) => (
              <div key={platform.key} className="space-y-1">
                <label className="text-xs font-medium text-zinc-600 dark:text-[#A1A1AA]">
                  {platform.label}
                </label>
                <input
                  type="url"
                  value={socialLinks[platform.key] || ""}
                  onChange={(e) => setSocialLinks({ ...socialLinks, [platform.key]: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
                  placeholder={platform.placeholder}
                />
              </div>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <p>{errorMsg}</p>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-[#303238]">
          {isSuccess ? (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>{t("settings.saved")}</span>
            </div>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={isLoading || !name.trim() || !username.trim() || !!usernameError}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F97316] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? (
              <RotateCw className="h-4 w-4 animate-spin" />
            ) : (
              t("settings.saveChanges")
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
