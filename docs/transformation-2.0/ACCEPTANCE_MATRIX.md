# Yuvakshar Transformation 2.0 — Requirement-by-Requirement Acceptance Matrix

| # | Requirement | Status | Evidence / Honest Note |
| ---: | --- | --- | --- |
| 1 | Integrate `AD03` into actual homepage feed | **Implemented & Tested** | `src/app/(public)/page.tsx` renders `AD03` between Editorial Picks and Latest News (zero-footprint `null` when OFF) |
| 2 | Integrate `AD05` at safe paragraph boundary; never substitute for `AD06` | **Implemented & Tested** | `ArticleContent.tsx` uses `splitArticleMarkdownForInlineAd`; `articles/[slug]/page.tsx` strictly separates `AD05` and `AD06` with zero `articleAds[0]` fallback |
| 3 | Verify all 8 independent ad placements in real browser with eligible campaigns in staging | **Code & Unit Verified / Live Staging Browser Pending** | All 8 slots (`AD01–AD08`) verified in engine/wiring tests; staging Supabase `cfddnlpvhxvjdkpquzzm` has Migration 062 verified. Full rendered staging Next.js server with live eligible campaigns awaits Vercel Preview or local Supabase credentials pointing at staging |
| 4 | Fix advertising analytics concurrency risks (atomic counters) | **Implemented & Staging-DB Verified** | Migration `062` (`ad_metric_daily`, `ad_event_dedup`, `record_ad_event_atomic`) tested on staging `cfddnlpvhxvjdkpquzzm` |
| 5 | Prevent analytics events from triggering cache revalidation or overwriting admin config | **Implemented & Tested** | `recordAdEventServer` calls `record_ad_event_atomic` RPC only; zero `saveRawConfig` and zero `revalidatePath` calls |
| 6 | Event validation, eligibility checks, deduplication, and rate limiting | **Implemented & Staging-DB Verified** | `POST /api/ads/event` adds `BoundedRateLimiter` (60/min/IP), strict `slotId` check, eligibility check, and `nonce`/IP dedup key |
| 7 | File signature (magic-byte) verification, schedule validation, preview protection, responsive targeting, page caps | **Implemented & Tested** | `verifyAdCreativeMagicBytes` (JPEG/PNG/WebP), `validateAdCampaignSchedule`, `!isPreview && status === "Published"`, `<picture>` mobile/desktop sources, page caps enforced |
| 8 | Media Library size metadata repair from Storage | **Completed in Production DB** | Backfilled `13/13` legacy `media_assets` rows from `storage.objects` (`5,234,846` bytes total); UI displays `N/A`/`अज्ञात` if future row lacks size |
| 9 | Reconcile all Master Prompt requirements honestly | **Completed** | See this matrix + `PERMISSION_MATRIX.md` + `FINAL_DELIVERY_REPORT.md` |
| 10 | Preserve & complete CMS, Editorial, Website Studio, Magazine, Chaupal, Notifications, Analytics, Auth, Security, Accessibility, Performance | **Baseline Verified** | Built on merged CMS 2.0 (`9bb5261`), CMS 2.1 (`0707bfd`), Magazine 2.0 (`5da976f`), Seamless Flipbook (`a77e21a`), Profile Covers (`7b1236d`), Compact Account Panel & Dynamic OG (`8a400ed`) |
| 11 | Preserve existing legitimate features & public design | **Verified** | Zero layout change on public pages while global ads are OFF (`data-ad-slot count: 0` across all live routes) |
| 12 | Complete persistent documentation suite | **Completed** | `docs/transformation-2.0/` updated with Acceptance Matrix, Permission Matrix, Test Report, and Final Delivery Report |
| 13 | Authenticated browser testing of CMS on desktop & mobile | **Blocked (Auth Credentials Unavailable)** | No Founder/Admin/Editor password or session token is available in this VM; protected routes return `HTTP 307 → /login` as expected. Unauthenticated checks never bypass auth |
| 14 | Keep global advertising and all slots OFF in production by default | **Verified** | `globalEnabled: false`, `AD01–AD08` OFF, zero dummy campaigns |
| 15 | Retain historical author attribution repair | **Verified** | Untouched (`101` `@yuvakshar`, `5` other authors, `0` null) |
| 16 | Existing Supabase project; test migrations in staging; respect prod approval | **Verified** | Staging `cfddnlpvhxvjdkpquzzm` tested for Migration 062; NOT applied to prod `fbvffiotmlxypxmtlrsz` pending owner approval |
| 17 | Full regression testing, build verification, security checks, PR/CI/merge/deploy | **In Progress** | Running checks and opening follow-up PR |
