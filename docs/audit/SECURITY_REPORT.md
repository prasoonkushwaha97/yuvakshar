# YUVAKSHAR — Security Audit & Remediation Report

## Executive Summary

Comprehensive source inspection and read-only Supabase/Vercel inspection uncovered **multiple critical security vulnerabilities** in both application code and live production database/storage policies. All application-layer vulnerabilities identified in `src/` have been remediated locally on branch `fix/production-readiness`. **CRITICAL database & storage RLS exposures remain live in production** until owner-approved migration `20261222000001_048_security_hardening_rls_and_functions.sql` is executed.

## Critical Findings & Remediation Status

| ID | Severity | Finding | App-Layer Fix | Live DB / Infra Status |
| --- | --- | --- | --- | --- |
| SEC-01 | **CRITICAL** | Unauthenticated (`{public}`) `INSERT`, `UPDATE`, `DELETE` on `storage.objects` bucket `yuvakshar-media` (migration `045`). Any anonymous visitor can overwrite or delete site media. | N/A (Storage RLS) | **OPEN IN PROD** — fixed in prepared migration `048` |
| SEC-02 | **CRITICAL** | `public.profiles` `UPDATE` allows `auth.uid() = id` on all columns (including `role`, `status`, `verified`), and `INSERT` allows arbitrary `role`. Any signed-in user can self-promote to `Founder` via PostgREST. | Fixed in `settingsActions.ts`, `repositoryService.ts`, `CmsContext.tsx` | **OPEN IN PROD** — trigger & policy lock in prepared migration `048` |
| SEC-03 | **CRITICAL** | Public Server Actions exposed unauthenticated notification emission (`createSystemNotification`, etc.) and governance audit log forgery (`governanceAuditActions.ts`). | Moved to `import "server-only"` (`src/lib/server/notificationEmitter.ts`, `governanceAuditActions.ts`) | **OPEN IN PROD** — `notifications` table lacks `046` schema & `TO service_role` INSERT lock (fixed in `048`) |
| SEC-04 | **CRITICAL** | Hardcoded email Founder bypasses (`FOUNDER_EMAIL`, `antigravity.validation@gmail.com`) and plaintext/default password fallbacks (`"tempPassword123!"`, `"password123"`). | Removed from `rbacService.ts`, `roleActions.ts`, `CmsContext.tsx`, `repositoryService.ts` | Ready for deployment |
| SEC-05 | **CRITICAL** | Case-sensitivity `'Founder'` privilege escalation in `userManagementActions.ts` (`changeEditorialRole`), missing rank hierarchy checks, and self-modification gaps. | Fixed using `canManageRole()`, `normalizeRoleSlug()`, `getRoleRank()`, self-mod & last-founder guards | Trigger safeguard in `048` |
| SEC-06 | **CRITICAL** | `public.site_settings` has `SELECT` policies with `USING (true)` overriding `is_public = true`, exposing private settings keys to anon clients. | App reads filter `is_public = true` (`publicContent.ts`); RBAC on admin reads | **OPEN IN PROD** — fixed in prepared migration `048` |
| SEC-07 | **HIGH** | Stored XSS vectors via `dangerouslySetInnerHTML` (`BlockRenderer.tsx`, `EditorialPicksManager.tsx`), unsanitized markdown/comment formatting (`CommentSection.tsx`), global `className`/`style` in `ContentRenderer.tsx`, unvalidated iframe embeds, and raw URL protocols (`bannerGalleryService.ts`, `ProfileAboutTab.tsx`, `ProfileIdentityCard.tsx`, `magazine/[issue]/page.tsx`, `admin/page.tsx`). | Escaped HTML, allowlisted HTTPS YouTube/Vimeo iframes with `sandbox` + `referrerPolicy="no-referrer"`, `safeUrl(..., "")`, `safeJsonLd()`, removed raw `dangerouslySetInnerHTML` | Ready for deployment |
| SEC-08 | **HIGH** | Open redirects in `/auth/callback`, `/login`, and unvalidated `x-forwarded-host`. | Fixed via `safeForwardedOrigin()` and `safeRelativeRedirect()` | Ready for deployment |
| SEC-09 | **HIGH** | Draft/unpublished article leakage via `supabaseAdmin` in `articleActions.ts` (`getArticleById`, `getArticleBySlug`, `getEditorialPicks`), `searchActions.ts`, homepage blocks (`Approved`/`!status`), and profile pages. | Switched to RLS client, enforced `status === "Published"` for non-staff | Ready for deployment |
| SEC-10 | **HIGH** | IDOR / unauthenticated mutations / mass assignment in `communityService.ts`, `chaupalFeedActions.ts`, `chaupalGroupActions.ts`, `chaupalRoomActions.ts`, `contactActions.ts`, `globalSettingsActions.ts`, `categoryActions.ts`, `magazineActions.ts`, `userSubmissionActions.ts`. | Enforced `supabase.auth.getUser()`, ownership/staff checks, field allowlists, UUID checks, and PostgREST search sanitization | Ready for deployment |
| SEC-11 | **HIGH** | `supabaseAdmin.ts` fell back silently to anon key and lacked `import "server-only"`. | Added `import "server-only"` and removed silent fallback | Ready for deployment |
| SEC-12 | **HIGH** | Public `/api/diagnostics` returned environment presence details in production (`HTTP 200`). | Returns `404` for non-Founder/Admin in production; stripped logs | **OPEN IN PROD** until deploy |
| SEC-13 | **HIGH** | Storage path traversal risk in branding icon endpoint (`/api/branding/icon`) and storage deletion helpers. | Size allowlist, `path.resolve` containment check, PNG magic-byte check, `extractStorageObjectPath()` | Ready for deployment |
| SEC-14 | **MEDIUM** | Missing security headers on production responses (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `CSP`) and wildcard `remotePatterns` (`http://**`, `https://**`). | Added headers + `Content-Security-Policy-Report-Only` + explicit image host allowlist in `next.config.ts` | **OPEN IN PROD** until deploy |
| SEC-15 | **MEDIUM** | `public.handle_new_user()` (`SECURITY DEFINER`, no `search_path`) assigns `'Super Admin'` if table empty (invalid per `profiles_role_check`). 11 public functions lack immutable `search_path`. | Documented & fixed in migration `048` | **OPEN IN PROD** |
| SEC-16 | **MEDIUM** | Supabase Auth leaked password protection disabled (advisor `auth_leaked_password_protection`). | Dashboard toggle documented for owner | **OWNER ACTION** |
| SEC-17 | **MEDIUM** | Gemini API key passed via URL query string (`?key=`) in `src/lib/aiService.ts` and missing fetch timeouts. | Moved to `x-goog-api-key` header + `AbortSignal.timeout(30_000)` | Note: full move to server-side AI route recommended as follow-up |
| SEC-18 | **LOW** | Admin routes redirected to non-existent `/admin/login` and `/admin/unauthorized`; fail-open `"editor"` / `"Founder"` defaults in `admin/notifications/page.tsx` and `admin/contact-messages/page.tsx`. | Fixed redirects to `/login?redirect_to=...` and `/unauthorized`; fail-closed checks | Ready for deployment |
| SEC-19 | **LOW** | PII/payload logging (`console.log` of full profiles/contact messages), dead `target="_blank"` without `rel="noopener noreferrer"`. | Removed PII logs; added `rel="noopener noreferrer"` on external admin link | Ready for deployment |

## Automated Security Verification

- `tests/security.test.mjs`: **12/12 passing** (tested via `node --experimental-strip-types --test`).
- Note: Static analysis caught and fixed a subtle `safeUrl()` default-fallback bug (`"#"`) in `bannerGalleryService.ts`, `communityService.ts`, and `src/app/admin/page.tsx` by explicitly passing `""`.
- Content Security Policy starts in `Content-Security-Policy-Report-Only` mode to prevent breaking third-party embeds/scripts on initial rollout; promote to enforcing mode after monitoring production violation reports.

## Residual Risks

1. **Production RLS remains vulnerable** until migration `048` is approved and applied.
2. `articles` and `avatars` buckets currently allow broad authenticated uploads; `048` restricts `UPDATE`/`DELETE` to owners/staff and adds size/MIME guardrails.
3. Client-side `aiService.ts` still accepts an API key if supplied in browser settings; moving AI calls behind an authenticated server route is recommended if AI drafting is enabled in production.
4. `banner_gallery` writes currently attempt client-side Supabase upsert (fails safely until table/RLS exists in `049`); convert to admin Server Actions when approved.
