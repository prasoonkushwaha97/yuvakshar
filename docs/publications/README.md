# Yuvakshar Publications (`युवाक्षर प्रकाशन`) & Publication Studio (`प्रकाशन केंद्र`)

## 1. Architecture Overview
- **Public Hub**: `/publications` (Server Component, advertisement-free) unifying published `magazine_issues` (preserving canonical `/magazine/[slug]` & `/magazine/read/[slug]` links) and published independent `publications`.
- **Independent Publication Pages**:
  - Detail: `/publications/[slug]` (Server Component, advertisement-free, safe text block rendering, adapts metadata by publication type).
  - Reader: `/publications/[slug]/read` (advertisement-free PDF viewer respecting `download_policy`).
- **Existing Magazine System**: `/magazine`, `/magazine/[issue]`, `/magazine/read/[issue]`, `/admin/magazine`, **AD07 & AD08** placements, and original `magazine_issues` records are 100% preserved.
- **CMS Workspace**: `/admin/publications` (`प्रकाशन केंद्र` / `Publication Studio`), linked from the primary sidebar while keeping `/admin/magazine` in `matchPrefixes` and one click away via the **Magazine Builder** button.

## 2. Classification Framework
- **8 Publication Types**: `magazine` (पत्रिका), `special_issue` (विशेषांक), `special_story` (विशेष स्टोरी), `research_publication` (शोध प्रकाशन), `report` (प्रतिवेदन), `document` (दस्तावेज), `literary_collection` (साहित्यिक संग्रह), `booklet` (पुस्तिका).
- **3 Independent Formats**: `web`, `pdf`, `hybrid`.
- **3 Download Policies**: `reader_only`, `allow_download`, `private_editorial`.

## 3. Data Model (Migration `064` — Additive, Non-Destructive)
- Migration: `supabase/migrations/20261228000002_064_yuvakshar_publications.sql`
- Rollback: `supabase/rollbacks/064_yuvakshar_publications_rollback.sql`
- New tables (RLS enabled on all 4; zero direct client writes):
  - `public.publications`
  - `public.publication_documents` (includes `document_role`, `privacy_review_status`, `redaction_verified`)
  - `public.publication_contributors`
  - `public.publication_revisions`
- Storage buckets:
  - `publications-private` (`public = false`, 50MB limit) — drafts, unredacted source documents.
  - `publications-public` (`public = true`, 50MB limit) — approved public copies.
- Targeted navigation update: updates only the `पत्रिका` / `/magazine` row in `navigation_menus` if present.
- **Compatibility**: If Migration `064` is not yet applied, `/publications` gracefully displays all real published `magazine_issues` and `/admin/publications` displays a clear pending-migration notice.

## 4. Permission Matrix & Security
| Capability | Founder | Admin | Editor | Member |
| --- | :---: | :---: | :---: | :---: |
| Prepare/edit drafts (`/admin/publications`) | Yes | Yes | Yes (`prepare_magazine`) | No |
| Approve / schedule / publish / withdraw / archive | Yes | Yes | No | No |
| Delete magazine issues permanently | Yes | No | No | No |
| Sensitive publish / withdraw MFA step-up | Required if enrolled | Required if enrolled | N/A | N/A |

- Server-side PDF signature verification (`%PDF-`) is available in `src/lib/publications/publicationsCore.ts` (`isValidPdfSignature`).
- Documents marked `pending_review`, `restricted_private`, or `redacted_copy_ready` are **never** exposed in public RLS policies or detail pages. Only `approved_public` copies on `published` publications are visible publicly.

## 5. Advertising Rules
- `/magazine`: retains existing **AD07** & **AD08** eligibility.
- `/publications`, `/publications/[slug]`, `/publications/[slug]/read`, `/magazine/read/[issue]`: **advertisement-free**.
- Global advertising setting remains **OFF**.

## 6. Deployment & Rollback
1. Code deploys safely on `main` (backward-compatible with pre-`064` DB).
2. After owner approval, apply `20261228000002_064_yuvakshar_publications.sql` to staging first, verify counts and RLS, then apply to production (`fbvffiotmlxypxmtlrsz`).
3. Rollback: execute `supabase/rollbacks/064_yuvakshar_publications_rollback.sql` (restores `navigation_menus` row and drops the 4 new tables without touching `magazine_issues` or `articles`).
