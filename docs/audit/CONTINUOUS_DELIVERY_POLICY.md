# YUVAKSHAR — Continuous Production Delivery & Multi-Agent Policy

**Updated**: 2026-12-25 (UTC)  
**Repository**: `https://github.com/prasoonkushwaha97/yuvakshar`  
**Shared Integration Branch**: `development` at **`327c57df813b2b9a64a516d5a31e505a48eba60f`** (PR #2 merged; `main` untouched at `80e9d961ed397574acc5e323bca7c0ad8bc10e37`)  
**Production URL**: `https://www.yuvakshar.tech` *(apex `https://yuvakshar.tech` currently fails TLS due to conflicting Orderbox `AAAA` DNS record — see [`APEX_SSL_REMEDIATION.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/APEX_SSL_REMEDIATION.md))*

> [!IMPORTANT]
> **Continuous Production Delivery Gate**: **Safeguards & Staging Preview are ACTIVE; `main` promotion awaits Phase B/C owner approvals.** Do not merge `development` → `main` until manual production backup, migrations `048→051`, and apex DNS `AAAA` removal are approved and executed. Never bypass failed checks, branch protections, or migration collision guards.

---

## 1. Agent Ownership & Identification

| Agent | Branch Pattern | Commit Prefix | Required Commit Trailer | Owned Scope |
| :--- | :--- | :--- | :--- | :--- |
| **Antigravity** (Remote Linux) | `antigravity/*` | `[ANTIGRAVITY]` | `Agent: Antigravity` | Security, performance, database optimization, caching, CI/CD, infrastructure |
| **GitHub Copilot** (Local Windows) | `copilot/*` | `[COPILOT]` | `Agent: GitHub Copilot` | Feature development, Magazine Composer (renumbered **`052+`**), Chaupal, Admin Dashboard, UI/UX |

---

## 2. Deployment Authorization Matrix

| Action Category | Authorization |
| :--- | :--- |
| Routine, verified, non-destructive code improvements via PR + CI + Preview + serialized merge | **Authorized on `development` now; on `main` once initial rollout completes** |
| Production database migrations (`048→049→050→051`, `052+`) | **Explicit owner approval required** (manual `pg_dump` + Storage mirror + restore drill first) |
| Destructive operations (data/table/branch deletion, history rewrite, tracked binary removal) | **Explicit owner approval required** |
| DNS changes (incl. Orderbox apex `AAAA` removal) | **Explicit owner approval required** |
| Credential or authentication configuration changes (incl. staging Google OAuth, MFA, env secrets) | **Explicit owner approval required** |
| Paid services / plan upgrades | **Explicit owner approval required** |
| High-risk infrastructure changes (e.g., Vercel Function Region switch `iad1` → `hnd1`/`sin1`) | **Explicit owner approval required** |

---

## 3. Serialized 15-Step Continuous Delivery Workflow

1. Sync with latest `origin/development` (and `origin/main` once promoted).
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
7. Push task branch (never force push, never push directly to `main` or `development`).
8. Open or update Pull Request against `development` (or `main` after CD activation).
9. Wait for GitHub Actions CI (`Typecheck, Lint, Security, Migrations & Build`) **and** Vercel Preview Deployment checks; inspect Preview URL.
10. Serialize merges: only **one** PR merges at a time. Rebase/update against target branch before merging if another PR landed first (`strict: true`).
11. After initial rollout, let Vercel Git integration deploy updated `main` automatically.
12. Verify live site (`https://www.yuvakshar.tech`, plus `https://yuvakshar.tech` once apex SSL is fixed).
13. Confirm deployed Vercel commit SHA matches the merged `main` commit SHA.
14. Run post-deployment smoke tests (homepage `200`, `/category/itihas` SSR `<h1>` + canonical, `/articles/*`, `/search`, `/login`, security headers, `/admin` & `/workspace` `307` unauth redirect).
15. On any regression: halt further merges/deploys immediately and follow [`ROLLBACK_PLAN.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/ROLLBACK_PLAN.md) (Vercel instant rollback to previous Ready deployment).

---

## 4. Safeguards Status (Verified 2026-12-25)

| Safeguard | Current Status | Detail / Remaining Action |
| :--- | :--- | :--- |
| Project-scoped GitHub push access (Antigravity VM) | **✅ ACTIVE** | Project `Yuvakshar` attached to `prasoonkushwaha97/yuvakshar`. |
| GitHub Actions CI (`Yuvakshar CI`) | **✅ ACTIVE** | Runs on `main`, `development`, `antigravity/**`, `copilot/**`, `fix/**`; PR #2 passed (`51746487616`, `51746493897`). |
| Branch protection on `main` & `development` | **✅ ENABLED** | `strict: true`, PRs required (`dismiss_stale_reviews: true`, `required_approving_review_count: 0`), `allow_force_pushes: false`, `allow_deletions: false`, required checks: **`Typecheck, Lint, Security, Migrations & Build`** + **`Vercel`**. Note: `enforce_admins: false` (owner break-glass). |
| Isolated staging Supabase & Vercel Preview | **✅ ACTIVE (`$0`/mo)** | `yuvakshar-staging` (`cfddnlpvhxvjdkpquzzm`, synthetic fixtures only) wired to Vercel `preview` & `development` (zero prod service-role creds). Preview `dpl_9N2fTZAKvwJMsa6qx2YxRsSjtgMr` = **READY** & QA-verified. |
| Baseline PR #2 → `development` | **✅ MERGED** | Merged via `--merge` at `327c57df813b2b9a64a516d5a31e505a48eba60f`; handover posted for Copilot. |
| Apex domain TLS (`https://yuvakshar.tech`) | **❌ BROKEN (`curl (60)`)** | Owner must remove conflicting `AAAA 2400:6180:0:d0::e08:a001` at Orderbox DNS ([`APEX_SSL_REMEDIATION.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/APEX_SSL_REMEDIATION.md)). |
| Production DB backup + migrations `048–051` | **⏳ Pending Approval** | Manual `pg_dump` + Storage mirror + Docker restore drill, then `048 → 049 → 050 → 051`. |
| Older Copilot Windows checkout | **Must NOT deploy directly** | Sync from `origin/development` (`327c57d`), fix composer errors/security defects, and renumber migrations to **`052+`**. |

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
