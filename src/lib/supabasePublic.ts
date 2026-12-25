import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

let cachedPublicClient: SupabaseClient | null = null;

/**
 * Cookieless public Supabase anon client for cacheable Server Component reads.
 * NEVER reads request cookies so Next.js static rendering / ISR / CDN caching remain active.
 * Always subject to PostgreSQL Row Level Security (anon role).
 * NEVER use this for authenticated, private, or administrative operations.
 */
export function getPublicSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  if (!cachedPublicClient) {
    cachedPublicClient = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedPublicClient;
}
