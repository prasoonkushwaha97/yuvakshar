"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useCms } from "@/store/CmsContext";
import {
  checkUsernameAvailability,
  updateUserAccount,
} from "@/lib/actions/settingsActions";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  ImageIcon,
  Link2,
  Loader2,
  MapPin,
  RotateCw,
  User as UserIcon,
} from "lucide-react";
import AvatarUploader from "@/components/yuvakshar/AvatarUploader";
import BannerUploader from "@/components/yuvakshar/BannerUploader";
import SettingsSection from "@/components/settings/SettingsSection";
import SocialLinksManager from "@/components/settings/SocialLinksManager";
import { RESERVED_USERNAMES } from "@/utils/username";
import { SOCIAL_PLATFORMS } from "@/config/socialPlatforms";
import { useLanguage } from "@/store/LanguageContext";

const BIO_MAX_LENGTH = 1000;
const DEFAULT_BANNER_PREVIEW = "/images/default-profile-banner.webp";

type UsernameCheckState = "idle" | "checking" | "available" | "current" | "required" | "invalid" | "reserved" | "taken" | "error";

interface AccountSnapshot {
  name: string;
  username: string;
  bio: string;
  city: string;
  state: string;
  country: string;
  socialLinks: Record<string, string>;
  customBannerUrl: string;
  selectedGalleryBannerId: string;
}

function serializeSnapshot(s: AccountSnapshot): string {
  const sortedSocial: Record<string, string> = {};
  for (const p of SOCIAL_PLATFORMS) {
    sortedSocial[p.key] = (s.socialLinks[p.key] || "").trim();
  }
  return JSON.stringify({
    name: s.name.trim(),
    username: s.username.trim().toLowerCase(),
    bio: s.bio.trim(),
    city: s.city.trim(),
    state: s.state.trim(),
    country: s.country.trim(),
    socialLinks: sortedSocial,
    customBannerUrl: s.customBannerUrl.trim(),
    selectedGalleryBannerId: s.selectedGalleryBannerId.trim(),
  });
}

export default function AccountSettingsPage() {
  const { currentUser, users } = useCms();
  const { t, locale } = useLanguage();
  const isEn = locale === "en";

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState("");
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});
  const [customBannerUrl, setCustomBannerUrl] = useState("");
  const [selectedGalleryBannerId, setSelectedGalleryBannerId] = useState("");

  const [baselineJson, setBaselineJson] = useState<string>("");
  const [initializedForUserId, setInitializedForUserId] = useState<string | null>(null);

  // Progressive disclosure sections
  const [openMedia, setOpenMedia] = useState(false);
  const [openPersonal, setOpenPersonal] = useState(true);
  const [openLocation, setOpenLocation] = useState(false);
  const [openSocial, setOpenSocial] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [showWarning, setShowWarning] = useState(false);

  // Server-backed debounced username check with sequence guard to prevent stale responses
  const [usernameStatus, setUsernameStatus] = useState<UsernameCheckState>("idle");
  const checkSeqRef = useRef(0);

  useEffect(() => {
    if (!currentUser || initializedForUserId === currentUser.id) return;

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
          if ((currentUser as unknown as Record<string, string>)[fk]) {
            val = (currentUser as unknown as Record<string, string>)[fk];
            break;
          }
        }
      }
      initialSocial[platform.key] = val || "";
    });

    let initialUsername = currentUser.username || "";
    if (!initialUsername) {
      setShowWarning(true);
      const baseName = currentUser.name || "user";
      let base = baseName
        .toLowerCase()
        .replace(/[^a-z0-9_.-]/g, "-")
        .replace(/[-_.]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (base.length < 3) base = base.padEnd(3, "0");
      if (base.length > 25) base = base.substring(0, 25);

      let test = base;
      let counter = 2;
      const existingUsernames = new Set(
        users.map((u: { username?: string | null }) => u.username?.toLowerCase()).filter(Boolean)
      );
      while (existingUsernames.has(test) || RESERVED_USERNAMES.includes(test)) {
        test = `${base}-${counter}`;
        counter++;
      }
      initialUsername = test;
    } else {
      setShowWarning(false);
    }

    const snap: AccountSnapshot = {
      name: currentUser.name || "",
      username: initialUsername,
      bio: currentUser.bio || "",
      city: currentUser.city || "",
      state: currentUser.state || "",
      country: currentUser.country || "",
      socialLinks: initialSocial,
      customBannerUrl: currentUser.custom_banner_url || currentUser.cover_url || "",
      selectedGalleryBannerId: currentUser.selected_gallery_banner_id || "",
    };

    setName(snap.name);
    setUsername(snap.username);
    setBio(snap.bio);
    setCity(snap.city);
    setState(snap.state);
    setCountry(snap.country);
    setSocialLinks(snap.socialLinks);
    setCustomBannerUrl(snap.customBannerUrl);
    setSelectedGalleryBannerId(snap.selectedGalleryBannerId);
    setBaselineJson(serializeSnapshot(snap));
    setInitializedForUserId(currentUser.id);
    setUsernameStatus(currentUser.username ? "current" : "idle");
  }, [currentUser, users, initializedForUserId]);

  // Debounced server-side username availability check
  useEffect(() => {
    if (!initializedForUserId) return;
    const trimmed = username.trim().toLowerCase();
    if (!trimmed) {
      setUsernameStatus("required");
      return;
    }
    if (currentUser?.username && currentUser.username.toLowerCase() === trimmed) {
      setUsernameStatus("current");
      return;
    }

    const seq = ++checkSeqRef.current;
    setUsernameStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await checkUsernameAvailability(trimmed);
        if (checkSeqRef.current !== seq) return;
        setUsernameStatus(res.reason);
      } catch {
        if (checkSeqRef.current !== seq) return;
        setUsernameStatus("error");
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [username, currentUser?.username, initializedForUserId]);

  const currentSnapshotJson = useMemo(
    () =>
      serializeSnapshot({
        name,
        username,
        bio,
        city,
        state,
        country,
        socialLinks,
        customBannerUrl,
        selectedGalleryBannerId,
      }),
    [name, username, bio, city, state, country, socialLinks, customBannerUrl, selectedGalleryBannerId]
  );

  const isDirty = Boolean(baselineJson) && currentSnapshotJson !== baselineJson;

  // Warn before accidental navigation/close with unsaved edits
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  if (!currentUser) return null;

  const hasUsernameError =
    usernameStatus === "required" ||
    usernameStatus === "invalid" ||
    usernameStatus === "reserved" ||
    usernameStatus === "taken";

  const usernameMessage = (() => {
    switch (usernameStatus) {
      case "checking":
        return isEn ? "Checking availability..." : "उपलब्धता जाँची जा रही है...";
      case "available":
        return isEn ? "Username is available" : "यह यूज़रनेम उपलब्ध है";
      case "current":
        return isEn ? "Your current username" : "आपका वर्तमान यूज़रनेम";
      case "required":
        return isEn ? "Username is required." : "यूज़रनेम आवश्यक है।";
      case "invalid":
        return isEn
          ? "Use 3–30 letters, numbers, dots, underscores, or hyphens."
          : "3–30 अक्षर, अंक, डॉट, अंडरस्कोर या हाइफ़न का उपयोग करें।";
      case "reserved":
        return isEn ? "This username is reserved." : "यह यूज़रनेम आरक्षित है।";
      case "taken":
        return isEn ? "This username is already taken." : "यह यूज़रनेम पहले से उपयोग में है।";
      case "error":
        return isEn ? "Could not verify username right now." : "अभी यूज़रनेम की जाँच नहीं हो सकी।";
      default:
        return "";
    }
  })();

  const connectedSocialCount = SOCIAL_PLATFORMS.filter(
    (p) => typeof socialLinks[p.key] === "string" && socialLinks[p.key].trim().length > 0
  ).length;

  const locationSummary = [city, state, country].map((x) => x.trim()).filter(Boolean).join(", ");
  const profileHandle = (username.trim() || currentUser.username || "username").toLowerCase();
  const previewBannerSrc = customBannerUrl || DEFAULT_BANNER_PREVIEW;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setOpenPersonal(true);
      return;
    }
    if (hasUsernameError || usernameStatus === "checking") {
      setOpenPersonal(true);
      return;
    }

    setIsLoading(true);
    setErrorMsg("");
    setIsSuccess(false);
    try {
      await updateUserAccount({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        bio: bio.trim(),
        city: city.trim(),
        state: state.trim(),
        country: country.trim(),
        social_links: socialLinks,
        custom_banner_url: customBannerUrl,
        selected_gallery_banner_id: selectedGalleryBannerId,
        cover_url: customBannerUrl,
      });
      setBaselineJson(currentSnapshotJson);
      setIsSuccess(true);
      setShowWarning(false);
      setTimeout(() => setIsSuccess(false), 3500);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "";
      setErrorMsg(msg || t("settings.saveError"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl pb-16 md:pb-0">
      <div className="mb-5 border-b border-zinc-200 pb-4 dark:border-[#303238]">
        <h2 className="font-serif text-xl font-bold text-zinc-900 dark:text-[#F5F5F5]">
          {t("settings.account.title")}
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-[#A1A1AA]">
          {t("settings.account.subtitle")}
        </p>
      </div>

      {/* Integrated Compact Profile Preview */}
      <div className="mb-5 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-[#303238] dark:bg-[#151619]">
        <div className="relative aspect-[3/1] w-full overflow-hidden bg-zinc-100 dark:bg-[#23252A]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewBannerSrc}
            alt={isEn ? "Profile banner preview" : "प्रोफाइल बैनर पूर्वावलोकन"}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="-mt-8 h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-white bg-zinc-100 shadow-sm dark:border-[#151619] dark:bg-[#23252A]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentUser.avatar_url || "/images/default-avatar.png"}
                alt={name || currentUser.name || "Avatar"}
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/images/default-avatar.png";
                }}
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                {name || currentUser.name || (isEn ? "Your Name" : "आपका नाम")}
              </p>
              <p className="truncate font-mono text-xs text-zinc-500 dark:text-[#A1A1AA]">
                @{profileHandle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpenMedia((prev) => !prev)}
              className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-[#F97316] hover:text-[#C2410C] dark:border-[#303238] dark:text-zinc-200 dark:hover:border-[#F97316] dark:hover:text-[#FB923C]"
            >
              {isEn ? "Edit Media" : "फ़ोटो / बैनर"}
            </button>
            {currentUser.username && (
              <Link
                href={`/u/${currentUser.username}`}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:border-[#F97316] hover:text-[#C2410C] dark:border-[#303238] dark:text-zinc-200 dark:hover:border-[#F97316] dark:hover:text-[#FB923C]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "View Profile" : "प्रोफाइल देखें"}</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {showWarning && (
        <div className="mb-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-300">
          <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-500" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t("settings.account.incompleteTitle")}</p>
            <p className="mt-0.5 text-xs">{t("settings.account.incompleteDesc")}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-3">
        {/* Section 1: Profile Media (Collapsed by default; toggleable from header or preview) */}
        <SettingsSection
          id="settings-media"
          title={isEn ? "Profile Photo & Banner" : "प्रोफाइल फ़ोटो एवं बैनर"}
          summary={isEn ? "Upload, crop, or select from banner gallery" : "अपलोड, क्रॉप या बैनर गैलरी से चुनें"}
          icon={<ImageIcon className="h-4 w-4" />}
          open={openMedia}
          onToggle={() => setOpenMedia((p) => !p)}
        >
          <div className="space-y-5">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-zinc-800 dark:text-[#F5F5F5]">
                {t("settings.account.photo")}
              </label>
              <AvatarUploader currentAvatarUrl={currentUser.avatar_url || ""} />
            </div>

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
          </div>
        </SettingsSection>

        {/* Section 2: Personal Information */}
        <SettingsSection
          id="settings-personal"
          title={isEn ? "Personal Information" : "व्यक्तिगत जानकारी"}
          summary={name ? `${name} · @${profileHandle}` : undefined}
          icon={<UserIcon className="h-4 w-4" />}
          open={openPersonal}
          onToggle={() => setOpenPersonal((p) => !p)}
          hasError={hasUsernameError || !name.trim()}
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="account-display-name"
                className="block text-sm font-semibold text-zinc-800 dark:text-[#F5F5F5]"
              >
                {t("settings.account.displayName")} *
              </label>
              <input
                id="account-display-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
                placeholder={t("settings.account.displayNamePlaceholder")}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="account-username"
                className="block text-sm font-semibold text-zinc-800 dark:text-[#F5F5F5]"
              >
                {t("settings.account.username")} *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-zinc-400">
                  @
                </span>
                <input
                  id="account-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`w-full rounded-xl border bg-white py-2.5 pl-8 pr-9 font-mono text-sm text-zinc-900 focus:outline-none focus:ring-1 dark:bg-[#23252A] dark:text-[#F5F5F5] ${
                    hasUsernameError
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                      : usernameStatus === "available" || usernameStatus === "current"
                        ? "border-emerald-500 focus:border-emerald-500 focus:ring-emerald-500"
                        : "border-zinc-300 focus:border-[#F97316] focus:ring-[#F97316] dark:border-[#303238]"
                  }`}
                  placeholder="username"
                  autoComplete="username"
                  required
                />
                {usernameStatus === "checking" && (
                  <Loader2
                    className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-zinc-400"
                    aria-hidden="true"
                  />
                )}
              </div>

              <div className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                {t("settings.account.publicProfile")}:{" "}
                <span className="select-all break-all font-mono font-semibold text-[#C2410C] dark:text-[#FB923C]">
                  https://www.yuvakshar.tech/u/{profileHandle}
                </span>
              </div>

              {usernameMessage && (
                <p
                  role="status"
                  className={`text-xs font-medium ${
                    hasUsernameError || usernameStatus === "error"
                      ? "text-red-600 dark:text-red-400"
                      : usernameStatus === "available" || usernameStatus === "current"
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-zinc-500 dark:text-[#A1A1AA]"
                  }`}
                >
                  {usernameMessage}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="account-bio"
                  className="block text-sm font-semibold text-zinc-800 dark:text-[#F5F5F5]"
                >
                  {t("settings.account.bio")}
                </label>
                <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-[#A1A1AA]">
                  {bio.length}/{BIO_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id="account-bio"
                value={bio}
                maxLength={BIO_MAX_LENGTH}
                onChange={(e) => setBio(e.target.value)}
                className="h-24 w-full rounded-xl border border-zinc-300 bg-white p-3 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
                placeholder={t("settings.account.bioPlaceholder")}
              />
            </div>
          </div>
        </SettingsSection>

        {/* Section 3: Location (Optional, collapsible) */}
        <SettingsSection
          id="settings-location"
          title={t("settings.account.location")}
          summary={locationSummary || (isEn ? "Optional — not set" : "वैकल्पिक — सेट नहीं")}
          icon={<MapPin className="h-4 w-4" />}
          open={openLocation}
          onToggle={() => setOpenLocation((p) => !p)}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label
                htmlFor="account-country"
                className="text-xs font-medium text-zinc-600 dark:text-[#A1A1AA]"
              >
                {t("settings.account.country")}
              </label>
              <input
                id="account-country"
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
                placeholder={t("settings.account.countryPlaceholder")}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="account-state"
                className="text-xs font-medium text-zinc-600 dark:text-[#A1A1AA]"
              >
                {t("settings.account.state")}
              </label>
              <input
                id="account-state"
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
                placeholder={t("settings.account.statePlaceholder")}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="account-city"
                className="text-xs font-medium text-zinc-600 dark:text-[#A1A1AA]"
              >
                {t("settings.account.city")}
              </label>
              <input
                id="account-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
                placeholder={t("settings.account.cityPlaceholder")}
              />
            </div>
          </div>
        </SettingsSection>

        {/* Section 4: Social Links Manager (Collapsible) */}
        <SettingsSection
          id="settings-social"
          title={t("settings.account.socialLinks")}
          summary={
            connectedSocialCount > 0
              ? isEn
                ? `${connectedSocialCount} connected`
                : `${connectedSocialCount} लिंक जुड़े हैं`
              : isEn
                ? "Add website or social profiles"
                : "वेबसाइट या सोशल प्रोफाइल जोड़ें"
          }
          icon={<Link2 className="h-4 w-4" />}
          open={openSocial}
          onToggle={() => setOpenSocial((p) => !p)}
        >
          <SocialLinksManager value={socialLinks} onChange={setSocialLinks} isEn={isEn} />
        </SettingsSection>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{errorMsg}</p>
          </div>
        )}

        {/* Save Bar — Desktop inline, Mobile sticky above BottomNav ONLY when dirty */}
        <div
          className={`${
            isDirty
              ? "fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] z-40 rounded-xl border border-zinc-200 bg-white/95 p-3 shadow-lg dark:border-[#303238] dark:bg-[#1C1E22]/95 md:static md:rounded-none md:border-x-0 md:border-b-0 md:border-t md:bg-transparent md:px-0 md:pb-0 md:pt-4 md:shadow-none"
              : "flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-[#303238]"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 text-xs">
              {isSuccess ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("settings.saved")}
                </span>
              ) : isDirty ? (
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  {isEn ? "Unsaved changes" : "असहेजे बदलाव"}
                </span>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={
                !isDirty ||
                isLoading ||
                !name.trim() ||
                hasUsernameError ||
                usernameStatus === "checking"
              }
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F97316] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? (
                <RotateCw className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                t("settings.saveChanges")
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
