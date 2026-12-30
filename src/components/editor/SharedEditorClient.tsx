"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileText,
  Globe,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Smartphone,
  Tag,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { createArticle, updateArticle, getAuthorsForSelect } from "@/lib/actions/articleActions";
import { getEditorialMeta, upsertEditorialMeta } from "@/lib/actions/articleEditorialMetaActions";
import { submitUserArticle } from "@/lib/actions/userSubmissionActions";
import { useRouter } from "next/navigation";
import { ArticleStatus, type Category } from "@/types/content";
import { RichTextEditor } from "@/components/editor/RichTextEditor";
import ArticleContent from "@/components/articles/ArticleContent";
import ArticleFeaturedImageUploader from "@/components/editor/ArticleFeaturedImageUploader";
import { getCategories } from "@/lib/actions/categoryActions";
import {
  ARTICLE_TYPES,
  AUTOSAVE_LABELS_HI,
  EDITORIAL_CHECKLIST_ITEMS,
  WRITING_STUDIO_PLACEHOLDERS,
  createInitialChecklistState,
} from "@/lib/editorial/writingStudio";
import { cn } from "@/lib/utils";

type SaveState = "idle" | "unsaved" | "saving" | "saved" | "error";

function formatIstLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("sv-SE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  })
    .format(d)
    .replace(" ", "T");
}

function formatSavedTimeIst(date: Date | null): string {
  if (!date) return "";
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

const STATUS_LABELS_HI: Record<string, string> = {
  [ArticleStatus.Draft]: "प्रारूप",
  [ArticleStatus.Submitted]: "प्रस्तुत",
  [ArticleStatus.UnderReview]: "समीक्षाधीन",
  [ArticleStatus.RevisionRequested]: "संशोधन अपेक्षित",
  [ArticleStatus.Approved]: "स्वीकृत",
  [ArticleStatus.Scheduled]: "निर्धारित",
  [ArticleStatus.Published]: "प्रकाशित",
  [ArticleStatus.Rejected]: "अस्वीकृत",
  [ArticleStatus.Archived]: "संग्रहीत",
};

export default function EditorClient({
  article,
  isNew,
  isEditorialRole = false,
  showBackButton = true,
}: {
  article: any;
  isNew: boolean;
  isEditorialRole?: boolean;
  showBackButton?: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(article?.title_hi || article?.title || "");
  const [subtitle, setSubtitle] = useState(article?.summary_hi || article?.summary || "");
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const subtitleRef = useRef<HTMLTextAreaElement>(null);

  const [content, setContent] = useState(article?.content || "");
  const [status, setStatus] = useState(article?.status || ArticleStatus.Draft);
  const [saveState, setSaveState] = useState<SaveState>(article?.id ? "saved" : "idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<Date | null>(
    article?.updated_at ? new Date(article.updated_at) : null
  );
  const [isManualSaving, setIsManualSaving] = useState(false);

  // Track created article ID to guarantee autosave never creates duplicate drafts
  const [persistedId, setPersistedId] = useState<string | null>(article?.id || null);
  const persistedIdRef = useRef<string | null>(article?.id || null);
  const saveInFlightRef = useRef(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRevisionRef = useRef(0);
  const savedRevisionRef = useRef(0);

  // Inspector metadata
  const [author, setAuthor] = useState(article?.author_id || article?.profiles?.id || "");
  const [category, setCategory] = useState(article?.category_id || "");
  const [articleType, setArticleType] = useState<string>(article?.article_type || "article");
  const [tagsText, setTagsText] = useState(
    Array.isArray(article?.tags) ? article.tags.join(", ") : ""
  );
  const [scheduledIst, setScheduledIst] = useState(() => formatIstLocalInput(article?.scheduled_for));
  const [coverImage, setCoverImage] = useState(article?.cover_image || "");
  const [coverAlt, setCoverAlt] = useState<string>(article?.cover_alt || "");
  const [coverCaption, setCoverCaption] = useState<string>(article?.cover_caption || "");
  const [coverCredit, setCoverCredit] = useState<string>(article?.cover_credit || "");
  const [coverSource, setCoverSource] = useState<string>(article?.cover_source || "");
  const [publicReferences, setPublicReferences] = useState<string>(article?.public_references || "");
  const [privateNotes, setPrivateNotes] = useState("");
  const [checklist, setChecklist] = useState<Record<string, boolean>>(createInitialChecklistState);
  const metaHydratedForRef = useRef<string | null>(null);

  const [slug, setSlug] = useState(article?.slug || "");
  const [seoTitle, setSeoTitle] = useState(article?.meta_title || "");
  const [seoDesc, setSeoDesc] = useState(article?.meta_description || "");
  const [visibility, setVisibility] = useState(article?.access_level || "public");
  const [isEditorPick, setIsEditorPick] = useState<boolean>(Boolean(article?.is_editor_pick));
  const [editorPickOrder, setEditorPickOrder] = useState<number>(article?.editor_pick_order ?? 0);
  const [editorPickAt, setEditorPickAt] = useState<string | null>(article?.editor_pick_at || null);
  const [editorPickBy] = useState<string | null>(article?.editor_pick_by || null);

  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [authorsList, setAuthorsList] = useState<
    { id: string; name: string; display_name?: string; username: string }[]
  >([]);

  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [seoExpanded, setSeoExpanded] = useState(false);
  const [checklistExpanded, setChecklistExpanded] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");

  const isDirty = saveState === "unsaved" || saveState === "error";
  const checklistDoneCount = Object.values(checklist).filter(Boolean).length;

  useEffect(() => {
    if (titleRef.current) {
      titleRef.current.style.height = "auto";
      titleRef.current.style.height = `${titleRef.current.scrollHeight}px`;
    }
    if (subtitleRef.current) {
      subtitleRef.current.style.height = "auto";
      subtitleRef.current.style.height = `${subtitleRef.current.scrollHeight}px`;
    }
  }, [title, subtitle]);

  useEffect(() => {
    getCategories().then((cats) => setCategoriesList(cats || []));
    if (isEditorialRole) {
      getAuthorsForSelect().then((authors) => setAuthorsList(authors || []));
    }
  }, [isEditorialRole]);

  useEffect(() => {
    const existingId = article?.id;
    if (!existingId || metaHydratedForRef.current === existingId) return;
    metaHydratedForRef.current = existingId;
    let active = true;
    getEditorialMeta(existingId).then((res) => {
      if (!active || !res.ok || !res.data) return;
      setPrivateNotes(res.data.private_notes || "");
      setChecklist(res.data.checklist || createInitialChecklistState());
    });
    return () => {
      active = false;
    };
  }, [article?.id]);

  // Warn before accidental tab close with unsaved or failed edits
  useEffect(() => {
    if (!isDirty && saveState !== "saving") return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty, saveState]);

  const parsedTags = tagsText
    .split(",")
    .map((s: string) => s.trim())
    .filter(Boolean);

  const performSave = useCallback(
    async (options?: {
      customStatus?: string;
      silent?: boolean;
      redirectOnDone?: boolean;
    }): Promise<boolean> => {
      const silent = Boolean(options?.silent);
      const targetStatus = options?.customStatus || status;
      const isDraftSave = targetStatus === ArticleStatus.Draft;
      const currentId = persistedIdRef.current;

      // Guard against concurrent duplicate draft inserts
      if (saveInFlightRef.current) {
        return false;
      }

      if (!title.trim()) {
        if (!silent) toast.error("कृपया पहले लेख का शीर्षक लिखें।");
        return false;
      }
      if (!isEditorialRole && !content.trim()) {
        if (!silent) toast.error("कृपया लेख की सामग्री लिखें।");
        return false;
      }

      const revAtStart = latestRevisionRef.current;
      saveInFlightRef.current = true;
      setSaveState("saving");
      setSaveError(null);
      if (!silent) setIsManualSaving(true);

      const scheduledIso = scheduledIst ? new Date(`${scheduledIst}:00+05:30`).toISOString() : null;

      try {
        if (isEditorialRole) {
          const payload = {
            title_hi: title,
            summary_hi: subtitle,
            content,
            cover_image: coverImage,
            article_type: articleType,
            cover_alt: coverAlt,
            cover_caption: coverCaption,
            cover_credit: coverCredit,
            cover_source: coverSource,
            public_references: publicReferences,
            slug,
            meta_title: seoTitle,
            meta_description: seoDesc,
            access_level: visibility,
            tags: parsedTags,
            author_id: author || undefined,
            category_id: category || undefined,
            scheduled_for: scheduledIso,
            is_editor_pick: isEditorPick,
            editor_pick_order: editorPickOrder,
            editor_pick_at: isEditorPick ? editorPickAt || new Date().toISOString() : null,
            editor_pick_by: isEditorPick ? editorPickBy : null,
            status: targetStatus as any,
          };

          if (!currentId) {
            const res = await createArticle(payload);
            if (!res?.id) {
              throw new Error("प्रारूप ID प्राप्त नहीं हुआ।");
            }
            const metaRes = await upsertEditorialMeta(res.id, {
              private_notes: privateNotes,
              checklist,
            });
            if (!metaRes.ok) {
              console.warn("Editorial metadata save failed:", metaRes.error);
            }
            persistedIdRef.current = res.id;
            setPersistedId(res.id);
            if (typeof window !== "undefined") {
              window.history.replaceState(null, "", `/admin/editorial/${res.id}`);
            }
            savedRevisionRef.current = revAtStart;
            setLastSaved(new Date());
            setSaveState(latestRevisionRef.current > revAtStart ? "unsaved" : "saved");
            if (!silent) {
              toast.success("प्रारूप सुरक्षित किया गया");
              if (options?.redirectOnDone) {
                router.push("/admin/editorial");
              }
            }
          } else {
            await updateArticle(currentId, payload);
            const metaRes = await upsertEditorialMeta(currentId, {
              private_notes: privateNotes,
              checklist,
            });
            if (!metaRes.ok) {
              console.warn("Editorial metadata save failed:", metaRes.error);
            }
            savedRevisionRef.current = revAtStart;
            setLastSaved(new Date());
            if (options?.customStatus) setStatus(options.customStatus);
            setSaveState(latestRevisionRef.current > revAtStart ? "unsaved" : "saved");
            if (!silent) {
              toast.success("परिवर्तन सुरक्षित किए गए");
            }
          }
        } else {
          // Persist private notes & checklist before locking an existing draft via submission
          if (currentId && !isDraftSave) {
            const preMetaRes = await upsertEditorialMeta(currentId, {
              private_notes: privateNotes,
              checklist,
            });
            if (!preMetaRes.ok) {
              console.warn("Pre-submit editorial metadata save failed:", preMetaRes.error);
            }
          }

          const formData = new FormData();
          formData.append("title", title);
          formData.append("summary_hi", subtitle);
          formData.append("content", content);
          if (coverImage) formData.append("cover_image", coverImage);
          formData.append("article_type", articleType);
          formData.append("cover_alt", coverAlt);
          formData.append("cover_caption", coverCaption);
          formData.append("cover_credit", coverCredit);
          formData.append("cover_source", coverSource);
          formData.append("public_references", publicReferences);
          if (category) formData.append("category", category);
          if (currentId) formData.append("id", currentId);

          const result = await submitUserArticle(formData, isDraftSave);
          if (result.error) {
            throw new Error(result.error);
          }

          const newId = result.data?.id || currentId;
          if (newId && isDraftSave) {
            const metaRes = await upsertEditorialMeta(newId, {
              private_notes: privateNotes,
              checklist,
            });
            if (!metaRes.ok) {
              console.warn("Contributor editorial metadata save failed:", metaRes.error);
            }
          }
          if (!currentId && newId) {
            persistedIdRef.current = newId;
            setPersistedId(newId);
            if (typeof window !== "undefined") {
              window.history.replaceState(null, "", `/workspace/articles/submission/${newId}`);
            }
          }

          savedRevisionRef.current = revAtStart;
          setLastSaved(new Date());
          if (options?.customStatus) setStatus(options.customStatus);
          setSaveState(latestRevisionRef.current > revAtStart ? "unsaved" : "saved");

          if (!silent) {
            toast.success(isDraftSave ? "प्रारूप सुरक्षित किया गया" : "समीक्षा के लिए भेजा गया");
            if (!isDraftSave) {
              router.push("/workspace/articles");
            }
          }
        }
        return true;
      } catch (err: any) {
        setSaveState("error");
        setSaveError(err?.message || AUTOSAVE_LABELS_HI.error);
        if (!silent) {
          toast.error(err?.message || AUTOSAVE_LABELS_HI.error);
        }
        return false;
      } finally {
        saveInFlightRef.current = false;
        if (!silent) setIsManualSaving(false);
      }
    },
    [
      title,
      subtitle,
      content,
      coverImage,
      articleType,
      coverAlt,
      coverCaption,
      coverCredit,
      coverSource,
      publicReferences,
      privateNotes,
      checklist,
      category,
      slug,
      seoTitle,
      seoDesc,
      visibility,
      parsedTags,
      author,
      scheduledIst,
      isEditorPick,
      editorPickOrder,
      editorPickAt,
      editorPickBy,
      status,
      isEditorialRole,
      router,
    ]
  );

  const markDirty = useCallback(() => {
    latestRevisionRef.current += 1;
    setSaveState("unsaved");
    setSaveError(null);
  }, []);

  // Reliable debounced autosave (3 seconds after typing stops)
  useEffect(() => {
    if (saveState !== "unsaved") return;
    if (status !== ArticleStatus.Draft && !isEditorialRole) return;
    const canAutosave = isEditorialRole ? Boolean(title.trim()) : Boolean(title.trim() && content.trim());
    if (!canAutosave) return;

    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      performSave({ silent: true, customStatus: status });
    }, 3000);

    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [
    saveState,
    title,
    content,
    subtitle,
    coverImage,
    articleType,
    coverAlt,
    coverCaption,
    coverCredit,
    coverSource,
    publicReferences,
    privateNotes,
    checklist,
    category,
    tagsText,
    status,
    isEditorialRole,
    performSave,
  ]);

  const handleToggleFocusMode = () => {
    setFocusMode((prev) => {
      const next = !prev;
      if (next) setInspectorOpen(false);
      return next;
    });
  };

  const renderCategoryOptions = () => {
    const parents = categoriesList
      .filter((c) => !c.parent_id)
      .sort((a, b) => (a.name_hi || a.name_en || "").localeCompare(b.name_hi || b.name_en || "", "hi"));

    return parents.map((parent) => {
      const children = categoriesList
        .filter((c) => c.parent_id === parent.id)
        .sort((a, b) => (a.name_hi || a.name_en || "").localeCompare(b.name_hi || b.name_en || "", "hi"));
      const parentLabel = parent.name_hi || parent.name_en || "अन्य";

      if (children.length > 0) {
        return (
          <optgroup key={parent.id} label={parentLabel}>
            <option value={parent.id}>{parentLabel}</option>
            {children.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name_hi || child.name_en || "अन्य"}
              </option>
            ))}
          </optgroup>
        );
      }
      return (
        <option key={parent.id} value={parent.id}>
          {parentLabel}
        </option>
      );
    });
  };

  const selectedCategoryObj = categoriesList.find((c) => c.id === category);
  const mockPreviewArticle = {
    ...article,
    id: persistedId || "preview-id",
    title_hi: title || "बिना शीर्षक का लेख",
    summary_hi: subtitle,
    content,
    cover_image: coverImage,
    article_type: articleType,
    cover_alt: coverAlt,
    cover_caption: coverCaption,
    cover_credit: coverCredit,
    cover_source: coverSource,
    public_references: publicReferences,
    tags: parsedTags,
    slug: slug || "preview-slug",
    published_at: article?.published_at || new Date().toISOString(),
    created_at: article?.created_at || new Date().toISOString(),
    categories: selectedCategoryObj
      ? { id: selectedCategoryObj.id, name_hi: selectedCategoryObj.name_hi || selectedCategoryObj.name_en }
      : article?.categories || { id: category, name_hi: "संपादकीय" },
    profiles: article?.profiles || { id: author, name: "युवाक्षर" },
  };

  // Status indicator content for workspace header
  const renderSaveStatus = () => {
    const statusLabel = STATUS_LABELS_HI[status] || "प्रारूप";
    const timeStr = formatSavedTimeIst(lastSaved);

    return (
      <div className="flex items-center gap-2 text-xs">
        <span className="hidden rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-[#23252A] dark:text-[#F5F5F5] md:inline-flex">
          {statusLabel}
        </span>

        {saveState === "saving" && (
          <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-[#A1A1AA]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F97316]" aria-hidden="true" />
            <span>{AUTOSAVE_LABELS_HI.saving}</span>
          </span>
        )}

        {saveState === "saved" && (
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{AUTOSAVE_LABELS_HI.saved}</span>
            {timeStr && <span className="text-[11px] text-zinc-400 tabular-nums dark:text-[#A1A1AA]">· {timeStr}</span>}
          </span>
        )}

        {saveState === "unsaved" && (
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
            <span>
              {!isEditorialRole && (!title.trim() || !content.trim())
                ? AUTOSAVE_LABELS_HI.needsFields
                : AUTOSAVE_LABELS_HI.unsaved}
            </span>
          </span>
        )}

        {saveState === "error" && (
          <span className="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{AUTOSAVE_LABELS_HI.error}</span>
            <button
              type="button"
              onClick={() => performSave({ silent: false })}
              title={saveError || AUTOSAVE_LABELS_HI.retry}
              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
            >
              <RotateCcw className="h-3 w-3" />
              {AUTOSAVE_LABELS_HI.retry}
            </button>
          </span>
        )}

        {saveState === "idle" && (
          <span className="text-zinc-500 dark:text-[#A1A1AA]">{AUTOSAVE_LABELS_HI.idle}</span>
        )}
      </div>
    );
  };

  if (isPreviewMode) {
    return (
      <div className="flex min-h-screen flex-col bg-[#FDFCF7] dark:bg-[#101114]">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-200 bg-[#FDFCF7] px-4 dark:border-[#303238] dark:bg-[#151619]">
          <button
            type="button"
            onClick={() => setIsPreviewMode(false)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-700 hover:text-zinc-900 dark:text-[#F5F5F5] dark:hover:text-[#F97316]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>संपादन पर लौटें</span>
          </button>

          <span className="hidden text-xs font-medium text-zinc-500 dark:text-[#A1A1AA] sm:inline">
            निजी पूर्वावलोकन (विज्ञापन-रहित)
          </span>

          <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-[#303238] dark:bg-[#23252A]">
            {(["desktop", "mobile"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPreviewDevice(mode)}
                aria-label={mode === "desktop" ? "डेस्कटॉप पूर्वावलोकन" : "मोबाइल पूर्वावलोकन"}
                className={cn(
                  "inline-flex h-7 w-8 items-center justify-center rounded-md transition-colors",
                  previewDevice === mode
                    ? "bg-zinc-900 text-white dark:bg-[#34363B] dark:text-[#F97316]"
                    : "text-zinc-500 hover:text-zinc-900 dark:text-[#A1A1AA] dark:hover:text-[#F5F5F5]"
                )}
              >
                {mode === "desktop" ? (
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-3 py-6">
          <div
            className={cn(
              "mx-auto overflow-hidden rounded-xl border border-zinc-200 bg-[#FDFCF7] dark:border-[#303238] dark:bg-[#101114]",
              previewDevice === "mobile" ? "max-w-[390px]" : "max-w-4xl"
            )}
          >
            <ArticleContent article={mockPreviewArticle as any} isPreview={true} />
          </div>
        </div>
      </div>
    );
  }

  const inputCls =
    "h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#F97316] focus:outline-none dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5] dark:placeholder:text-[#71717A]";
  const textareaCls =
    "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#F97316] focus:outline-none resize-none dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5] dark:placeholder:text-[#71717A]";

  const inspectorBody = (
    <div className="space-y-6">
      {/* Publishing Essentials */}
      {isEditorialRole && (
        <section className="space-y-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A1A1AA]">
            प्रकाशन / Publishing
          </h3>
          <div className="space-y-2.5">
            <div>
              <label className="mb-1 block text-xs text-zinc-600 dark:text-[#A1A1AA]">स्थिति</label>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  markDirty();
                }}
                className={inputCls}
              >
                <option value={ArticleStatus.Draft}>प्रारूप (Draft)</option>
                <option value={ArticleStatus.Submitted}>प्रस्तुत (Submitted)</option>
                <option value={ArticleStatus.UnderReview}>समीक्षाधीन (Under Review)</option>
                <option value={ArticleStatus.RevisionRequested}>संशोधन अपेक्षित (Revision)</option>
                <option value={ArticleStatus.Approved}>स्वीकृत (Approved)</option>
                <option value={ArticleStatus.Scheduled}>निर्धारित (Scheduled)</option>
                <option value={ArticleStatus.Published}>प्रकाशित (Published)</option>
                <option value={ArticleStatus.Rejected}>अस्वीकृत (Rejected)</option>
                <option value={ArticleStatus.Archived}>संग्रहीत (Archived)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                <Clock className="h-3 w-3" aria-hidden="true" />
                प्रकाशन समय (IST)
              </label>
              <input
                type="datetime-local"
                value={scheduledIst}
                onChange={(e) => {
                  setScheduledIst(e.target.value);
                  markDirty();
                }}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-600 dark:text-[#A1A1AA]">दृश्यता</label>
              <select
                value={visibility}
                onChange={(e) => {
                  setVisibility(e.target.value);
                  markDirty();
                }}
                className={inputCls}
              >
                <option value="public">सार्वजनिक (Public)</option>
                <option value="members">लॉग-इन सदस्य (Members)</option>
                <option value="private">निजी (Private)</option>
              </select>
            </div>
          </div>
        </section>
      )}

      {/* Article Info */}
      <section className="space-y-3 border-t border-zinc-200 pt-5 dark:border-[#303238]">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A1A1AA]">
          लेख जानकारी
        </h3>
        <div className="space-y-2.5">
          {isEditorialRole && (
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                <User className="h-3 w-3" aria-hidden="true" />
                लेखक
              </label>
              <select
                value={author}
                onChange={(e) => {
                  setAuthor(e.target.value);
                  markDirty();
                }}
                className={inputCls}
              >
                {!author && <option value="">लेखक चुनें…</option>}
                {!authorsList.some((a) => a.id === author) && author && (
                  <option value={author}>
                    {article?.profiles?.display_name || article?.profiles?.name || "लेखक"}
                  </option>
                )}
                {authorsList.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.display_name || a.name || a.username}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-zinc-600 dark:text-[#A1A1AA]">श्रेणी</label>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                markDirty();
              }}
              className={inputCls}
            >
              <option value="">श्रेणी चुनें…</option>
              {renderCategoryOptions()}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-600 dark:text-[#A1A1AA]">लेख का प्रकार</label>
            <select
              value={articleType}
              onChange={(e) => {
                setArticleType(e.target.value);
                markDirty();
              }}
              className={inputCls}
            >
              <option value="article">सामान्य लेख (Article)</option>
              {ARTICLE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.labelHi} ({t.labelEn})
                </option>
              ))}
            </select>
          </div>

          {isEditorialRole && (
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                <Tag className="h-3 w-3" aria-hidden="true" />
                टैग (कॉमा से अलग करें)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => {
                  setTagsText(e.target.value);
                  markDirty();
                }}
                placeholder="राजनीति, समाज, विश्लेषण"
                className={inputCls}
              />
            </div>
          )}
        </div>
      </section>

      {/* Media Metadata */}
      <section className="space-y-3 border-t border-zinc-200 pt-5 dark:border-[#303238]">
        <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A1A1AA]">
          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
          मुख्य तस्वीर एवं विवरण
        </h3>
        <ArticleFeaturedImageUploader
          value={coverImage}
          onChange={(url, alt) => {
            setCoverImage(url);
            if (alt && !coverAlt) setCoverAlt(alt);
            markDirty();
          }}
          articleId={persistedId || undefined}
        />
        <div className="space-y-2">
          <input
            type="text"
            value={coverAlt}
            onChange={(e) => {
              setCoverAlt(e.target.value);
              markDirty();
            }}
            placeholder="वैकल्पिक पाठ (Alt Text)"
            className={inputCls}
          />
          <input
            type="text"
            value={coverCaption}
            onChange={(e) => {
              setCoverCaption(e.target.value);
              markDirty();
            }}
            placeholder="तस्वीर का कैप्शन"
            className={inputCls}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={coverCredit}
              onChange={(e) => {
                setCoverCredit(e.target.value);
                markDirty();
              }}
              placeholder="फ़ोटोग्राफ़र / श्रेय"
              className={inputCls}
            />
            <input
              type="text"
              value={coverSource}
              onChange={(e) => {
                setCoverSource(e.target.value);
                markDirty();
              }}
              placeholder="स्रोत"
              className={inputCls}
            />
          </div>
        </div>
      </section>

      {/* Sources & Private Notes */}
      <section className="space-y-3 border-t border-zinc-200 pt-5 dark:border-[#303238]">
        <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A1A1AA]">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          स्रोत एवं नोट्स
        </h3>
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[11px] leading-snug text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          निजी संपादकीय नोट्स और जाँच सूची सुरक्षित रूप से अलग तालिका में सहेजे जाते हैं और केवल लेखक तथा संपादकीय टीम को दिखाई देते हैं।
        </p>
        <div>
          <label className="mb-1 block text-xs text-zinc-600 dark:text-[#A1A1AA]">
            सार्वजनिक स्रोत / संदर्भ (लेख के नीचे दिखेंगे)
          </label>
          <textarea
            rows={2}
            value={publicReferences}
            onChange={(e) => {
              setPublicReferences(e.target.value);
              markDirty();
            }}
            placeholder="आधिकारिक रिपोर्ट, लिंक या संदर्भ सूची…"
            className={textareaCls}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-zinc-600 dark:text-[#A1A1AA]">
            निजी संपादकीय नोट्स (पाठकों को नहीं दिखेंगे)
          </label>
          <textarea
            rows={2}
            value={privateNotes}
            onChange={(e) => {
              setPrivateNotes(e.target.value);
              markDirty();
            }}
            placeholder="सत्यापन या संपादकीय टिप्पणी…"
            className={textareaCls}
          />
        </div>
      </section>

      {/* Lightweight Editorial Quality Checklist */}
      <section className="border-t border-zinc-200 pt-5 dark:border-[#303238]">
        <button
          type="button"
          onClick={() => setChecklistExpanded((p) => !p)}
          aria-expanded={checklistExpanded}
          className="flex w-full items-center justify-between text-left text-xs font-semibold text-zinc-900 dark:text-[#F5F5F5]"
        >
          <span className="inline-flex items-center gap-1.5">
            <ClipboardCheck className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
            संपादकीय गुणवत्ता जाँच ({checklistDoneCount}/{EDITORIAL_CHECKLIST_ITEMS.length})
          </span>
          <span className="text-zinc-400 dark:text-[#A1A1AA]">{checklistExpanded ? "−" : "+"}</span>
        </button>

        {checklistExpanded && (
          <div className="mt-3 space-y-2">
            {EDITORIAL_CHECKLIST_ITEMS.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-start gap-2 rounded-lg p-1.5 text-xs hover:bg-zinc-100/80 dark:hover:bg-[#23252A]"
              >
                <input
                  type="checkbox"
                  checked={Boolean(checklist[item.id])}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setChecklist((prev) => ({
                      ...prev,
                      [item.id]: checked,
                    }));
                    markDirty();
                  }}
                  className="mt-0.5 rounded border-zinc-300 accent-[#F97316] dark:border-[#303238]"
                />
                <span className="leading-snug text-zinc-700 dark:text-[#F5F5F5]">
                  {item.labelHi}
                </span>
              </label>
            ))}
          </div>
        )}
      </section>

      {/* Editorial Pick */}
      {isEditorialRole && (
        <section className="space-y-2.5 border-t border-zinc-200 pt-5 dark:border-[#303238]">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-zinc-900 dark:text-[#F5F5F5]">
            <input
              type="checkbox"
              checked={isEditorPick}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsEditorPick(checked);
                if (checked && !editorPickAt) setEditorPickAt(new Date().toISOString());
                markDirty();
              }}
              className="rounded border-zinc-300 accent-[#F97316]"
            />
            <Award className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
            संपादकीय चयन में दिखाएँ
          </label>
          {isEditorPick && (
            <div>
              <label className="mb-1 block text-xs text-zinc-600 dark:text-[#A1A1AA]">क्रम</label>
              <input
                type="number"
                min={0}
                value={editorPickOrder}
                onChange={(e) => {
                  setEditorPickOrder(parseInt(e.target.value, 10) || 0);
                  markDirty();
                }}
                className={inputCls}
              />
            </div>
          )}
        </section>
      )}

      {/* SEO & Search Preview */}
      {isEditorialRole && (
        <section className="border-t border-zinc-200 pt-5 dark:border-[#303238]">
          <button
            type="button"
            onClick={() => setSeoExpanded((p) => !p)}
            aria-expanded={seoExpanded}
            className="flex w-full items-center justify-between text-left text-xs font-semibold text-zinc-900 dark:text-[#F5F5F5]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-zinc-500 dark:text-[#A1A1AA]" aria-hidden="true" />
              SEO एवं URL स्लग
            </span>
            <span className="text-zinc-400 dark:text-[#A1A1AA]">{seoExpanded ? "−" : "+"}</span>
          </button>

          {seoExpanded && (
            <div className="mt-3 space-y-2.5">
              <div>
                <label className="mb-1 block text-xs text-zinc-600 dark:text-[#A1A1AA]">URL स्लग</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlug(e.target.value);
                    markDirty();
                  }}
                  placeholder="custom-url-slug"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-600 dark:text-[#A1A1AA]">
                  SEO शीर्षक
                </label>
                <input
                  type="text"
                  value={seoTitle}
                  onChange={(e) => {
                    setSeoTitle(e.target.value);
                    markDirty();
                  }}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-600 dark:text-[#A1A1AA]">
                  SEO विवरण
                </label>
                <textarea
                  rows={3}
                  value={seoDesc}
                  onChange={(e) => {
                    setSeoDesc(e.target.value);
                    markDirty();
                  }}
                  className={textareaCls}
                />
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-[#303238] dark:bg-[#1C1E22]">
                <p className="text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                  yuvakshar.tech › article › {slug || "new-article"}
                </p>
                <p className="mt-0.5 truncate text-sm font-medium text-blue-700 dark:text-blue-400">
                  {seoTitle || title || "लेख का शीर्षक"}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                  {seoDesc || subtitle || "खोज परिणामों में लेख का संक्षिप्त विवरण यहाँ दिखेगा।"}
                </p>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#FDFCF7] dark:bg-[#101114]">
      {/* Dedicated Compact Editorial Workspace Header (56px / h-14) */}
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-zinc-200/90 bg-[#FDFCF7] px-3 sm:px-5 dark:border-[#303238] dark:bg-[#151619]">
        {/* Left: Back + Official Theme-Aware Logo + Title */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {showBackButton && (
            <Link
              href={isEditorialRole ? "/admin/editorial" : "/workspace/articles"}
              aria-label="कार्यक्षेत्र पर लौटें"
              title="वापस जाएँ"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-[#A1A1AA] dark:hover:bg-[#23252A] dark:hover:text-[#F5F5F5]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}

          {!focusMode && (
            <Link href="/" aria-label="युवाक्षर मुख्य पृष्ठ" className="hidden shrink-0 items-center sm:flex">
              <img
                src="/yuvakshar_logo_header.webp"
                alt="युवाक्षर"
                className="h-6 w-auto object-contain dark:hidden"
              />
              <img
                src="/yuvakshar_logo_header_dark.webp"
                alt="युवाक्षर"
                className="hidden h-6 w-auto object-contain dark:block"
              />
            </Link>
          )}

          {!focusMode && (
            <span className="hidden h-4 w-px bg-zinc-200 dark:bg-[#303238] sm:inline-block" aria-hidden="true" />
          )}

          <span className="max-w-[160px] truncate text-sm font-medium text-zinc-900 dark:text-[#F5F5F5] md:max-w-[260px]">
            {title.trim() || (isNew && !persistedId ? "नया लेख" : "लेख संपादन")}
          </span>
        </div>

        {/* Centre: Status & Actual Server-Confirmed Autosave */}
        <div className="hidden min-w-0 items-center justify-center sm:flex">
          {renderSaveStatus()}
        </div>

        {/* Right: Preview, Focus Mode, Settings, Primary Action */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {!focusMode && (
            <button
              type="button"
              onClick={() => setIsPreviewMode(true)}
              title="पूर्वावलोकन"
              aria-label="पूर्वावलोकन"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-[#A1A1AA] dark:hover:bg-[#23252A] dark:hover:text-[#F5F5F5]"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span className="hidden lg:inline">पूर्वावलोकन</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleFocusMode}
            title={focusMode ? "फ़ोकस मोड बंद करें" : "फ़ोकस मोड"}
            aria-label={focusMode ? "फ़ोकस मोड बंद करें" : "फ़ोकस मोड"}
            aria-pressed={focusMode}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-[#A1A1AA] dark:hover:bg-[#23252A] dark:hover:text-[#F5F5F5]",
              focusMode && "bg-[#F97316]/15 text-[#EA580C] dark:text-[#F97316]"
            )}
          >
            {focusMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          {!focusMode && (
            <button
              type="button"
              onClick={() => setInspectorOpen((p) => !p)}
              aria-expanded={inspectorOpen}
              title="लेख सेटिंग्स"
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                inspectorOpen
                  ? "border-[#F97316]/50 bg-[#F97316]/10 text-[#EA580C] dark:bg-[#F97316]/15 dark:text-[#F97316]"
                  : "border-zinc-200 text-zinc-700 hover:bg-zinc-100 dark:border-[#303238] dark:text-[#F5F5F5] dark:hover:bg-[#23252A]"
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">सेटिंग्स</span>
            </button>
          )}

          {!isEditorialRole ? (
            <button
              type="button"
              onClick={() => performSave({ customStatus: ArticleStatus.Submitted })}
              disabled={isManualSaving || !content.trim() || !title.trim()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F97316] px-3 text-xs font-semibold text-white hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isManualSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>जमा करें</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => performSave({ redirectOnDone: !persistedId })}
              disabled={isManualSaving || !title.trim()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F97316] px-3 text-xs font-semibold text-white hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isManualSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{persistedId ? "अपडेट" : "सहेजें"}</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile compact autosave bar */}
      <div className="flex items-center justify-center border-b border-zinc-200/60 bg-[#FDFCF7] px-3 py-1 sm:hidden dark:border-[#303238]/60 dark:bg-[#151619]">
        {renderSaveStatus()}
      </div>

      {/* Main Writing Canvas + Collapsible Right Settings Panel */}
      <div className="relative flex flex-1 min-h-0">
        <main className="flex-1 px-4 py-4 sm:px-8 sm:py-6">
          <div className="mx-auto max-w-[820px] space-y-2 pb-16">
            {/* 1. Optional Cover Image */}
            {!focusMode && (
              <ArticleFeaturedImageUploader
                value={coverImage}
                onChange={(url, alt) => {
                  setCoverImage(url);
                  if (alt && !coverAlt) setCoverAlt(alt);
                  markDirty();
                }}
                articleId={persistedId || undefined}
                compact={!coverImage}
              />
            )}

            {/* 2. Headline */}
            <textarea
              ref={titleRef}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                markDirty();
                e.target.style.height = "auto";
                e.target.style.height = `${e.target.scrollHeight}px`;
              }}
              rows={1}
              placeholder={WRITING_STUDIO_PLACEHOLDERS.headline}
              aria-label={WRITING_STUDIO_PLACEHOLDERS.headline}
              className="w-full resize-none overflow-hidden border-none bg-transparent pt-1 font-serif text-3xl font-bold leading-snug text-zinc-900 placeholder:text-zinc-500 focus:outline-none sm:text-[38px] sm:leading-[1.22] dark:text-[#F5F5F5] dark:placeholder:text-[#A1A1AA]"
            />

            {/* 3. Subtitle / Short Intro */}
            <textarea
              ref={subtitleRef}
              value={subtitle}
              onChange={(e) => {
                setSubtitle(e.target.value);
                markDirty();
                e.target.style.height = "auto";
                e.target.style.height = `${e.target.scrollHeight}px`;
              }}
              rows={1}
              maxLength={240}
              placeholder={WRITING_STUDIO_PLACEHOLDERS.subtitle}
              aria-label={WRITING_STUDIO_PLACEHOLDERS.subtitle}
              className="w-full resize-none overflow-hidden border-none bg-transparent font-serif text-lg leading-relaxed text-zinc-700 placeholder:text-zinc-500 focus:outline-none sm:text-xl dark:text-zinc-300 dark:placeholder:text-[#A1A1AA]"
            />

            {/* 4. Sticky Formatting Toolbar + 5. Article Body */}
            <div className="pt-1">
              <RichTextEditor
                content={content}
                placeholder={WRITING_STUDIO_PLACEHOLDERS.body}
                onChange={(md) => {
                  setContent(md);
                  markDirty();
                }}
              />
            </div>
          </div>
        </main>

        {/* Desktop collapsible right Settings Panel */}
        {inspectorOpen && !focusMode && (
          <aside className="hidden w-80 shrink-0 border-l border-zinc-200 bg-white p-5 lg:block dark:border-[#303238] dark:bg-[#151619]">
            <div className="sticky top-[76px] max-h-[calc(100vh-96px)] overflow-y-auto pr-1">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-serif text-base font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                  लेख सेटिंग्स
                </h2>
                <button
                  type="button"
                  onClick={() => setInspectorOpen(false)}
                  aria-label="सेटिंग्स बंद करें"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:text-[#A1A1AA] dark:hover:bg-[#23252A]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {inspectorBody}
              {!isEditorialRole && (
                <div className="mt-6 border-t border-zinc-200 pt-4 dark:border-[#303238]">
                  <button
                    type="button"
                    onClick={() => performSave({ customStatus: ArticleStatus.Draft })}
                    disabled={isManualSaving || !title.trim() || !content.trim()}
                    className="h-9 w-full rounded-lg border border-zinc-200 text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 dark:border-[#303238] dark:text-[#F5F5F5] dark:hover:bg-[#23252A]"
                  >
                    प्रारूप सहेजें
                  </button>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Mobile/Tablet full-height opaque Settings Sheet */}
        {inspectorOpen && !focusMode && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/50 lg:hidden">
            <div className="flex h-full w-full max-w-sm flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-[#303238] dark:bg-[#151619]">
              <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-[#303238]">
                <h2 className="font-serif text-base font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                  लेख सेटिंग्स
                </h2>
                <button
                  type="button"
                  onClick={() => setInspectorOpen(false)}
                  aria-label="सेटिंग्स बंद करें"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 dark:text-[#A1A1AA]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-4 py-4">{inspectorBody}</div>
              <div className="flex gap-2 border-t border-zinc-200 p-3 dark:border-[#303238]">
                {!isEditorialRole && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectorOpen(false);
                      performSave({ customStatus: ArticleStatus.Draft });
                    }}
                    className="h-9 flex-1 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-800 dark:border-[#303238] dark:text-[#F5F5F5]"
                  >
                    प्रारूप सहेजें
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setInspectorOpen(false);
                    performSave();
                  }}
                  className="h-9 flex-1 rounded-lg bg-[#F97316] text-xs font-semibold text-white hover:bg-[#EA580C]"
                >
                  सहेजें
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
