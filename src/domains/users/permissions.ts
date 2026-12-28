import { getCanonicalRoleName, type CanonicalRole } from "@/lib/security/safe";

export type CmsRole = CanonicalRole;

export interface RolePermissions {
  create_article: boolean;
  review_article: boolean;
  publish_article: boolean;
  delete_article: boolean;
  manage_workflow: boolean;
  assign_articles: boolean;
  manage_users: boolean;
  manage_settings: boolean;
  manage_contact_messages: boolean;
  /** Draft/preview access for magazine issues */
  prepare_magazine: boolean;
  /** Only Founder may assign/revoke magazine publisher delegation */
  assign_magazine_publisher: boolean;
  /** Only Founder may permanently delete accounts or magazine issues */
  delete_magazine_issue: boolean;
  /** Authorized privacy request governance (Founder & Admin only; NOT Editors or Members) */
  manage_privacy_requests: boolean;
}

/**
 * Single documented 4-role permission matrix for Yuvakshar.
 * Note: Final magazine issue publication (`can_publish_magazine`) is intentionally
 * NOT derived solely from role rank — it requires active Founder OR the single
 * active Editor explicitly delegated by a Founder in `magazine_publisher_delegation`.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<CmsRole, RolePermissions> = {
  Founder: {
    create_article: true,
    review_article: true,
    publish_article: true,
    delete_article: true,
    manage_workflow: true,
    assign_articles: true,
    manage_users: true,
    manage_settings: true,
    manage_contact_messages: true,
    prepare_magazine: true,
    assign_magazine_publisher: true,
    delete_magazine_issue: true,
    manage_privacy_requests: true,
  },
  Admin: {
    create_article: true,
    review_article: true,
    publish_article: true,
    delete_article: true,
    manage_workflow: true,
    assign_articles: true,
    manage_users: true,
    manage_settings: true,
    manage_contact_messages: true,
    prepare_magazine: true,
    assign_magazine_publisher: false,
    delete_magazine_issue: false,
    manage_privacy_requests: true,
  },
  Editor: {
    create_article: true,
    review_article: true,
    publish_article: true, // Editors may publish reviewed submissions & own stories directly
    delete_article: false,
    manage_workflow: true,
    assign_articles: false,
    manage_users: false,
    manage_settings: false,
    manage_contact_messages: false,
    prepare_magazine: true,
    assign_magazine_publisher: false,
    delete_magazine_issue: false,
    manage_privacy_requests: false,
  },
  Member: {
    create_article: true, // Members may save private drafts and submit for review
    review_article: false,
    publish_article: false,
    delete_article: false,
    manage_workflow: false,
    assign_articles: false,
    manage_users: false,
    manage_settings: false,
    manage_contact_messages: false,
    prepare_magazine: false,
    assign_magazine_publisher: false,
    delete_magazine_issue: false,
    manage_privacy_requests: false,
  },
};

export const hasPermission = (
  role: string | null | undefined,
  permission: keyof RolePermissions
): boolean => {
  const canonical = getCanonicalRoleName(role);
  // Unknown / missing roles stay strictly unprivileged (fail-closed)
  if (!canonical) return false;
  return DEFAULT_ROLE_PERMISSIONS[canonical][permission];
};
