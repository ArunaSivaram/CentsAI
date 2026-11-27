# CentsAI — project context for Claude

> **CentsAI** — unit economics for AI systems. RAG chatbots today, agents next.
> Owner: Aruna Sivaramakrishnan (PM portfolio project).

## Live URLs

- **App (Vercel, primary):** https://cents-ai.vercel.app/
- **App (GitHub Pages, backup):** https://arunasivaram.github.io/CentsAI/
- **PRD (HTML):** https://cents-ai.vercel.app/prd.html
- **Repo:** https://github.com/ArunaSivaram/CentsAI

Both hosts auto-deploy on every push to `main`. Pages uses `.github/workflows/deploy-pages.yml` with `BASE_PATH=/CentsAI/`. Vercel uses `vercel.json` (root-path).

## 👉 Pick up here next session

**Next task: HIGH gap #3 + #4 — Deflection as headline input + break-even tiles.**

Specifically, from `docs/PRD-v2.md` §4.1.3 and §4.1.4:

1. Promote **deflection rate %** (default 85%) from a buried realism input to a headline slider on the Cost Savings tab.
2. Make escalation cost auto-recalculate as `(1 − deflection) × monthly volume × cost-per-handoff`. Deprecate the separate `humanEscalationPct` field.
3. Add **volume break-even tile** — "at what daily query volume do savings turn positive vs humans?"
4. Add **deflection break-even tile** — "at what deflection rate do monthly savings equal one-time build cost ÷ target payback months?"
5. Add a **deflection curve chart** — savings from 50% → 100% deflection with the current point highlighted.
6. Add a few acceptance tests covering the break-even math.

Ask the user: *"Continue with deflection + break-even?"* and start from there.

Then the remaining HIGH gaps, in priority order:

- Sensitivity analysis + tornado chart (§4.1.1)
- Revenue impact beyond deflection (§4.1.5)
- P10/P50/P90 Monte Carlo bands (§4.1.2)

Then MEDIUM gaps — cohort / ramp, one-pager PDF export, comments & versioning (local snapshots first, Gist later), tiktoken-wasm.

## Current state (as of 2026-11-27)

- **45/45 tests green** · lint clean · build clean.
- Bundle: main 112 KB (~30 KB gzipped). ExcelJS, Recharts, JSZip, pdf.js, mammoth, SheetJS all lazy-loaded.
- All 5 mobile polish fixes shipped (sticky summary collapses, tabs scroll, system-type picker compact, chart legends hidden, header ⋯ menu).
- Preset default is **GPT-4o mini + text-embedding-3-large**.
- Real OpenAI models replaced the GPT-6.x fictional ones (GPT-5 family, GPT-4o family, o1).
- One shipped item from the PRD HIGH/MEDIUM list: **Compare recommendation banner** (§4.1.6).

## Architecture

```
src/
  engine/              Pure TS, no React imports. The source of truth for math.
    inference.ts       tokens → per-model monthly cost
    embedding.ts       one-time RAG embedding + monthly user-query embedding
    savings.ts         human vs chatbot, incl. escalation + other costs + payback
    compare.ts         side-by-side setups with per-setup overrides
    presets.ts         GPT-4o mini + text-embedding-3-large, Claude + Voyage, Blank
    acceptance.test.ts every row of the PRD's acceptance table
  config/pricing.json  LLM + embedding models (edit here to update prices)
  export/excel.ts      ExcelJS workbook with live formulas
  export/xlsxPostProcess.ts  JSZip inject of calculatedColumnFormula
  ui/                  React components, five tabs + header + sticky summary
  store/index.ts       Zustand with persist, auto-refreshes built-in models
  hooks/useMediaQuery.ts  useIsMobile() used across mobile polish
  lib/shareLink.ts     URL-hash encode/decode
docs/
  PRD-v2.md            Product requirements for v2, the roadmap we're working from
scripts/
  build-prd.mjs        Converts docs/PRD-v2.md → public/prd.html (runs in npm run build)
  check-live.mjs       Playwright smoke test — `BASE_URL=... node scripts/check-live.mjs`
  generate-workbook.mjs  Dev-only XLSX generator for local inspection
```

## Conventions

- **Engine is React-free.** `src/engine/` never imports React, Zustand, or anything DOM-related. All functions are pure. UI calls the engine; the engine returns `{ result, steps[] }` where `steps[]` are human-readable formula strings for the UI to show.
- **All prices live in `src/config/pricing.json`.** No prices hard-coded elsewhere. The store refreshes built-in models from `pricing.json` on every page load (`onRehydrateStorage`), so adding/removing a model in the config propagates without a persist version bump. If a user had stale IDs cached, the migration heals references in `comparison.setups`, `savings.chatbotModelId`, `embedding.embeddingModelId`, and starred-model prefs.
- **No "class example" / "Session 8" / "codebasics" references anywhere.** The user explicitly removed these — this is a general-purpose planner, not tied to any course.
- **`Tickets` → `Database Input` in all user-facing labels.** The internal engine key stays `tickets` for continuity.
- **Models config:** The `reference: true` field was removed in the OpenAI migration. Use `note: string` for provider-side notes.

## How to run locally

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # vitest run (45 tests)
npm run build        # tsc --noEmit && build-prd.mjs && vite build
npm run preview      # http://localhost:4173
npm run lint
```

## How to update prices

1. Edit `src/config/pricing.json` (change `input`/`output`/`price`).
2. **Bump the `as_of` date** to today — a test fails otherwise.
3. `npm test` to verify.
4. Commit with `Update <provider> prices (as of YYYY-MM-DD)` and push. Both hosts redeploy automatically.

All existing visitors pick up the new prices on next page load via `onRehydrateStorage`. No version bump needed.

## Deploy pipeline

- **Vercel** auto-deploys on push to `main` in ~90 seconds. `vercel.json` sets CSP + security headers + asset caching.
- **GitHub Pages** auto-deploys via `.github/workflows/deploy-pages.yml`, builds with `BASE_PATH=/CentsAI/`.
- **CI** on every PR/push: `.github/workflows/ci.yml` runs lint + tests + build.
- **Monthly price reminder:** `.github/workflows/price-reminder.yml` opens a GitHub issue on the 1st of each month linking to the Anthropic / OpenAI / Voyage AI pricing pages.

## Git / auth notes

- The user's email is kept private via GitHub's noreply address: `4616780+ArunaSivaram@users.noreply.github.com`. Use this for `--author` on commits. Example:
  ```bash
  EMAIL="4616780+ArunaSivaram@users.noreply.github.com"
  git -c user.name="Aruna Sivaramakrishnan" -c user.email="$EMAIL" commit -m "..."
  ```
- `gh` CLI is installed and authenticated.

## Things to remember

- The user is a **PM**, not a developer. Give click-by-click instructions for anything that needs their account (Vercel dashboard, GitHub settings).
- Ask before pushing new commits, creating repos, or taking other non-reversible actions on shared systems.
- The user prefers concise responses. Big numbers go in tables, not prose. Explain *why* behind trade-offs when choosing between options.
- When the user names priorities (like "ship HIGH gaps first"), stick with them. Don't drift into polish work without checking back.
