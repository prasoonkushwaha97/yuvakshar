# YUVAKSHAR — Session Handover

- **Last Updated**: 2026-12-25 (UTC)
- **Merged Shared Baseline (`development`)**: **`cf67f6a11b7fd2437ae3495430d5325a8900da4b`** (PR #2 baseline `327c57d`, PR #3 docs `35f87ce`, PR #4 soft-404 HTTP `404` fix `cf67f6a`)
- **Production Branch (`main`)**: Untouched & protected at **`80e9d961ed397574acc5e323bca7c0ad8bc10e37`** (instant rollback target: **`dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi`**)
- **Current Working Branch**: `antigravity/backup-script-and-owner-checklist` (adding `scripts/backup-and-verify.sh`, `docs/audit/OWNER_PRODUCTION_CHECKLIST.md`, updating handover)
- **Staging Supabase (`$0`/mo Free tier)**: `yuvakshar-staging` (`cfddnlpvhxvjdkpquzzm`, `ap-northeast-1`, PG `17.12.0.012`, `ACTIVE_HEALTHY`, synthetic fixtures only — QA accounts cleaned up, `google: false`)
- **Production Supabase**: `fbvffiotmlxypxmtlrsz` (`ap-northeast-1`, PG `17.6.1.127`, Free tier, `0` branches, `18 MB` DB, `~54 MB` Storage / `71` objects, `notifications: 0`, `founder_count: 1`, `roles: Editor, Founder, Member, Subscriber`, `active_long_tx: 0`, all `8` `site_settings` `is_public = true`) — **UNMODIFIED**
- **Verified Preview Env Isolation**: 19 Vercel env vars total (`3` staging public vars scoped strictly to `preview`/`development`; `16` prod vars scoped strictly to `production`; zero overlap, zero prod service-role creds on preview). `x-robots-tag: noindex` + `ssoProtection` enabled on Preview.

## Completed in Final Production Rollout Prep
1. **PR #3 Merged (`35f87ce86d1c69b922d495d1c51320b3e25bc22d`)**: Rollout, rollback, policy, and handover docs live on `development`.
2. **PR #4 Merged (`cf67f6a11b7fd2437ae3495430d5325a8900da4b`)**: Removed `src/app/(public)/articles/[slug]/loading.tsx` so missing/draft articles return **true HTTP `404`** (verified both locally and live on Vercel Preview `dpl_D59HCHDoa3SUB8pJW6F469G4sf45`), wrapped `resolveArticle` in `React.cache`, and replaced public `not-found.tsx` `/admin/articles/editorial-picks` link with `/current-affairs`.
3. **Env Isolation & Tokyo Region Confirmed**: Verified all 19 Vercel env targets clean; confirmed zero staging refs in code/migrations; verified from official Vercel docs (`vercel.com/docs/regions`) that `hnd1` maps to AWS `ap-northeast-1` (Tokyo) and Hobby plan allows 1 single region at `$0` extra charge.
4. **Authenticated Staging QA Passed & Cleaned Up**: Email/password login + token refresh, Reader self-escalation blocked (`P0001`), Reader bio edit persisted & visible on `/u/staging-qa-reader`, Reader `/admin` blocked → `/unauthorized`, Reader direct Publish & archive blocked, Reader forged notification blocked (`403`), notifications INSERT verified `service_role`-only (via Server Actions), Founder Draft → Publish → Archive lifecycle + anon isolation verified, authenticated uploads (`yuvakshar-media` & own `avatars/<uid>/` allowed; cross-user avatar hijack `403`), Founder `/admin` + TipTap Hindi typing + `/admin/notifications` verified with zero page errors. All synthetic QA accounts & files deleted (`auth_users: 0`, `profiles: 0`, `storage_qa_leftover: 0`).
   - *Prod policy parity check*: Verified prod **already has** `"Authenticated users can upload articles"` (`INSERT`, `{authenticated}`), preserved by `048`.
5. **Production Migration Prerequisites & Isolated Dual-Container Drill Passed**: Read-only prod checks green (`notifications: 0`, `founder_count: 1`, `active_long_tx: 0`, `001–045` applied with legacy duplicate `038`, `pgcrypto` installed). Isolated Docker Postgres 17 drill passed `pg_dump` → SHA-256 → `pg_restore` parity, forward `048 → 049 → 050 → 051`, and reverse rollback `051 → 050 → 049 → 048` (`100%` row-count parity, exit `0`).
6. **Secret-Safe Owner Backup Script & Checklist**: Added `scripts/backup-and-verify.sh` (`bash -n` OK, reads creds from local env only) and [OWNER_PRODUCTION_CHECKLIST.md](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/OWNER_PRODUCTION_CHECKLIST.md).

## Production Approval Gate — Exact Remaining Owner Actions
See [OWNER_PRODUCTION_CHECKLIST.md](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/OWNER_PRODUCTION_CHECKLIST.md):
1. Run `./scripts/backup-and-verify.sh` on owner's local machine (DB `18 MB` + Storage `~54 MB` + Docker restore parity check).
2. Approve & run production migrations `048 → 049 → 050 → 051` on `fbvffiotmlxypxmtlrsz`.
3. Remove conflicting `AAAA 2400:6180:0:d0::e08:a001` from `yuvakshar.tech` at Orderbox DNS (`www` CNAME is clean).
4. Switch Vercel Function Region `iad1` → **`hnd1`** (Tokyo, `$0` extra on Hobby).
5. Configure staging Google OAuth client on `cfddnlpvhxvjdkpquzzm` (`google: false`) + enable prod Leaked Password Protection & `Founder`/`Admin` MFA.
6. Confirm `enforce_admins` setting (`false` currently), then approve PR **`development` → `main`** promotion and live performance comparison vs [PERFORMANCE_BASELINE.md](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/PERFORMANCE_BASELINE.md).

## Copilot Coordination
- No `copilot/*` branch pushed yet. Copilot must branch from `origin/development` (`cf67f6a11b7fd2437ae3495430d5325a8900da4b`) and renumber Magazine Composer migrations to **`052+`**.
