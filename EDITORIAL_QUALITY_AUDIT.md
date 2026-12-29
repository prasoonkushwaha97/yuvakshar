# Editorial Quality Audit — Yuvakshar

**Audit Date:** 2026-12-29  
**Scope:** Read-only audit of all `105` live `public.articles` (`status = 'Published'`) and `public.magazine_issues` in production Supabase (`fbvffiotmlxypxmtlrsz`).  
**Article-by-Article Register:** See [EDITORIAL_CORRECTION_REGISTER.md](./EDITORIAL_CORRECTION_REGISTER.md) for all 105 entries prioritized for human editorial review.  
**No published content or metadata was modified.**

## 1. Published Articles Inventory Summary
- **Total Published Articles:** `105` (Draft/Submitted/Archived: `0`)
- **Missing Cover Images (sampled 100):** `0`
- **Short Articles (<1,000 chars, sampled 100):** `0`
- **Duplicate Titles (sampled 100):** `0`

### Category Distribution (sampled 100)
| Category | Count |
|---|---:|
| विशेष लेख | 15 |
| शिक्षा | 11 |
| संस्कृति | 10 |
| साहित्य | 10 |
| इतिहास | 10 |
| तकनीक | 9 |
| विज्ञान | 9 |
| पर्यावरण | 9 |
| समाचार | 9 |
| राजनीति | 8 |

### Author Attribution (sampled 100)
| Author | Count | Note |
|---|---:|---|
| `@yuvakshar` | 95 | Institutional attribution |
| `@prasoonkushwaha` | 4 | Individual author |
| `NULL` (`b9762b41`) | 1 | **Action needed:** "कृत्रिम बुद्धिमत्ता: अवसर, चुनौती और मानव की नई भूमिका" has no `author_id` |

## 2. Content Quality & Sourcing Signals (All 105 Published Articles)
| Signal | Count | Share |
|---|---:|---:|
| Contains Hindi percentage terms (`प्रतिशत` / `फ़ीसदी` / `फीसदी` / `percent` / `%`) | **99** | 94.3% |
| Contains generic conclusion wording (`निष्कर्ष` / `अंततः`) | **103** | 98.1% |
| Contains inline `http://` or `https://` source URL | **0** | 0.0% |

> **Editorial Note:** Absence of inline links does not prove any specific claim is false, nor are AI-detection scores used. However, 99/105 articles cite percentage wording without inline hyperlinks, and 103/105 use repetitive conclusion framing. Human editorial review in batches is recommended.

## 3. Publications Metadata (`public.magazine_issues`)
| ID | Title | Status | Published At | Finding |
|---|---|---|---|---|
| `f50fb324-7ac0-4701-8cff-e8c10b17d618` | `December 2026` | `published` | `2026-12-27` | Duplicate generic title |
| `35502529-7c43-4bc6-95e5-5ea4965ecc39` | `December 2026` | `published` | `2026-12-25` | Duplicate generic title |
| `1e7cd2ec-754a-434f-b598-e9fb58929d45` | `November 2026` | `unpublished` | `2026-12-27` | Unpublished |

**Recommendation:** Owner should inspect the two published PDFs and assign distinct titles/issue numbers before updating production metadata.

## 4. Proposed Optional Editorial Assessment Rubric (Human Review Only)
| Criterion | Weight |
|---|---:|
| Factual accuracy | 25 |
| Source reliability | 20 |
| Originality and research | 15 |
| Fairness and context | 15 |
| Language | 10 |
| Editorial ethics | 10 |
| Headline and presentation | 5 |
| **Total** | **100** |

*Proposal only — not enforced as automated scoring or publication blocking.*
