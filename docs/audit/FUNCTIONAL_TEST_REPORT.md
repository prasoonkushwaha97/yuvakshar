# YUVAKSHAR — Functional, Build & Smoke Test Report

All results below reflect actual executed commands on branch `fix/production-readiness` (2026-12-22). Zero fabricated passes.

## Executed Verification Matrix

| Check | Command | Exit | Actual Result |
| --- | --- | :---: | --- |
| TypeScript check (post-edit) | `npx tsc --noEmit` | `0` | **`TSC_EXIT=0` (0 errors)** |
| ESLint check (baseline `80e9d96`) | `npx eslint src/ -f json -o /tmp/eslint_baseline.json` | `1` | 321 files, `11` errors (`prefer-const`), `787` warnings |
| ESLint check (post-edit) | `npx eslint src/ -f json -o /tmp/eslint_after.json` | `0` | **328 files, `0` errors, `696` warnings** (`408 no-explicit-any`, `250 no-unused-vars`, `24 react-hooks/exhaustive-deps`, `14 no-img-element`, `0 jsx-a11y/alt-text`) |
| Security & RBAC unit tests | `node --experimental-strip-types --test tests/security.test.mjs` | `0` | **12/12 passed, 0 failed** (`118ms`) |
| Production build (Next.js 16.2.6 Turbopack) | `NEXT_PUBLIC_SUPABASE_URL=https://ci-example.supabase.co ... npm run build` | `0` | **Compiled in 15.3s, TS finished in 18.6s, 42/42 static pages generated in 21.8s** (`/` ISR `1m`, `/sitemap.xml` `30m`, `/news-sitemap.xml` `10m`, `/api/branding/manifest` `1h`) |
| Local smoke check (`next start -p 3117`) | `curl` against `127.0.0.1:3117` | `0` | See route table below |

## Local Production Server Smoke Results

| Route / Endpoint | HTTP | Notes |
| --- | :---: | --- |
| `/` | `200` | `x-nextjs-cache: HIT`, `Cache-Control: s-maxage=60, stale-while-revalidate=31535940`, `HAS_H1=True`, `HAS_JSONLD=True`, `FONT_PRELOAD_LINKS=4`, all 5 security headers present |
| `/api/diagnostics` | `404` | Returns `{"error":"Not found"}` (no env leak!) |
| `/robots.txt` | `200` | Canonical `https://www.yuvakshar.tech`, references both sitemaps, disallows private routes |
| `/sitemap.xml` | `200` | Valid XML on `https://www.yuvakshar.tech` |
| `/news-sitemap.xml` | `200` | Valid `xmlns:news` Google News XML (`178B` with dummy empty DB) |
| `/login` | `200` | Accessible |
| `/admin` (unauthenticated) | `307` | Redirects to `/login?redirect_to=%2Fadmin` |
| `/workspace/articles` (unauthenticated) | `307` | Dynamic auth gate verified |
| `/community` | `200` | Loads cleanly (live `is_verified` crash fixed in source) |
| `/magazine` | `200` | Deferred module preserved |
| `/search?q=hindi` | `200` | Loads cleanly |

## Bugs Caught & Fixed During Verification

1. **Turbopack variable-font query bug (`layout.tsx`)**: Switching `Noto_Sans_Devanagari`, `Noto_Serif_Devanagari`, and `Inter` to variable font mode fixed the `next/font/google queries have exactly one entry` build failure AND reduced font preloads from 27 to 4.
2. **Turbopack `"use server"` type re-export error (`notificationActions.ts`)**: Removed unused `export type { NotificationType, NotificationCategory, NotificationPriority }` re-export that caused Next.js 16 to generate missing runtime Server Action stubs.
3. **`safeUrl()` default `"#"` fallback trap**: Unit test inspection caught `bannerGalleryService.ts`, `communityService.ts`, and `src/app/admin/page.tsx` calling `safeUrl(url)` without `""`, where `"#"` is truthy/non-nullish. Fixed all 3 to pass `""`.
4. **Registration role regression (`CmsContext.tsx:1167`)**: Removing untrusted client `role` param left a reference to `role`; fixed to canonical `"Subscriber"`.
5. **13 post-edit TypeScript errors**: Fixed cleanly across `articles/[slug]/page.tsx`, `community/groups/[groupId]/page.tsx`, `contact/page.tsx`, `settings/security/page.tsx` (`settingsActions.ts`), `admin/cms/settings/page.tsx`, `RoomListSidebar.tsx`, `search/page.tsx`, `MobileSearchOverlay.tsx`, `SearchModal.tsx`, `articleActions.ts`, `chaupalFeedActions.ts`, `permissionActions.ts`, `roleGovernanceActions.ts`, and `analyticsService.ts`.

## Unverified Functional Flows (Require Staging / Live DB + Auth)

Because no staging Supabase credentials, test OAuth user, or deployed preview URL exist in this VM:
- Google OAuth sign-in, email/password signup, login, logout, session refresh, password recovery.
- Live article creation, autosave, editing, editorial review/approval/rejection, publishing, archiving, and preview.
- Live profile editing, avatar upload, username uniqueness check, bookmarks, followers/following.
- Live admin panel CRUD (users, role changes, contact messages, notifications, homepage CMS, banners).
- Responsive viewport screenshots across `320px`, `360px`, `390px`, `430px`, `768px`, `1024px`, `1440px`, `1920px`.
- Lighthouse Mobile/Desktop runs and Playwright E2E suite.
