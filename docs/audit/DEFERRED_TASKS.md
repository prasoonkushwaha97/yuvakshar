# YUVAKSHAR — Deferred Tasks (Chaupal & Magazine)

Per the directive, dedicated feature redesign/development for **Phase 09 (Chaupal / Community)** and **Phase 11 (Magazine)** is **temporarily deferred**. Only essential shared security, authentication, authorization, database compatibility, and regression fixes were applied.

## Phase 09 — Chaupal / Community

### Essential Fixes Applied (Preserving Existing Design & Features)
- Fixed live production crash on `/community` (`column profiles_1.is_verified does not exist` observed in Vercel runtime logs on `2026-12-22T13:46:32Z`) by switching `is_verified` → `verified` in `chaupalFeedActions.ts`, `chaupalSearchActions.ts`, `chaupalRoomActions.ts`, `searchActions.ts`, and `useChaupalRealtime.ts`.
- Hardened `communityService.ts`: enforced `supabase.auth.getUser()` on all mutations, ownership/staff checks on `deletePost`/`updatePost`, field allowlisting, UUID checks, and `safeUrl(..., "")` validation.
- Hardened `chaupalFeedActions.ts`, `chaupalGroupActions.ts`, `chaupalRoomActions.ts`, `communityActions.ts`: blocked joining/reading private groups, enforced staff RBAC on pin/hide/lock, stopped returning raw invite tokens, fixed TOCTOU claim & dual-owner bugs, sanitized `.or()` searches.
- Fixed `RoomListSidebar.tsx` missing import (`getRooms` → `getPublicRooms`) and `community/groups/[groupId]/page.tsx` boolean state type mismatch.
- Removed hardcoded fake gamification reputation badge (`const reputation = 0 || 120;`) from `PostCard.tsx`.

### Deferred Improvements (Backlog)
- Consolidate duplicate storage buckets `chaupal_media` and `chaupal-media` (both exist in prod with zero size/MIME limits).
- Reconcile legacy `community_*` table references in `communityService.ts` vs active `chaupal_*` tables (`0` rows in `chaupal_*` currently).
- Complete real-time moderation & notification UX flows in `src/app/admin/community/page.tsx` (currently a placeholder stub).
- Implement full group invite-link redemption UI and member role management UI.
- Replace alert-based confirmation/error feedback in `PostCard.tsx` with accessible dialog/toast components.
- Implement remaining stubbed social timeline / thread reading-progress features if approved.

## Phase 11 — Magazine System

### Essential Fixes Applied (Preserving Reader UI)
- Fixed `magazineActions.ts` (server client, explicit insert fields, UUID/status validation, non-staff published-only filter, `title` column/FK hint).
- Fixed `searchActions.ts` to query live `magazine_issues` instead of empty legacy `magazines` table.
- Validated `mag.pdfSourceUrl` protocol in `src/app/(public)/magazine/[issue]/page.tsx`.
- Fixed unauthorized redirect path (`/admin/unauthorized` → `/unauthorized`) in `src/app/admin/magazine/page.tsx` and `src/app/admin/magazine/builder/[id]/page.tsx`.
- Normalized case-insensitive `published`/`Published` RLS check in prepared migration `048`.

### Deferred Improvements (Backlog)
- Add missing static fallback assets referenced by Magazine UI: `/placeholder-cover.jpg`, `/cursor-left.png`, `/cursor-right.png`.
- Fix broken `/magazine/archive` link on `src/app/(public)/magazine/page.tsx`.
- Improve accessibility of custom PDF reader (`src/app/(public)/magazine/read/[issue]/page.tsx`): replace clickable `<div>` page-turn zones with keyboard-accessible `<button>` elements and descriptive `aria-label`s.
- Note on download prevention: **Browser-delivered PDF content cannot be guaranteed impossible to copy or download**; current interface remains download-disabled as a UX deterrent only.
- Expand magazine issue metadata (ISBN/ISSN, issue date, Hindi SEO metadata) and add pagination for large archives.
