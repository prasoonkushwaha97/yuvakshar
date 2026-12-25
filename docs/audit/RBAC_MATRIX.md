# YUVAKSHAR — Canonical RBAC Matrix

## Canonical Role Hierarchy

Backed by `public.profiles.role` (`CHECK (role IN ('Founder', 'Admin', 'Editor', 'Member', 'Subscriber'))`) and `public.profiles.status = 'active'`.

| Rank | Canonical Role | Normalized Slug | Live Prod Count (2026-12-22) |
| --- | --- | --- | --- |
| 0 | `Founder` | `founder` | 1 |
| 1 | `Admin` | `admin` | 0 |
| 2 | `Editor` | `editor` | 1 |
| 3 | `Member` | `member` | 4 |
| 4 | `Subscriber` | `subscriber` | 3 |

> Hardcoded email bypasses (`FOUNDER_EMAIL`, `antigravity.validation@gmail.com`) and legacy role strings (`Super Admin`, `Superadmin`, `Editor-in-Chief`, `Managing Editor`, `Section Editor`, `co_founder`, `super_admin`, `editor_in_chief`) were removed from application code (`src/lib/rbacService.ts`, `src/store/CmsContext.tsx`, `src/lib/actions/*`). Corresponding live RLS policies are updated in prepared migration `20261222000001_048_security_hardening_rls_and_functions.sql` (**awaiting owner approval**).

## Permission Matrix

| Capability / Action | Anon | Subscriber | Member | Editor | Admin | Founder | Server Enforcement |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| Read published articles, categories, public profiles, published magazines | Yes | Yes | Yes | Yes | Yes | Yes | Public RLS + `unstable_cache` |
| Read unpublished/draft/archived articles | No | Own only | Own only | Yes | Yes | Yes | `articleActions.ts` + RLS |
| Create/edit own draft submission (`Draft`/`RevisionRequested`) | No | Active only | Active only | Yes | Yes | Yes | `userSubmissionActions.ts` |
| Submit article for editorial review | No | Active only | Active only | Yes | Yes | Yes | `userSubmissionActions.ts` |
| Review articles / request revision / manage editorial picks | No | No | No | Yes | Yes | Yes | `articleActions.ts`, `editorialActions.ts`, `articleWorkflowActions.ts` |
| Publish / archive articles | No | No | No | No* | Yes | Yes | `articleActions.ts` (`admin`/`founder`) |
| Manage categories / homepage CMS / announcements / magazine issues | No | No | No | Yes (CMS/mag) | Yes | Yes | Server actions + migration `048` |
| Access `/admin` panel | No | No | No | Yes | Yes | Yes | `src/app/admin/layout.tsx` + server actions |
| Read / update contact messages | No | No | No | No | Yes | Yes | `contactActions.ts` + migration `048` |
| Read broadcast notifications & mark read | No | No | No | Yes | Yes | Yes | `notificationActions.ts` + migration `048` |
| Delete notifications / clear read notifications | No | No | No | No | Yes | Yes | `notificationActions.ts` + migration `048` |
| Access `/api/diagnostics` in production | No (404) | No (404) | No (404) | No (404) | Yes | Yes | `src/app/api/diagnostics/route.ts` |
| Read user emails / global audit logs / role governance | No | No | No | No | Yes | Yes | `userManagementActions.ts`, `auditActions.ts`, `roleGovernanceActions.ts` |
| Change lower-ranked user roles (`canManageRole`) | No | No | No | No | Editor/Member/Subscriber only | All lower ranks | `userManagementActions.ts`, `roleActions.ts`, trigger in `048` |
| Modify self role, status, verified badge, or view counters | No | No | No | No | No (self-mod blocked) | No (self-mod & last-founder guard) | `settingsActions.ts`, `repositoryService.ts`, trigger in `048` |
| Assign or remove `Founder` role / Delete users | No | No | No | No | No | Yes (last-founder guard) | `userManagementActions.ts`, `admin/users/page.tsx`, trigger in `048` |
| Insert system notifications / governance audit logs | No | No | No | No | Server-only | Server-only | `import "server-only"` + `TO service_role` in `048` |

\* Note: `articleActions.ts` restricts direct publish/archive transitions to `admin`/`founder`. Verify with the editorial team whether `Editor` should retain direct publish rights or require `Admin`/`Founder` sign-off before releasing.

## Verification Evidence

- Unit tests: `tests/security.test.mjs` — **12/12 passing** (explicitly verifies `'Admin'` cannot manage `'Founder'`, `'admin'` cannot manage `'founder'`, `'Admin'` cannot manage `'Admin'`, unknown/`'Super Admin'` roles fail closed, and `'Founder'`/`'Admin'` manage strictly lower ranks).
- Split-brain cleanup: `roleActions.ts` and `roleGovernanceActions.ts` now read/count from canonical `profiles.role` rather than stale `user_roles` (which held only 1 row).
- Live DB guard **still required**: Apply migration `048` to stop authenticated direct PostgREST `PATCH` against `profiles.role` and eliminate legacy role-string policies.
