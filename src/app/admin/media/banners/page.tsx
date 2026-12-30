"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Edit2,
  Eye,
  EyeOff,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import type { BannerGalleryItem } from "@/store/types";
import { optimizeImageForUpload } from "@/lib/media/clientUploadOptimize";
import {
  BANNER_CATEGORIES,
  deleteBannerGalleryItem,
  getBannerGallery,
  reorderBannerGalleryItems,
  saveBannerGalleryItem,
} from "@/lib/bannerGalleryService";
import { supabase } from "@/lib/supabaseClient";
import { STORAGE_CONFIG } from "@/config/storage.config";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { WEBSITE_WORKSPACE_TABS } from "@/config/adminNav";
import {
  AdminBadge,
  AdminButton,
  AdminConfirmDialog,
  AdminDropzone,
  AdminEmptyState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminMenu,
  AdminModal,
  AdminPageHeader,
  AdminSelect,
  AdminWorkspaceNav,
} from "@/components/admin/ui/primitives";
import { toast } from "sonner";

export default function AdminBannerGallery() {
  const { t, locale } = useAdmin();
  const [banners, setBanners] = useState<BannerGalleryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Partial<BannerGalleryItem> | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BannerGalleryItem | null>(null);

  const loadGallery = async () => {
    setIsLoading(true);
    const data = await getBannerGallery(true);
    setBanners(data);
    setIsLoading(false);
  };

  useEffect(() => {
    loadGallery();
  }, []);

  const handleOpenAdd = () => {
    setEditingBanner({
      id: `bg-${Date.now()}`,
      title: "",
      category: BANNER_CATEGORIES[0],
      image_url: "",
      status: "active",
      sort_order: banners.length + 1,
    });
    setIsEditModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const updated = await deleteBannerGalleryItem(deleteTarget.id);
    setBanners(updated);
    setDeleteTarget(null);
    toast.success(locale === "hi" ? "बैनर हटाया गया।" : "Banner removed.");
  };

  const handleToggleStatus = async (banner: BannerGalleryItem) => {
    const updatedBanner: BannerGalleryItem = {
      ...banner,
      status: banner.status === "active" ? "disabled" : "active",
    };
    const updated = await saveBannerGalleryItem(updatedBanner);
    setBanners(updated);
    toast.success(t("common.saved"));
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= banners.length) return;
    const next = [...banners];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    const reordered = await reorderBannerGalleryItems(next);
    setBanners(reordered);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBanner?.title || !editingBanner?.image_url) {
      toast.error(locale === "hi" ? "कृपया शीर्षक और छवि चुनें।" : "Title and image are required.");
      return;
    }
    const updated = await saveBannerGalleryItem(editingBanner as BannerGalleryItem);
    setBanners(updated);
    setIsEditModalOpen(false);
    setEditingBanner(null);
    toast.success(t("common.saved"));
  };

  const handleUploadFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      toast.error(locale === "hi" ? "केवल JPG, PNG, WebP या GIF मान्य हैं।" : "Only JPG, PNG, WebP, or GIF allowed.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error(locale === "hi" ? "छवि 10 MB से छोटी होनी चाहिए।" : "Image must be under 10 MB.");
      return;
    }
    setIsUploading(true);
    try {
      const optimizedFile = await optimizeImageForUpload(file, "hero");
      const ext = optimizedFile.name.split(".").pop() || "webp";
      const fileName = `gallery/${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${ext}`;
      const { data, error } = await supabase.storage
        .from(STORAGE_CONFIG.BUCKET_NAME)
        .upload(fileName, optimizedFile, {
          contentType: optimizedFile.type,
          cacheControl: "31536000",
          upsert: true,
        });
      if (error) throw error;
      const { data: pub } = supabase.storage.from(STORAGE_CONFIG.BUCKET_NAME).getPublicUrl(data.path);
      setEditingBanner((prev) => ({ ...prev, image_url: pub.publicUrl }));
      toast.success(locale === "hi" ? "छवि अपलोड हुई।" : "Image uploaded.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  const filteredBanners = banners.filter((b) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = b.title.toLowerCase().includes(q) || b.category.toLowerCase().includes(q);
    const matchesCat =
      selectedCategory === "all" || b.category.toLowerCase() === selectedCategory.toLowerCase();
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("nav.banners")}
        subtitle={
          locale === "hi"
            ? "वेबसाइट के प्रचार और विषयगत बैनर व्यवस्थित करें।"
            : "Manage promotional and thematic visual banners."
        }
        actions={
          <div className="flex items-center gap-2">
            <Link href="/admin/cms/partners">
              <AdminButton variant="secondary">
                <Users className="h-4 w-4" aria-hidden="true" />
                {locale === "hi" ? "सहयोगी संस्थाएँ" : "Partners"}
              </AdminButton>
            </Link>
            <AdminButton variant="primary" onClick={handleOpenAdd}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {locale === "hi" ? "नया बैनर" : "Add Banner"}
            </AdminButton>
          </div>
        }
      />

      <AdminWorkspaceNav tabs={WEBSITE_WORKSPACE_TABS} />

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
          <AdminInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={locale === "hi" ? "बैनर खोजें..." : "Search banners..."}
            className="pl-9"
          />
        </div>
        <AdminSelect value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
          <option value="all">{t("common.all")}</option>
          {BANNER_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </AdminSelect>
      </div>

      {isLoading ? (
        <AdminLoadingSkeleton rows={3} />
      ) : filteredBanners.length === 0 ? (
        <AdminEmptyState title={t("common.emptyDefault")} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredBanners.map((banner, idx) => (
            <article key={banner.id} className="group flex flex-col">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={banner.image_url}
                  alt={banner.title}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </div>
              <div className="mt-2.5 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-[var(--admin-text)]">{banner.title}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <AdminBadge
                      status={banner.status === "active" ? "Published" : "Archived"}
                      dot
                      label={banner.status === "active" ? (locale === "hi" ? "सक्रिय" : "Active") : (locale === "hi" ? "बंद" : "Hidden")}
                    />
                    <span className="text-[11px] text-[var(--admin-text-muted)] truncate">{banner.category}</span>
                  </div>
                </div>
                <AdminMenu
                  label={t("common.actions")}
                  items={[
                    {
                      label: t("common.edit"),
                      icon: Edit2,
                      onSelect: () => {
                        setEditingBanner({ ...banner });
                        setIsEditModalOpen(true);
                      },
                    },
                    {
                      label: banner.status === "active" ? (locale === "hi" ? "छुपाएँ" : "Hide") : (locale === "hi" ? "दिखाएँ" : "Show"),
                      icon: banner.status === "active" ? EyeOff : Eye,
                      onSelect: () => handleToggleStatus(banner),
                    },
                    {
                      label: locale === "hi" ? "ऊपर ले जाएँ" : "Move up",
                      icon: ArrowUp,
                      disabled: idx === 0,
                      onSelect: () => handleMove(idx, -1),
                    },
                    {
                      label: locale === "hi" ? "नीचे ले जाएँ" : "Move down",
                      icon: ArrowDown,
                      disabled: idx === filteredBanners.length - 1,
                      onSelect: () => handleMove(idx, 1),
                    },
                    {
                      label: t("common.delete"),
                      icon: Trash2,
                      danger: true,
                      dividerBefore: true,
                      onSelect: () => setDeleteTarget(banner),
                    },
                  ]}
                />
              </div>
            </article>
          ))}
        </div>
      )}

      <AdminModal
        open={isEditModalOpen}
        title={editingBanner?.title ? t("common.edit") : (locale === "hi" ? "नया बैनर" : "Add banner")}
        onClose={() => setIsEditModalOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveModal} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">{locale === "hi" ? "शीर्षक" : "Title"}</label>
            <AdminInput
              required
              value={editingBanner?.title || ""}
              onChange={(e) => setEditingBanner((p) => ({ ...p, title: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">{t("common.category")}</label>
            <AdminSelect
              className="w-full"
              value={editingBanner?.category || BANNER_CATEGORIES[0]}
              onChange={(e) => setEditingBanner((p) => ({ ...p, category: e.target.value }))}
            >
              {BANNER_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </AdminSelect>
          </div>
          <AdminDropzone
            accept="image/jpeg,image/png,image/webp,image/gif"
            label={
              isUploading
                ? locale === "hi" ? "अपलोड हो रहा है..." : "Uploading…"
                : locale === "hi" ? "बैनर छवि यहाँ छोड़ें या चुनें" : "Drop banner image here or click"
            }
            hint="JPG, PNG, WebP, GIF · 16:9 recommended"
            busy={isUploading}
            onFiles={handleUploadFiles}
          />
          {editingBanner?.image_url && (
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-[var(--admin-border)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={editingBanner.image_url} alt="" className="h-full w-full object-cover" />
            </div>
          )}
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--admin-text-muted)]">
              {locale === "hi" ? "या छवि URL दर्ज करें" : "Or image URL"}
            </label>
            <AdminInput
              type="url"
              value={editingBanner?.image_url || ""}
              onChange={(e) => setEditingBanner((p) => ({ ...p, image_url: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <AdminButton variant="secondary" onClick={() => setIsEditModalOpen(false)}>{t("common.cancel")}</AdminButton>
            <AdminButton variant="primary" type="submit" disabled={isUploading}>{t("common.save")}</AdminButton>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title={t("common.delete")}
        description={
          locale === "hi"
            ? `"${deleteTarget?.title || ""}" बैनर हटाया जाएगा।`
            : `Delete banner "${deleteTarget?.title || ""}"?`
        }
        confirmLabel={t("common.delete")}
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
