"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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
  AdminCard,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminErrorState,
  AdminInput,
  AdminLoadingSkeleton,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminSelect,
} from "@/components/admin/ui/primitives";
import { formatAdminDate, formatAdminNumber } from "@/lib/admin/i18n";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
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
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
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
        await load();
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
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
        subtitle={t("media.subtitle")}
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
              multiple
              onChange={handleUpload}
              className="hidden"
            />
            <AdminButton variant="secondary" onClick={load} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden="true" />
              {t("common.refresh")}
            </AdminButton>
            <AdminButton
              variant="primary"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {uploading ? t("common.saving") : t("media.upload")}
            </AdminButton>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <AdminCard className="py-3">
          <div className="text-xs text-[var(--admin-text-muted)]">{t("common.all")}</div>
          <div className="mt-1 text-xl font-semibold tabular-nums">{formatAdminNumber(total, locale)}</div>
        </AdminCard>
        <AdminCard className="py-3">
          <div className="text-xs text-[var(--admin-text-muted)]">{t("media.storageUsed")}</div>
          <div className="mt-1 text-xl font-semibold tabular-nums">{formatBytes(totalBytes)}</div>
        </AdminCard>
        <AdminCard className="py-3">
          <div className="text-xs text-[var(--admin-text-muted)]">
            {locale === "hi" ? "संभावित डुप्लिकेट" : "Potential Duplicates"}
          </div>
          <div className="mt-1 text-xl font-semibold tabular-nums">{formatAdminNumber(duplicateCount, locale)}</div>
        </AdminCard>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--admin-text-muted)]" aria-hidden="true" />
            <AdminInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale === "hi" ? "फ़ाइल नाम, alt टेक्स्ट या टैग..." : "Filename, alt text, or tag..."}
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

        <div className="flex items-center gap-1 rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setView("grid")}
            aria-label={t("media.gridView")}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded cursor-pointer",
              view === "grid" ? "bg-[var(--admin-accent)] text-white" : "text-[var(--admin-text-muted)]"
            )}
          >
            <Grid className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            aria-label={t("media.listView")}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded cursor-pointer",
              view === "list" ? "bg-[var(--admin-accent)] text-white" : "text-[var(--admin-text-muted)]"
            )}
          >
            <List className="h-4 w-4" aria-hidden="true" />
          </button>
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
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {items.map((item) => {
              const isImage = item.type.includes("image") && item.url.startsWith("http");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openAsset(item)}
                  className="group flex flex-col overflow-hidden rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] text-left hover:border-[var(--admin-accent)] transition-colors cursor-pointer"
                >
                  <div className="relative flex aspect-square items-center justify-center bg-[var(--admin-surface-subtle)] overflow-hidden">
                    {isImage ? (
                      <img
                        src={item.thumbnail_url || item.url}
                        alt={item.alt_text || item.filename}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <FileText className="h-8 w-8 text-[var(--admin-text-muted)]" aria-hidden="true" />
                    )}
                    {item.is_duplicate && (
                      <span className="absolute right-1.5 top-1.5 rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-medium text-white">
                        dup
                      </span>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs font-medium text-[var(--admin-text)]">{item.filename}</p>
                    <p className="text-[10px] text-[var(--admin-text-muted)] tabular-nums">
                      {formatBytes(item.size_bytes)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          <AdminPagination page={page} total={total} pageSize={pageSize} onPageChange={setPage} />
        </>
      ) : (
        <AdminCard padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-xs font-medium text-[var(--admin-text-muted)]">
                <tr>
                  <th className="px-4 py-3">{locale === "hi" ? "फ़ाइल" : "File"}</th>
                  <th className="px-4 py-3">{locale === "hi" ? "प्रकार" : "Type"}</th>
                  <th className="px-4 py-3">{locale === "hi" ? "आकार" : "Size"}</th>
                  <th className="px-4 py-3">{locale === "hi" ? "अपलोडकर्ता" : "Uploaded by"}</th>
                  <th className="px-4 py-3">{t("common.date")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => openAsset(item)}
                    className="cursor-pointer hover:bg-[var(--admin-surface-subtle)]/60"
                  >
                    <td className="px-4 py-3 text-xs font-medium text-[var(--admin-text)] truncate max-w-xs">
                      {item.filename}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <AdminBadge status="Draft" label={item.type.toUpperCase()} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs tabular-nums text-[var(--admin-text-muted)]">
                      {formatBytes(item.size_bytes)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-[var(--admin-text-muted)]">
                      {item.uploader_name}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs tabular-nums text-[var(--admin-text-muted)]">
                      {formatAdminDate(item.created_at, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-3">
            <AdminPagination page={page} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        </AdminCard>
      )}

      <AdminModal
        open={Boolean(selected)}
        title={selected?.filename || ""}
        description={selected ? `${selected.mime_type} · ${formatBytes(selected.size_bytes)} · ${selected.bucket}` : undefined}
        onClose={() => setSelected(null)}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-4">
            {selected.type.includes("image") && selected.url.startsWith("http") && (
              <div className="overflow-hidden rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] max-h-64 flex items-center justify-center">
                <img src={selected.url} alt={selected.alt_text || selected.filename} className="max-h-64 object-contain" />
              </div>
            )}

            <div className="flex items-center gap-2">
              <AdminInput readOnly value={selected.url} className="font-mono text-xs" />
              <AdminButton
                variant="secondary"
                size="sm"
                onClick={() => copyUrl(selected.url)}
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              </AdminButton>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="media-alt" className="text-xs font-medium text-[var(--admin-text)]">
                  {t("media.altText")}
                </label>
                <AdminInput id="media-alt" value={altDraft} onChange={(e) => setAltDraft(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label htmlFor="media-tags" className="text-xs font-medium text-[var(--admin-text)]">
                  {locale === "hi" ? "टैग (कॉमा से अलग)" : "Tags (comma-separated)"}
                </label>
                <AdminInput id="media-tags" value={tagsDraft} onChange={(e) => setTagsDraft(e.target.value)} />
              </div>
            </div>

            <div className="rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] p-3 space-y-1.5">
              <div className="text-xs font-medium text-[var(--admin-text)]">{t("media.usageCount")}</div>
              {loadingRefs ? (
                <p className="text-xs text-[var(--admin-text-muted)]">{t("common.loading")}</p>
              ) : refs.length === 0 ? (
                <p className="text-xs text-[var(--admin-text-muted)]">
                  {locale === "hi" ? "कोई सीधा संदर्भ नहीं मिला।" : "No direct references found."}
                </p>
              ) : (
                <div className="space-y-1.5">
                  <p className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {t("media.inUseWarning")}
                  </p>
                  <ul className="space-y-1 text-xs">
                    {refs.map((r) => (
                      <li key={`${r.entityType}-${r.id}`} className="flex justify-between gap-2 text-[var(--admin-text)]">
                        <span className="truncate">{r.title}</span>
                        <span className="text-[var(--admin-text-muted)] shrink-0">{r.entityType} · {r.status}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--admin-border)]">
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
              ) : <span />}
              <div className="flex items-center gap-2">
                <AdminButton variant="secondary" onClick={() => setSelected(null)}>
                  {t("common.close")}
                </AdminButton>
                <AdminButton variant="primary" onClick={handleSaveMeta} disabled={savingMeta}>
                  {savingMeta ? t("common.saving") : t("common.save")}
                </AdminButton>
              </div>
            </div>
          </div>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(confirmDelete)}
        title={t("common.delete")}
        description={
          locale === "hi"
            ? `क्या आप "${confirmDelete?.filename}" को स्थायी रूप से हटाना चाहते हैं?`
            : `Permanently delete "${confirmDelete?.filename}" from storage and the media registry?`
        }
        danger
        busy={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
