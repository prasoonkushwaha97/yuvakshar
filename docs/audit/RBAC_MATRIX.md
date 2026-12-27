# YUVAKSHAR — Unified Canonical RBAC Matrix (4-Role Policy)

## Canonical Role Hierarchy

Backed by `public.profiles.role` and `public.profiles.status = 'active'`.
Legacy `Subscriber` rows are safely backed up in `public.legacy_subscriber_role_backup` and mapped to `Member` by migration `20261226000001_056_rbac_unification_and_magazine_delegation.sql`.

| Rank | Canonical Role | Hindi Label | Normalized Slug |
| --- | --- | --- | --- |
| 0 | `Founder` | `संस्थापक` | `founder` |
| 1 | `Admin` | `प्रशासक` | `admin` |
| 2 | `Editor` | `संपादक` | `editor` |
| 3 | `Member` | `सदस्य` | `member` |

> Guest (`signed-out`) is a state, not a platform role. `Editor-in-Chief`, `Managing Editor`, `Author`, `Subscriber`, and `Magazine Publisher` are **not** platform roles. Unknown or inactive profiles fail closed.

## Approved Permission Matrix

| Capability / Action | Guest | Member (`सदस्य`) | Editor (`संपादक`) | Admin (`प्रशासक`) | Founder (`संस्थापक`) | Enforcement |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| Read published articles, news, categories, public profiles, published magazines | Yes | Yes | Yes | Yes | Yes | Public RLS |
| Save private draft, submit story, revise returned submission, resubmit | No | Active only (own) | Active only | Active only | Active only | `userSubmissionActions.ts`, `articleActions.ts` |
| Review submitted articles / return with reason (`RevisionRequested`) | No | No | Yes | Yes | Yes | `articleWorkflowActions.ts`, `articleActions.ts` |
| Publish reviewed submissions & own drafts/stories directly | No | No | **Yes** | **Yes** | **Yes** | `articleActions.ts`, `articleWorkflowActions.ts` |
| Publish another member's unsubmitted private `Draft` | No | No | **No** | **No** | **No** | `articleActions.ts`, `articleWorkflowActions.ts` |
| Prepare magazine drafts / private previews (`prepare_magazine`) | No | No | Yes | Yes | Yes | `magazineActions.ts`, `AdminSidebar.tsx` |
| **Publish / schedule / unpublish / replace public PDF of a magazine issue** | No | No | **Only if delegated by Founder (max 1 active)** | **No (DENIED)** | **Yes** | `magazine_publisher_delegation` + `can_publish_magazine(uuid)` + `magazineActions.ts` + `publish-scheduled/route.ts` |
| **Assign / replace / revoke “पत्रिका प्रकाशन अधिकार”** | No | No | No | No | **Founder only** | `set_magazine_publisher_delegation` RPC + `MagazineDelegationPanel.tsx` |
| Permanently delete magazine issues / manage `Admin` appointments / remove accounts | No | No | No | No | **Founder only** | `magazineActions.ts`, `userManagementActions.ts`, triggers |
| Manage `Member` and `Editor` accounts | No | No | No | Yes (lower rank only) | Yes | `userManagementActions.ts`, `canManageRole` |
| Global notifications & magazine analytics | No | No | No | Yes | Yes | `magazineActions.ts` (never derived from delegation) |
| Demote/suspend/delete last active `Founder` | No | No | No | No | **Blocked by DB trigger** | `trg_prevent_last_active_founder` |

## Separate Magazine Publisher Delegation Rules

- Stored in singleton `public.magazine_publisher_delegation (id = 1)`.
- Initialized **empty** (`editor_id = NULL`) — no Editor is auto-designated.
- Enforced atomically via `FOR UPDATE` row lock in `public.set_magazine_publisher_delegation(uuid, text)` and audited in `public.magazine_publisher_delegation_audit`.
- Auto-revoked immediately via `trg_revoke_magazine_delegation_on_profile_change` if the delegated user loses `Editor` role, becomes inactive/suspended, or is deleted. Reactivation or later re-promotion does **not** resurrect an old grant.
- Scheduled auto-release (`src/app/api/magazine/publish-scheduled/route.ts`) rechecks initiating publisher authority (`updated_by || created_by`) before release; revoked schedules are held private (`status = 'draft'`) and logged.
- Storage `magazine-published` write/update/delete policies enforce `public.can_publish_magazine((SELECT auth.uid()))`.

## Separate Policy Proposals (Unchanged / Preserved for Separate Owner Review)

- Pending migrations `048–052` and hotfix migration `053` on production (`fbvffiotmlxypxmtlrsz`).
- Production Google OAuth toggle pending password recovery for existing Google-only accounts.
- Apex domain `https://yuvakshar.tech` DNS/TLS cleanup.
- Detailed multi-stage editorial scheduling policy beyond immediate publishing.
