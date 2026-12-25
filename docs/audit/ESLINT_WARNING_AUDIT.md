# YUVAKSHAR — ESLint Warning Audit (697 → Prioritized Triage)

> Baseline (`80e9d96`): `11` errors, `787` warnings (321 files).
> Post-stabilization (`670a3c9`): **`0` errors, `696` warnings** (328 files).
> Pre-prod audit snapshot (before final `HeroSliderClient` / `contact` / `search` cleanup): `0` errors, `697` warnings (`409` `no-explicit-any`, `250` `no-unused-vars`, `24` `react-hooks/exhaustive-deps`, `14` `@next/next/no-img-element`, `0` `jsx-a1y/alt-text`).

## Priority 1 — Correctness, Runtime & Security Risks

### Fixed in Pre-Production Verification
1. **`src/components/homepage/blocks/HeroSliderClient.tsx:42` (`react-hooks/exhaustive-deps`)**: Moved slide increment inside `setInterval` using functional state update to eliminate stale closure over `nextSlide`.
2. **`src/app/(public)/contact/page.tsx:124` (`react-hooks/exhaustive-deps`)**: Removed duplicate `[name, email, mobile, email, mobile, name]` deps and unused `draftData` object.
3. **`src/app/(public)/search/page.tsx:76` (`react-hooks/exhaustive-deps` + async race)**: Tracked `activeTab` via `activeTabRef` synced in `useEffect` (satisfying React 19 `react-hooks/refs`), added `cancelled` guard to prevent stale search responses overwriting newer queries, and avoided re-fetching on tab switch.

### Remaining Priority 1 Items (Follow-Up PR)
- **Swallowed errors in `catch` blocks (`~30+` unused `err`/`e` warnings)**:
  - `src/components/founder/articles/ArticleManager.tsx` (8 catches: lines 141, 157, 172, 189, 207, 456, 599, 711) — verify failed mutations always show user-facing error toast instead of failing silently.
  - `src/app/admin/users/page.tsx` (lines 56, 74) — surface error state when admin user actions fail.
  - `src/app/admin/cms/ads/page.tsx` (lines 22, 39) & `src/app/admin/cms/navigation/page.tsx` (lines 24, 52, 70) — surface load/save errors instead of silent fallbacks.
  - `src/components/chaupal/feed/FeedCard.tsx` (5 catches, deferred Chaupal module).
- **Stale hook closures (`react-hooks/exhaustive-deps`)**:
  - `src/components/profile/CreateUsernameModal.tsx:35` (`usernameInput`, `validateAndCheck`)
  - `src/app/(public)/settings/account/page.tsx:127` (`validateAndCheck`)
  - `src/components/founder/articles/ArticleManager.tsx:73,83` (`searchParams`, `updateUrlParams`, `adminUsers.length`)
  - `src/app/admin/cms/settings/page.tsx:21` & `src/app/admin/contact-messages/page.tsx:50` (`fetchSettings`, `fetchMessages` — wrap in `useCallback`)
  - `src/components/shared/EmojiDropdown.tsx:100,142`, `MentionAutocomplete.tsx:72,122`, `AuthModal.tsx:64`
  - `src/store/CmsContext.tsx:601` (`loadDataFromLocalStorage`, `loadDataFromSupabase`)
  - `src/app/(public)/community/page.tsx:67,73` & `magazine/read/[issue]/page.tsx:105` (deferred modules)
- **Dead draft state**: `src/app/(public)/u/[username]/page.tsx:71` (`userDrafts` returns `[]` for non-owners and is unused; remove in cleanup PR).
- **Dead auth flag**: `src/app/(public)/community/page.tsx:16` (`authLoading` unused — verify no flash of unauth UI on deferred Chaupal).

## Priority 2 — Performance (`@next/next/no-img-element`: 14)
- `src/app/(public)/search/page.tsx:239`
- `src/components/layout/MobileSearchOverlay.tsx` (4 instances) & `SearchModal.tsx` (4 instances)
- `src/app/admin/media/banners/page.tsx` (2 instances), `BannerGalleryModal.tsx:123`, `BannerUploader.tsx:107`, `DiscussionComposer.tsx:178`
- **Note**: Because `next.config.ts` currently keeps `images.unoptimized: true` until Supabase Storage image optimization is verified in production, replacing these `<img>` tags with `<Image />` mainly improves explicit dimensions/CLS & lazy loading.

## Priority 3 — Type Safety Debt (`@typescript-eslint/no-explicit-any`: 409)
- Concentrated in `src/store/CmsContext.tsx` (53 total warnings), `src/components/editor/SharedEditorClient.tsx` (51), `src/lib/repositoryService.ts` (29), `src/lib/communityService.ts` (23), `ArticleManager.tsx` (22).
- **Recommended approach**: Generate canonical Supabase TypeScript types (`supabase gen types typescript --project-id fbvffiotmlxypxmtlrsz`) in a dedicated type-hardening phase rather than bulk-editing `any` right before launch.

## Priority 4 — Code Hygiene (`@typescript-eslint/no-unused-vars`: remaining ~208 non-error imports/vars)
- Safe to prune incrementally per module after release.
