"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  Award,
  Check,
  Clock,
  Globe,
  Monitor,
  Save,
  SlidersHorizontal,
  Smartphone,
  Tag,
  User,
  X,
  Eye,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { createArticle, updateArticle, getAuthorsForSelect } from "@/lib/actions/articleActions";
import { submitUserArticle } from "@/lib/actions/userSubmissionActions";
import { useRouter } from "next/navigation";
import { ArticleStatus, type Category } from "@/types/content";
import { RichTextEditor } from "@/components/editor/RichTextEditor";
import ArticleContent from "@/components/articles/ArticleContent";
import ArticleFeaturedImageUploader from "@/components/editor/ArticleFeaturedImageUploader";
import { getCategories } from "@/lib/actions/categoryActions";
import { cn } from "@/lib/utils";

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

export default function EditorClient({
  article,
  isNew,
  isEditorialRole = false,
  showBackButton = false,
}: {
  article: any;
  isNew: boolean;
  isEditorialRole?: boolean;
  showBackButton?: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(article?.title_hi || "");
  const [subtitle, setSubtitle] = useState(article?.summary_hi || article?.summary || "");
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const subtitleRef = useRef<HTMLTextAreaElement>(null);

  const [content, setContent] = useState(article?.content || "");
  const [status, setStatus] = useState(article?.status || ArticleStatus.Draft);
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(
    article?.updated_at ? new Date(article.updated_at) : null
  );

  // Inspector metadata
  const [author, setAuthor] = useState(article?.author_id || article?.profiles?.id || "");
  const [category, setCategory] = useState(article?.category_id || "");
  const [tagsText, setTagsText] = useState(
    Array.isArray(article?.tags) ? article.tags.join(", ") : ""
  );
  const [scheduledIst, setScheduledIst] = useState(() => formatIstLocalInput(article?.scheduled_for));
  const [coverImage, setCoverImage] = useState(article?.cover_image || "");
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

  // Progressive disclosure: Inspector starts collapsed on narrow screens, cleanly toggleable on desktop
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [seoExpanded, setSeoExpanded] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");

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

  // Warn before accidental tab close with unsaved edits
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const markDirty = () => {
    if (!dirty) setDirty(true);
  };

  const renderCategoryOptions = () => {
    const parents = categoriesList
      .filter((c) => !c.parent_id)
      .sort((a, b) => (a.name_hi || a.name_en || "").localeCompare(b.name_hi || b.name_en || "", "hi"));

    return parents.map((parent) => {
      const children = categoriesList
        .filter((c) => c.parent_id === parent.id)
        .sort((a, b) => (a.name_hi || a.name_en || "").localeCompare(b.name_hi || b.name_en || "", "hi"));
      const parentLabel = parent.name_hi || parent.name_en || "Unnamed";

      if (children.length > 0) {
        return (
          <optgroup key={parent.id} label={parentLabel}>
            <option value={parent.id}>{parentLabel}</option>
            {children.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name_hi || child.name_en || "Unnamed"}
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

  const parsedTags = tagsText
    .split(",")
    .map((s: string) => s.trim())
    .filter(Boolean);

  const mockPreviewArticle = {
    ...article,
    id: article?.id || "preview-id",
    title_hi: title,
    summary_hi: subtitle,
    content,
    cover_image: coverImage,
    tags: parsedTags,
    slug: slug || "preview-slug",
    published_at: article?.published_at || new Date().toISOString(),
    created_at: article?.created_at || new Date().toISOString(),
    categories: article?.categories || { id: category, name_hi: "संपादकीय" },
    profiles: article?.profiles || { id: author, name: "युवाक्षर डेस्क" },
  };

  const handleSave = async (e?: React.FormEvent, customStatus?: string) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    const saveStatus = customStatus || status;
    const scheduledIso = scheduledIst ? new Date(`${scheduledIst}:00+05:30`).toISOString() : null;

    try {
      if (isEditorialRole) {
        const payload = {
          title_hi: title,
          summary_hi: subtitle,
          content,
          cover_image: coverImage,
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
          status: saveStatus as any,
        };

        if (isNew) {
          await createArticle(payload);
          setLastSaved(new Date());
          setDirty(false);
          toast.success("प्रारूप सहेजा गया / Draft created");
          router.push("/admin/editorial");
        } else {
          await updateArticle(article.id, payload);
          setLastSaved(new Date());
          setDirty(false);
          if (customStatus) setStatus(customStatus);
          toast.success("परिवर्तन सहेजे गए / Changes saved");
        }
      } else {
        const formData = new FormData();
        formData.append("title", title);
        formData.append("summary_hi", subtitle);
        formData.append("content", content);
        if (coverImage) formData.append("cover_image", coverImage);
        if (category) formData.append("category", category);
        if (!isNew && article?.id) formData.append("id", article.id);

        const isDraft = saveStatus === ArticleStatus.Draft;
        const result = await submitUserArticle(formData, isDraft);

        if (result.error) {
          throw new Error(result.error);
        }
        setLastSaved(new Date());
        setDirty(false);
        if (customStatus) setStatus(customStatus);
        toast.success(isDraft ? "प्रारूप सहेजा गया" : "समीक्षा के लिए भेजा गया");

        if (isNew && result.data?.id) {
          router.push(`/workspace/articles/submission/${result.data.id}`);
        } else if (!isDraft) {
          router.push("/workspace/articles");
        }
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to save article");
    } finally {
      setIsSaving(false);
    }
  };

  if (isPreviewMode) {
    return (
      <div className="flex flex-col min-h-[calc(100vh-56px)] bg-[var(--admin-surface,var(--card))]">
        <div className="sticky top-0 z-20 flex h-13 items-center justify-between border-b border-[var(--admin-border,var(--border))] bg-[var(--admin-surface,var(--card))] px-4">
          <button
            type="button"
            onClick={() => setIsPreviewMode(false)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--admin-text-muted,var(--muted-foreground))] hover:text-[var(--admin-text,var(--foreground))] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>संपादन पर लौटें</span>
          </button>

          <div className="inline-flex items-center rounded-lg border border-[var(--admin-border,var(--border))] p-0.5">
            {(["desktop", "mobile"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPreviewDevice(mode)}
                aria-label={mode}
                className={cn(
                  "inline-flex h-7 w-8 items-center justify-center rounded-md cursor-pointer",
                  previewDevice === mode
                    ? "bg-[var(--admin-surface-subtle,var(--muted))] text-[var(--admin-text,var(--foreground))]"
                    : "text-[var(--admin-text-muted,var(--muted-foreground))]"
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
        </div>

        <div className="flex-1 overflow-y-auto bg-[var(--admin-bg,var(--background))] py-6 px-3">
          <div
            className={cn(
              "mx-auto rounded-xl border border-[var(--admin-border,var(--border))] bg-[#FDFCF7] dark:bg-[#111110] overflow-hidden",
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
    "h-9 w-full rounded-lg border border-[var(--admin-border,var(--border))] bg-[var(--admin-surface,var(--card))] px-3 text-sm text-[var(--admin-text,var(--foreground))] focus:border-[var(--admin-accent,var(--primary))] focus:outline-none";

  const inspectorBody = (
    <div className="space-y-6">
      {/* Publishing Essentials */}
      {isEditorialRole && (
        <section className="space-y-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-text-muted,var(--muted-foreground))]">
            प्रकाशन / Publishing
          </h3>
          <div className="space-y-2.5">
            <div>
              <label className="mb-1 block text-xs text-[var(--admin-text-muted,var(--muted-foreground))]">
                स्थिति / Status
              </label>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  markDirty();
                }}
                className={inputCls}
              >
                <option value={ArticleStatus.Draft}>Draft · प्रारूप</option>
                <option value={ArticleStatus.Submitted}>Submitted · प्रस्तुत</option>
                <option value={ArticleStatus.UnderReview}>Under Review · समीक्षाधीन</option>
                <option value={ArticleStatus.RevisionRequested}>Revision Requested · संशोधन</option>
                <option value={ArticleStatus.Approved}>Approved · स्वीकृत</option>
                <option value={ArticleStatus.Scheduled}>Scheduled · निर्धारित</option>
                <option value={ArticleStatus.Published}>Published · प्रकाशित</option>
                <option value={ArticleStatus.Rejected}>Rejected · अस्वीकृत</option>
                <option value={ArticleStatus.Archived}>Archived · संग्रहीत</option>
              </select>
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs text-[var(--admin-text-muted,var(--muted-foreground))]">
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
              <label className="mb-1 block text-xs text-[var(--admin-text-muted,var(--muted-foreground))]">
                दृश्यता / Visibility
              </label>
              <select
                value={visibility}
                onChange={(e) => {
                  setVisibility(e.target.value);
                  markDirty();
                }}
                className={inputCls}
              >
                <option value="public">Public</option>
                <option value="members">Logged-in Members</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>
        </section>
      )}

      {/* Cover Image */}
      <section className="space-y-2.5 border-t border-[var(--admin-border,var(--border))] pt-5">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-text-muted,var(--muted-foreground))]">
          कवर छवि / Cover Image
        </h3>
        <ArticleFeaturedImageUploader
          value={coverImage}
          onChange={(url) => {
            setCoverImage(url);
            markDirty();
          }}
          articleId={article?.id}
        />
      </section>

      {/* Classification */}
      <section className="space-y-3 border-t border-[var(--admin-border,var(--border))] pt-5">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-text-muted,var(--muted-foreground))]">
          वर्गीकरण / Details
        </h3>
        <div className="space-y-2.5">
          {isEditorialRole && (
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs text-[var(--admin-text-muted,var(--muted-foreground))]">
                <User className="h-3 w-3" aria-hidden="true" />
                लेखक / Author
              </label>
              <select
                value={author}
                onChange={(e) => {
                  setAuthor(e.target.value);
                  markDirty();
                }}
                className={inputCls}
              >
                {!author && <option value="">Select Author…</option>}
                {!authorsList.some((a) => a.id === author) && author && (
                  <option value={author}>
                    {article?.profiles?.display_name || article?.profiles?.name || "Author"}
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
            <label className="mb-1 block text-xs text-[var(--admin-text-muted,var(--muted-foreground))]">
              श्रेणी / Category
            </label>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                markDirty();
              }}
              className={inputCls}
            >
              <option value="">Select Category…</option>
              {renderCategoryOptions()}
            </select>
          </div>

          {isEditorialRole && (
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs text-[var(--admin-text-muted,var(--muted-foreground))]">
                <Tag className="h-3 w-3" aria-hidden="true" />
                टैग / Tags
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

      {/* Editorial Pick */}
      {isEditorialRole && (
        <section className="space-y-2.5 border-t border-[var(--admin-border,var(--border))] pt-5">
          <label className="flex items-center gap-2 text-[13px] font-medium text-[var(--admin-text,var(--foreground))] cursor-pointer">
            <input
              type="checkbox"
              checked={isEditorPick}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsEditorPick(checked);
                if (checked && !editorPickAt) setEditorPickAt(new Date().toISOString());
                markDirty();
              }}
              className="rounded border-[var(--admin-border,var(--border))] accent-[var(--admin-accent,var(--primary))]"
            />
            <Award className="h-3.5 w-3.5 text-[var(--admin-accent,var(--primary))]" aria-hidden="true" />
            संपादकीय चयन में दिखाएँ
          </label>
          {isEditorPick && (
            <div>
              <label className="mb-1 block text-xs text-[var(--admin-text-muted,var(--muted-foreground))]">
                क्रम / Display Order
              </label>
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

      {/* Collapsible Advanced SEO (Progressive Disclosure) */}
      {isEditorialRole && (
        <section className="border-t border-[var(--admin-border,var(--border))] pt-5">
          <button
            type="button"
            onClick={() => setSeoExpanded((p) => !p)}
            aria-expanded={seoExpanded}
            className="flex w-full items-center justify-between text-left text-[12px] font-semibold text-[var(--admin-text,var(--foreground))] cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-[var(--admin-text-muted,var(--muted-foreground))]" aria-hidden="true" />
              SEO एवं URL स्लग
            </span>
            <span className="text-xs text-[var(--admin-text-muted,var(--muted-foreground))]">
              {seoExpanded ? "−" : "+"}
            </span>
          </button>

          {seoExpanded && (
            <div className="mt-3 space-y-2.5">
              <div>
                <label className="mb-1 block text-xs text-[var(--admin-text-muted,var(--muted-foreground))]">
                  URL Slug
                </label>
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
                <label className="mb-1 block text-xs text-[var(--admin-text-muted,var(--muted-foreground))]">
                  Meta Title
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
                <label className="mb-1 block text-xs text-[var(--admin-text-muted,var(--muted-foreground))]">
                  Meta Description
                </label>
                <textarea
                  rows={3}
                  value={seoDesc}
                  onChange={(e) => {
                    setSeoDesc(e.target.value);
                    markDirty();
                  }}
                  className="w-full rounded-lg border border-[var(--admin-border,var(--border))] bg-[var(--admin-surface,var(--card))] px-3 py-2 text-sm text-[var(--admin-text,var(--foreground))] focus:border-[var(--admin-accent,var(--primary))] focus:outline-none resize-none"
                />
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );

  return (
    <div className="flex flex-col min-h-[calc(100vh-88px)] -mx-3.5 -my-5 sm:-mx-7 sm:-my-7 bg-[var(--admin-surface,var(--card))]">
      {/* Slim Distraction-Free Top Bar */}
      <div className="sticky top-0 z-20 flex h-13 shrink-0 items-center justify-between gap-2 border-b border-[var(--admin-border,var(--border))] bg-[var(--admin-surface,var(--card))]/95 backdrop-blur-sm px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          {showBackButton && (
            <Link
              href={isEditorialRole ? "/admin/editorial" : "/workspace/articles"}
              aria-label="Back"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--admin-text-muted,var(--muted-foreground))] hover:bg-[var(--admin-surface-subtle,var(--muted))] hover:text-[var(--admin-text,var(--foreground))]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <span className="truncate text-[13px] font-medium text-[var(--admin-text,var(--foreground))]">
            {isNew ? "नया प्रारूप" : "लेख संपादन"}
          </span>
          <span className="hidden sm:inline text-xs text-[var(--admin-text-muted,var(--muted-foreground))] tabular-nums">
            {dirty
              ? "· असहेजे परिवर्तन"
              : lastSaved
                ? `· ${lastSaved.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
                : ""}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsPreviewMode(true)}
            title="पूर्वावलोकन / Preview"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[var(--admin-text-muted,var(--muted-foreground))] hover:bg-[var(--admin-surface-subtle,var(--muted))] hover:text-[var(--admin-text,var(--foreground))] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">पूर्वावलोकन</span>
          </button>

          <button
            type="button"
            onClick={() => setInspectorOpen((p) => !p)}
            aria-expanded={inspectorOpen}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer",
              inspectorOpen
                ? "border-[var(--admin-accent,var(--primary))]/40 bg-[var(--admin-accent-soft,var(--accent))] text-[var(--admin-accent,var(--primary))]"
                : "border-[var(--admin-border,var(--border))] text-[var(--admin-text,var(--foreground))] hover:bg-[var(--admin-surface-subtle,var(--muted))]"
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">सेटिंग्स</span>
          </button>

          {!isEditorialRole ? (
            <button
              type="button"
              onClick={() => handleSave(undefined, ArticleStatus.Submitted)}
              disabled={isSaving || !content.trim()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--admin-accent,var(--primary))] px-3.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? <Check className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" /> : <Save className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>जमा करें</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={isSaving}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--admin-accent,var(--primary))] px-3.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? <Check className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" /> : <Save className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{isNew ? "सहेजें" : "अपडेट"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Writing Canvas + Contextual Slide-Over Inspector */}
      <div className="relative flex flex-1 min-h-0">
        <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-8 sm:py-12">
          <div className="mx-auto max-w-3xl space-y-4 pb-24">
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
              placeholder="शीर्षक लिखें…"
              className="w-full resize-none overflow-hidden border-none bg-transparent font-serif text-3xl sm:text-4xl font-semibold leading-snug text-[var(--admin-text,var(--foreground))] placeholder:text-[var(--admin-text-muted,var(--muted-foreground))]/45 focus:outline-none"
            />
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
              maxLength={220}
              placeholder="संक्षिप्त परिचय जोड़ें…"
              className="w-full resize-none overflow-hidden border-none bg-transparent font-serif text-lg sm:text-xl leading-relaxed text-[var(--admin-text-muted,var(--muted-foreground))] placeholder:text-[var(--admin-text-muted,var(--muted-foreground))]/40 focus:outline-none"
            />
            <div className="pt-4 border-t border-[var(--admin-border,var(--border))]/60">
              <RichTextEditor
                content={content}
                onChange={(md) => {
                  setContent(md);
                  markDirty();
                }}
              />
            </div>
          </div>
        </div>

        {/* Desktop collapsible Inspector rail */}
        {inspectorOpen && (
          <aside className="hidden lg:block w-80 shrink-0 border-l border-[var(--admin-border,var(--border))] bg-[var(--admin-bg,var(--background))] overflow-y-auto p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-base font-semibold text-[var(--admin-text,var(--foreground))]">
                लेख सेटिंग्स
              </h2>
              <button
                type="button"
                onClick={() => setInspectorOpen(false)}
                aria-label="Close"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--admin-text-muted,var(--muted-foreground))] hover:bg-[var(--admin-surface-subtle,var(--muted))] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {inspectorBody}
            {!isEditorialRole && (
              <div className="mt-6 pt-4 border-t border-[var(--admin-border,var(--border))]">
                <button
                  type="button"
                  onClick={() => handleSave(undefined, ArticleStatus.Draft)}
                  disabled={isSaving}
                  className="w-full h-9 rounded-lg border border-[var(--admin-border,var(--border))] text-xs font-medium text-[var(--admin-text,var(--foreground))] hover:bg-[var(--admin-surface-subtle,var(--muted))] cursor-pointer"
                >
                  प्रारूप सहेजें
                </button>
              </div>
            )}
          </aside>
        )}

        {/* Mobile/Tablet Slide-Over Inspector */}
        {inspectorOpen && (
          <div className="fixed inset-0 z-50 flex justify-end lg:hidden bg-black/40 backdrop-blur-[1px]">
            <div className="flex h-full w-full max-w-sm flex-col border-l border-[var(--admin-border,var(--border))] bg-[var(--admin-surface,var(--card))] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[var(--admin-border,var(--border))] px-4 py-3">
                <h2 className="font-serif text-base font-semibold text-[var(--admin-text,var(--foreground))]">
                  लेख सेटिंग्स
                </h2>
                <button
                  type="button"
                  onClick={() => setInspectorOpen(false)}
                  aria-label="Close"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--admin-text-muted,var(--muted-foreground))] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-4 py-4">{inspectorBody}</div>
              <div className="border-t border-[var(--admin-border,var(--border))] p-3 flex gap-2">
                {!isEditorialRole && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectorOpen(false);
                      handleSave(undefined, ArticleStatus.Draft);
                    }}
                    className="flex-1 h-9 rounded-lg border border-[var(--admin-border,var(--border))] text-xs font-medium cursor-pointer"
                  >
                    प्रारूप
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setInspectorOpen(false);
                    handleSave();
                  }}
                  className="flex-1 h-9 rounded-lg bg-[var(--admin-accent,var(--primary))] text-xs font-medium text-white cursor-pointer"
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
