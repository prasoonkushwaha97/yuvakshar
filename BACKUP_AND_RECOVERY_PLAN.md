# Backup & Disaster Recovery Plan — Yuvakshar

**Date:** 2026-12-29

## 1. Asset & Backup Inventory
| System | Recovery Mechanism | Status / Constraint |
|---|---|---|
| GitHub Source (`prasoonkushwaha97/yuvakshar`) | Git history & PR squash merges | Verified |
| Vercel Deployments | Instant rollback to previous `READY` deployment | Verified (`dpl_6FJjLUe2xKREX6TtGMAPUUpwrbDm`, prev `dpl_GyNs8apE1FYbwokkWtX5wkCqtfaM`) |
| Supabase PostgreSQL (`fbvffiotmlxypxmtlrsz`) | Plan-dependent backups | **Owner confirmation required** for retention & PITR availability |
| Supabase Storage (articles, publications, ads, media) | Original assets preserved alongside PR #75 WebP variants | **No automatic cross-region backup verified** |
| Environment Variables | Vercel project env dashboard | Store securely outside repo; never commit secrets |

## 2. Recovery Procedures
- **Bad Application Release:** Promote previous known-good Vercel deployment (`dpl_GyNs8apE1FYbwokkWtX5wkCqtfaM` or earlier) and revert commit on `main`. Remember: code rollback does **not** reverse DB or Storage changes.
- **Database Migration Failure:** Run paired rollback SQL (`DROP` / `ALTER` in proposal files) only after owner sign-off.
- **Credential Exposure:** Revoke/rotate affected key in provider dashboard, update Vercel envs, redeploy immediately.
- **Accidental Content Edit:** Restore from verified backup/export in an isolated environment first — never overwrite production blindly.

## 3. Restore Verification Limitation
- Full production backup restoration was **not** executed against production to avoid destructive risk. Verify restoration in an isolated staging project when plan backups are confirmed.
