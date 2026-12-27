"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Copy,
  FileText,
  Grid,
  Image as ImageIcon,
  List,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import {
  checkMediaReferences,
  deleteMediaAssetSafe,
  getMediaAssets,
  updateMediaMetadata,
  uploadMediaAsset,
  type MediaAssetItem,
  type MediaReference,
} from "@/lib/actions/mediaLibraryActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import {
  AdminBadge,
  AdminButton,
  AdminConfirmDialog,
  AdminDropzone,
  AdminEmptyState,
  AdminErrorState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminSelect,
  AdminSlideOver,
} from "@/components/admin/ui/primitives";
import { formatAdminDate, formatAdminNumber } from "@/lib/admin/i18n";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function formatBytes(bytes: number, locale: "hi" | "en" = "en"): string {
  if (!bytes || bytes <= 0) return locale === "hi" ? "अज्ञात" : "N/A";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / 1024 ** idx;
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export default function MediaLibraryClient({
  initialData,
  canDelete,
}: {
  initialData: { items: MediaAssetItem[]; total: number; totalBytes: number; duplicateCount: number };
  canDelete: boolean;
}) {
  const { t, locale } = useAdmin();
  const [items, setItems] = useState(initialData.items);
  const [total, setTotal] = useState(initialData.total);
  const [totalBytes, setTotalBytes] = useState(initialData.totalBytes);
  const [duplicateCount, setDuplicateCount] = useState(initialData.duplicateCount);

  const [view, setView] = useState<"grid" | "list">("grid");
  const [typeFilter, setTypeFilter] = useState<"all" | "image" | "pdf">("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 24;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [selected, setSelected] = useState<MediaAssetItem | null>(null);
  const [altDraft, setAltDraft] = useState("");
  const [tagsDraft, setTagsDraft] = useState("");
  const [refs, setRefs] = useState<MediaReference[]>([]);
  const [loadingRefs, setLoadingRefs] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<MediaAssetItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getMediaAssets({
        search: debouncedSearch,
        type: typeFilter,
        page,
        pageSize,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalBytes(res.totalBytes);
      setDuplicateCount(res.duplicateCount);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load media library");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, typeFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openAsset = async (asset: MediaAssetItem) => {
    setSelected(asset);
    setAltDraft(asset.alt_text || "");
    setTagsDraft(asset.tags.join(", "));
    setRefs([]);
    setLoadingRefs(true);
    try {
      const found = await checkMediaReferences(asset.id);
      setRefs(found);
    } finally {
      setLoadingRefs(false);
    }
  };

  const handleUploadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setUploading(true);
    let uploaded = 0;
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await uploadMediaAsset(fd);
        if (!res.success) {
          toast.error(`${file.name}: ${res.error || "Upload failed"}`);
        } else {
          uploaded += 1;
        }
      }
      if (uploaded > 0) {
        toast.success(locale === "hi" ? `${uploaded} फ़ाइल अपलोड हुईं।` : `Uploaded ${uploaded} file(s).`);
        setUploadOpen(false);
        await load();
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSaveMeta = async () => {
    if (!selected) return;
    setSavingMeta(true);
    try {
      const tags = tagsDraft.split(",").map((s) => s.trim()).filter(Boolean);
      const res = await updateMediaMetadata(selected.id, { alt_text: altDraft, tags });
      if (!res.success) {
        toast.error(res.error || "Failed to save metadata");
        return;
      }
      toast.success(t("common.saved"));
      setSelected({ ...selected, alt_text: altDraft, tags });
      await load();
    } finally {
      setSavingMeta(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const res = await deleteMediaAssetSafe(confirmDelete.id);
      if (!res.success) {
        toast.error(res.error || "Delete blocked");
        if (res.references) setRefs(res.references);
        return;
      }
      toast.success(locale === "hi" ? "फ़ाइल हटाई गई।" : "Asset deleted.");
      setConfirmDelete(null);
      setSelected(null);
      await load();
    } finally {
      setDeleting(false);
    }
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(locale === "hi" ? "URL कॉपी किया गया।" : "URL copied.");
    } catch {
      toast.error(locale === "hi" ? "कॉपी करने में विफल।" : "Failed to copy URL.");
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={t("media.title")}
        subtitle={
          `${formatAdminNumber(total, locale)} ${locale === "hi" ? "फ़ाइलें" : "files"} · ${totalBytes > 0 ? formatBytes(totalBytes, locale) : locale === "hi" ? "आकार अनुपलब्ध" : "Size unavailable"}` +
          (duplicateCount > 0 ? ` · ${duplicateCount} ${locale === "hi" ? "संभावित डुप्लिकेट" : "possible duplicates"}` : "")
        }
        actions={
          <AdminButton variant="primary" onClick={() => setUploadOpen(true)}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            {t("media.upload")}
          </AdminButton>
        }
      />

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2 min-w-0">
          <div className="relative flex-1 max-w-sm min-w-0">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
            <AdminInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale === "hi" ? "फ़ाइल या टैग खोजें..." : "Search files or tags..."}
              className="pl-9"
            />
          </div>
          <AdminSelect
            aria-label={t("common.filter")}
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as "all" | "image" | "pdf");
              setPage(1);
            }}
          >
            <option value="all">{t("media.allTypes")}</option>
            <option value="image">{t("media.images")}</option>
            <option value="pdf">{t("media.pdfs")}</option>
          </AdminSelect>
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          <div className="inline-flex items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5">
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-label={t("media.gridView")}
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-md cursor-pointer",
                view === "grid" ? "bg-[var(--admin-surface-subtle)] text-[var(--admin-text)]" : "text-[var(--admin-text-muted)]"
              )}
            >
              <Grid className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              aria-label={t("media.listView")}
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-md cursor-pointer",
                view === "list" ? "bg-[var(--admin-surface-subtle)] text-[var(--admin-text)]" : "text-[var(--admin-text-muted)]"
              )}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <AdminButton variant="ghost" size="sm" onClick={load} disabled={loading} aria-label={t("common.refresh")}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden="true" />
          </AdminButton>
        </div>
      </div>

      {error ? (
        <AdminErrorState message={error} onRetry={load} />
      ) : loading ? (
        <AdminLoadingSkeleton rows={6} />
      ) : items.length === 0 ? (
        <AdminEmptyState icon={ImageIcon} title={t("common.emptyDefault")} />
      ) : view === "grid" ? (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {items.map((item) => {
              const isImage = item.type.includes("image") && item.url.startsWith("http");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openAsset(item)}
                  className="group flex flex-col text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)] rounded-xl"
                >
                  <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] transition-colors group-hover:border-[var(--admin-accent)]/60">
                    {isImage ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.thumbnail_url || item.url}
                        alt={item.alt_text || item.filename}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <FileText className="h-7 w-7 text-[var(--admin-text-muted)]" aria-hidden="true" />
                    )}
                    {item.is_duplicate && (
                      <span className="absolute right-1.5 top-1.5 rounded-full bg-amber-600 px-1.5 py-0.5 text-[10px] font-medium text-white">
                        dup
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 truncate text-xs font-medium text-[var(--admin-text)]">{item.filename}</p>
                  <p className="text-[11px] text-[var(--admin-text-muted)] tabular-nums">{formatBytes(item.size_bytes, locale)}</p>
                </button>
              );
            })}
          </div>
          <AdminPagination page={page} total={total} pageSize={pageSize} onPageChange={setPage} />
        </>
      ) : (
        <div>
          <div className="overflow-x-auto border-t border-[var(--admin-border)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--admin-border)] text-[11px] font-medium uppercase tracking-wide text-[var(--admin-text-muted)]">
                <tr>
                  <th className="py-3 pr-4">{locale === "hi" ? "फ़ाइल" : "File"}</th>
                  <th className="py-3 px-3">{locale === "hi" ? "प्रकार" : "Type"}</th>
                  <th className="py-3 px-3">{locale === "hi" ? "आकार" : "Size"}</th>
                  <th className="hidden md:table-cell py-3 px-3">{locale === "hi" ? "अपलोडकर्ता" : "Uploaded by"}</th>
                  <th className="hidden sm:table-cell py-3 pl-3 text-right">{t("common.date")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => openAsset(item)}
                    className="cursor-pointer hover:bg-[var(--admin-surface-subtle)]/50 transition-colors"
                  >
                    <td className="py-3 pr-4 text-[13px] font-medium text-[var(--admin-text)] truncate max-w-xs">{item.filename}</td>
                    <td className="py-3 px-3 whitespace-nowrap"><AdminBadge status="Draft" label={item.type.toUpperCase()} /></td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs tabular-nums text-[var(--admin-text-muted)]">{formatBytes(item.size_bytes)}</td>
                    <td className="hidden md:table-cell py-3 px-3 whitespace-nowrap text-xs text-[var(--admin-text-muted)]">{item.uploader_name}</td>
                    <td className="hidden sm:table-cell py-3 pl-3 whitespace-nowrap text-right text-xs tabular-nums text-[var(--admin-text-muted)]">
                      {formatAdminDate(item.created_at, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPagination page={page} total={total} pageSize={pageSize} onPageChange={setPage} />
        </div>
      )}

      {/* Upload Modal (shows format requirements contextually during upload) */}
      <AdminModal open={uploadOpen} title={t("media.upload")} onClose={() => !uploading && setUploadOpen(false)} maxWidth="max-w-md">
        <AdminDropzone
          accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
          multiple
          busy={uploading}
          label={uploading ? t("common.saving") : locale === "hi" ? "फ़ाइलें यहाँ छोड़ें या चुनें" : "Drop files here or click to browse"}
          hint="JPG, PNG, WebP, GIF, PDF"
          onFiles={handleUploadFiles}
        />
      </AdminModal>

      {/* Right-hand Slide-Over Inspector Drawer */}
      <AdminSlideOver
        open={Boolean(selected)}
        title={selected?.filename || ""}
        description={selected ? `${selected.mime_type} · ${formatBytes(selected.size_bytes, locale)}` : undefined}
        onClose={() => setSelected(null)}
        footer={
          selected && (
            <div className="flex items-center justify-between gap-2">
              {canDelete ? (
                <AdminButton
                  variant="danger"
                  size="sm"
                  disabled={refs.length > 0 || loadingRefs}
                  onClick={() => setConfirmDelete(selected)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("common.delete")}
                </AdminButton>
              ) : (
                <span />
              )}
              <AdminButton variant="primary" size="sm" onClick={handleSaveMeta} disabled={savingMeta}>
                {savingMeta ? t("common.saving") : t("common.save")}
              </AdminButton>
            </div>
          )
        }
      >
        {selected && (
          <div className="space-y-5">
            {selected.type.includes("image") && selected.url.startsWith("http") && (
              <div className="overflow-hidden rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] flex items-center justify-center max-h-56">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={selected.url} alt={selected.alt_text || selected.filename} className="max-h-56 object-contain" />
              </div>
            )}

            <div className="flex items-center gap-2">
              <AdminInput readOnly value={selected.url} className="font-mono text-xs" />
              <AdminButton variant="secondary" size="sm" onClick={() => copyUrl(selected.url)} aria-label="Copy URL">
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              </AdminButton>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="media-alt" className="text-xs font-medium text-[var(--admin-text-muted)]">{t("media.altText")}</label>
                <AdminInput id="media-alt" value={altDraft} onChange={(e) => setAltDraft(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label htmlFor="media-tags" className="text-xs font-medium text-[var(--admin-text-muted)]">
                  {locale === "hi" ? "टैग (कॉमा से अलग)" : "Tags (comma-separated)"}
                </label>
                <AdminInput id="media-tags" value={tagsDraft} onChange={(e) => setTagsDraft(e.target.value)} />
              </div>
            </div>

            <div className="border-t border-[var(--admin-border)] pt-4 space-y-2">
              <p className="text-xs font-medium text-[var(--admin-text)]">{t("media.usageCount")}</p>
              {loadingRefs ? (
                <p className="text-xs text-[var(--admin-text-muted)]">{t("common.loading")}</p>
              ) : refs.length === 0 ? (
                <p className="text-xs text-[var(--admin-text-muted)]">
                  {locale === "hi" ? "कोई सीधा संदर्भ नहीं मिला।" : "No live content references found."}
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{t("media.inUseWarning")}</span>
                  </p>
                  <ul className="divide-y divide-[var(--admin-border)] text-xs">
                    {refs.map((r) => (
                      <li key={`${r.entityType}-${r.id}`} className="flex justify-between gap-2 py-1.5">
                        <span className="truncate text-[var(--admin-text)]">{r.title}</span>
                        <span className="shrink-0 text-[var(--admin-text-muted)]">{r.entityType}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </AdminSlideOver>

      <AdminConfirmDialog
        open={Boolean(confirmDelete)}
        title={t("common.delete")}
        description={
          locale === "hi"
            ? `"${confirmDelete?.filename}" स्थायी रूप से हटाया जाएगा।`
            : `Permanently delete "${confirmDelete?.filename}"?`
        }
        danger
        busy={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
