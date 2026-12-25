"use server";

import { createClient } from "@/utils/supabase/server";
import { hasAnyRole } from "@/lib/rbacService";
import { emitUserNotification } from "@/lib/server/notificationEmitter";
import { isUuid, safeUrl } from "@/lib/security/safe";

export async function getFeedPosts(cursor?: string, limit = 20, filter = "latest") {
  const supabase = await createClient();
  const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || 20)));
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const userId = authData?.user?.id;

  let query = supabase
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
      likes:chaupal_post_likes(count),
      comments:chaupal_post_comments(count)
    `
    )
    .eq("is_draft", false)
    .eq("is_hidden", false)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (cursor) {
    query = query.lt("created_at", cursor);
  }

  if (filter === "groups") {
    query = query.not("group_id", "is", null);
  } else if (filter === "following") {
    query = query.is("group_id", null);
    if (userId) {
      const { data: following } = await supabase
        .from("user_followers")
        .select("following_id")
        .eq("follower_id", userId);
      const followingIds = following ? following.map((f) => f.following_id) : [];
      if (followingIds.length > 0) {
        query = query.in("author_id", followingIds);
      } else {
        return [];
      }
    } else {
      return [];
    }
  } else {
    query = query.is("group_id", null);
  }

  const { data: posts, error } = await query;
  if (error || !posts) {
    console.error("Error fetching posts:", error?.code || error?.message);
    return [];
  }

  const userLikes = new Set<string>();
  const userSaves = new Set<string>();

  if (userId && posts.length > 0) {
    const postIds = posts.map((p) => p.id);
    const [likesRes, savesRes] = await Promise.all([
      supabase.from("chaupal_post_likes").select("post_id").eq("user_id", userId).in("post_id", postIds),
      supabase.from("bookmarks").select("chaupal_post_id").eq("user_id", userId).in("chaupal_post_id", postIds),
    ]);
    if (likesRes.data) likesRes.data.forEach((l) => userLikes.add(l.post_id));
    if (savesRes.data) savesRes.data.forEach((s) => s.chaupal_post_id && userSaves.add(s.chaupal_post_id));
  }

  return posts.map((post) => {
    const author = Array.isArray(post.author) ? post.author[0] : post.author;
    return {
      id: post.id,
      content: post.content,
      mediaUrl: post.media_url,
      timestamp: post.created_at,
      author: author ? { ...author, is_verified: Boolean(author.verified) } : null,
      likesCount: post.likes[0]?.count || 0,
      commentsCount: post.comments[0]?.count || 0,
      sharesCount: 0,
      isLiked: userLikes.has(post.id),
      isSaved: userSaves.has(post.id),
      pollQuestion: post.poll_question,
      pollOptions: post.poll_options,
      visibility: post.group_id ? "group" : "public",
      isPinned: post.is_pinned,
      isLocked: post.is_locked,
      groupId: post.group_id,
    };
  });
}

export async function createPost({
  content,
  mediaUrl,
  isDraft = false,
  groupId = null,
}: {
  content: string;
  mediaUrl?: string;
  isDraft?: boolean;
  groupId?: string | null;
}) {
  const cleanContent = typeof content === "string" ? content.trim().slice(0, 5000) : "";
  if (!cleanContent) throw new Error("Content is required");
  const safeMedia = mediaUrl ? safeUrl(mediaUrl, "") || null : null;
  if (groupId && !isUuid(groupId)) throw new Error("Invalid group ID");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  if (groupId) {
    const { data: group } = await supabase.from("chaupal_groups").select("is_private, owner_id").eq("id", groupId).single();
    if (group?.is_private && group.owner_id !== userId) {
      const { data: mem } = await supabase
        .from("chaupal_group_members")
        .select("id")
        .eq("group_id", groupId)
        .eq("user_id", userId)
        .maybeSingle();
      if (!mem) throw new Error("Not a member of this private group");
    }
  }

  const { data, error } = await supabase
    .from("chaupal_posts")
    .insert([
      {
        author_id: userId,
        content: cleanContent,
        media_url: safeMedia,
        is_draft: Boolean(isDraft),
        group_id: groupId,
      },
    ])
    .select()
    .single();

  if (error) throw new Error(error.message);

  if (!isDraft) {
    const mentions = cleanContent.match(/@([a-zA-Z0-9_.-]+)/g);
    if (mentions) {
      const usernames = mentions.map((m) => m.slice(1)).slice(0, 20);
      if (usernames.length > 0) {
        const { data: mentionedUsers } = await supabase
          .from("profiles")
          .select("id, username")
          .in("username", usernames);
        if (mentionedUsers && mentionedUsers.length > 0) {
          const { data: currentUserProfile } = await supabase
            .from("profiles")
            .select("name")
            .eq("id", userId)
            .single();
          await Promise.all(
            mentionedUsers
              .filter((mu) => mu.id !== userId)
              .map((mu) =>
                emitUserNotification(
                  mu.id,
                  "info",
                  "उल्लेख",
                  `${currentUserProfile?.name || "किसी"} ने एक चर्चा में आपका उल्लेख किया है।`,
                  "low",
                  "community",
                  `/community/discussion/thread/${data.id}`
                )
              )
          );
        }
      }
    }
  }

  return data;
}

export async function editPost(postId: string, newContent: string) {
  if (!isUuid(postId)) throw new Error("Invalid post ID");
  const cleanContent = typeof newContent === "string" ? newContent.trim().slice(0, 5000) : "";
  if (!cleanContent) throw new Error("Content is required");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const { data, error } = await supabase
    .from("chaupal_posts")
    .update({ content: cleanContent })
    .eq("id", postId)
    .eq("author_id", userId)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function deletePost(postId: string) {
  if (!isUuid(postId)) throw new Error("Invalid post ID");
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  let delQuery = supabase.from("chaupal_posts").delete().eq("id", postId);
  if (!isStaff) {
    delQuery = delQuery.eq("author_id", userId);
  }
  const { error } = await delQuery;
  if (error) throw new Error(error.message);
  return true;
}

export async function toggleLikePost(postId: string) {
  if (!isUuid(postId)) throw new Error("Invalid post ID");
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const { data: existing } = await supabase
    .from("chaupal_post_likes")
    .select("post_id")
    .eq("post_id", postId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) {
    await supabase.from("chaupal_post_likes").delete().eq("post_id", postId).eq("user_id", userId);
    return false;
  } else {
    await supabase.from("chaupal_post_likes").insert([{ post_id: postId, user_id: userId }]);
    const { data: post } = await supabase
      .from("chaupal_posts")
      .select("author_id, content")
      .eq("id", postId)
      .single();
    if (post && post.author_id !== userId) {
      const { data: user } = await supabase.from("profiles").select("name").eq("id", userId).single();
      if (user) {
        emitUserNotification(
          post.author_id,
          "info",
          "नई पसंद",
          `${user.name} ने आपकी चर्चा "${String(post.content || "").slice(0, 30)}..." को पसंद किया।`,
          "low",
          "community",
          `/community/discussion/thread/${postId}`
        ).catch(() => {});
      }
    }
    return true;
  }
}

export async function toggleBookmarkPost(postId: string) {
  if (!isUuid(postId)) throw new Error("Invalid post ID");
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const { data: existing } = await supabase
    .from("bookmarks")
    .select("id")
    .eq("chaupal_post_id", postId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) {
    await supabase.from("bookmarks").delete().eq("id", existing.id);
    return false;
  } else {
    await supabase.from("bookmarks").insert([{ chaupal_post_id: postId, user_id: userId }]);
    return true;
  }
}

export async function addComment(postId: string, content: string, parentId?: string, mediaUrl?: string) {
  if (!isUuid(postId)) throw new Error("Invalid post ID");
  if (parentId && !isUuid(parentId)) throw new Error("Invalid parent comment ID");
  const cleanContent = typeof content === "string" ? content.trim().slice(0, 3000) : "";
  if (!cleanContent) throw new Error("Comment cannot be empty");
  const safeMedia = mediaUrl ? safeUrl(mediaUrl, "") || null : null;

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const { data: targetPost } = await supabase
    .from("chaupal_posts")
    .select("id, author_id, is_locked, is_hidden")
    .eq("id", postId)
    .single();
  if (!targetPost || targetPost.is_hidden) throw new Error("Post not found");
  if (targetPost.is_locked) throw new Error("This discussion is locked");

  const { data, error } = await supabase
    .from("chaupal_post_comments")
    .insert([
      {
        post_id: postId,
        author_id: userId,
        content: cleanContent,
        parent_id: parentId || null,
        media_url: safeMedia,
      },
    ])
    .select("*, author:profiles!chaupal_post_comments_author_id_fkey(id, name, username, avatar_url, verified)")
    .single();

  if (error) throw new Error(error.message);

  if (targetPost.author_id && targetPost.author_id !== userId) {
    const { data: user } = await supabase.from("profiles").select("name").eq("id", userId).single();
    if (user) {
      emitUserNotification(
        targetPost.author_id,
        "info",
        "नई प्रतिक्रिया",
        `${user.name} ने आपकी चर्चा पर प्रतिक्रिया दी है।`,
        "low",
        "community",
        `/community/discussion/thread/${postId}`
      ).catch(() => {});
    }
  }

  return data;
}

export async function reportPost(postId: string, reason: string) {
  if (!isUuid(postId)) throw new Error("Invalid post ID");
  const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 500) : "Reported";

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const { error } = await supabase.from("submissions").insert([
    {
      type: "report",
      name: "Community Report",
      email: authData?.user?.email || "anonymous@yuvakshar.tech",
      content: `Report for Chaupal Post ${postId}. Reason: ${cleanReason}. Reported by user ${userId}.`,
      status: "New",
    },
  ]);

  if (error) throw new Error(error.message);
  return true;
}

export async function pinPost(postId: string, isPinned: boolean) {
  if (!isUuid(postId)) throw new Error("Invalid post ID");
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) throw new Error("Forbidden: Only editorial staff can pin posts.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("chaupal_posts")
    .update({ is_pinned: Boolean(isPinned) })
    .eq("id", postId);

  if (error) throw new Error(error.message);
  return true;
}

export async function hidePost(postId: string, isHidden: boolean) {
  if (!isUuid(postId)) throw new Error("Invalid post ID");
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) throw new Error("Forbidden: Only editorial staff can hide posts.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("chaupal_posts")
    .update({ is_hidden: Boolean(isHidden) })
    .eq("id", postId);

  if (error) throw new Error(error.message);
  return true;
}

export async function lockPost(postId: string, isLocked: boolean) {
  if (!isUuid(postId)) throw new Error("Invalid post ID");
  const isStaff = await hasAnyRole(["founder", "admin", "editor"]);
  if (!isStaff) throw new Error("Forbidden: Only editorial staff can lock posts.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("chaupal_posts")
    .update({ is_locked: Boolean(isLocked) })
    .eq("id", postId);

  if (error) throw new Error(error.message);
  return true;
}
