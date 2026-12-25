"use server";

import { createClient } from "@/utils/supabase/server";
import { sanitizePostgrestSearch } from "@/lib/security/safe";
import { decodeChaupalContent, stripHtmlToText } from "@/lib/chaupal/codec";

export async function searchChaupal(query: string, tab: "discussions" | "users" | "groups" = "discussions") {
  const cleanQ = sanitizePostgrestSearch(query, 100);
  if (!cleanQ) return [];

  // D-08: Groups module retired from active Chaupal search
  if (tab === "groups") return [];

  const searchQuery = `%${cleanQ}%`;
  const supabase = await createClient();

  if (tab === "discussions") {
    const { data: posts, error } = await supabase
      .from("chaupal_posts")
      .select(
        `
        id,
        content,
        media_url,
        poll_question,
        poll_options,
        created_at,
        is_pinned,
        is_locked,
        group_id,
        author:profiles!chaupal_posts_author_id_fkey(id, name, username, avatar_url, verified, role),
        comments:chaupal_post_comments(count)
      `
      )
      .eq("is_draft", false)
      .eq("is_hidden", false)
      .is("group_id", null)
      .ilike("content", searchQuery)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error || !posts) {
      return [];
    }

    return posts.map((post) => {
      const author = Array.isArray(post.author) ? post.author[0] : post.author;
      const decoded = decodeChaupalContent(String(post.content || ""));
      return {
        id: post.id,
        title: decoded.envelope?.title || null,
        content: stripHtmlToText(decoded.body, 260),
        mediaUrl: post.media_url,
        timestamp: post.created_at,
        author: author ? { ...author, is_verified: Boolean(author.verified) } : null,
        commentsCount: post.comments?.[0]?.count || 0,
        isSaved: false,
        pollQuestion: post.poll_question,
        pollOptions: post.poll_options,
        visibility: "public",
        isPinned: post.is_pinned,
        isLocked: post.is_locked,
      };
    });
  }

  if (tab === "users") {
    const { data: users, error } = await supabase
      .from("profiles")
      .select("id, name, username, avatar_url, verified, role")
      .or("status.is.null,status.eq.active")
      .or(`name.ilike.${searchQuery},username.ilike.${searchQuery}`)
      .limit(20);

    if (error || !users) {
      return [];
    }
    return users.map((u) => ({ ...u, is_verified: Boolean(u.verified) }));
  }

  return [];
}
