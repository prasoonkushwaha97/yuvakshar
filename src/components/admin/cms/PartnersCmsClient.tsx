"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Archive,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Pencil,
  Plus,
  RotateCcw,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminBadge,
  AdminButton,
  AdminEmptyState,
  AdminInput,
  AdminModal,
  AdminPageHeader,
  AdminSelect,
  AdminTextarea,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";
import { WEBSITE_WORKSPACE_TABS } from "@/config/adminNav";
import {
  getAdminPartners,
  listUploadedPartnerLogos,
  savePartner,
  setPartnerStatus,
  uploadPartnerLogo,
} from "@/lib/actions/partnerActions";
import {
  COLLABORATION_TYPE_OPTIONS,
  getCollaborationLabel,
  slugifyPartnerName,
  type PartnerRecord,
  type PartnerStatus,
} from "@/lib/partners/types";

const STATUS_BADGE_MAP: Record<PartnerStatus, { status: string; hi: string; en: string }> = {
  published: { status: "Published", hi: "प्रकाशित", en: "Published" },
  draft: { status: "Draft", hi: "ड्राफ्ट", en: "Draft" },
  archived: { status: "Archived", hi: "संग्रहित", en: "Archived" },
};

export default function PartnersCmsClient({
  initialPartners,
  initialHasExtendedSchema,
  initialLogos,
}: {
  initialPartners: PartnerRecord[];
  initialHasExtendedSchema: boolean;
  initialLogos: Array<{ name: string; url: string }>;
}) {
  const { locale, t } = useAdmin();
  const isEn = locale === "en";

  const [partners, setPartners] = useState<PartnerRecord[]>(initialPartners);
  const [hasExtendedSchema, setHasExtendedSchema] = useState<boolean>(initialHasExtendedSchema);
  const [logos, setLogos] = useState<Array<{ name: string; url: string }>>(initialLogos);
  const [statusFilter, setStatusFilter] = useState<"all" | PartnerStatus>("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PartnerRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadingLight, setUploadingLight] = useState(false);
  const [uploadingDark, setUploadingDark] = useState(false);
  const [showLogoPicker, setShowLogoPicker] = useState<null | "light" | "dark">(null);

  // Form fields
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [tagline, setTagline] = useState("");
  const [descriptionHi, setDescriptionHi] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoDarkUrl, setLogoDarkUrl] = useState("");
  const [logoAlt, setLogoAlt] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [collaborationTypes, setCollaborationTypes] = useState<string[]>([]);
  const [displayOrder, setDisplayOrder] = useState(1);
  const [status, setStatus] = useState<PartnerStatus>("draft");

  const refresh = async () => {
    const [res, logoRes] = await Promise.all([getAdminPartners(), listUploadedPartnerLogos()]);
    setPartners(res.partners);
    setHasExtendedSchema(res.hasExtendedSchema);
    setLogos(logoRes);
  };

  const openCreate = () => {
    setEditing(null);
    setName("");
    setSlug("");
    setTagline("");
    setDescriptionHi("");
    setDescriptionEn("");
    setLogoUrl("");
    setLogoDarkUrl("");
    setLogoAlt("");
    setWebsiteUrl("");
    setCollaborationTypes(["media_collaboration"]);
    setDisplayOrder(partners.length + 1);
    setStatus("draft");
    setShowLogoPicker(null);
    setModalOpen(true);
  };

  const openEdit = (p: PartnerRecord) => {
    setEditing(p);
    setName(p.name);
    setSlug(p.slug);
    setTagline(p.tagline || "");
    setDescriptionHi(p.descriptionHi || "");
    setDescriptionEn(p.descriptionEn || "");
    setLogoUrl(p.logoUrl || "");
    setLogoDarkUrl(p.logoDarkUrl || "");
    setLogoAlt(p.logoAlt || "");
    setWebsiteUrl(p.websiteUrl || "");
    setCollaborationTypes(p.collaborationTypes || []);
    setDisplayOrder(p.displayOrder);
    setStatus(p.status);
    setShowLogoPicker(null);
    setModalOpen(true);
  };

  const toggleCollab = (id: string) => {
    setCollaborationTypes((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleUploadLogo = async (
    target: "light" | "dark",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (target === "light") setUploadingLight(true);
    else setUploadingDark(true);

    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("slug", slug.trim() || slugifyPartnerName(name || "partner"));
      const res = await uploadPartnerLogo(fd);
      if (!res.ok || !res.publicUrl) {
        toast.error(res.error || (isEn ? "Logo upload failed." : "लोगो अपलोड विफल रहा।"));
        return;
      }
      if (target === "light") setLogoUrl(res.publicUrl);
      else setLogoDarkUrl(res.publicUrl);
      setLogos((prev) => [{ name: file.name, url: res.publicUrl! }, ...prev]);
      toast.success(isEn ? "Logo uploaded." : "लोगो अपलोड हो गया।");
    } finally {
      if (target === "light") setUploadingLight(false);
      else setUploadingDark(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const res = await savePartner({
        id: editing?.id,
        name: name.trim(),
        slug: slug.trim() || slugifyPartnerName(name),
        tagline: tagline.trim() || null,
        descriptionHi: descriptionHi.trim() || null,
        descriptionEn: descriptionEn.trim() || null,
        logoUrl: logoUrl.trim() || null,
        logoDarkUrl: logoDarkUrl.trim() || null,
        logoAlt: logoAlt.trim() || `${name.trim()} लोगो`,
        websiteUrl: websiteUrl.trim() || null,
        collaborationTypes,
        displayOrder,
        status,
      });
      if (!res.ok) {
        toast.error(res.error || (isEn ? "Failed to save partner." : "सहयोगी सहेजा नहीं जा सका।"));
        return;
      }
      if (res.migrationPending) {
        toast.warning(
          isEn
            ? "Basic fields saved. Apply Migration 071 to persist full editorial metadata."
            : "मूल विवरण सहेजा गया। संपूर्ण मेटाडेटा के लिए Migration 071 आवश्यक है।"
        );
      } else {
        toast.success(isEn ? "Partner saved." : "सहयोगी सहेजा गया।");
      }
      setModalOpen(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleLifecycle = async (id: string, nextStatus: PartnerStatus) => {
    setBusy(true);
    try {
      const res = await setPartnerStatus(id, nextStatus);
      if (!res.ok) {
        toast.error(res.error || (isEn ? "Update failed." : "अपडेट विफल रहा।"));
        return;
      }
      toast.success(t("common.saved"));
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const filtered =
    statusFilter === "all" ? partners : partners.filter((p) => p.status === statusFilter);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={isEn ? "Institutional Partners" : "सहयोगी संस्थान"}
        subtitle={
          isEn
            ? "Manage official partner profiles, sanitized logos, collaboration areas, and publication status."
            : "आधिकारिक सहयोगी संस्थान, लोगो, सहयोग क्षेत्र और प्रकाशन स्थिति का प्रबंधन।"
        }
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/partners"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 py-1.5 text-xs font-medium text-[var(--admin-text)] hover:bg-[var(--admin-surface-subtle)]"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? "View Public Page" : "सार्वजनिक पृष्ठ देखें"}</span>
            </Link>
            <AdminButton variant="primary" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Add Partner" : "नया सहयोगी जोड़ें"}</span>
            </AdminButton>
          </div>
        }
      />

      <AdminWorkspaceNav tabs={WEBSITE_WORKSPACE_TABS} />

      {!hasExtendedSchema && (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50/80 dark:border-amber-800/70 dark:bg-amber-950/30 px-4 py-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
          {isEn
            ? "Migration 071 is not yet applied on this database. Staging is verified; owner approval is required before applying Migration 071 to production to persist tagline, localized descriptions, collaboration types, and draft/archive status."
            : "इस डेटाबेस में Migration 071 अभी लागू नहीं है। टैगलाइन, हिंदी/अंग्रेज़ी विवरण, सहयोग क्षेत्र और ड्राफ्ट/संग्रहित स्थिति को स्थायी रूप से सहेजने के लिए प्रोडक्शन स्वीकृति आवश्यक है।"}
        </div>
      )}

      {/* Status filter pills */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {(
          [
            { id: "all", hi: "सभी", en: "All" },
            { id: "published", hi: "प्रकाशित", en: "Published" },
            { id: "draft", hi: "ड्राफ्ट", en: "Draft" },
            { id: "archived", hi: "संग्रहित", en: "Archived" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setStatusFilter(item.id)}
            className={`rounded-full px-3 py-1 font-medium transition-colors cursor-pointer ${
              statusFilter === item.id
                ? "bg-[#F97316] text-white"
                : "border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
            }`}
          >
            {isEn ? item.en : item.hi}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <AdminEmptyState
          icon={ImageIcon}
          title={isEn ? "No partners in this view" : "इस श्रेणी में कोई सहयोगी नहीं"}
          action={
            <AdminButton variant="primary" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {isEn ? "Add Partner" : "नया सहयोगी जोड़ें"}
            </AdminButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const badge = STATUS_BADGE_MAP[p.status];
            return (
              <div
                key={p.id}
                className="flex flex-col rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-[var(--admin-border)] bg-[#FAF8F4] dark:bg-[#141518] p-2">
                    {p.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.logoUrl}
                        alt={p.logoAlt || p.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-[var(--admin-text-muted)]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate font-serif text-base font-semibold text-[var(--admin-text)]">
                        {p.name}
                      </h3>
                      <AdminBadge status={badge.status} label={isEn ? badge.en : badge.hi} dot />
                    </div>
                    {p.tagline && (
                      <p className="mt-0.5 truncate text-xs text-[#C2410C] dark:text-[#FB923C]">
                        {p.tagline}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-[var(--admin-text-muted)]">
                      {isEn ? `Order: ${p.displayOrder}` : `क्रम: ${p.displayOrder}`} · {p.slug}
                    </p>
                  </div>
                </div>

                {p.collaborationTypes.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {p.collaborationTypes.map((cid) => (
                      <span
                        key={cid}
                        className="rounded-md bg-[var(--admin-surface-subtle)] px-2 py-0.5 text-[11px] text-[var(--admin-text-muted)]"
                      >
                        {getCollaborationLabel(cid, locale)}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-auto pt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--admin-border)]">
                  <div className="flex items-center gap-1.5">
                    <AdminButton size="sm" variant="secondary" onClick={() => openEdit(p)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      {isEn ? "Edit" : "संपादित"}
                    </AdminButton>
                    {p.status !== "published" ? (
                      <AdminButton
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => handleLifecycle(p.id, "published")}
                      >
                        {isEn ? "Publish" : "प्रकाशित करें"}
                      </AdminButton>
                    ) : (
                      <AdminButton
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => handleLifecycle(p.id, "draft")}
                      >
                        {isEn ? "Unpublish" : "ड्राफ्ट में भेजें"}
                      </AdminButton>
                    )}
                    {p.status !== "archived" ? (
                      <AdminButton
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => handleLifecycle(p.id, "archived")}
                        aria-label={isEn ? "Archive partner" : "सहयोगी संग्रहित करें"}
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      </AdminButton>
                    ) : (
                      <AdminButton
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => handleLifecycle(p.id, "draft")}
                        aria-label={isEn ? "Restore partner" : "पुनर्स्थापित करें"}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      </AdminButton>
                    )}
                  </div>
                  {p.websiteUrl && (
                    <a
                      href={p.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-[var(--admin-text-muted)] hover:text-[#C2410C]"
                      aria-label={isEn ? "Open official website" : "आधिकारिक वेबसाइट खोलें"}
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Partner Modal */}
      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
        title={
          editing
            ? isEn ? `Edit Partner: ${editing.name}` : `सहयोगी संपादित करें: ${editing.name}`
            : isEn ? "Add Institutional Partner" : "नया सहयोगी संस्थान जोड़ें"
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {isEn ? "Institution Name *" : "संस्थान का नाम *"}
              </label>
              <AdminInput
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!editing) setSlug(slugifyPartnerName(e.target.value));
                }}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {isEn ? "Slug" : "स्लग"}
              </label>
              <AdminInput value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="kaalchakra" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {isEn ? "Official Tagline" : "आधिकारिक टैगलाइन"}
              </label>
              <AdminInput value={tagline} onChange={(e) => setTagline(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {isEn ? "Official Website URL" : "आधिकारिक वेबसाइट URL"}
              </label>
              <AdminInput
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.org"
              />
            </div>
          </div>

          {/* Live Light & Dark Logo Preview + Upload / Select */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2 rounded-xl border border-[var(--admin-border)] p-3">
              <p className="text-xs font-semibold text-[var(--admin-text-muted)]">
                {isEn ? "Primary Logo (Light Mode)" : "मुख्य लोगो (लाइट मोड)"}
              </p>
              <div className="flex h-24 items-center justify-center rounded-lg bg-[#FAF8F4] border border-[#EBE6DC] p-3">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt={logoAlt || name} className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="text-xs text-zinc-400">{isEn ? "No logo" : "कोई लोगो नहीं"}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--admin-border)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--admin-surface-subtle)]">
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  <span>{uploadingLight ? "..." : isEn ? "Upload" : "अपलोड"}</span>
                  <input
                    type="file"
                    accept="image/svg+xml,image/png,image/webp"
                    className="sr-only"
                    disabled={uploadingLight}
                    onChange={(e) => handleUploadLogo("light", e)}
                  />
                </label>
                <AdminButton
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowLogoPicker(showLogoPicker === "light" ? null : "light")}
                >
                  {isEn ? "Select Existing" : "पुराना चुनें"}
                </AdminButton>
              </div>
              <AdminInput
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="/images/partners/... or https://..."
              />
            </div>

            <div className="space-y-2 rounded-xl border border-[var(--admin-border)] p-3">
              <p className="text-xs font-semibold text-[var(--admin-text-muted)]">
                {isEn ? "Dark Mode Logo (Optional)" : "डार्क मोड लोगो (वैकल्पिक)"}
              </p>
              <div className="flex h-24 items-center justify-center rounded-lg bg-[#141518] border border-[#272A31] p-3">
                {logoDarkUrl || logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoDarkUrl || logoUrl}
                    alt={logoAlt || name}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-zinc-500">{isEn ? "Uses primary" : "मुख्य लोगो उपयोग होगा"}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--admin-border)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--admin-surface-subtle)]">
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  <span>{uploadingDark ? "..." : isEn ? "Upload" : "अपलोड"}</span>
                  <input
                    type="file"
                    accept="image/svg+xml,image/png,image/webp"
                    className="sr-only"
                    disabled={uploadingDark}
                    onChange={(e) => handleUploadLogo("dark", e)}
                  />
                </label>
                {logoDarkUrl && (
                  <AdminButton type="button" size="sm" variant="ghost" onClick={() => setLogoDarkUrl("")}>
                    {isEn ? "Clear" : "हटाएँ"}
                  </AdminButton>
                )}
              </div>
              <AdminInput
                value={logoDarkUrl}
                onChange={(e) => setLogoDarkUrl(e.target.value)}
                placeholder={isEn ? "Optional dark-mode variant" : "वैकल्पिक डार्क मोड लोगो"}
              />
            </div>
          </div>

          {showLogoPicker && (
            <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]/50 p-3 space-y-2">
              <p className="text-xs font-medium text-[var(--admin-text-muted)]">
                {isEn ? "Select previously uploaded logo" : "पूर्व में अपलोड किया गया लोगो चुनें"}
              </p>
              <div className="flex flex-wrap gap-2">
                {logos.map((l) => (
                  <button
                    key={l.url}
                    type="button"
                    onClick={() => {
                      if (showLogoPicker === "light") setLogoUrl(l.url);
                      else setLogoDarkUrl(l.url);
                      setShowLogoPicker(null);
                    }}
                    className="flex items-center gap-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 py-1.5 text-xs hover:border-[#F97316] cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={l.url} alt={l.name} className="h-6 w-6 object-contain" />
                    <span className="max-w-[140px] truncate">{l.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {isEn ? "Logo Alt Text" : "लोगो ऑल्ट टेक्स्ट (Alt)"}
            </label>
            <AdminInput value={logoAlt} onChange={(e) => setLogoAlt(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {isEn ? "Description (Hindi)" : "विवरण (हिन्दी)"}
              </label>
              <AdminTextarea
                rows={3}
                value={descriptionHi}
                onChange={(e) => setDescriptionHi(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {isEn ? "Description (English)" : "विवरण (English)"}
              </label>
              <AdminTextarea
                rows={3}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {isEn ? "Collaboration Areas" : "सहयोग के क्षेत्र"}
            </label>
            <div className="flex flex-wrap gap-2">
              {COLLABORATION_TYPE_OPTIONS.map((opt) => {
                const checked = collaborationTypes.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleCollab(opt.id)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      checked
                        ? "border-[#F97316] bg-orange-50 text-[#C2410C] dark:bg-orange-950/40 dark:text-orange-300"
                        : "border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                    }`}
                  >
                    {isEn ? opt.labelEn : opt.labelHi}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {isEn ? "Display Order" : "प्रदर्शन क्रम"}
              </label>
              <AdminInput
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--admin-text-muted)]">
                {isEn ? "Status" : "स्थिति"}
              </label>
              <AdminSelect
                value={status}
                onChange={(e) => setStatus(e.target.value as PartnerStatus)}
                className="w-full"
              >
                <option value="draft">{isEn ? "Draft" : "ड्राफ्ट"}</option>
                <option value="published">{isEn ? "Published" : "प्रकाशित"}</option>
                <option value="archived">{isEn ? "Archived" : "संग्रहित"}</option>
              </AdminSelect>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--admin-border)]">
            <AdminButton type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {t("common.cancel")}
            </AdminButton>
            <AdminButton type="submit" variant="primary" disabled={busy || uploadingLight || uploadingDark}>
              {t("common.save")}
            </AdminButton>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
