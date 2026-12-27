# Yuvakshar Transformation 2.0 — System Baseline

Baseline verified against `main` @ `8a400ed` and production Supabase `fbvffiotmlxypxmtlrsz`.

## Prior Shipped Milestones (on `main` @ `8a400ed`)
- Newsroom CMS 2.0 (`9bb5261`, PR #26): unified shell, RBAC, Realtime, migrations 059 & 060 (`pg_cron` 1-min scheduled publishing).
- Newsroom CMS 2.1 (`0707bfd`, PR #27): Simplicity-First module UX across 25 `/admin/*` screens.
- Digital Magazine 2.0 (`5da976f`, PR #28): `/magazine` library, 3D flipbook, virtualized scroll, zero PDF download buttons.
- Seamless Flipbook + Staff CMS Link + Account Drawer (`a77e21a`, PR #29).
- Public Profile Cover Photo System (`7b1236d`, PR #30).
- Compact Account Panel + Dynamic Social Sharing + Reserved `@yuvakshar` Username (`8a400ed`, PR #31).

## Production Database Baseline Counts (Post Author-Attribution Repair)
| Table | Baseline Count | Notes |
| --- | ---: | --- |
| `articles` | 106 | `null_author_id: 0` (was 99), `owned_by_yuvakshar: 101`, `owned_by_other_valid_author: 5` |
| `profiles` | 4 | Founder, Editor (`@yuvakshar`), 2 Members |
| `magazine_issues` | 3 | All published |
| `chaupal_posts` | 1 | Active |
| `chaupal_rooms` | 0 | Real table name is `chaupal_rooms` (not `discussion_rooms`) |
| `chaupal_groups` | 0 | Ready |
| `moderation_reports` | 0 | Ready |
| `media_assets` | 13 | Legacy rows lacked `metadata.size_bytes` (fixed UI to show `N/A`/`अज्ञात`, not fake `0 B`) |
| `media_files` | 0 | Zero 0-byte rows |
| `ads` / `advertisements` | 0 / 0 | Clean baseline |
| `contact_messages` | 12 | Admin/Founder only |
| `notifications` | 45 | Recipient-scoped |
| `audit_logs` / `governance_audit_logs` | 0 / 18 | Governance log active |
| `user_login_history` | 0 | Not yet populated |
