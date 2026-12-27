# Yuvakshar Transformation 2.0 — Master Requirements & Executive Summary

## Scope
Deliver **Yuvakshar Newsroom Studio 2.0** on top of the existing production platform (`https://www.yuvakshar.tech`, GitHub `prasoonkushwaha97/yuvakshar`, Supabase `fbvffiotmlxypxmtlrsz`, staging `cfddnlpvhxvjdkpquzzm`).

## Non-Negotiable Constraints
- Preserve existing public website visual identity when advertising is disabled.
- Preserve all legitimate production records and existing features (articles, magazines, Chaupal, profiles, bookmarks, notifications, RBAC, audit logs, search, SEO).
- Zero fake statistics, zero dummy UI, zero placeholder ads, zero hardcoded KPI values.
- All first-party advertising **defaults OFF** in production (`globalEnabled: false`, slots `AD01–AD08` OFF, zero ads in Magazine reader/PDF, Chaupal, auth, admin/CMS, error pages).
- Author attribution repair: assign all genuinely authorless historical articles (`author_id IS NULL`) to official **`युवाक्षर` (`@yuvakshar`, `7a94ff5a-998a-4edf-a1b0-3cf84c0144ff`)**.
- Additive, reversible migrations only; no destructive production DDL.
- Zero secrets, tokens, passwords, or private user emails committed to documentation.
