# Functional Test Matrix — Yuvakshar

**Date:** 2026-12-29  
**Baseline:** `origin/main` (`3e75462`, PR #80) + `antigravity/prod-hardening-v2`

## 1. Public Route Integrity (Live HTTP Checks on `https://www.yuvakshar.tech`)
| Route | Status | Classification |
|---|---:|---|
| `/` | `200` | Verified reachable |
| `/publications` | `200` | Verified reachable |
| `/community` | `200` | Verified reachable |
| `/current-affairs` | `200` | Verified reachable |
| `/search` | `200` | Verified reachable |
| `/about` | `200` | Verified reachable |
| `/partners` | `200` | Verified reachable |
| `/contact` | `200` | Verified reachable |
| `/editorial-policy` | `200` | Verified reachable |
| `/advertising-policy` | `200` | Verified reachable |
| `/privacy-policy` | `200` | Verified reachable |
| `/robots.txt` | `200` | Verified reachable |
| `/sitemap.xml` | `200` | Verified reachable |
| `/workspace/articles/new` | `307` | Expected auth redirect (signed-out) |
| `/admin/cms/ads` | `307` | Expected auth redirect (signed-out) |

> Note: Alternate paths `/news`, `/chaupal`, `/samachar`, `/terms`, `/terms-of-service` returned `404` (canonical platform paths are `/community`, `/publications`, `/current-affairs`, etc.).

## 2. Automated Unit & Regression Suites (`51/51 Passed`)
- `tests/editorial-writing-studio.test.mjs` — **6/6 pass**
- `tests/smart-multi-slot-ads.test.mjs` — **pass**
- `tests/ad-manager-v2.test.mjs` — **pass**
- `tests/ad-creative-registry.test.mjs` — **pass**
- `tests/security.test.mjs` — **pass**
- `tests/rbac-unification.test.mjs` — **pass**
- `tests/auth-hardening.test.mjs` — **pass**

## 3. Authenticated Workflows (Owner-Assisted Checklist)
Interactive authenticated browser sessions are not available in this remote sandbox. Please verify with an authorized account:
- [ ] **Writing Studio (`/workspace/articles/new`)**: Verify single `प्रारूप` pill + `स्वतः सहेजना चालू`, visible high-contrast body placeholder (`अपना लेख यहाँ से लिखना शुरू करें...`), compact headline/intro/toolbar spacing, readable `शब्द`/`अक्षर`/reading-time stats, Focus Mode, Settings drawer, and autosave retry.
- [ ] **Ad Manager (`/admin/cms/ads`)**: Verify Campaign Booking, Creative Library, Creative Studio, and Slot Inventory multi-slot assignment actions, conflict warnings, and desktop/mobile separation.
- [ ] **Publications & PDF Reader**: Verify filtering, search, PDF rendering, and bookmarks.
- [ ] **RBAC Spot-Check**: Confirm Founder/Admin/Editor/Member permissions and private draft isolation.
