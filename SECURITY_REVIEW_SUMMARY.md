# Security Review Summary — Yuvakshar

**Date:** 2026-12-29  
**Method:** Non-destructive configuration, source-code, RLS, dependency, and HTTP response-header verification.

## 1. Confirmed Controls Verified
- **Supabase RLS Coverage:** `0` tables in `public` have RLS disabled (`pg_tables` check returned `[]`).
- **`public.articles` Policies:** 5 active policies (`Articles are viewable by everyone if published`, `articles_select`, `articles_insert`, `articles_update`, `articles_delete`).
- **Automated Security & RBAC Tests:** `51/51` unit/regression tests passing across `security.test.mjs`, `rbac-unification.test.mjs`, `auth-hardening.test.mjs`, `smart-multi-slot-ads.test.mjs`, `ad-manager-v2.test.mjs`, `ad-creative-registry.test.mjs`, and `editorial-writing-studio.test.mjs`.
- **Rich Text Link/Embed Safety:** Replaced `window.prompt()` / `prompt()` in `EditorToolbar.tsx` with inline popovers validated by `validateSafeEditorialUrl()` (`http:`, `https:`, `mailto:`, relative `/`) and `validateYoutubeEmbedUrl()`.
- **HTTP Security Headers (verified live on `https://www.yuvakshar.tech/`):**
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: SAMEORIGIN`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(self), geolocation=()`
  - `Cross-Origin-Opener-Policy: same-origin-allow-popups`
  - `X-Permitted-Cross-Domain-Policies: none`
  - `Content-Security-Policy-Report-Only` active (report-only to avoid breaking TipTap/Supabase/PDF worker).

## 2. Findings & Risks
| Severity | Finding | Status | Remediation |
|---|---|---|---|
| **Medium** | `Content-Security-Policy` is currently `Report-Only` and includes `'unsafe-inline' 'unsafe-eval'` | Open (Planned) | Review violations before promoting to enforcing CSP compatible with TipTap/PDF.js |
| **Low / Moderate** | `npm audit --omit=dev` reports 2 moderate build-time transitive advisories in `postcss-selector-parser` via `@tailwindcss/typography` (0 high, 0 critical) | Open | Monitor upstream `@tailwindcss/typography`; avoid breaking downgrade (`0.5.4`) |
| **Low / Info** | Legacy RLS policy `"Articles are viewable by everyone if published"` on `public.articles` still references removed role names (`Super Admin`, `Editor-in-Chief`, `Managing Editor`, `Section Editor`, `Author`) | Open (Owner approval required) | Drop or align with canonical `articles_select` policy in a future approved RLS cleanup |
| **Info** | Migration `069` preconditions verified (`auth_has_any_role()` exists, `article_editorial_meta` and `article_type` do not exist, `0` public views reference `public.articles`) | Ready for owner approval | Apply `docs/proposals/069_writing_studio_metadata_proposal.sql` after approval (`REVOKE ALL FROM anon`, `GRANT` to `authenticated`, RLS reusing `auth_has_any_role()`) |

## 3. Secrets & Credentials
- Zero secrets or tokens committed in this branch.
- No production credentials rotated without owner authorization.
