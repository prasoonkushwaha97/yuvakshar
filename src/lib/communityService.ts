"use server";

import { createClient } from "./supabaseServer";
import { Profile } from "../store/types";
import { isUuid, safeUrl } from "./security/safe";
import { hasAnyRole } from "./rbacService";

// ─── TYPE INTERFACES ────────────────────────────────────────────────────────

export interface CommunityGroup {
  id: string;
  name: string;
  description: string;
  category: "Literature" | "Poetry" | "Journalism" | "Research" | "Exams" | "Reading Club";
  is_private: boolean;
  owner_id: string;
  current_book?: string;
  created_at: string;
  membersCount?: number;
}

export interface CommunityGroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: "Founder" | "Admin" | "Editor" | "Normal User";
  joined_at: string;
}

export interface CommunityPost {
  id: string;
  user_id: string;
  user_name: string;
  authorProfile?: Profile;
  user_avatar?: string;
  user_rank?: string;
  group_id?: string;
  group_name?: string;
  title?: string;
  content: string;
  post_type: "text" | "image" | "pdf" | "poll" | "discussion" | "resource" | "link";
  media_url?: string;
  poll_question?: string;
  poll_options?: string[];
  poll_votes?: Record<string, number>; 
  link_url?: string;
  forum_category?: "General" | "Writing Help" | "Criticism" | "Publishing" | "Magazine" | "Research" | "Support";
  is_pinned: boolean;
  is_locked: boolean;
  is_solved: boolean;
  best_answer_id?: string;
  created_at: string;
  status: string;
  likesCount: number;
  commentsCount: number;
}

export interface CommunityComment {
  id: string;
  post_id: string;
  parent_id?: string | null;
  user_id: string;
  user_name: string;
  user_avatar?: string;
  content: string;
  is_accepted_answer: boolean;
  likesCount: number;
  created_at: string;
  replies?: CommunityComment[];
  reply_to_name?: string;
  reply_to_content?: string;
}

export interface CommunityEvent {
  id: string;
  title: string;
  description: string;
  type: "Workshop" | "Webinar" | "Competition" | "Live Session" | "Meetup";
  event_date: string;
  meeting_link?: string;
  attendeesCount: number;
  isRegistered?: boolean;
}

const ALLOWED_POST_TYPES = new Set(["text", "image", "pdf", "poll", "discussion", "resource", "link"]);
const ALLOWED_FORUM_CATEGORIES = new Set(["General", "Writing Help", "Criticism", "Publishing", "Magazine", "Research", "Support"]);

async function getVerifiedUser(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data, error } = await supabase.auth.getUser().catch(() => ({
    data: { user: null },
    error: { message: "Auth network error" },
  }));
  if (error || !data?.user) return null;
  return data.user;
}

// ─── INITIALIZATION ────────────────────────────────────────────────────────

export const initializeCommunityData = async () => {
  // No-op. Data lives in Supabase.
};

// ─── GROUPS ─────────────────────────────────────────────────────────────────

export const fetchGroups = async (): Promise<CommunityGroup[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_groups")
    .select("id, name, description, category, is_private, owner_id, current_book, created_at")
    .eq("is_private", false);
  if (error) {
    console.error("fetchGroups error:", error.code || error.message);
    return [];
  }
  return data || [];
};

export const fetchGroupMembers = async (groupId: string): Promise<CommunityGroupMember[]> => {
  if (!isUuid(groupId)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_members")
    .select("id, community_id, user_id, role, joined_at")
    .eq("community_id", groupId);
  if (error) {
    console.error("fetchGroupMembers error:", error.code || error.message);
    return [];
  }
  return (data || []).map((m: any) => ({
    id: m.id,
    group_id: m.community_id,
    user_id: m.user_id,
    role: m.role || "Member",
    joined_at: m.joined_at
  }));
};

export const isUserGroupMember = async (groupId: string, userId: string): Promise<boolean> => {
  if (!isUuid(groupId) || !isUuid(userId)) return false;
  const supabase = await createClient();
  const { data } = await supabase.from("community_members")
    .select("id")
    .eq("community_id", groupId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  return !!data;
};

export const toggleGroupMembership = async (groupId: string, _userId: string): Promise<boolean> => {
  if (!isUuid(groupId)) return false;
  const supabase = await createClient();
  const user = await getVerifiedUser(supabase);
  if (!user) throw new Error("Authentication required");

  const { data: group } = await supabase
    .from("community_groups")
    .select("id, is_private")
    .eq("id", groupId)
    .maybeSingle();
  if (!group) throw new Error("Group not found");

  const isMember = await isUserGroupMember(groupId, user.id);
  
  if (isMember) {
    await supabase.from("community_members")
      .delete()
      .eq("community_id", groupId)
      .eq("user_id", user.id);
    return false;
  } else {
    if (group.is_private) {
      throw new Error("Cannot directly join a private group");
    }
    await supabase.from("community_members")
      .insert({ community_id: groupId, user_id: user.id, role: "member", status: "active" });
    return true;
  }
};

// ─── POSTS ──────────────────────────────────────────────────────────────────

export const fetchPosts = async (groupId?: string): Promise<CommunityPost[]> => {
  const supabase = await createClient();
  let query = supabase.from("community_posts").select(`
    id, user_id, group_id, title, content, post_type, media_url, poll_question, poll_options, poll_votes, link_url, forum_category, is_pinned, is_locked, is_solved, best_answer_id, created_at, status,
    profiles:user_id(username, name, avatar_url, role),
    groups:group_id(name),
    likes:community_post_likes(count),
    comments:community_comments(count)
  `).order("created_at", { ascending: false }).limit(50);

  if (groupId && groupId !== "all") {
    if (!isUuid(groupId)) return [];
    query = query.eq("group_id", groupId);
  } else {
    query = query.is("group_id", null);
  }

  const { data, error } = await query;
  if (error) {
    console.error("fetchPosts error:", error.code || error.message);
    return [];
  }

  return (data || []).map((p: any) => ({
    id: p.id,
    user_id: p.user_id,
    user_name: p.profiles?.name || "Unknown User",
    user_avatar: p.profiles?.avatar_url,
    user_rank: p.profiles?.role || "Normal User",
    group_id: p.group_id,
    group_name: p.groups?.name,
    title: p.title,
    content: p.content,
    post_type: p.post_type || "text",
    media_url: p.media_url,
    poll_question: p.poll_question,
    poll_options: p.poll_options,
    poll_votes: p.poll_votes,
    link_url: p.link_url,
    forum_category: p.forum_category || "General",
    is_pinned: p.is_pinned || false,
    is_locked: p.is_locked || false,
    is_solved: p.is_solved || false,
    best_answer_id: p.best_answer_id,
    created_at: p.created_at,
    status: p.status || "Published",
    likesCount: p.likes?.[0]?.count || 0,
    commentsCount: p.comments?.[0]?.count || 0
  }));
};

export const fetchUserPosts = async (userId: string): Promise<CommunityPost[]> => {
  if (!isUuid(userId)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("community_posts").select(`
    id, user_id, group_id, title, content, post_type, media_url, poll_question, poll_options, poll_votes, link_url, forum_category, is_pinned, is_locked, is_solved, best_answer_id, created_at, status,
    profiles:user_id(username, name, avatar_url, role),
    groups:group_id(name),
    likes:community_post_likes(count),
    comments:community_comments(count)
  `).eq("user_id", userId).order("created_at", { ascending: false }).limit(50);

  if (error) {
    console.error("fetchUserPosts error:", error.code || error.message);
    return [];
  }

  return (data || []).map((p: any) => ({
    id: p.id,
    user_id: p.user_id,
    user_name: p.profiles?.name || "Unknown User",
    user_avatar: p.profiles?.avatar_url,
    user_rank: p.profiles?.role || "Normal User",
    group_id: p.group_id,
    group_name: p.groups?.name,
    title: p.title,
    content: p.content,
    post_type: p.post_type || "text",
    media_url: p.media_url,
    poll_question: p.poll_question,
    poll_options: p.poll_options,
    poll_votes: p.poll_votes,
    link_url: p.link_url,
    forum_category: p.forum_category || "General",
    is_pinned: p.is_pinned || false,
    is_locked: p.is_locked || false,
    is_solved: p.is_solved || false,
    best_answer_id: p.best_answer_id,
    created_at: p.created_at,
    status: p.status || "Published",
    likesCount: p.likes?.[0]?.count || 0,
    commentsCount: p.comments?.[0]?.count || 0
  }));
};

export const createPost = async (
  _userId: string,
  userName: string,
  content: string,
  postType: string,
  optionalData: any
): Promise<CommunityPost> => {
  const supabase = await createClient();
  const user = await getVerifiedUser(supabase);
  if (!user) throw new Error("Authentication required");

  const trimmedContent = (content || "").trim();
  if (!trimmedContent || trimmedContent.length > 10000) {
    throw new Error("Invalid post content");
  }

  const groupId = optionalData?.group_id && optionalData.group_id !== "all" ? optionalData.group_id : null;
  if (groupId && !isUuid(groupId)) {
    throw new Error("Invalid group ID");
  }

  const safeMediaUrl = optionalData?.media_url ? safeUrl(optionalData.media_url, "") : undefined;
  const safeLinkUrl = optionalData?.link_url ? safeUrl(optionalData.link_url, "") : undefined;
  if (optionalData?.media_url && !safeMediaUrl) throw new Error("Invalid media URL");
  if (optionalData?.link_url && !safeLinkUrl) throw new Error("Invalid link URL");

  const normalizedType = ALLOWED_POST_TYPES.has(postType) ? postType : "text";
  const normalizedCategory = ALLOWED_FORUM_CATEGORIES.has(optionalData?.forum_category)
    ? optionalData.forum_category
    : "General";

  const { data, error } = await supabase.from("community_posts").insert({
    user_id: user.id,
    group_id: groupId,
    title: typeof optionalData?.title === "string" ? optionalData.title.trim().slice(0, 300) : undefined,
    content: trimmedContent,
    post_type: normalizedType,
    media_url: safeMediaUrl,
    poll_question: typeof optionalData?.poll_question === "string" ? optionalData.poll_question.slice(0, 500) : undefined,
    poll_options: Array.isArray(optionalData?.poll_options) ? optionalData.poll_options.slice(0, 10) : undefined,
    link_url: safeLinkUrl,
    forum_category: normalizedCategory,
  }).select().single();

  if (error) {
    console.error("createPost error:", error.code || error.message);
    throw new Error("Failed to create post");
  }

  return {
    ...data,
    user_name: userName,
    user_avatar: optionalData?.user_avatar,
    likesCount: 0,
    commentsCount: 0
  } as CommunityPost;
};

export const deletePost = async (postId: string): Promise<boolean> => {
  if (!isUuid(postId)) return false;
  const supabase = await createClient();
  const user = await getVerifiedUser(supabase);
  if (!user) return false;

  const { data: post } = await supabase
    .from("community_posts")
    .select("user_id")
    .eq("id", postId)
    .maybeSingle();
  if (!post) return false;

  const isStaff = post.user_id !== user.id ? await hasAnyRole(["founder", "admin", "editor"]) : false;
  if (post.user_id !== user.id && !isStaff) return false;

  const { error } = await supabase.from("community_posts").delete().eq("id", postId);
  return !error;
};

export const updatePost = async (
  postId: string,
  updates: Partial<CommunityPost>
): Promise<CommunityPost | null> => {
  if (!isUuid(postId)) return null;
  const supabase = await createClient();
  const user = await getVerifiedUser(supabase);
  if (!user) return null;

  const { data: post } = await supabase
    .from("community_posts")
    .select("user_id")
    .eq("id", postId)
    .maybeSingle();
  if (!post) return null;

  const isOwner = post.user_id === user.id;
  const isStaff = !isOwner ? await hasAnyRole(["founder", "admin", "editor"]) : false;
  if (!isOwner && !isStaff) return null;

  const allowedUpdates: Record<string, unknown> = {};
  if (typeof updates.title === "string") allowedUpdates.title = updates.title.trim().slice(0, 300);
  if (typeof updates.content === "string" && updates.content.trim()) {
    allowedUpdates.content = updates.content.trim().slice(0, 10000);
  }
  if (typeof updates.link_url === "string") {
    const valid = safeUrl(updates.link_url, "");
    if (!valid) return null;
    allowedUpdates.link_url = valid;
  }
  if (typeof updates.media_url === "string") {
    const valid = safeUrl(updates.media_url, "");
    if (!valid) return null;
    allowedUpdates.media_url = valid;
  }
  if (isStaff) {
    if (typeof updates.is_pinned === "boolean") allowedUpdates.is_pinned = updates.is_pinned;
    if (typeof updates.is_locked === "boolean") allowedUpdates.is_locked = updates.is_locked;
  }
  if (Object.keys(allowedUpdates).length === 0) return null;

  const { data, error } = await supabase
    .from("community_posts")
    .update(allowedUpdates)
    .eq("id", postId)
    .select()
    .single();
  if (error) {
    console.error("updatePost error:", error.code || error.message);
    return null;
  }
  return data as CommunityPost;
};

export const toggleLikePost = async (postId: string, _userId: string): Promise<number> => {
  if (!isUuid(postId)) return 0;
  const supabase = await createClient();
  const user = await getVerifiedUser(supabase);
  if (!user) throw new Error("Authentication required");

  const { data: existing } = await supabase.from("community_post_likes")
    .select("post_id").eq("post_id", postId).eq("user_id", user.id).maybeSingle();
    
  if (existing) {
    await supabase.from("community_post_likes").delete().eq("post_id", postId).eq("user_id", user.id);
  } else {
    await supabase.from("community_post_likes").insert({ post_id: postId, user_id: user.id });
  }

  const { count } = await supabase.from("community_post_likes")
    .select("post_id", { count: "exact", head: true }).eq("post_id", postId);

  return count || 0;
};

// ─── COMMENTS ───────────────────────────────────────────────────────────────

export const fetchComments = async (postId: string): Promise<CommunityComment[]> => {
  if (!isUuid(postId)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("community_comments").select(`
    id, post_id, parent_id, user_id, content, is_accepted_answer, created_at, reply_to_name, reply_to_content,
    profiles:user_id(username, name, avatar_url),
    likes:community_comment_likes(count)
  `).eq("post_id", postId).order("created_at", { ascending: true }).limit(200);

  if (error) {
    console.error("fetchComments error:", error.code || error.message);
    return [];
  }

  const allComments = (data || []).map((c: any) => ({
    id: c.id,
    post_id: c.post_id,
    parent_id: c.parent_id,
    user_id: c.user_id,
    user_name: c.profiles?.name || "Unknown User",
    user_avatar: c.profiles?.avatar_url,
    content: c.content,
    is_accepted_answer: c.is_accepted_answer || false,
    likesCount: c.likes?.[0]?.count || 0,
    created_at: c.created_at,
    replies: [],
    reply_to_name: c.reply_to_name,
    reply_to_content: c.reply_to_content
  }));

  // Build tree
  const rootComments: CommunityComment[] = [];
  const map = new Map<string, CommunityComment>();
  allComments.forEach((c: any) => map.set(c.id, c));

  allComments.forEach((c: any) => {
    if (c.parent_id && map.has(c.parent_id)) {
      map.get(c.parent_id)!.replies!.push(c);
    } else {
      rootComments.push(c);
    }
  });

  return rootComments;
};

export const addComment = async (
  postId: string,
  _userId: string,
  userName: string,
  content: string,
  parentId?: string | null,
  replyToName?: string,
  replyToContent?: string
): Promise<CommunityComment> => {
  if (!isUuid(postId)) throw new Error("Invalid post ID");
  if (parentId && !isUuid(parentId)) throw new Error("Invalid parent comment ID");
  const trimmed = (content || "").trim();
  if (!trimmed || trimmed.length > 5000) throw new Error("Invalid comment content");

  const supabase = await createClient();
  const user = await getVerifiedUser(supabase);
  if (!user) throw new Error("Authentication required");

  const { data, error } = await supabase.from("community_comments").insert({
    post_id: postId,
    content: trimmed,
    user_id: user.id,
    parent_id: parentId || null,
    reply_to_name: replyToName?.slice(0, 120),
    reply_to_content: replyToContent?.slice(0, 500)
  }).select().single();

  if (error) {
    console.error("addComment error:", error.code || error.message);
    throw new Error("Failed to add comment");
  }

  return {
    ...data,
    user_name: userName,
    user_avatar: undefined,
    likesCount: 0,
    replies: []
  } as CommunityComment;
};

export const toggleLikeComment = async (commentId: string, _userId: string): Promise<number> => {
  if (!isUuid(commentId)) return 0;
  const supabase = await createClient();
  const user = await getVerifiedUser(supabase);
  if (!user) throw new Error("Authentication required");

  const { data: existing } = await supabase.from("community_comment_likes")
    .select("comment_id").eq("comment_id", commentId).eq("user_id", user.id).maybeSingle();
    
  if (existing) {
    await supabase.from("community_comment_likes").delete().eq("comment_id", commentId).eq("user_id", user.id);
  } else {
    await supabase.from("community_comment_likes").insert({ comment_id: commentId, user_id: user.id });
  }

  const { count } = await supabase.from("community_comment_likes")
    .select("comment_id", { count: "exact", head: true }).eq("comment_id", commentId);

  return count || 0;
};

// ─── EVENTS ─────────────────────────────────────────────────────────────────

export const fetchEvents = async (): Promise<CommunityEvent[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("community_events").select(`
    id, title, description, type, event_date, meeting_link,
    attendees:community_event_attendees(count)
  `).order("event_date", { ascending: true }).limit(50);

  if (error) {
    console.error("fetchEvents error:", error.code || error.message);
    return [];
  }

  const user = await getVerifiedUser(supabase);
  let registeredIds: string[] = [];
  if (user?.id) {
     const { data: myAttendees } = await supabase.from("community_event_attendees")
       .select("event_id").eq("user_id", user.id);
     registeredIds = (myAttendees || []).map(a => a.event_id);
  }

  return (data || []).map((e: any) => ({
    id: e.id,
    title: e.title,
    description: e.description,
    type: e.type,
    event_date: e.event_date,
    meeting_link: e.meeting_link ? (safeUrl(e.meeting_link, "") || undefined) : undefined,
    attendeesCount: e.attendees?.[0]?.count || 0,
    isRegistered: registeredIds.includes(e.id)
  }));
};

export const toggleEventRegistration = async (eventId: string, isRegistering: boolean): Promise<boolean> => {
  if (!isUuid(eventId)) return false;
  const supabase = await createClient();
  const user = await getVerifiedUser(supabase);
  if (!user) return false;

  if (isRegistering) {
    await supabase.from("community_event_attendees").insert({ event_id: eventId, user_id: user.id });
    return true;
  } else {
    await supabase.from("community_event_attendees").delete().eq("event_id", eventId).eq("user_id", user.id);
    return false;
  }
};

// ─── NON-IMPLEMENTED fallbackED FEATURES ────────────────────────────────────────

// These are scoped out of Phase 4C schema requests, returning empty or stubs.

export const creditReputationPoints = async (..._args: any[]): Promise<void> => {};

export const fetchConversations = async (): Promise<any[]> => [];

export const fetchMessages = async (_convId: string): Promise<any[]> => [];

export const sendMessage = async (..._args: any[]): Promise<any> => null;

export const fetchNotifications = async (): Promise<any[]> => [];

export const markNotificationsRead = async (): Promise<void> => {};

export const fetchChallenges = async (): Promise<any[]> => [];

export const submitChallengeWork = async (..._args: any[]): Promise<any> => null;

export const fetchChallengeSubmissions = async (_challengeId: string): Promise<any[]> => [];

export const searchCommunity = async (_query: string, ..._args: any[]): Promise<any[]> => [];

export const getUserSocialTimeline = async (_userId: string): Promise<any[]> => [];

export const fetchReadingProgress = async (_groupId: string): Promise<any[]> => [];

export const saveReadingProgress = async (..._args: any[]): Promise<void> => {};

export interface CommunityChallenge { id: string; title: string; description: string; type: string; start_date: string; end_date: string; reward_points: number; created_at: string; }
export interface CommunityChallengeSubmission { id: string; challenge_id: string; user_id: string; user_name: string; title: string; content: string; votes_count: number; is_winner: boolean; created_at: string; }
export interface CommunityConversation { id: string; name?: string; is_group: boolean; created_at: string; lastMessage?: string; lastMessageTime?: string; unreadCount?: number; }
export interface CommunityMessage { id: string; conversation_id: string; sender_id: string; sender_name: string; sender_avatar?: string; content?: string; file_url?: string; reactions?: Record<string, string[]>; is_read: boolean; created_at: string; }
export interface CommunityNotification { id: string; user_id: string; sender_id: string; sender_name: string; sender_avatar?: string; notification_type: string; content: string; related_id?: string; is_read: boolean; created_at: string; }
export interface CommunityBookmark { id: string; user_id: string; content_type: string; content_id: string; created_at: string; }
export interface CommunityReadingProgress { id: string; group_id: string; user_id: string; book_title: string; current_page: number; total_pages: number; notes?: string; updated_at: string; }
export interface CommunityReputationHistory { id: string; user_id: string; points: number; source: string; related_id?: string; created_at: string; }

