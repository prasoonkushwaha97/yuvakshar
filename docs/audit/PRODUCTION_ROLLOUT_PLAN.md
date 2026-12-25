# YUVAKSHAR — Production Rollout Plan & Continuous Delivery Activation Runbook

**Updated**: 2026-12-25 (UTC)  
**Canonical Production URL**: `https://www.yuvakshar.tech` (`https://yuvakshar.tech` apex currently fails TLS due to conflicting Orderbox `AAAA` DNS record)  
**Repository**: `https://github.com/prasoonkushwaha97/yuvakshar`  
**Shared Integration Branch**: `development` at **`327c57df813b2b9a64a516d5a31e505a48eba60f`** (PR #2 merged via `--merge`; preserves `40d2f7e` & `8519783`)  
**Production Branch**: `main` untouched at **`80e9d961ed397574acc5e323bca7c0ad8bc10e37`**  
**Production Supabase**: `fbvffiotmlxypxmtlrsz` (`ap-northeast-1` Tokyo, PostgreSQL `17.6.1.127`, Free plan, `0` branches)  
**Staging Supabase (`$0`/month Free tier)**: **`yuvakshar-staging`** (`cfddnlpvhxvjdkpquzzm`, `ap-northeast-1` Tokyo, PostgreSQL `17.12.0.012`, synthetic fixtures only)  
**Vercel Project**: `yuvakshar` (`prj_wfJg2X9cBdzNqS8u5TkIvNXAdCob`, **`hobby`** plan — 1 function region max, current prod `dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi` at `80e9d96`, `functionDefaultRegions: ["iad1"]`)  
**Verified Preview Deployment**: `dpl_9N2fTZAKvwJMsa6qx2YxRsSjtgMr` — `https://yuvakshar-fgkidbyzl-prasoonkushwaha9754-3168s-projects.vercel.app` (`8519783`, **READY**, backed by `yuvakshar-staging`)

---

## 1. Current Gate Status (2026-12-25)

| Gate | Status | Verified Detail |
| :--- | :--- | :--- |
| **GitHub Actions CI (`Yuvakshar CI`)** | **✅ PASS** | Push run `51746487616` & PR run `51746493897` on `8519783` = `SUCCESS` |
| **Branch Protection (`main` & `development`)** | **✅ ENABLED** | `strict: true`, `allow_force_pushes: false`, `allow_deletions: false`, `required_pull_request_reviews` (`dismiss_stale_reviews: true`, `required_approving_review_count: 0`), required checks: `Typecheck, Lint, Security, Migrations & Build` + `Vercel`. **Note**: `enforce_admins: false` (owner break-glass retained; toggle `true` if strict admin lock is desired). |
| **Isolated Staging Supabase (`cfddnlpvhxvjdkpquzzm`)** | **✅ READY (`$0`/mo)** | Zero prod user data copied; migrations `048 → 049 → 050 → 051` applied cleanly; anon RLS, signup escalation block, and all 5 storage buckets (`403 AccessDenied` on anon `image/png`) verified live; Security Advisor = `0` errors (`1 INFO`, `2 WARN`). |
| **Vercel Preview Build (`dpl_9N2fTZAKvwJMsa6qx2YxRsSjtgMr`)** | **✅ READY** | Scoped isolated `yuvakshar-staging` public env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) to `preview` & `development` only (production untouched, zero prod service-role creds). Live routes, security headers, sitemaps, draft isolation, and 6 viewports (`320px–1440px`, zero overflow/page errors) verified. |
| **Baseline PR #2 → `development`** | **✅ MERGED** | Merged cleanly via `--merge` to `327c57df813b2b9a64a516d5a31e505a48eba60f`; handover posted for Copilot (`052+`). |
| **Staging Google OAuth Provider** | **⏳ OWNER CONFIG** | `email: true`, **`google: false`** on `yuvakshar-staging` — live Google OAuth & authenticated TipTap/upload UI testing on staging require owner OAuth client credentials. |
| **Manual Production Backup (`pg_dump` + Storage)** | **⏳ PENDING APPROVAL / OWNER RUN** | Free tier (`0` branches) has NO self-service backups or PITR, and the remote Linux VM lacks `pg_dump` and prod DB credentials. Metadata verified read-only: **`18 MB` DB**, **`~54 MB` Storage (`71` objects)**, `profiles: 9`, `articles: 105`, `categories: 10`, `site_settings: 8`, `notifications: 0`, `magazine_issues: 1`. |
| **Production Migrations `048 → 049 → 050 → 051`** | **⏳ PENDING APPROVAL** | Verified in both local Docker Postgres 17 + PostgREST (`14/14`) and live `yuvakshar-staging`; **not executed on production**. |
| **Apex Domain TLS (`https://yuvakshar.tech`)** | **❌ BLOCKED (DNS Approval)** | `curl (60)` — conflicting non-Vercel `AAAA 2400:6180:0:d0::e08:a001` at Orderbox DNS (`misconfigured: true`). |
| **Vercel Region (`iad1` → `hnd1` / `sin1`)** | **⏳ PENDING APPROVAL** | Hobby plan allows **1 region**. Currently `iad1` (US East) vs Supabase `ap-northeast-1` (Tokyo). |

---

## 2. Phase A — Completed Preview QA Notes & Minor Follow-Ups

Live checks executed on `dpl_9N2fTZAKvwJMsa6qx2YxRsSjtgMr` (`8519783`) + `yuvakshar-staging`:
- `/` (`200`, `x-vercel-cache: HIT`/`PRERENDER`, `x-nextjs-prerender: 1`, `X-Powered-By` absent, HSTS, COOP `same-origin-allow-popups`, `X-Permitted-Cross-Domain-Policies: none`, `CSP-Report-Only`, Hindi published articles rendered, zero draft leakage).
- `/category/itihas` (`200`, single `<h1>`, `इतिहास`, `rel="canonical"`, `BreadcrumbList` JSON-LD, zero draft leakage).
- `/articles/staging-hindi-digital-journalism` (`200`, `NewsArticle` JSON-LD).
- `/articles/staging-secret-draft-do-not-expose` (`लेख उपलब्ध नहीं है | युवाक्षर`, `noindex`, `NEXT_HTTP_ERROR_FALLBACK`, **`0`** occurrences of secret draft marker `SECRET_STAGING_DRAFT_MARKER_991`).
  - *Minor SEO follow-up*: returns HTTP `200` soft-404 due to streaming/loading boundary before `notFound()` runs; schedule fix in a small `antigravity/*` PR later.
- `/magazine` (`200`, published issue rendered, draft hidden), `/search?q=स्टेजिंग` (`200`, Hindi match rendered).
- `/sitemap.xml` & `/news-sitemap.xml` (`200`, published-only, draft article & draft magazine absent), `/robots.txt` (`200`).
- `/admin` & `/workspace` unauthenticated → `307` redirect to `/login?redirect_to=...`.
- Playwright responsive sweep at `320`, `360`, `390`, `430`, `768`, `1440px` across 6 routes → **zero horizontal overflow, zero page errors**.
- Staging Storage RLS (`image/png` anon upload): `yuvakshar-media`, `articles`, `avatars`, `chaupal-media`, `chaupal_media` all rejected with **`statusCode: 403` (`AccessDenied`, RLS violation)**.
- *Owner-gated staging checks still pending*: configure Google OAuth (`google: false` on `cfddnlpvhxvjdkpquzzm`) and test interactive authenticated TipTap editor/upload flows with a synthetic non-production account.

---

## 3. Phase B — Production Backup, Restore Drill & Migrations (`048 → 049 → 050 → 051`)

*(Requires explicit owner approval — NEVER automate via CI.)*

### 3.1 Pre-Migration Backup (Run on Owner Machine — Free Tier Has No Built-In Backups)

Production inventory (read-only verified, zero PII accessed):
- Database size: **`18 MB`** (`profiles: 9`, `articles: 105`, `categories: 10`, `site_settings: 8`, `notifications: 0` — confirms migration `048` abort guard passes safely, `magazine_issues: 1`)
- Storage (`71` objects, **`~54 MB`** total across 5 buckets): `articles` (`43` objects / `33 MB`), `yuvakshar-media` (`19` / `14 MB`), `avatars` (`8` / `7,236 kB`), `chaupal-media` (`1` / `36 kB`), `chaupal_media` (`0`)

```bash
# 1. Full schema + data backup (store OUTSIDE Git — NEVER commit!)
pg_dump "$POSTGRES_URL_NON_POOLING" \
  --format=custom --no-owner --no-privileges \
  --schema=public --schema=auth --schema=storage \
  -f "yuvakshar_pre_048_$(date +%Y%m%d_%H%M).dump"

# 2. Checksum verification
sha256sum yuvakshar_pre_048_*.dump > yuvakshar_pre_048.sha256
pg_restore --list yuvakshar_pre_048_*.dump | head -n 40

# 3. Export Storage objects (SQL pg_dump does NOT include binary blobs!)
# Use Supabase Dashboard / Storage API script with owner's SUPABASE_SERVICE_ROLE_KEY
# to mirror buckets: articles, yuvakshar-media, avatars, chaupal-media, chaupal_media
```

### 3.2 Isolated Backup Restore Verification (Before Touching Production)

```bash
docker run -d --name yuvakshar-restore-test \
  -e POSTGRES_PASSWORD=local_restore_only -p 55432:5432 postgres:17-alpine
# Wait until ready, then restore & compare row counts against production:
pg_restore --no-owner --no-privileges --dbname="postgresql://postgres:local_restore_only@127.0.0.1:55432/postgres" \
  yuvakshar_pre_048_*.dump
psql "postgresql://postgres:local_restore_only@127.0.0.1:55432/postgres" \
  -c "SELECT 'profiles', count(*) FROM public.profiles UNION ALL SELECT 'articles', count(*) FROM public.articles UNION ALL SELECT 'categories', count(*) FROM public.categories UNION ALL SELECT 'site_settings', count(*) FROM public.site_settings UNION ALL SELECT 'notifications', count(*) FROM public.notifications UNION ALL SELECT 'magazine_issues', count(*) FROM public.magazine_issues;"
# Clean up after verification:
docker rm -f yuvakshar-restore-test
```

### 3.3 Ordered Production Migration Execution & Rollback Map

Execute in **exact order** during a low-traffic window (IST late night); each file is wrapped in `BEGIN; ... COMMIT;`:

| Order | Forward Migration | Matching Reverse Rollback |
| :---: | :--- | :--- |
| 1 | `supabase/migrations/20261222000001_048_security_hardening_rls_and_functions.sql` | `supabase/rollbacks/20261222000001_048_rollback.sql` |
| 2 | `supabase/migrations/20261222000002_049_schema_reconciliation_and_rpcs.sql` | `supabase/rollbacks/20261222000002_049_rollback.sql` |
| 3 | `supabase/migrations/20261222000003_050_performance_indexes_and_rls_cleanup.sql` | `supabase/rollbacks/20261222000003_050_rollback.sql` |
| 4 | `supabase/migrations/20261224000001_051_rls_initplan_and_perf_hardening.sql` | `supabase/rollbacks/20261224000001_051_rollback.sql` |

Rollback order if needed: **`051 → 050 → 049 → 048`** (or full restore from verified `pg_dump`). Never blindly re-enable insecure `{public}` write policies on `yuvakshar-media` or unrestricted `profiles.role` updates.

### 3.4 Post-Migration Checks
- Row counts match pre-migration snapshot exactly.
- Supabase Security Advisor & Performance Advisor clear `auth_rls_initplan`, storage write, and profile escalation findings.
- Founder login & `/admin` work; anon cannot read private `site_settings`, Draft articles, or upload to storage buckets.
- Separate auth-config approval: enable **Leaked Password Protection** and enroll `Founder`/`Admin` in **TOTP MFA (`aal2`)**.

---

## 4. Phase C — Verified DNS/TLS Fix & Vercel Region Evaluation

*(Requires separate explicit owner approval.)*

### 4.1 Orderbox DNS Verification (Read-Only Verified via Vercel `get_domain_config`)

- **Nameservers**: `cont603385.{mars,venus,earth,mercury}.orderbox-dns.com` (`serviceType: external`)
- **`yuvakshar.tech` (apex — `misconfigured: true`)**:
  - Current `A`: `76.76.21.21` (valid rank 2; Vercel rank 1 recommended: `216.198.79.1`, `64.29.17.1`).
  - **Conflict to REMOVE**: **`AAAA` `2400:6180:0:d0::e08:a001`**.
  - After deleting the `AAAA` record (and optionally updating `A` to `216.198.79.1`/`64.29.17.1`), confirm `curl -I https://yuvakshar.tech/` passes TLS and redirects `308` → `https://www.yuvakshar.tech/` before any HSTS preload submission.
- **`www.yuvakshar.tech` (`misconfigured: false`, clean)**:
  - Current `CNAME`: `cname.vercel-dns.com.` (valid rank 2, `conflicts: []`; Vercel rank 1 recommended: `a5f91b6e05aec721.vercel-dns-017.com.`).

### 4.2 Vercel Function Region Evaluation (`hobby` Plan = **1 Region Max**)

Current: **`iad1` (US East)** — confirmed on Preview `x-vercel-id: iad1::...`, cross-Pacific to Supabase **`ap-northeast-1` (Tokyo)**.

| Option | Location | Trade-Off (DB in `ap-northeast-1` Tokyo, Audience in India) | Recommendation |
| :--- | :--- | :--- | :--- |
| **`hnd1`** | Tokyo, Japan | Co-located with Supabase (~1–5 ms DB RTT). Eliminates multi-query SSR/ISR cache-miss waterfall penalty. India users hit CDN edge first, origin RTT ~90–120 ms only on cache miss. | **#1 Recommended** |
| **`sin1`** | Singapore | Balanced midpoint (~35–60 ms to India, ~65–80 ms to Tokyo). Good compromise for dynamic uncached endpoints. | #2 Fallback |
| **`bom1`** | Mumbai, India | Lowest user→function RTT for India (~10–30 ms), **but** ~120–140 ms per sequential DB round-trip to Tokyo (`N` queries multiply latency). | Only for single-query/cached apps |
| `iad1` | Washington DC (current) | Worst of both worlds (~160–240 ms to Tokyo AND ~200+ ms to India). | Replace |

*Wait to apply region change until owner approves; re-measure 3-run median TTFB against [`PERFORMANCE_BASELINE.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/PERFORMANCE_BASELINE.md) afterwards.*

---

## 5. Phase D — Promote `development` → `main` & Activate Continuous Delivery

1. Complete Phase B (manual backup + restore test + migrations `048→051`) and Phase C (Orderbox `AAAA` removal + optional `hnd1` region switch).
2. Open PR `development` → `main` once both required checks (`Typecheck, Lint, Security, Migrations & Build` + `Vercel`) pass on up-to-date branch (`strict: true`).
3. Merge via serialized PR merge; Vercel deploys `main` automatically.
4. Confirm live commit SHA matches merged `main` SHA; run smoke tests on `https://www.yuvakshar.tech/` (and `https://yuvakshar.tech/` after DNS fix).
5. **Instant Rollback Reference**: **`dpl_DwC1mzwYrTaHD7e5BdiCWWMWVvWi`** (commit **`80e9d961ed397574acc5e323bca7c0ad8bc10e37`**).
6. After `development` → `main` succeeds, both agents (`antigravity/*` and `copilot/*` with `052+` migrations) may continuously ship verified, non-destructive improvements per [`CONTINUOUS_DELIVERY_POLICY.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/CONTINUOUS_DELIVERY_POLICY.md).
