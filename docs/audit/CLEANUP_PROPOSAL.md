# YUVAKSHAR — Separate Cleanup Proposal (Binaries, Unused Dependencies & Speed Insights)

> **Status**: Proposal only — **NOT executed**. Requires explicit owner approval and should be performed in a **separate follow-up PR** *after* the `fix/production-readiness` stabilization release lands cleanly. Do **NOT** rewrite Git history.

## 1. Tracked Windows Node Binaries (~315 MB Working Tree Bloat)

Verified inventory (`git ls-files` & `du -sh`):
- `node-v24.0.0-win-x64/`: **210 MB**, **4,616 tracked files**
- `portable_node/`: **105 MB**, **2,308 tracked files**
- Total: **315 MB** / **6,924 tracked files** — neither path appears in `.gitignore`.

### Proposed Safe Removal (No Git History Rewrite)
```bash
git checkout -b chore/remove-tracked-node-binaries
git rm -r --cached node-v24.0.0-win-x64 portable_node
rm -rf node-v24.0.0-win-x64 portable_node
printf "\n# Local portable Node binaries (do not commit)\nnode-v24.0.0-win-x64/\nportable_node/\n" >> .gitignore
git commit -m "chore: untrack bundled Windows Node binaries and ignore locally"
```
- **Benefits**: Cuts working-tree checkout size by ~315 MB (6,924 fewer files), speeds up `git status`/CI checkouts/indexing dramatically.
- **Note**: Old blobs remain in `.git` history (42 MB compressed pack) unless you later explicitly authorize a coordinated history rewrite (`git filter-repo`), which is **not recommended** for routine cleanup.
- **Risk**: Low — Vercel builds run on Linux Node `24.x`; confirm no Windows developer relies on those checked-in folders (they can install Node 22/24 via `nvm-windows` or winget instead).

## 2. Unused Dependencies in `package.json`

Confirmed **0 references in `src/`** (`rg -n "puppeteer|pg-query-emscripten|pgsql-parser|ts-morph" src/` → empty):

| Package | Section | Installed Size | Issue |
| --- | --- | :---: | --- |
| `puppeteer` (`^25.1.0`) | `dependencies` (prod!) | `132K` wrapper (triggers postinstall script download!) | Unnecessary prod dep; install script blocked in strict CI/npm |
| `pg-query-emscripten` (`^5.1.0`) | `dependencies` (prod!) | `4.5M` | SQL parser WASM never imported by app |
| `pgsql-parser` (`^17.9.15`) | `dependencies` (prod!) | `40K` (+ transitive deps) | SQL parser never imported by app |
| `ts-morph` (`^28.0.0`) | `devDependencies` | `1.5M` | Codemod tool never imported by app |

### Proposed Safe Removal
First verify no root-level `.mjs`/`.ts`/`.js` scripts depend on them (`rg "puppeteer|pg-query-emscripten|pgsql-parser|ts-morph" --glob '!node_modules' --glob '!.git'`), then:
```bash
npm uninstall puppeteer pg-query-emscripten pgsql-parser ts-morph
npx tsc --noEmit && npx eslint src/ && npm run build
```
- **Risk**: Low; reversible via `git revert` or `npm install`.

## 3. Clean Re-Integration of Vercel Speed Insights (Replacing Stale PR #1)

Verified via `gh pr view 1`:
- **PR #1** (`vercel/install-and-configure-vercel-s-t09nbi`, opened `2026-06-13`, `OPEN`):
  - Only touches 3 files (`package.json`, `package-lock.json`, `src/app/layout.tsx`) — adds `@vercel/speed-insights@2.0.0` and `<SpeedInsights />` before `</body>`.
  - Because `src/app/layout.tsx` changed substantially on `main` (commit `80e9d96`) and `fix/production-readiness`, **do NOT merge PR #1 directly** (it risks conflicts or unintended reversion of font/JSON-LD/ISR improvements).

### Proposed Clean Replacement
1. Close PR #1 with a note referencing the clean follow-up PR.
2. On a fresh branch off updated `main`:
   ```bash
   npm install @vercel/speed-insights
   ```
3. In `src/app/layout.tsx`, import `{ SpeedInsights } from "@vercel/speed-insights/next"` and render `<SpeedInsights />` just inside `</body>`.
4. Note: `next.config.ts` CSP-Report-Only already allows `https://va.vercel-scripts.com` and `https://vitals.vercel-insights.com`.
5. Enable Speed Insights in Vercel Dashboard → Project `yuvakshar` → Speed Insights (**note**: check Vercel Hobby/Pro event quota before enabling if avoiding overage/paid upgrades).
