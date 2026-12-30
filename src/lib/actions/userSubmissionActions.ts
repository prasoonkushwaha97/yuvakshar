"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { isUuid, safeUrl } from "@/lib/security/safe";
import { ArticleStatus } from "@/types/content";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EDITABLE_CONTRIBUTOR_STATUSES = new Set<string>([
  ArticleStatus.Draft,
  ArticleStatus.RevisionRequested,
]);

export async function submitGuestArticle(formData: FormData) {
  const fullName = String(formData.get("fullName") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const mobile = String(formData.get("mobile") || "").trim();
  const title = String(formData.get("title") || "").trim();
  const content = String(formData.get("content") || "").trim();
  const category = String(formData.get("category") || "Opinion").trim().slice(0, 100);

  if (!fullName || fullName.length > 150) {
    return { error: "Please provide a valid full name." };
  }
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return { error: "Please provide a valid email address." };
  }
  if (!title || title.length > 300) {
    return { error: "Please provide a valid article title." };
  }
  if (!content || content.length < 20 || content.length > 50000) {
    return { error: "Article content must be between 20 and 50,000 characters." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("guest_submissions")
    .insert([
      {
        full_name: fullName,
        email,
        mobile: mobile ? mobile.slice(0, 30) : null,
        title,
        content,
        category,
        status: "Submitted",
      },
    ]);

  if (error) {
    console.error("Guest submission error:", error.code || error.message);
    return { error: "Failed to submit guest article. Please try again." };
  }

  return { success: true };
}

export async function submitUserArticle(formData: FormData, isDraft: boolean = false) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be logged in to submit an article." };
  }

  // Block suspended/deactivated accounts
  const { data: profileRow } = await supabase
    .from("profiles")
    .select("status")
    .eq("id", user.id)
    .single();
  if (profileRow?.status && profileRow.status.toLowerCase() !== "active") {
    return { error: "Your account is not active and cannot submit articles." };
  }

  const title = String(formData.get("title") || "").trim().slice(0, 300);
  const content = String(formData.get("content") || "").trim();
  const category = String(formData.get("category") || "").trim();
  const rawArticleId = String(formData.get("id") || "").trim();
  const articleId = rawArticleId ? rawArticleId : null;
  const metaTitle = String(formData.get("meta_title") || "").trim().slice(0, 255);
  const metaDescription = String(formData.get("meta_description") || "").trim().slice(0, 500);
  const rawCustomSlug = String(formData.get("slug") || "").trim();
  const rawCoverImage = String(formData.get("cover_image") || "").trim();
  const summaryHi = formData.get("summary_hi");

  if (!title || !content) {
    return { error: "Title and content are required." };
  }
  if (articleId && !isUuid(articleId)) {
    return { error: "Invalid article ID." };
  }

  const isStaff = await hasAnyRole(["admin", "editor", "founder"]);
  const mode = String(formData.get("mode") || "");
  const isEditingAsAdmin = isStaff && mode === "admin";

  // Resolve category ID (UUID or slug)
  let categoryId: string | null = null;
  if (category) {
    if (isUuid(category)) {
      categoryId = category;
    } else {
      const { data: categories } = await supabase
        .from("categories")
        .select("id")
        .eq("slug", category)
        .limit(1);
      categoryId = categories && categories.length > 0 ? categories[0].id : null;
    }
  }

  // Normal community users MUST ONLY set Draft or Submitted
  const status = isDraft ? ArticleStatus.Draft : ArticleStatus.Submitted;

  // Match live articles table schema (no nonexistent `author`, `editor_id`, or `editorial_metadata`)
  const payload: Record<string, unknown> = {
    title,
    title_hi: title,
    english_title: title,
    content,
    status,
    category_id: categoryId,
    meta_title: metaTitle || null,
    meta_description: metaDescription || null,
    updated_at: new Date().toISOString(),
  };

  if (typeof summaryHi === "string") {
    payload.summary = summaryHi.trim().slice(0, 1500);
    payload.summary_hi = summaryHi.trim().slice(0, 1500);
  }

  if (rawCoverImage) {
    const cleanedCover = safeUrl(rawCoverImage, "");
    if (!cleanedCover) {
      return { error: "Invalid cover image URL." };
    }
    payload.cover_image = cleanedCover;
  }

  const ALLOWED_ARTICLE_TYPES = new Set([
    "article",
    "news",
    "report",
    "analysis",
    "opinion",
    "editorial",
    "feature",
    "interview",
    "fact_check",
  ]);
  const rawArticleType = formData.get("article_type");
  if (typeof rawArticleType === "string") {
    const normalizedType = rawArticleType.trim().toLowerCase();
    payload.article_type = ALLOWED_ARTICLE_TYPES.has(normalizedType) ? normalizedType : "article";
  }
  const optionalTextFields: Array<[string, number]> = [
    ["cover_alt", 500],
    ["cover_caption", 1000],
    ["cover_credit", 300],
    ["cover_source", 500],
    ["public_references", 10000],
  ];
  for (const [field, maxLen] of optionalTextFields) {
    const rawVal = formData.get(field);
    if (typeof rawVal === "string") {
      const cleaned = rawVal.trim().slice(0, maxLen);
      payload[field] = cleaned || null;
    }
  }

  if (rawCustomSlug) {
    payload.slug = rawCustomSlug.replace(/[^a-zA-Z0-9\u0900-\u097F-]/g, "-").replace(/-+/g, "-").slice(0, 200);
  } else if (!articleId) {
    payload.slug = `contrib-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
  }

  if (!isEditingAsAdmin) {
    payload.author_id = user.id;
  } else if (!articleId) {
    payload.author_id = user.id;
  }

  if (articleId) {
    if (!isEditingAsAdmin) {
      const { data: existing } = await supabase
        .from("articles")
        .select("id, author_id, status")
        .eq("id", articleId)
        .single();

      if (!existing || existing.author_id !== user.id) {
        return { error: "Unauthorized: You can only edit your own articles." };
      }
      if (!EDITABLE_CONTRIBUTOR_STATUSES.has(existing.status)) {
        return { error: "This article is locked in editorial review or already published and cannot be edited." };
      }
    }

    const { data, error } = await supabase
      .from("articles")
      .update(payload)
      .eq("id", articleId)
      .select("id, slug, status, updated_at")
      .single();

    if (error) {
      console.error("Update contributor article error:", error.code || error.message);
      return { error: "Failed to update article." };
    }

    revalidatePath("/workspace/articles");
    return { success: true, data };
  } else {
    const { data, error } = await supabase
      .from("articles")
      .insert([payload])
      .select("id, slug, status, created_at")
      .single();

    if (error) {
      console.error("Insert contributor article error:", error.code || error.message);
      return { error: "Failed to submit article." };
    }

    revalidatePath("/workspace/articles");
    return { success: true, data };
  }
}

export async function getUserSubmissions() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not logged in", submissions: [] };
  }

  const { data, error } = await supabase
    .from("articles")
    .select("id, title, status, updated_at, created_at, cover_image, summary")
    .eq("author_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Fetch submissions error:", error.code || error.message);
    return { error: error.message, submissions: [] };
  }

  return { submissions: data };
}

export async function getSubmissionDetails(id: string) {
  if (!isUuid(id)) {
    return { error: "Invalid submission ID", data: null };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not logged in", data: null };
  }

  const { data: article, error: articleError } = await supabase
    .from("articles")
    .select(
      "id, title, content, status, created_at, updated_at, cover_image, article_type, cover_alt, cover_caption, cover_credit, cover_source, public_references, summary, category_id, slug"
    )
    .eq("id", id)
    .eq("author_id", user.id)
    .single();

  if (articleError) {
    return { error: articleError.message, data: null };
  }

  const { data: notes } = await supabase
    .from("review_notes")
    .select("id, note, created_at, profiles(id, name, avatar_url)")
    .eq("article_id", id)
    .order("created_at", { ascending: true });

  return {
    data: {
      ...article,
      notes: notes || [],
    },
  };
}

export async function deleteUserDraft(id: string) {
  if (!isUuid(id)) {
    return { error: "अमान्य प्रारूप ID।" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "लॉगिन आवश्यक है।" };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("articles")
    .select("id, author_id, status")
    .eq("id", id)
    .single();

  if (fetchError || !existing || existing.author_id !== user.id) {
    return { error: "आप केवल अपना स्वयं का प्रारूप ही हटा सकते हैं।" };
  }

  if (existing.status !== ArticleStatus.Draft) {
    return { error: "केवल प्रारूप स्थिति वाले लेख को ही हटाया जा सकता है।" };
  }

  const { error: deleteError } = await supabase
    .from("articles")
    .delete()
    .eq("id", id)
    .eq("author_id", user.id)
    .eq("status", ArticleStatus.Draft);

  if (deleteError) {
    console.error("Delete draft error:", deleteError.code || deleteError.message);
    return { error: "प्रारूप हटाया नहीं जा सका। कृपया पुनः प्रयास करें।" };
  }

  revalidatePath("/workspace/articles");
  return { success: true };
}

export async function submitExistingDraft(id: string) {
  if (!isUuid(id)) {
    return { error: "अमान्य प्रारूप ID।" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "लॉगिन आवश्यक है।" };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("articles")
    .select("id, author_id, status, title, content")
    .eq("id", id)
    .single();

  if (fetchError || !existing || existing.author_id !== user.id) {
    return { error: "आप केवल अपना स्वयं का लेख ही समीक्षा हेतु भेज सकते हैं।" };
  }

  if (!EDITABLE_CONTRIBUTOR_STATUSES.has(existing.status)) {
    return { error: "यह लेख पहले से समीक्षाधीन या प्रकाशित है।" };
  }

  if (!String(existing.title || "").trim() || !String(existing.content || "").trim()) {
    return { error: "समीक्षा हेतु भेजने से पहले शीर्षक और लेख सामग्री आवश्यक हैं।" };
  }

  const { data, error: updateError } = await supabase
    .from("articles")
    .update({
      status: ArticleStatus.Submitted,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("author_id", user.id)
    .in("status", Array.from(EDITABLE_CONTRIBUTOR_STATUSES))
    .select("id, status, updated_at")
    .single();

  if (updateError) {
    console.error("Submit draft error:", updateError.code || updateError.message);
    return { error: "लेख समीक्षा हेतु भेजा नहीं जा सका।" };
  }

  revalidatePath("/workspace/articles");
  return { success: true, data };
}
