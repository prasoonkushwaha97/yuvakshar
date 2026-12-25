"use server";

import { createClient } from "@/utils/supabase/server";
import { isUuid } from "@/lib/security/safe";

export async function getPublicRooms() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chaupal_rooms")
    .select("id, title, description, type, created_at")
    .neq("type", "group")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching rooms:", error.code || error.message);
    return [];
  }
  return data || [];
}

export async function getRoom(roomId: string) {
  if (!isUuid(roomId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chaupal_rooms")
    .select("id, title, description, type, created_at")
    .eq("id", roomId)
    .neq("type", "group")
    .single();

  if (error) {
    return null;
  }
  return data;
}

export async function getRoomMessages(roomId: string, page = 1, limit = 50) {
  if (!isUuid(roomId)) return [];
  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 50)));
  const start = (safePage - 1) * safeLimit;
  const end = start + safeLimit - 1;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chaupal_messages")
    .select(
      `
      id,
      content,
      created_at,
      author:profiles!chaupal_messages_author_id_fkey(id, name, username, avatar_url, verified)
    `
    )
    .eq("room_id", roomId)
    .order("created_at", { ascending: false })
    .range(start, end);

  if (error || !data) {
    return [];
  }

  return data
    .map((msg) => {
      const author = Array.isArray(msg.author) ? msg.author[0] : msg.author;
      return {
        id: msg.id,
        content: msg.content,
        timestamp: msg.created_at,
        author: author
          ? { ...author, is_verified: Boolean(author.verified), avatarUrl: author.avatar_url }
          : null,
      };
    })
    .reverse();
}

export async function sendMessage(roomId: string, content: string) {
  if (!isUuid(roomId)) throw new Error("Invalid room ID");
  const cleanContent = typeof content === "string" ? content.trim() : "";
  if (!cleanContent || cleanContent.length > 2000) {
    throw new Error("Message must be between 1 and 2000 characters");
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const { data, error } = await supabase
    .from("chaupal_messages")
    .insert([
      {
        room_id: roomId,
        author_id: userId,
        content: cleanContent,
      },
    ])
    .select(
      `
      id,
      content,
      created_at,
      author:profiles!chaupal_messages_author_id_fkey(id, name, username, avatar_url, verified)
    `
    )
    .single();

  if (error) throw new Error(error.message);

  const author = Array.isArray(data.author) ? data.author[0] : data.author;

  return {
    id: data.id,
    content: data.content,
    timestamp: data.created_at,
    author: author
      ? { ...author, is_verified: Boolean(author.verified), avatarUrl: author.avatar_url }
      : null,
  };
}

export async function deleteMessage(messageId: string) {
  if (!isUuid(messageId)) throw new Error("Invalid message ID");
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const userId = authData?.user?.id;
  if (!userId) throw new Error("Unauthorized");

  const { error } = await supabase
    .from("chaupal_messages")
    .delete()
    .eq("id", messageId)
    .eq("author_id", userId);

  if (error) throw new Error(error.message);
  return true;
}
