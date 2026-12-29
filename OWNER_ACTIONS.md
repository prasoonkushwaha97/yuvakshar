# Owner Actions Register — Yuvakshar

**Date:** 2026-12-29

Items below require explicit owner approval, editorial judgment, or interactive credentials before execution.

| Priority | Item | Action Required | Reference |
|---|---|---|---|
| **P1** | Writing Studio Metadata Persistence | Review & explicitly approve final reviewed SQL proposal (reuses `auth_has_any_role()`, `REVOKE ALL FROM anon`, `GRANT` to `authenticated`, `DELETE` policy, rollback SQL) | `docs/proposals/069_writing_studio_metadata_proposal.sql` |
| **P1** | Authenticated Browser Verification | Perform interactive sign-in checks for `/workspace/articles/new` and `/admin/cms/ads` (all 4 multi-slot tabs) | `FUNCTIONAL_TEST_MATRIX.md` |
| **P2** | Orphaned Author Attribution | Assign verified author or institutional `@yuvakshar` to article `b9762b41` ("कृत्रिम बुद्धिमत्ता: अवसर, चुनौती और मानव की नई भूमिका") | `EDITORIAL_CORRECTION_REGISTER.md` |
| **P2** | Duplicate Publication Titles | Inspect PDF contents of the 2 published `December 2026` issues (`f50fb324`, `35502529`) and approve distinct titles / issue numbers | `EDITORIAL_QUALITY_AUDIT.md` |
| **P2** | Article-by-Article Fact-Checking & Sourcing | Human editorial review of all 105 published articles (99 pct-word without URL, 103 generic ending, 0 inline URLs) | `EDITORIAL_CORRECTION_REGISTER.md` |
| **P3** | Legacy RLS Policy Cleanup | Optionally drop/align legacy `"Articles are viewable by everyone if published"` policy referencing old role names | `SECURITY_REVIEW_SUMMARY.md` |
| **P3** | CSP Enforcement | After reviewing browser report-only logs, approve moving CSP from `Report-Only` to enforcing mode | `SECURITY_REVIEW_SUMMARY.md` |
| **P3** | Optional Editorial Rubric | Decide whether to adopt the proposed 100-point human editorial review rubric | `EDITORIAL_QUALITY_AUDIT.md` |
| **P3** | Backups & PITR | Confirm current Supabase/Vercel plan backup retention and whether automated exports are desired | `BACKUP_AND_RECOVERY_PLAN.md` |
