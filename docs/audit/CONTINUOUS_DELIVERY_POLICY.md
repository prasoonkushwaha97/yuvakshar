# YUVAKSHAR — Continuous Production Delivery & Multi-Agent Policy

**Effective**: 2026-12-25 (UTC)  
**Repository**: `https://github.com/prasoonkushwaha97/yuvakshar`  
**Authoritative Proposed Baseline**: `antigravity/production-readiness` (derived from `80e9d961ed397574acc5e323bca7c0ad8bc10e37`; existing remote integration branch is named **`development`**, not `develop`)  
**Production URL**: `https://www.yuvakshar.tech` *(apex `https://yuvakshar.tech` currently fails TLS due to conflicting Orderbox `AAAA` DNS record — see [`APEX_SSL_REMEDIATION.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/APEX_SSL_REMEDIATION.md))*

> [!CAUTION]
> **Continuous Production Delivery Gate**: **NOT YET ACTIVE.** Required safeguards (project-scoped GitHub push access, active CI workflow on `main`, verified branch protection/rulesets on `main` & `development`, and apex domain SSL fix) must be established **before** automatic merges/deployments begin. Do not bypass failed checks, branch protections, or unresolved migration conflicts.

---

## 1. Agent Ownership & Identification

| Agent | Branch Pattern | Commit Prefix | Required Commit Trailer | Owned Scope |
| :--- | :--- | :--- | :--- | :--- |
| **Antigravity** (Remote Linux) | `antigravity/*` | `[ANTIGRAVITY]` | `Agent: Antigravity` | Security, performance, database optimization, caching, CI/CD, infrastructure |
| **GitHub Copilot** (Local Windows) | `copilot/*` | `[COPILOT]` | `Agent: GitHub Copilot` | Feature development, Magazine Composer (renumbered `052+`), Chaupal, Admin Dashboard, UI/UX |

---

## 2. Deployment Authorization Matrix

| Action Category | Authorization |
| :--- | :--- |
| Routine, verified, non-destructive code improvements via PR + CI + Preview + serialized merge to `main` | **Authorized** *(once safeguards in Section 4 are active)* |
| Production database migrations (`048→049→050→051`, `052+`) | **Explicit owner approval required** (manual `pg_dump` + Storage backup first) |
| Destructive operations (data/table/branch deletion, history rewrite, tracked binary removal) | **Explicit owner approval required** |
| DNS changes (incl. Orderbox apex `AAAA` removal) | **Explicit owner approval required** |
| Credential or authentication configuration changes (incl. MFA, OAuth, env secrets) | **Explicit owner approval required** |
| Paid services / plan upgrades | **Explicit owner approval required** |
| High-risk infrastructure changes (e.g., Vercel Function Region switch `iad1` → `hnd1`/`sin1`) | **Explicit owner approval required** |

---

## 3. Serialized 15-Step Continuous Delivery Workflow

1. Sync with latest `origin/main` (and `origin/development`).
2. Implement one focused, independently deployable increment on `antigravity/<task>` or `copilot/<task>`.
3. Run locally:
   - `node scripts/check-migration-numbers.mjs`
   - `npx tsc --noEmit`
   - `npx eslint src/ --max-warnings=750`
   - `node --experimental-strip-types --test tests/security.test.mjs`
   - `npm run build`
4. Verify existing flows are unbroken (zero regressions to `Admin`/`Founder`-only publish & archive guards).
5. Scan diff for credentials, `.env` files, keys, and tokens.
6. Commit with `[ANTIGRAVITY]` / `[COPILOT]` prefix and matching `Agent:` trailer.
7. Push task branch (never force push, never push directly to `main`).
8. Open or update Pull Request against `main` (or `development` when staged).
9. Wait for GitHub Actions CI (`Typecheck, Lint, Security, Migrations & Build`) **and** Vercel Preview Deployment checks; inspect Preview URL.
10. Serialize merges: only **one** PR merges to `main` at a time. Rebase/update against latest `main` before merging if another PR landed first.
11. Let Vercel Git integration deploy updated `main` automatically.
12. Verify live site (`https://www.yuvakshar.tech`, plus `https://yuvakshar.tech` once apex SSL is fixed).
13. Confirm deployed Vercel commit SHA matches the merged `main` commit SHA.
14. Run post-deployment smoke tests (homepage `200`, `/category/itihas` SSR `<h1>` + canonical, `/articles/*`, `/search`, `/login`, security headers, `/admin` & `/workspace` `307` unauth redirect).
15. On any regression: halt further merges/deploys immediately and follow [`ROLLBACK_PLAN.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/ROLLBACK_PLAN.md) (Vercel instant rollback to previous Ready deployment).

---

## 4. Safeguards Required Before Enabling Auto-Delivery

Current live verification on `2026-12-25`:

| Safeguard | Current Status | Required Owner / Setup Action |
| :--- | :--- | :--- |
| Project-scoped GitHub push access (Antigravity VM) | **✅ ACTIVE** | Project `Yuvakshar` created and `prasoonkushwaha97/yuvakshar` attached; `antigravity/production-readiness` pushed. |
| GitHub Actions CI workflow (`Yuvakshar CI`) | **✅ PASSING ON PR #2** | Push run `51745697914` & PR run `51745728203` succeeded; becomes active on `main`/`development` once merged. |
| Branch protection on `main` & `development` | **✅ ENABLED** | `strict: true` (serialized up-to-date merges), `allow_force_pushes: false`, `allow_deletions: false`, required checks: **`Typecheck, Lint, Security, Migrations & Build`** + **`Vercel`**, `enforce_admins: false`. |
| Vercel Preview environment variables | **❌ BLOCKED (Missing Preview Env)** | All 16 Vercel env vars are scoped strictly to `production`. Approve either a free staging Supabase project or public anon-only vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`) for `preview` so `Vercel` passes on PR #2. |
| Apex domain TLS (`https://yuvakshar.tech`) | **❌ BROKEN (`curl (60)`)** | Remove conflicting `AAAA 2400:6180:0:d0::e08:a001` at Orderbox DNS ([`APEX_SSL_REMEDIATION.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/APEX_SSL_REMEDIATION.md)). Until fixed, `https://www.yuvakshar.tech` is the valid HTTPS host. |
| Production DB migrations `048–051` | **⏳ Pending Approval** | Manual `pg_dump` + Storage snapshot, then approve executing `048 → 049 → 050 → 051`. Do **not** deploy Copilot's un-renumbered `048–051` magazine migrations. |
| Older Copilot Windows checkout | **Must NOT deploy directly** | Follow [`ANTIGRAVITY_COPILOT_HANDOVER.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/ANTIGRAVITY_COPILOT_HANDOVER.md): fix composer errors, security defects, and renumber migrations to `052+`. |

---

## 5. Mandatory Post-Deployment Report Template

- **Agent name**: `Antigravity` | `GitHub Copilot`
- **Task ID**: `<id>`
- **Completed improvements**: `<summary>`
- **GitHub branch**: `<branch>`
- **Commit SHA**: `<merged sha>`
- **Pull request URL**: `<url>`
- **Vercel deployment URL**: `<url>`
- **Production deployment status**: `READY` / `ROLLED_BACK`
- **Live website verification**: `<status codes, headers, key checks on www.yuvakshar.tech / yuvakshar.tech>`
- **Test results**: `<tsc, eslint, unit tests, migration check, build, smoke tests>`
- **Remaining risks**: `<links/items>`
- **Rollback reference**: `<previous READY Vercel deployment ID & commit SHA>`
