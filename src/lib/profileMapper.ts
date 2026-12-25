import type { Profile } from "@/store/types";

const CUSTOM_PROFILE_FIELDS = [
  "username",
  "username_changed_at",
  "previous_username",
  "slug",
  "cover_url",
  "designation",
  "current_role",
  "verification_badge",
  "institution",
  "expertise_tags",
  "orcid_id",
  "google_scholar_url",
  "academic_credentials",
  "education",
  "academic_background",
  "research_interests",
  "professional_experience",
  "social_contributions",
  "publications_list",
  "reputation_score",
  "reputation_tier",
] as const;

/**
 * Pure DB-row-to-Profile mapper with zero browser/Supabase client imports,
 * safe for Server Components and Server Actions.
 */
export function mapDbProfileToProfile<T extends Record<string, unknown>>(dbProfile: T): Profile {
  if (!dbProfile) return dbProfile as unknown as Profile;
  const profile: Record<string, unknown> = { ...dbProfile };

  const rawName = typeof dbProfile.name === "string" ? dbProfile.name : "";
  profile.name = rawName || "User";

  const custom =
    dbProfile.social_links && typeof dbProfile.social_links === "object"
      ? (dbProfile.social_links as Record<string, unknown>)
      : {};

  for (const field of CUSTOM_PROFILE_FIELDS) {
    if (custom[field] !== undefined && profile[field] === undefined) {
      profile[field] = custom[field];
    }
  }

  if (custom.public_visibility !== undefined && profile.publicVisibility === undefined) {
    profile.publicVisibility = custom.public_visibility;
  } else if (dbProfile.public_visibility !== undefined && profile.publicVisibility === undefined) {
    profile.publicVisibility = dbProfile.public_visibility;
  }

  if (!profile.slug && profile.username) {
    profile.slug = profile.username;
  }

  return profile as unknown as Profile;
}
