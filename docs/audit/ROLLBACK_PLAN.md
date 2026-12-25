# YUVAKSHAR — Backup, Disaster Recovery & Rollback Plan

**Updated**: 2026-12-25 (UTC)

## Current Recovery Capabilities (Verified Read-Only)

| Layer | Capability | Limitation / Risk |
| --- | --- | --- |
| GitHub Repository | `development` at **`327c57df813b2b9a64a516d5a31e505a48eba60f`** (PR #2 merged); `main` protected at `80e9d96`; both protected (`strict: true`, no force push/delete) | 315 MB tracked Windows binaries still bloat clones (separate cleanup proposal pending approval) |
| Production Supabase DB | Postgres `17.6.1.127` (`fbvffiotmlxypxmtlrsz`, `ap-northeast-1`, **`18 MB`**, `notifications: 0`) | **Free plan (`0` branches) has NO self-service automated backups or PITR**; owner MUST take manual `pg_dump` + run isolated Docker restore drill before `048→051` |
| Staging Supabase DB | Postgres `17.12.0.012` (`yuvakshar-staging` / `cfddnlpvhxvjdkpquzzm`, `ap-northeast-1`, **`$0`/mo**) | Synthetic fixtures only; zero production PII; `google: false` until owner configures OAuth |
| Supabase Storage | **`~54 MB` (`71` objects)** across 5 buckets (`articles`: 43 / 33 MB, `yuvakshar-media`: 19 / 14 MB, `avatars`: 8 / 7,236 kB, `chaupal-media`: 1 / 36 kB, `chaupal_media`: 0) | Storage blobs are NOT included in SQL `pg_dump`; mirror buckets separately before production changes |
| Vercel Deployments | Immutable deployments; live prod **`dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi`** (`80e9d96`); Preview **`dpl_9N2fTZAKvwJMsa6qx2YxRsSjtgMr`** (`8519783`, **READY**) | Instant rollback via Vercel Dashboard / `vercel rollback` |
| Environment Config | 16 production env keys + 3 isolated staging public keys on `preview`/`development` (zero prod service-role creds on preview) | `NEXT_PUBLIC_SITE_URL` not explicitly set (defaults safely to `https://www.yuvakshar.tech`) |
| Rollback Scripts | `supabase/rollbacks/20261222000001_048_rollback.sql`, `20261222000002_049_rollback.sql`, `20261222000003_050_rollback.sql`, **`20261224000001_051_rollback.sql`** | `048` rollback intentionally warns against re-enabling insecure `{public}` storage/profile policies |

## Recovery Objectives (Recommended Targets)
- **RPO (Data)**: ≤ 24 hours (manual scheduled backup on Free tier, or upgrade to Pro for daily backups/PITR when approved)
- **RTO (App Deployment)**: ≤ 5 minutes via Vercel instant rollback
- **RTO (Database)**: ≤ 30–60 minutes via verified `pg_dump` restore (`18 MB` restores rapidly in Postgres 17)

## Safe Deployment Sequence (When Owner Approves)

See [`PRODUCTION_ROLLOUT_PLAN.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/PRODUCTION_ROLLOUT_PLAN.md) for the exact copy-paste `pg_dump`, SHA-256 checksum, Storage mirror, and isolated `docker postgres:17-alpine` restore drill commands.

1. **Snapshot, Storage Mirror & Restore Drill**: Confirm backup integrity in local Docker Postgres 17 before touching production. Record Vercel rollback target ID: `dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi`.
2. **Ordered Production Migrations (`048 → 049 → 050 → 051`)**: Already verified in both local Docker Postgres 17 + PostgREST (`14/14`) and live `yuvakshar-staging` (`cfddnlpvhxvjdkpquzzm`). Execute in exact order during low-traffic window, then verify row counts, Founder `/admin` login, anon draft/storage denial, and Security/Performance Advisors.
3. **DNS, Region & Auth Hardening**: Delete conflicting Orderbox `AAAA 2400:6180:0:d0::e08:a001` on `yuvakshar.tech`, evaluate `iad1` → `hnd1` (Hobby plan 1-region limit), and enable Supabase Auth Leaked Password Protection + `Founder`/`Admin` MFA.
4. **Promote `development` → `main`**: Serialized PR merge with both required checks green; verify deployed SHA and smoke-test live routes.

## Rollback Triggers & Procedure

- **App-only regression (5xx, broken SSR, auth redirect loop)**:
  - Immediately promote/rollback Vercel to **`dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi`** (commit `80e9d96`; does NOT revert DB hardening!).
- **Migration `051` RPC/policy/index issue**: Run `supabase/rollbacks/20261224000001_051_rollback.sql`.
- **Migration `050` index issue**: Run `supabase/rollbacks/20261222000003_050_rollback.sql`.
- **Migration `049` schema issue**: Run `supabase/rollbacks/20261222000002_049_rollback.sql`.
- **Migration `048` RLS lockout (e.g., Founder/avatar upload blocked)**:
  - **Do NOT blindly re-enable public `yuvakshar-media` writes or unrestricted `profiles.role` updates!**
  - Apply targeted policy fix or restore from the verified pre-migration `pg_dump` snapshot.

## Incident Response Quick Steps
1. Preserve logs from Vercel Runtime Logs & Supabase Postgres/Auth logs (never paste secrets or PII into chat/tickets).
2. If unauthorized media deletion/modification is suspected in `yuvakshar-media`, immediately restrict policies (`048` Section 3) and audit `storage.objects` timestamps.
3. If unauthorized role change is suspected, inspect `profiles.role` and `governance_audit_logs`, revoke compromised user sessions in Supabase Auth, and confirm the legitimate Founder account retains sole `Founder` access.
