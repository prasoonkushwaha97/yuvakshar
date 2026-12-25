# YUVAKSHAR — Security Hardening Report

**Branch**: `fix/production-readiness`  
**Phase**: Advanced Performance & Security Engineering (Phases 6–7)  
**Scope**: Builds on commits `670a3c9` and `f21a172` without reverting prior fixes. Direct publish and archive permissions remain strictly restricted to **`Admin`** and **`Founder`**.

---

## 1. Critical Dependency Remediation (`next@16.2.6` → `next@16.5.3`)

### Baseline vs. Post-Upgrade `npm audit --omit=dev`
| Severity | Before (`next@16.2.6`) | After (`next@16.5.3`) | Delta |
| :--- | ---: | ---: | ---: |
| Critical | **3** | **2** | **-1** (`next` removed) |
| High | **63** | **60** | **-3** (`postcss`, `sharp`, `nanoid` removed) |
| Moderate | 9 | 9 | 0 |
| Low / Info | 0 | 0 | 0 |
| **Total** | **75** | **71** | **-4** |

- **Removed advisories**: `next`, `postcss`, `sharp`, `nanoid` (zero new advisories introduced).
- **Critical Next.js CVEs resolved**:
  - Middleware / Proxy bypass in App Router using Turbopack
  - Denial of Service in Server Actions
  - Unauthenticated RCE in Image Optimization (AVIF/SVG) and `next/og` `ImageResponse`
  - SSG / ISR cache poisoning and cross-user cache disclosure (`use cache`)
  - SSRF in Server Actions, rewrites, and Image Optimization
  - `postcss` XSS / arbitrary file read and `sharp` libvips/libheif CVEs
- **Remaining 2 Critical advisories traced (`npm ls cross-spawn proxy-addr`)**:
  - `cross-spawn@7.0.6` (Windows-only batch injection) — pulled solely by `eslint@9.39.4` (dev) and `shadcn@4.8.2` → `@dotenvx/dotenvx` / `@modelcontextprotocol/sdk` / `execa` (CLI package misplaced in `dependencies`, not imported at Next.js runtime).
  - `proxy-addr@2.0.7` — pulled solely by `shadcn@4.8.2` → `@modelcontextprotocol/sdk@1.29.0` → `express@5.2.1` (CLI package misplaced in `dependencies`).
  - Moving CLI/tooling packages (`shadcn`, `puppeteer`, `pg-query-emscripten`, `pgsql-parser`) to `devDependencies` (tracked in [`CLEANUP_PROPOSAL.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/CLEANUP_PROPOSAL.md)) removes both from production dependency installs pending owner approval.

---

## 2. HTTP Security Headers & Fingerprinting Reduction (`next.config.ts`)

| Control | Configuration | Purpose |
| :--- | :--- | :--- |
| `poweredByHeader: false` | Disabled | Removes `X-Powered-By: Next.js` server fingerprint |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Enforces HTTPS for 2 years *(verify apex SSL fixed before HSTS preload submission!)* |
| `Cross-Origin-Opener-Policy` | `same-origin-allow-popups` | Isolates browsing context while preserving Google OAuth popup flow |
| `X-Permitted-Cross-Domain-Policies` | `none` | Blocks legacy Flash/PDF cross-domain policy abuse |
| `X-Content-Type-Options` | `nosniff` | Prevents MIME sniffing |
| `X-Frame-Options` | `SAMEORIGIN` | Prevents clickjacking |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Reduces cross-origin referrer leakage |
| `Permissions-Policy` | `camera=(), microphone=(self), geolocation=()` | Restricts sensitive browser APIs |
| `Content-Security-Policy-Report-Only` | Strict allowlist (`youtube`, `vimeo`, `*.supabase.co`, `va.vercel-scripts.com`) | Safe observation mode before promoting to enforcing `Content-Security-Policy` |

> [!WARNING]
> **Apex Domain SSL Caveat**: Before enabling HSTS preload list submission, resolve the conflicting non-Vercel `AAAA` record on `yuvakshar.tech` documented in [`APEX_SSL_REMEDIATION.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/APEX_SSL_REMEDIATION.md). Otherwise `includeSubDomains` / preload affects apex HTTPS trust.

---

## 3. Application Rate Limiting (Public Contact Submission)

- Added zero-dependency [`src/lib/security/rateLimitCore.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/security/rateLimitCore.ts) (`BoundedRateLimiter` with `maxKeys = 5000` oldest-key eviction to prevent unbounded memory growth, plus `extractClientIp` preferring `x-real-ip` and bounding header length to 64 chars) and [`src/lib/security/rateLimit.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/security/rateLimit.ts) (`import "server-only"`).
- Wired into `createContactMessage` in [`src/lib/actions/contactActions.ts`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/lib/actions/contactActions.ts): **5 submissions per 10 minutes** per `contact:<ip>:<email>`.
- **Serverless Caveat**: In-memory rate limits enforce per warm serverless instance, not globally across regions/instances. Pair with **Vercel WAF / Firewall rate-limit rules** or Upstash Redis for strict global enforcement (free/paid tradeoffs noted in [`REMAINING_RISKS.md`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/docs/audit/REMAINING_RISKS.md)).

---

## 4. Privacy-Safe Error Boundaries

Updated all 3 Next.js error boundaries to avoid dumping raw error objects, internal stack traces, or query context into production browser consoles:
- [`src/app/error.tsx`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/app/error.tsx)
- [`src/app/global-error.tsx`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/app/global-error.tsx)
- [`src/app/(public)/error.tsx`](file:///home/antigravity/prasoonkushwaha97/yuvakshar/src/app/%28public%29/error.tsx)

In production (`NODE_ENV === "production"`), only the opaque `error.digest` identifier is logged.

---

## 5. Authentication, CSRF, RBAC & Authorization Review

- **Server-side RBAC**: Direct article `Published`, `Scheduled`, and `Archived` transitions remain restricted strictly to `Founder` and `Admin` (`workflowActions.ts` + `articleWorkflowActions.ts` + Migration `048`).
- **Profile Mass Assignment Protection**: Migration `048` trigger blocks non-staff self-modification of `role`, `status`, `verified`, `verification_type`, and `badges`.
- **CSRF**: Next.js Server Actions enforce `Origin`/`Host` matching automatically; upgrading to `next@16.5.3` patches known Middleware/Server Action bypasses. OAuth redirects are strictly validated via `safeRelativeRedirect()` and `safeForwardedOrigin()`.
- **No Hardcoded Bypasses**: Prior passes removed hardcoded email/bypass paths; RBAC helpers enforce canonical hierarchy (`Founder > Admin > Editor > Member > Subscriber`).
- **MFA Recommendation (Privileged Accounts)**: Enable **Supabase Auth TOTP MFA** (`aal2`) for all `Founder` and `Admin` accounts post-launch, enforcing `aal2` in `/admin` layout and sensitive Server Actions after enrolling the Founder's authenticator (no account lockout risk if rolled out opt-in first with recovery codes).

---

## 6. Deferred Follow-Up Security Items

- **`@tiptap/*` (`3.27.3` → `3.30.5+`) and `prosemirror-view` (`< 1.42.3`)**: High-severity ReDoS / paste-handling XSS / `__proto__` advisories. Intentionally **not** force-upgraded blindly in this batch because full rich-text editor regression testing requires an authenticated staging editor session.
- **Promote CSP from `Report-Only` to enforcing** after verifying zero console violations against real Supabase, Google OAuth, Vercel Analytics, and YouTube embeds in staging.
- **Production Database RLS**: Production `fbvffiotmlxypxmtlrsz` remains unpatched until Migrations `048 → 049 → 050 → 051` are executed with owner approval.
