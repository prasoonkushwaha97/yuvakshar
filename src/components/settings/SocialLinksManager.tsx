"use client";

import React, { useMemo, useState } from "react";
import {
  ExternalLink,
  Globe,
  Link2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { SOCIAL_PLATFORMS } from "@/config/socialPlatforms";

interface SocialLinksManagerProps {
  value: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
  isEn: boolean;
}

function validateSafeSocialUrl(raw: string): { valid: boolean; normalized: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, normalized: "" };
  // Explicitly reject unsafe schemes
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, normalized: "" };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, normalized: "" };
    }
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return { valid: false, normalized: "" };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, normalized: "" };
  }
}

export default function SocialLinksManager({
  value,
  onChange,
  isEn,
}: SocialLinksManagerProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [draftUrl, setDraftUrl] = useState<string>("");
  const [draftError, setDraftError] = useState<string>("");

  const connectedPlatforms = useMemo(
    () =>
      SOCIAL_PLATFORMS.filter((p) => {
        const u = value[p.key];
        return typeof u === "string" && u.trim().length > 0;
      }),
    [value]
  );

  const availableToAdd = useMemo(
    () =>
      SOCIAL_PLATFORMS.filter((p) => {
        const u = value[p.key];
        return !u || u.trim().length === 0;
      }),
    [value]
  );

  const getPlatformLabel = (key: string, fallback: string) => {
    if (key === "website") return isEn ? "Website" : "वेबसाइट";
    return fallback;
  };

  const openAdd = () => {
    const firstAvailable = availableToAdd[0]?.key || "";
    setEditingKey(null);
    setSelectedKey(firstAvailable);
    setDraftUrl("");
    setDraftError("");
    setEditorOpen(true);
  };

  const openEdit = (key: string) => {
    setEditingKey(key);
    setSelectedKey(key);
    setDraftUrl(value[key] || "");
    setDraftError("");
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditingKey(null);
    setDraftUrl("");
    setDraftError("");
  };

  const handleSaveLink = () => {
    const targetKey = editingKey || selectedKey;
    if (!targetKey) return;

    const check = validateSafeSocialUrl(draftUrl);
    if (!check.valid) {
      setDraftError(
        isEn
          ? "Please enter a valid http:// or https:// URL."
          : "कृपया मान्य http:// या https:// URL दर्ज करें।"
      );
      return;
    }

    onChange({
      ...value,
      [targetKey]: check.normalized,
    });
    closeEditor();
  };

  const handleRemove = (key: string) => {
    onChange({
      ...value,
      [key]: "",
    });
    if (editingKey === key) closeEditor();
  };

  const activePlatformMeta = SOCIAL_PLATFORMS.find((p) => p.key === (editingKey || selectedKey));
  const previewCheck = validateSafeSocialUrl(draftUrl);

  return (
    <div className="space-y-3">
      {connectedPlatforms.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-center text-xs text-zinc-500 dark:border-[#303238] dark:text-[#A1A1AA]">
          {isEn
            ? "No social links added yet."
            : "अभी कोई सोशल लिंक नहीं जोड़ा गया है।"}
        </p>
      ) : (
        <ul className="divide-y divide-zinc-200/80 rounded-xl border border-zinc-200 dark:divide-[#303238] dark:border-[#303238]">
          {connectedPlatforms.map((platform) => {
            const rawUrl = value[platform.key];
            const safe = validateSafeSocialUrl(rawUrl);
            const displayLabel = getPlatformLabel(platform.key, platform.label);
            return (
              <li
                key={platform.key}
                className="flex items-center justify-between gap-3 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-[#23252A] dark:text-[#A1A1AA]">
                    {platform.key === "website" ? (
                      <Globe className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Link2 className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                      {displayLabel}
                    </p>
                    <p className="truncate font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                      {safe.valid ? safe.normalized : rawUrl}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {safe.valid && (
                    <a
                      href={safe.normalized}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={isEn ? `Open ${displayLabel}` : `${displayLabel} खोलें`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-[#C2410C] dark:text-[#A1A1AA] dark:hover:bg-[#23252A] dark:hover:text-[#FB923C]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(platform.key)}
                    aria-label={isEn ? `Edit ${displayLabel}` : `${displayLabel} संपादित करें`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-[#A1A1AA] dark:hover:bg-[#23252A] dark:hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(platform.key)}
                    aria-label={isEn ? `Remove ${displayLabel}` : `${displayLabel} हटाएँ`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:text-[#A1A1AA] dark:hover:bg-red-950/30 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editorOpen ? (
        <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-[#303238] dark:bg-[#151619]">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-zinc-900 dark:text-[#F5F5F5]">
              {editingKey
                ? isEn
                  ? `Edit ${getPlatformLabel(editingKey, activePlatformMeta?.label || editingKey)}`
                  : `${getPlatformLabel(editingKey, activePlatformMeta?.label || editingKey)} संपादित करें`
                : isEn
                  ? "Add Social Link"
                  : "नया सोशल लिंक जोड़ें"}
            </h4>
            <button
              type="button"
              onClick={closeEditor}
              aria-label={isEn ? "Close" : "बंद करें"}
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-[#23252A] dark:hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {!editingKey && (
            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-600 dark:text-[#A1A1AA]">
                {isEn ? "Platform" : "प्लेटफ़ॉर्म"}
              </label>
              <select
                value={selectedKey}
                onChange={(e) => {
                  setSelectedKey(e.target.value);
                  setDraftError("");
                }}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
              >
                {availableToAdd.map((p) => (
                  <option key={p.key} value={p.key}>
                    {getPlatformLabel(p.key, p.label)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-medium text-zinc-600 dark:text-[#A1A1AA]">
              {isEn ? "Profile URL" : "प्रोफाइल URL"}
            </label>
            <input
              type="url"
              value={draftUrl}
              onChange={(e) => {
                setDraftUrl(e.target.value);
                if (draftError) setDraftError("");
              }}
              placeholder={activePlatformMeta?.placeholder || "https://"}
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs sm:text-sm text-zinc-900 focus:border-[#F97316] focus:outline-none focus:ring-1 focus:ring-[#F97316] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
            />
            {draftError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{draftError}</p>
            )}
            {!draftError && previewCheck.valid && (
              <p className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                <span className="truncate">{previewCheck.normalized}</span>
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeEditor}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-[#303238] dark:text-zinc-200 dark:hover:bg-[#23252A]"
            >
              {isEn ? "Cancel" : "रद्द करें"}
            </button>
            <button
              type="button"
              onClick={handleSaveLink}
              className="rounded-lg bg-[#F97316] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#EA580C]"
            >
              {isEn ? "Apply" : "जोड़ें"}
            </button>
          </div>
        </div>
      ) : availableToAdd.length > 0 ? (
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:border-[#F97316] hover:text-[#C2410C] dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5] dark:hover:border-[#F97316] dark:hover:text-[#FB923C]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isEn ? "Add Link" : "लिंक जोड़ें"}</span>
        </button>
      ) : null}
    </div>
  );
}
