# YUVAKSHAR — Backup, Disaster Recovery & Rollback Plan

## Current Recovery Capabilities (Verified Read-Only)

| Layer | Capability | Limitation / Risk |
| --- | --- | --- |
| GitHub Repository | Git history preserved on `main` and `development` at `80e9d96` | Local branch `fix/production-readiness` is NOT pushed yet; 315 MB tracked Windows binaries bloat clones |
| Supabase Database | Postgres `17.6.1.127` (`fbvffiotmlxypxmtlrsz`) in `ap-northeast-1` | Plan-tier PITR / automated backup retention must be confirmed in Supabase Dashboard before applying migrations; take manual `pg_dump` schema+data backup prior to `048`/`049`/`050` |
| Supabase Storage | 5 buckets (`yuvakshar-media`, `articles`, `avatars`, `chaupal_media`, `chaupal-media`) | Storage objects are NOT included in SQL `pg_dump`; export/snapshot critical media before bucket policy cleanup |
| Vercel Deployments | Immutable deployments; current live prod is `dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi` (`80e9d96`) | Instant rollback available via Vercel Dashboard / `vercel rollback` |
| Environment Config | 16 production env keys in Vercel (no values read/exported) | No `NEXT_PUBLIC_SITE_URL` currently set; add before deploy (code defaults safely to `https://www.yuvakshar.tech`) |
| Rollback Scripts | `supabase/rollbacks/20261222000001_048_rollback.sql`, `049_rollback.sql`, `050_rollback.sql` | `048` rollback intentionally warns against re-enabling insecure `{public}` storage/profile policies |

## Recovery Objectives (Recommended Targets)
- **RPO (Data)**: ≤ 24 hours (daily automated backup + pre-migration manual snapshot)
- **RTO (App Deployment)**: ≤ 5 minutes via Vercel instant rollback
- **RTO (Database)**: ≤ 30–60 minutes via Supabase snapshot/PITR restore

## Safe Deployment Sequence (When Owner Approves)

1. **Snapshot & Backup**:
   - Confirm Supabase backup/PITR status in Dashboard; create a fresh manual backup (`pg_dump --schema=public --schema=storage` for policies/schema + row export of `profiles`, `articles`, `categories`, `contact_messages`, `magazine_issues`, `site_settings`).
   - Confirm Vercel rollback target ID: `dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi`.
2. **Database First (Non-Breaking Check)**:
   - Execute `20261222000001_048_security_hardening_rls_and_functions.sql` in a Supabase branch/staging project first (or during a low-traffic window after verifying avatar upload path prefix matches `owner = auth.uid()` or folder `<uid>/...`).
   - Verify Founder account (`159aabd0-1087-49c3-a2e7-4bb85924d230`) can still log in, read admin panel, edit articles, and view private `site_settings`.
   - Verify an anon client **cannot** `PUT`/`DELETE` in `yuvakshar-media`, **cannot** read private `site_settings`, and an ordinary `Subscriber` **cannot** `PATCH profiles.role = 'Founder'`.
   - Execute `20261222000002_049_schema_reconciliation_and_rpcs.sql` and `20261222000003_050_performance_indexes_and_rls_cleanup.sql`.
3. **Environment & Domain Check**:
   - Add `NEXT_PUBLIC_SITE_URL=https://www.yuvakshar.tech` in Vercel Production env.
   - Verify apex domain `yuvakshar.tech` SSL cert issuance in Vercel Domains.
   - Enable Supabase Auth Leaked Password Protection in Dashboard.
4. **Application Rollout**:
   - Push `fix/production-readiness`, open PR, confirm GitHub Actions CI passes.
   - Deploy **Vercel Preview**, smoke test homepage, article page, `/community`, `/magazine`, `/search`, `/u/[username]`, `/admin`, `/robots.txt`, `/sitemap.xml`, `/news-sitemap.xml`, and `/api/diagnostics` (`404` when unauthenticated).
   - Promote to Production; monitor Vercel Runtime Logs & CSP-Report-Only reports for 24–48 hours.

## Rollback Triggers & Procedure

- **App-only regression (5xx, broken SSR, auth redirect loop)**:
  - Immediately promote/rollback Vercel to `dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi` (does NOT revert DB hardening!).
- **Migration `050` index issue**: Run `supabase/rollbacks/20261222000003_050_rollback.sql`.
- **Migration `049` schema issue**: Run `supabase/rollbacks/20261222000002_049_rollback.sql`.
- **Migration `048` RLS lockout (e.g., Founder/avatar upload blocked)**:
  - **Do NOT blindly re-enable public `yuvakshar-media` writes or unrestricted `profiles.role` updates!**
  - Apply targeted policy fix or restore from the verified pre-migration snapshot (`supabase/rollbacks/20261222000001_048_rollback.sql` notes safe steps).

## Incident Response Quick Steps
1. Preserve logs from Vercel Runtime Logs & Supabase Postgres/Auth logs (never paste secrets or PII into chat/tickets).
2. If unauthorized media deletion/modification is suspected in `yuvakshar-media`, immediately restrict policies (`048` Section 3) and audit `storage.objects` timestamps.
3. If unauthorized role change is suspected, inspect `profiles.role` and `governance_audit_logs`, revoke compromised user sessions in Supabase Auth, and confirm the legitimate Founder account retains sole `Founder` access.
