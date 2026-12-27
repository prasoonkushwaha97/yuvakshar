# Yuvakshar Newsroom CMS 2.0

Branch: `antigravity/newsroom-cms-v2` (branched cleanly from `origin/main` @ `ed1a864d2986966ccec86cde6c9c07bd6969a273`).

## Verified Role-Permission Matrix (Canonical 4-Role Model)

Derived from `public.profiles.role`, `public.profiles.status = 'active'`, migration `056`, `src/domains/users/permissions.ts`, `src/lib/rbacService.ts`, and `src/lib/admin/requireAdminAccess.ts`.

| Module / Route | Founder | Admin | Editor | Member |
| --- | :---: | :---: | :---: | :---: |
| Overview (`/admin`) | Full | Operations | Editorial | Denied |
| Editorial Desk (`/admin/editorial`) | Full | Full | Review/Edit* | Denied |
| Editorial Calendar (`/admin/editorial/calendar`) | Full | Reschedule | View | Denied |
| Articles (`/admin/articles`, `/admin/articles/[id]`) | Full | Full | Create/Edit/Review | Denied |
| Editorial Picks (`/admin/articles/editorial-picks`) | Full | Full | Manage | Denied |
| Magazine Studio (`/admin/magazine`) | Full + Delegate + Delete | Draft/Prep only | Draft/Prep (Publish iff delegated) | Denied |
| Media Library (`/admin/media`) | Full + Safe Delete | Full + Safe Delete | Upload/Edit Metadata | Denied |
| Chaupal Moderation (`/admin/community`) | Full | Full | Denied (server layout) | Denied |
| Contact Messages (`/admin/contact-messages`) | Full | Full | Denied (server layout) | Denied |
| Notifications (`/admin/notifications`) | Full | Full | Own/Editorial | Denied |
| Homepage CMS (`/admin/cms/homepage`) | Full | Full | Denied (server layout) | Denied |
| Categories & Tags (`/admin/categories`) | Full | Full | Manage | Denied |
| Navigation (`/admin/cms/navigation`) | Full | Full | Denied (server layout) | Denied |
| Banners & Ads (`/admin/media/banners`, `/admin/cms/ads`) | Full | Full | Denied (server layout) | Denied |
| SEO Management (`/admin/cms/seo`) | Full | Full | Denied (server layout) | Denied |
| Users & Roles (`/admin/users`) | Full | Manage Editor/Member | Denied (server layout) | Denied |
| Analytics (`/admin/analytics`) | Full | Full | Content metrics only | Denied |
| Audit Logs (`/admin/audit-logs`) | Full | Full | Denied (server layout) | Denied |
| Session Management (`/admin/sessions`) | Own session/history | Own session/history | Own session/history | Denied |
| System Settings & Flags (`/admin/cms/settings`) | Full | Full | Denied (server layout) | Denied |

\* *Resolved*: `src/lib/actions/workflowActions.ts`, `src/lib/actions/articleActions.ts`, `src/lib/actions/articleWorkflowActions.ts`, `src/domains/users/permissions.ts`, and `src/components/admin/editorial/EditorialDeskClient.tsx` now enforce the exact same boundary without expanding permissions: `Editor` may publish reviewed submissions (`Submitted`, `Under Review`, `Approved`, `Scheduled`) and their **own** `Draft`, may **not** publish another author's unsubmitted private `Draft`, and may **not** `Archive` or unpublish (`Founder`/`Admin` only).

## Key Engineering Fixes

1. **Governance Audit Schema Bug Fixed**: `src/lib/actions/governanceAuditActions.ts` previously inserted into nonexistent columns (`action`, `performed_by`, `metadata`). Fixed to write to live `public.governance_audit_logs` columns (`actor_id`, `action_type`, `entity_type`, `entity_id`, `details`) with automatic secret-key redaction.
2. **Contact Messages CHECK Constraint Fixed**: `src/lib/actions/contactActions.ts` previously mapped `'READ' -> 'Read'`, violating `contact_messages_status_check` (`'New'`, `'Open'`, `'In Progress'`, `'Resolved'`, `'Archived'`). Fixed to map `'read' -> 'Open'`, added server-side pagination, excluded `chaupal:*` support tickets from general inbox, removed stale `submissions` fallback, and eliminated all PII console logging.
3. **Chaupal Moderation Hardened**: Replaced `window.prompt()` with accessible decision/reply modals, added live previews of reported posts/comments, reversible hide/restore/pin/lock controls, groups/rooms overview, and immutable `moderation_actions` history.
4. **Server-Side Route Guards**: Added fail-closed Server Component `layout.tsx` guards for `/admin/users`, `/admin/contact-messages`, `/admin/community`, `/admin/cms/*`, `/admin/audit-logs`, and `/admin/media/banners`.
5. **Bilingual & Theme System**: Complete `hi`/`en` dictionary parity (`ADMIN_TRANSLATIONS`) with IST (`Asia/Kolkata`) display / UTC storage, persistent `Light | Dark | System` theme mode, collapsible sidebar, mobile drawer, live permission-scoped `⌘K` command search, and zero duplicate hrefs.
6. **Reliable Scheduled Publishing**: Shared idempotent worker `src/lib/server/scheduledArticlePublisher.ts` is wired directly into the active daily Vercel Cron route `/api/magazine/publish-scheduled` (`0 3 * * *` / `08:30 IST`) with fail-closed `timingSafeEqual` `CRON_SECRET` verification. Also exposed at `/api/articles/publish-scheduled` for optional higher-frequency external schedulers.
7. **Analytics & Session Honesty**: All metrics are read from real database tables with zero fabricated historical data. Supabase Auth client API limitation around listing other device refresh tokens is explicitly documented in `/admin/sessions`.

## Database Migration `059` (Prepared & Staging-Verified)

- File: `supabase/migrations/20261227130000_059_cms_v2_realtime_and_rls_hardening.sql`
- Rollback: `supabase/rollbacks/20261227130000_059_rollback.sql` (restores all 6 replaced/dropped pre-059 RLS policies verbatim, drops only the 5 new indexes, and removes the 4 Realtime publication entries; dry-run verified on staging)
- Validated on staging: `cfddnlpvhxvjdkpquzzm`
- **NOT applied to production (`fbvffiotmlxypxmtlrsz`)** — awaiting explicit owner approval.
- Contents (strictly non-destructive, idempotent):
  - Includes `Founder` in `audit_logs`, `security_events`, and `analytics_events` SELECT RLS policies.
  - Updates `contact_messages` staff RLS policy from legacy role names to canonical `['founder', 'admin']`.
  - Removes overly permissive public `site_settings` SELECT policies so only `is_public = true` rows are publicly readable (all 8 production `site_settings` rows are `is_public = true` and retained by `"Public Site Settings are viewable by everyone"`).
  - Adds `articles`, `notifications`, `moderation_reports`, and `contact_messages` to `supabase_realtime`.
  - Adds 5 non-duplicate targeted indexes (`idx_articles_status_updated_at`, `idx_articles_scheduled_for`, `idx_contact_messages_status_created`, `idx_moderation_reports_status_created`, `idx_workflow_history_article_created`). Existing `idx_governance_audit_created` on production was omitted to avoid duplication.

## Database Migration `060` — Cost-Free 1-Minute Scheduled Publishing (`pg_cron`)

- File: `supabase/migrations/20261227140000_060_pg_cron_scheduled_publishing.sql`
- Rollback: `supabase/rollbacks/20261227140000_060_rollback.sql`
- Enables built-in Supabase `pg_cron` (`1.6.4`, zero cost, zero external services, zero Vercel Hobby cron limits).
- Installs locked-down `SECURITY DEFINER` function `public.publish_due_scheduled_articles()` (`SET search_path = public`, `FOR UPDATE SKIP LOCKED`, `REVOKE ALL FROM PUBLIC, anon, authenticated`) scheduled every minute (`* * * * *`) as job `yuvakshar-publish-scheduled-articles`.
- **Staging Validation (`cfddnlpvhxvjdkpquzzm`)**: **PASS** (`cron.job` active `jobid=1`, `anon_blocked=true`, past-due article transitioned `Scheduled → Published` with `workflow_history` entry, future-scheduled remained `Scheduled`, rolled back cleanly).
- **Production (`fbvffiotmlxypxmtlrsz`)**: **NOT applied** — awaiting explicit owner approval alongside migration `059`.

## Operational Notes

- **Apex TLS Diagnosis (Read-Only)**: DNS `A` for `yuvakshar.tech` resolves to Vercel (`76.76.21.21`), while `AAAA` points to `2400:6180:0:d0::e08:a001` (verify ownership in DNS). Port `443` serves a Let's Encrypt cert valid `Dec 15 2026 – Mar 15 2027` with SAN `DNS:www.yuvakshar.tech` only — missing `yuvakshar.tech`. Add/fix `yuvakshar.tech` in Vercel → Project Settings → Domains (308 redirect to `www.yuvakshar.tech`) to trigger cert issuance covering the apex domain.
- **Dual-Layer Scheduling**: Once migration `060` is approved & applied, `pg_cron` handles minute-precision article publishing automatically; daily Vercel Cron (`/api/magazine/publish-scheduled`, `08:30 IST`) continues to handle scheduled magazine issues, notification queues, and article backup.
