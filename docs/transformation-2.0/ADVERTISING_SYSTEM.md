# Yuvakshar Transformation 2.0 — Advertising System

Independent first-party advertising system (**Yuvakshar Ad Center**) implemented under:
- Engine: [`src/lib/ads/adEngine.ts`](../../src/lib/ads/adEngine.ts)
- Server Actions: [`src/lib/actions/adCenterActions.ts`](../../src/lib/actions/adCenterActions.ts)
- Public Event Endpoint: [`src/app/api/ads/event/route.ts`](../../src/app/api/ads/event/route.ts)
- Zero-Footprint Renderer: [`src/components/ads/PublicAdSlot.tsx`](../../src/components/ads/PublicAdSlot.tsx)
- Admin UI: [`src/app/admin/cms/ads/page.tsx`](../../src/app/admin/cms/ads/page.tsx)
- Public Policy Page: [`src/app/(public)/advertising-policy/page.tsx`](../../src/app/%28public%29/advertising-policy/page.tsx)

## Safety Defaults
- `globalEnabled`: `false`
- Slots `AD01–AD08`: all `false`
- Zero dummy/placeholder production campaigns
- Permanently excluded areas: `magazine_reader`, `chaupal`, `auth`, `admin`, `error`, `preview`
- Private advertiser CRM stored separately in `site_settings` (`is_public = false`, server-only Founder/Admin access)
- Zero DOM footprint (`return null`) when no eligible ad exists
- Destination URL validation blocks `javascript:`, `data:`, `vbscript:`, and protocol-relative `//` URLs
- Creative MIME whitelist: `image/webp`, `image/jpeg`, `image/png` (SVG/HTML blocked)
- CSV export neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`)

## Optional Future Migration
Additive migration [`supabase/migrations/20261227150000_061_ad_center_tables.sql`](../../supabase/migrations/20261227150000_061_ad_center_tables.sql) and rollback [`supabase/rollbacks/061_ad_center_tables_rollback.sql`](../../supabase/rollbacks/061_ad_center_tables_rollback.sql) are prepared locally and NOT applied to production without explicit owner approval.
