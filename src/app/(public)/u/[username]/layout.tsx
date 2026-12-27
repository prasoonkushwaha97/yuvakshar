import type { Metadata } from "next";
import React from "react";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { CANONICAL_SITE_URL, isUuid, safeJsonLd } from "@/lib/security/safe";
import { buildSocialMetadata, DEFAULT_SOCIAL_IMAGE_URL } from "@/lib/seo/socialMetadata";

type Props = {
  params: Promise<{ username: string }>;
};

async function fetchPublicProfileForMetadata(rawParam: string) {
  const clean = decodeURIComponent(rawParam || "").replace(/^@/, "").trim().slice(0, 80);
  if (!clean) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  const client = createAnonClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Strictly select ONLY public, non-sensitive profile columns (NEVER email/phone/security info)
  const selectCols = "id, name, username, slug, bio, avatar_url, status";

  if (isUuid(clean)) {
    const { data } = await client
      .from("profiles")
      .select(selectCols)
      .eq("id", clean)
      .maybeSingle();
    return data && (!data.status || String(data.status).toLowerCase() === "active") ? data : null;
  }

  const lower = String(clean).toLowerCase();
  const { data: byUsername } = await client
    .from("profiles")
    .select(selectCols)
    .ilike("username", lower)
    .limit(1)
    .maybeSingle();

  if (byUsername && (!byUsername.status || String(byUsername.status).toLowerCase() === "active")) {
    return byUsername;
  }

  const { data: bySlug } = await client
    .from("profiles")
    .select(selectCols)
    .ilike("slug", lower)
    .limit(1)
    .maybeSingle();

  return bySlug && (!bySlug.status || String(bySlug.status).toLowerCase() === "active")
    ? bySlug
    : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const cleanUsername = decodeURIComponent(resolvedParams.username || "").replace(/^@/, "").trim();
  const profile = await fetchPublicProfileForMetadata(resolvedParams.username || "");

  if (!profile) {
    return buildSocialMetadata({
      title: "प्रोफ़ाइल उपलब्ध नहीं है",
      description: "यह सार्वजनिक प्रोफ़ाइल उपलब्ध नहीं है।",
      canonicalPath: `/u/${encodeURIComponent(cleanUsername)}`,
      type: "profile",
      noIndex: true,
    });
  }

  const handle = profile.username || profile.slug || cleanUsername;
  const displayName = (profile.name || handle || "युवाक्षर लेखक").trim();
  const bio =
    (profile.bio || "").trim() ||
    `युवाक्षर पर ${displayName} (@${handle}) की आधिकारिक सार्वजनिक प्रोफ़ाइल, लेख और विचार पढ़ें।`;

  // Prioritize actual profile photograph; fall back cleanly to official social preview (never cover banner)
  const avatarUrl =
    profile.avatar_url && typeof profile.avatar_url === "string" && profile.avatar_url.trim()
      ? profile.avatar_url.trim()
      : DEFAULT_SOCIAL_IMAGE_URL;

  const isDefault = avatarUrl === DEFAULT_SOCIAL_IMAGE_URL;

  return buildSocialMetadata({
    title: `${displayName} (@${handle})`,
    description: bio,
    canonicalPath: `/u/${encodeURIComponent(String(handle).toLowerCase())}`,
    imageUrl: avatarUrl,
    imageAlt: displayName,
    imageWidth: isDefault ? 1200 : 512,
    imageHeight: isDefault ? 630 : 512,
    type: "profile",
  });
}

export default async function ProfileLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ username: string }>;
}) {
  const resolvedParams = await params;
  const profile = await fetchPublicProfileForMetadata(resolvedParams.username || "");
  const cleanUsername = decodeURIComponent(resolvedParams.username || "").replace(/^@/, "").trim();
  const handle = profile?.username || profile?.slug || cleanUsername;
  const url = `${CANONICAL_SITE_URL}/u/${encodeURIComponent(String(handle).toLowerCase())}`;
  const name = (profile?.name || cleanUsername || "युवाक्षर लेखक").trim();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name,
    alternateName: handle ? `@${handle}` : undefined,
    description: profile?.bio || undefined,
    image: profile?.avatar_url || undefined,
    url,
    mainEntityOfPage: {
      "@type": "ProfilePage",
      "@id": url,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      {children}
    </>
  );
}
