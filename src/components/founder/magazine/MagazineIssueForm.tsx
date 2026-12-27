"use client";

import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { magazineIssueSchema, MagazineIssueFormValues } from "@/lib/validations/magazine";
import { createMagazineIssue, updateMagazineIssue, deleteMagazineIssue } from "@/lib/actions/magazineActions";
import { MagazineIssue } from "@/types/content";
import CoverImageUploader from "./CoverImageUploader";
import PdfUploader from "./PdfUploader";
import Link from "next/link";

interface MagazineIssueFormProps {
  initialData?: MagazineIssue | null;
  isEditing?: boolean;
}

export default function MagazineIssueForm({ initialData, isEditing = false }: MagazineIssueFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSeoOpen, setIsSeoOpen] = useState(false);
  const [autoSlug, setAutoSlug] = useState(!isEditing);

  const defaultValues: MagazineIssueFormValues = {
    title: initialData?.title || "",
    slug: initialData?.slug || "",
    volume: initialData?.volume || 1,
    issue_number: initialData?.issue_number || 1,
    publication_date: initialData?.publication_date
      ? new Date(initialData.publication_date).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0],
    cover_image_url: initialData?.cover_image_url || initialData?.cover_image || null,
    pdf_url: initialData?.pdf_url || initialData?.pdf_source_url || null,
    pdf_size: initialData?.pdf_size || null,
    page_count: initialData?.page_count || 0,
    editorial_note: initialData?.editorial_note || "",
    status: (initialData?.status as any) || "draft",
    meta_title: initialData?.meta_title || "",
    meta_description: initialData?.meta_description || "",
    meta_keywords: initialData?.meta_keywords || "",
  };

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(magazineIssueSchema),
    defaultValues,
  });

  const titleValue = watch("title");
  const currentStatus = watch("status");
  const coverImageUrl = watch("cover_image_url");
  const pdfUrl = watch("pdf_url");
  const pdfSize = watch("pdf_size");
  const pageCount = watch("page_count");

  // Auto-generate slug from title
  useEffect(() => {
    if (autoSlug && titleValue && !isEditing) {
      const generatedSlug = titleValue
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-");
      setValue("slug", generatedSlug, { shouldValidate: true });
    }
  }, [titleValue, autoSlug, isEditing, setValue]);

  const handleFormSubmit = async (data: MagazineIssueFormValues, targetStatus?: "draft" | "ready" | "published") => {
    setIsSubmitting(true);
    setFormError(null);
    setSuccessMessage(null);

    const submitData = {
      ...data,
      status: targetStatus || data.status,
    };

    try {
      if (isEditing && initialData?.id) {
        await updateMagazineIssue(initialData.id, submitData);
        setSuccessMessage("Magazine issue updated successfully!");
        router.refresh();
      } else {
        const created = await createMagazineIssue(submitData);
        setSuccessMessage("Magazine issue created successfully!");
        router.push(`/admin/magazine/builder/${created.id}`);
      }
    } catch (err: any) {
      setFormError(err.message || "Failed to save magazine issue.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!initialData?.id) return;
    if (!confirm(`Are you sure you want to delete "${initialData.title}"? This action cannot be undone.`)) {
      return;
    }

    setIsDeleting(true);
    try {
      await deleteMagazineIssue(initialData.id);
      router.push("/admin/magazine");
    } catch (err: any) {
      alert("Failed to delete issue: " + err.message);
      setIsDeleting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit((data: any) => handleFormSubmit(data as MagazineIssueFormValues))} className="pb-28 space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-3">
            <Link
              href="/admin/magazine"
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center gap-1 transition"
            >
              &larr; Back to Issues
            </Link>
            <span className="text-slate-300 dark:text-slate-700">&bull;</span>
            <span className="text-xs font-mono uppercase tracking-wider text-slate-500">
              {isEditing ? "Edit Issue" : "New Edition"}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 dark:text-white mt-1">
            {isEditing ? `Edit: ${initialData?.title}` : "Create New Magazine Issue"}
          </h1>
        </div>

        {isEditing && (
          <div className="flex items-center gap-3">
            <Link
              href={`/admin/magazine/builder/${initialData?.id}`}
              className="px-4 py-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-sm font-semibold rounded-lg transition border border-indigo-200 dark:border-indigo-800 flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Open Issue Builder
            </Link>

            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="px-4 py-2 bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-sm font-semibold rounded-lg transition border border-rose-200 dark:border-rose-800"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        )}
      </div>

      {/* Global Alerts */}
      {formError && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-sm font-medium flex items-center justify-between">
          <span>{formError}</span>
          <button type="button" onClick={() => setFormError(null)} className="text-rose-500 hover:text-rose-700">
            &times;
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-300 text-sm font-medium flex items-center justify-between">
          <span>{successMessage}</span>
          <button type="button" onClick={() => setSuccessMessage(null)} className="text-emerald-500 hover:text-emerald-700">
            &times;
          </button>
        </div>
      )}

      {/* 1. Basic Information Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 font-bold text-sm">
            1
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Basic Information</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Core identifiers and publication volume metadata</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Title */}
          <div className="md:col-span-2 space-y-1.5">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Issue Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. जुलाई 2026 विशेषांक - एआई और भारत की डिजिटल क्रांति"
              {...register("title")}
              className={`w-full px-4 py-2.5 rounded-xl border ${
                errors.title
                  ? "border-rose-500 bg-rose-50/30"
                  : "border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50"
              } text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition`}
            />
            {errors.title && <p className="text-xs text-rose-500 font-medium">{errors.title.message}</p>}
          </div>

          {/* Slug */}
          <div className="md:col-span-2 space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                URL Slug <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setAutoSlug(!autoSlug)}
                className="text-xs text-primary hover:underline font-medium"
              >
                {autoSlug ? "Disable Auto-Slug" : "Auto-generate from title"}
              </button>
            </div>
            <div className="flex items-center">
              <span className="px-3 py-2.5 bg-slate-100 dark:bg-slate-800 border border-r-0 border-slate-300 dark:border-slate-700 rounded-l-xl text-xs font-mono text-slate-500">
                /magazine/
              </span>
              <input
                type="text"
                placeholder="july-2026-special-issue"
                {...register("slug")}
                className={`w-full px-4 py-2.5 rounded-r-xl border ${
                  errors.slug
                    ? "border-rose-500 bg-rose-50/30"
                    : "border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50"
                } text-slate-900 dark:text-white text-sm font-mono focus:ring-2 focus:ring-primary focus:outline-none transition`}
              />
            </div>
            {errors.slug && <p className="text-xs text-rose-500 font-medium">{errors.slug.message}</p>}
          </div>

          {/* Volume */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Volume Number
            </label>
            <input
              type="number"
              min={1}
              {...register("volume", { valueAsNumber: true })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition"
            />
            {errors.volume && <p className="text-xs text-rose-500 font-medium">{errors.volume.message}</p>}
          </div>

          {/* Issue Number */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Issue Number
            </label>
            <input
              type="number"
              min={1}
              {...register("issue_number", { valueAsNumber: true })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition"
            />
            {errors.issue_number && <p className="text-xs text-rose-500 font-medium">{errors.issue_number.message}</p>}
          </div>

          {/* Publication Date */}
          <div className="md:col-span-2 space-y-1.5">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Publication Date
            </label>
            <input
              type="date"
              {...register("publication_date")}
              className="w-full sm:w-1/2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition"
            />
          </div>
        </div>
      </div>

      {/* 2. Cover Image Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 font-bold text-sm">
            2
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Cover Image</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">High-resolution cover portrait for catalog and reader cards</p>
          </div>
        </div>

        <CoverImageUploader
          value={coverImageUrl}
          onChange={(url) => setValue("cover_image_url", url, { shouldValidate: true })}
        />
      </div>

      {/* 3. Magazine PDF Card (OPTIONAL) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 font-bold text-sm">
            3
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Magazine PDF</h2>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                OPTIONAL
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Attach complete print edition PDF for download and archive</p>
          </div>
        </div>

        <PdfUploader
          pdfUrl={pdfUrl}
          pdfSize={pdfSize}
          pageCount={pageCount}
          onChange={({ pdf_url, pdf_size, page_count }) => {
            setValue("pdf_url", pdf_url, { shouldValidate: true });
            setValue("pdf_size", pdf_size || null, { shouldValidate: true });
            setValue("page_count", page_count ?? 0, { shouldValidate: true });
          }}
        />
      </div>

      {/* 4. Editorial Note */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 font-bold text-sm">
            4
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Editorial Note</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Editor-in-Chief message introducing this issue</p>
          </div>
        </div>

        <textarea
          rows={6}
          placeholder="Write editorial note..."
          {...register("editorial_note")}
          className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition"
        ></textarea>
      </div>

      {/* 5. SEO Settings (Collapsible) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden transition">
        <button
          type="button"
          onClick={() => setIsSeoOpen(!isSeoOpen)}
          className="w-full p-6 flex items-center justify-between text-left hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 font-bold text-sm">
              5
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">SEO Settings</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Search engine metadata, open-graph tags, and keywords</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-slate-400">
            <span className="text-xs font-semibold">{isSeoOpen ? "Collapse" : "Expand"}</span>
            <svg
              className={`w-5 h-5 transition-transform duration-200 ${isSeoOpen ? "rotate-180" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </button>

        {isSeoOpen && (
          <div className="p-6 border-t border-slate-100 dark:border-slate-800 space-y-4 bg-slate-50/30 dark:bg-slate-900/30">
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                Meta Title
              </label>
              <input
                type="text"
                placeholder="युवाक्षर अंक - जुलाई 2026 E-Magazine Edition"
                {...register("meta_title")}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                Meta Description
              </label>
              <textarea
                rows={3}
                placeholder="युवाक्षर पत्रिका का मासिक संस्करण पढ़ें जिसमें हिंदी साहित्य, तकनीक, और सामाजिक मुद्दों पर विश्लेषण प्रस्तुत है।"
                {...register("meta_description")}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition"
              ></textarea>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                Meta Keywords
              </label>
              <input
                type="text"
                placeholder="yuvakshar, magazine, hindi magazine, digital edition, literature"
                {...register("meta_keywords")}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-primary focus:outline-none transition"
              />
            </div>
          </div>
        )}
      </div>

      {/* 6. Publication Status */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 font-bold text-sm">
            6
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Publication Status</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Choose public visibility lifecycle for this issue</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Draft */}
          <label
            onClick={() => setValue("status", "draft", { shouldValidate: true })}
            className={`p-4 rounded-xl border-2 cursor-pointer transition flex flex-col justify-between ${
              currentStatus === "draft"
                ? "border-slate-900 bg-slate-50 dark:border-white dark:bg-slate-800"
                : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            <div className="flex justify-between items-start mb-2">
              <span className="font-bold text-sm text-slate-900 dark:text-white">Draft</span>
              <span className="w-4 h-4 rounded-full border border-slate-400 flex items-center justify-center">
                {currentStatus === "draft" && <span className="w-2 h-2 rounded-full bg-slate-900 dark:bg-white" />}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Only visible to editors and admins in CMS workspace.
            </p>
          </label>

          {/* Ready */}
          <label
            onClick={() => setValue("status", "ready", { shouldValidate: true })}
            className={`p-4 rounded-xl border-2 cursor-pointer transition flex flex-col justify-between ${
              currentStatus === "ready"
                ? "border-blue-600 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/40"
                : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            <div className="flex justify-between items-start mb-2">
              <span className="font-bold text-sm text-blue-700 dark:text-blue-300">Ready</span>
              <span className="w-4 h-4 rounded-full border border-blue-400 flex items-center justify-center">
                {currentStatus === "ready" && <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400" />}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Issue structure compiled and pending final publishing approval.
            </p>
          </label>

          {/* Published */}
          <label
            onClick={() => setValue("status", "published", { shouldValidate: true })}
            className={`p-4 rounded-xl border-2 cursor-pointer transition flex flex-col justify-between ${
              currentStatus === "published"
                ? "border-emerald-600 bg-emerald-50/40 dark:border-emerald-500 dark:bg-emerald-950/40"
                : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
            }`}
          >
            <div className="flex justify-between items-start mb-2">
              <span className="font-bold text-sm text-emerald-700 dark:text-emerald-300">Published</span>
              <span className="w-4 h-4 rounded-full border border-emerald-400 flex items-center justify-center">
                {currentStatus === "published" && <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live for all public readers on the Yuvakshar Magazine portal.
            </p>
          </label>
        </div>
      </div>

      {/* 7. Action Buttons - Bottom Sticky Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 p-4 shadow-lg">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 hidden sm:flex">
            <span>Status:</span>
            <span className="font-bold uppercase tracking-wider text-slate-900 dark:text-white px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded">
              {currentStatus}
            </span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleSubmit((data: any) => handleFormSubmit(data as MagazineIssueFormValues, "draft"))}
              disabled={isSubmitting}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold rounded-xl transition shadow-sm"
            >
              Save Draft
            </button>

            {isEditing && initialData?.id && (
              <Link
                href={`/admin/magazine/builder/${initialData.id}`}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold rounded-xl transition shadow-sm hidden md:inline-flex items-center gap-1.5"
              >
                Preview / Builder
              </Link>
            )}

            <button
              type="button"
              onClick={handleSubmit((data: any) => handleFormSubmit(data as MagazineIssueFormValues, "published"))}
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-sm font-bold rounded-xl transition shadow-md flex items-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processing...
                </>
              ) : (
                "Publish Issue"
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
