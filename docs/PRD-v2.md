# CentsAI v2 — PRD

> **Product:** CentsAI — unit economics for AI systems.
> **Scope evolution:** v1 is a RAG chatbot planner. v2 makes it a better RAG planner. v3 generalizes to agents and multi-agent systems.

**Author:** Aruna Sivaramakrishnan
**Date:** 2026-11-26
**Status:** Draft — pending prioritization
**Current version in prod:** v1.0.0 (reproduces reference workbook; static site; hand-edited prices)

---

## 1. Why v2

v1 proved the math and shipped a working planner. But stakeholders ask questions v1 can't answer:

> "What if volume doubles?" · "What deflection rate makes this pay back?" · "What's our best case / worst case?" · "Are these prices still right?" · "Sarah tweaked this — what did she change?"

v2 turns the tool from a *calculator that reproduces the class* into a *decision aid a PM uses on real projects*. Three themes drive the work:

1. **Decision support.** Sensitivity, ranges, and recommendations — not just point estimates.
2. **Collaboration.** Comments, named versions and diffs between them.
3. **Data freshness.** Model prices update themselves; adding a new model is a config change, not a code change.

---

## 2. Target users & jobs-to-be-done

| User | Primary job | Secondary job |
| --- | --- | --- |
| **AI PM building the business case** | Convince leadership the project is worth doing — with defensible assumptions. | Pick the right model / embedding stack. |
| **AI PM running quarterly reviews** | Explain why savings are/aren't tracking. | Decide whether to renegotiate vendor pricing. |
| **Eng lead sanity-checking** | Verify the PM's numbers match what they'd estimate from the stack. | Flag assumptions that don't match reality. |
| **Finance partner** | Translate monthly savings into annual plan impact. | Stress-test downside scenarios. |

---

## 3. Goals, non-goals, success metrics

### Goals

- A PM can answer "what breaks our business case?" **in under 2 minutes** without touching a spreadsheet.
- Two PMs can review the same comparison, leave comments, and track what changed between versions.
- Prices are **never more than 7 days stale** without a visible alert.
- Adding a newly released model takes **no code change** — just a config entry, and eventually an automatic pickup.

### Non-goals

- Live LLM calls or quality evals of model outputs.
- Multi-tenant SaaS with accounts, billing, orgs. (If this ever becomes a product, that's v3.)
- Non-English tokenization accuracy beyond ±15%.

### Success metrics

| Metric | v1 baseline | v2 target |
| --- | --- | --- |
| Time to answer "at what volume do we break even?" | ~5 min (manual) | ≤30 sec |
| Time to produce a leadership one-pager | ~20 min (copy into Keynote) | ≤2 min (built-in export) |
| % of PMs who return within 30 days | unknown | ≥40% |
| Pricing freshness (median age across all models) | 4 days at launch, drifts | ≤3 days, enforced |
| Export → Excel fidelity failures (per 100 exports) | rare but unmeasured | 0 in CI |

---

## 4. Scope — what we're building

Grouped by theme, then phased in §7.

### 4.1 Decision support

#### 4.1.1 Sensitivity analysis (the headline feature)

- **Pin** any current calculation as a *baseline*. The baseline is a named snapshot — its numbers don't change when inputs change.
- A new **Sensitivity** sub-view on each tab shows a **tornado chart** of the 6–8 inputs that most affect the current headline number. Each bar shows the headline moving as that input swings between a plausible low and high (defaults: ±50% for volume / salary; ±20% for tokens; 0%→100% for cache %; 0%→30% for escalation).
- Clicking any bar expands to a **slider** that lets you drag that input between its low and high and watch savings respond in real time.
- A **"what if…" sentence builder** at the top: "If volume [doubles ▾] and output tokens [-20% ▾], savings become [$X → $Y]."

#### 4.1.2 Probability bands (P10 / P50 / P90)

- On the **Cost Savings** tab, let the user mark 2–3 inputs as *uncertain* (default suggestions: queries/day, output tokens, deflection %).
- For each uncertain input the user sets **low / expected / high** values (interpreted as P10 / P50 / P90).
- The tool runs 2,000 Monte Carlo trials in the browser and shows:
  - A savings distribution histogram.
  - P10, P50, P90 numbers next to the headline savings.
  - A "chance savings are below $X" tile where X = the build cost (or a user-defined threshold).
- All computation runs client-side in a Web Worker so the UI stays responsive.

#### 4.1.3 Deflection as a headline input

- Promote **deflection rate %** (fraction of queries the bot resolves without a human) from a deep-nested realism input to a headline slider on the Cost Savings tab, with a default of 85%.
- Human-escalation cost is now `(1 − deflection) × monthly volume × cost-per-query`.
- A **deflection curve** chart shows savings from 50% → 100% deflection, with the user's current point highlighted.

#### 4.1.4 Break-even views

- Two new tiles on Cost Savings:
  - **Volume break-even**: at what daily query volume do savings turn positive (or match human cost)?
  - **Deflection break-even**: at what deflection rate do monthly savings equal one-time build cost ÷ target-payback-months?
- Each tile is one line of math; we already have all the inputs.

#### 4.1.5 ROI beyond deflection

- A new **Revenue impact** card on Cost Savings (collapsible, off by default):
  - Inputs: monthly affected funnel size, baseline conversion %, assumed uplift from chatbot (default 2%), average order/revenue value.
  - Output: incremental revenue / month, next to the deflection savings number.
- The total "chatbot value" is then deflection savings **+** recovered revenue. We clearly label this as *potential*, not guaranteed, with a tooltip.

#### 4.1.6 Compare tab becomes a decision aid

- Below the comparison table, a **plain-English recommendation line** picks a winner based on a weighted combination the user can tweak: cost (default 50%), savings (30%), and the user's rating (20%). Example output:
  > *"Recommended: **Sonnet 5.5 + voyage-4** — within 0.05% of Sol's chatbot cost but with a Claude ecosystem bet. Pick Opus 5.5 if you need the headroom; pick Haiku 5.5 if the budget cap is $100/mo."*
- Weights are shown as sliders so the user can see how the recommendation changes.

#### 4.1.7 Cohort / growth modeling

- A new **Rollout** section on Cost Savings:
  - Phase entries (default two): "Pilot — 25% volume in M1" and "Full — 100% volume in M3."
  - A 12-month cost curve that respects the ramp.
  - Year-1 savings column that accounts for the ramp (today v1 overstates year-1 by ~15-25% for a typical phased rollout).

### 4.2 Collaboration — comments & version control

This is a significant architectural shift because v1 is a pure static site with no accounts. Three options, in order of effort:

- **Option A — Local named snapshots + manual export (lightweight, no backend).** User creates named snapshots stored in `localStorage`; each snapshot holds all inputs + a changelog line. Side-by-side diff view compares any two. "Export snapshot pack" produces a JSON file others can import. Comments are inline Post-It notes on a snapshot, stored locally.
- **Option B — GitHub Gist backend (recommended).** Each saved comparison can be *published as a Gist*. Comments use GitHub's built-in Gist comments via OAuth (users sign in with GitHub, which most engineering orgs have). Version history uses Gist revisions. No infra to run.
- **Option C — Dedicated backend with Supabase / Cloudflare D1.** Full server-side comments, roles, email notifications. Nice, but $20-50/mo, and auth/moderation become real work.

**Proposal:** Ship Option A in v2.0, migrate to Option B in v2.1 behind a feature flag. Explicit non-goal: option C unless the tool gets external traction.

**v2.0 (Option A) spec:**

- **Snapshot** = named version of (inference + embedding + savings + comparison + prefs). Stored under `rcp.snapshots.v2`. Up to 50 per user.
- **Snapshot bar** (new, always visible under the sticky summary): shows current snapshot name, a *Save new version* button, and a *View history* dropdown.
- **History panel**: list of snapshots with timestamps, authors (self-typed on save), and a one-line summary ("volume 150k → 300k"). Click two snapshots to open **Diff view** (side-by-side with changed fields highlighted and deltas shown).
- **Comments**: each snapshot has a `notes` text field. Anyone importing the snapshot sees the notes. A richer threaded model waits for v2.1.
- **Export / import**: snapshots serialize to a JSON file ≤ 10 KB each; multi-snapshot packs supported. Imports show the diff vs. current before applying.

**v2.1 (Option B) additions:** sign in with GitHub → publish any snapshot pack as a Gist → inline Gist comments appear in a side panel → version history reads Gist revisions. Feature-flagged so the app still works without sign-in.

### 4.3 Data freshness — dynamic model pricing

v1 ships `pricing.json` baked into the bundle. v2 decouples the data from the code in two steps:

#### 4.3.1 v2.0 — Weekly scraper + auto-PR (recommended first step)

- A GitHub Actions workflow that runs weekly (Mondays 09:00 UTC):
  1. Fetches the Anthropic, OpenAI, and Voyage AI pricing pages (and any new ones we add).
  2. Parses each with a provider-specific adapter.
  3. Compares against current `pricing.json` and, if anything changed, opens a PR titled *"Price updates (YYYY-MM-DD)"* with a diff table in the body.
  4. The existing CI runs (acceptance tests) must pass before the PR can merge.
- Merge is still human; the human is deciding whether a scraped change is real or a page-layout glitch.
- **Freshness UI**: the footer shows "Prices as of YYYY-MM-DD." If >7 days old, the badge turns yellow and links to a freshness status page. If >30 days, it turns red.
- **Provider adapters** live in `scripts/pricing-sync/<provider>.ts`. Each is ~50 lines and uses a resilient structure (CSS selectors + regex fallbacks + sanity checks). Adding a new provider = new adapter file.
- **Sanity checks** in the sync (prevent bad scrapes going live):
  - No price can change by more than 50% between syncs (require manual override).
  - No required field can be dropped.
  - No duplicate model IDs.

#### 4.3.2 v2.1 — Hosted `pricing.json` endpoint

- Prices move from the bundle to a static JSON file served at `https://ragcostplanner.<domain>/pricing.json`, regenerated by the same scraper on push.
- The app fetches it on load (with a 24h cache) and falls back to the bundled copy if offline.
- Benefit: hotfix prices without redeploying the app.
- This is purely an optimization; the scraper from §4.3.1 is the load-bearing piece.

#### 4.3.3 Model "quick add" (always)

- A new **Add from URL** button in Manage models: paste a provider's model page URL → the app runs the adapter in-browser → shows a preview → user confirms → model is added to the local custom list with `source_url` saved for later verification.
- This handles the case where a new model drops and the user wants it before the next scraper run.

### 4.4 Decision quality — plain-English everywhere

- **Assumption review page** (new): a one-click "why these numbers?" view that lists every input in prose, grouped by confidence. Copy-paste-ready as a PRD paragraph.
- **One-pager export**: "Download leadership one-pager" generates a 1-page PNG + PDF with the headline numbers, the before/after chart, the deflection curve, and the top 3 assumptions. Uses `html2canvas` + browser print. Lazy-loaded.
- **Learn tab deep links**: each concept card has a "see where this lives" button that scrolls to and highlights the related input, with a lightweight 2-second pulse animation.

### 4.5a System types — the pipeline model (foundation for v3)

The engine today assumes **1 LLM call per user query**. Real systems have more shapes.
v1 adds a **System type** picker to the UI with `RAG chatbot` active and `Agent`,
`Multi-agent`, `Custom pipeline` surfaced as *Coming soon* chips — so anyone
viewing CentsAI today immediately sees the roadmap.

The engine refactor that unlocks v3 is small and should land as part of v2 so
later work is additive, not disruptive:

- Introduce a **Pipeline** abstraction: a list of calls, each with its own prompt
  tokens, output tokens, model, and (optional) tool-execution cost.
- RAG becomes a 1-call pipeline. Every per-model cost calculation already applies.
- A **context accumulation** function describes how each call's input grows:
  - *Fixed* (today's RAG — each call has the same prompt).
  - *Linear accumulate* (agents — each call carries the growing conversation).
  - *Plateau* (agents with compaction — grows until a cap, then stays flat).
- **Tool-execution costs** are a new category alongside inference + embedding.
  Priced per call ($/call) or per unit (search, compute). Lives in the engine but
  is empty in v2.

#### v3.0 — Agents (scope preview, not committed yet)

- **Agent pipeline template**: default 4 calls per user turn (reason → tool → observe → answer), context accumulation = linear, reasoning tokens = 10× output tokens for reasoning-class models.
- **Tool palette**: a list of tools the agent can call, each with a cost. Preloaded with common ones (web search $0.01/call, code execution $0.002/call) and user-editable.
- **Session modeling**: turns per session, sessions per user per month. Multiplies everything.
- **Headline change**: cost per query becomes *cost per turn* and *cost per session*.

#### v3.1 — Multi-agent

- **Agent graph**: an orchestrator + N workers, with fan-out and fan-in.
- Visual DAG editor that compiles to the pipeline model.
- Cross-agent messaging costs (each handoff is a new call with context).

#### v3.2 — Custom pipeline

- Drag-and-drop pipeline builder.
- Import from LangGraph / CrewAI / Mastra configs where feasible.

None of these add new costing *math* — they add new pipeline *shapes*. That's why
the v2 refactor matters more than the v3 features themselves.

### 4.5b Token estimation accuracy

- Replace the regex estimator with **tiktoken-wasm** (OpenAI) and **Anthropic's tokenizer** (via `@anthropic-ai/tokenizer`).
- Model-aware: counts use the selected model's tokenizer when possible; falls back to the 1.3× rule with a visible chip explaining why.
- Lazy-loaded; the tokenizer WASM is ~1 MB and only loads when the user opens the estimator.

---

## 5. Evals — how we know the tool works

Six separate eval tracks. Each has an owner, a cadence, and a pass bar.

### 5.1 Correctness evals (automated, CI)

- **Scope:** every public engine function (`calcInference`, `calcEmbedding`, `calcSavings`, `runComparison`, `monteCarlo`).
- **Golden dataset:** v1 has 34 acceptance tests from the reference workbook. Expand to **100+ cases** covering:
  - All existing scenarios.
  - Pathological inputs: 0 volume, 0 tokens, 1-model lists, >100 custom models.
  - Edge cases: cache 100%, cache 0% with cache-aware models, Haiku long-context tier crossover, Batch API combined with cache.
  - Each new scenario as a `golden/<name>.json` file with inputs + expected outputs.
- **Cadence:** every CI run, every PR.
- **Pass bar:** 100% pass, 0 flakes.

### 5.2 Excel fidelity evals (automated, CI)

- **Scope:** every exported workbook.
- **How:** after export, open the xlsx in **headless LibreOffice** (`soffice --headless --convert-to xlsx`) and read back computed values via `exceljs`. Compare:
  - Each `tblModels` row's `Total cost per month` against the engine's number.
  - `Cost Savings!E31` (total savings) against the engine's `monthlySavings`.
  - `tblCompare` rows' chatbot cost, savings, delta vs baseline.
- **Pass bar:** every cell within $0.01 of the engine.
- **Why:** catches formula typos the eyeball tests miss.

### 5.3 Regression evals (automated, CI)

- **Scope:** saved snapshots.
- **How:** a frozen set of **20 "canonical" snapshots** (seeded from quick-starts + real user scenarios) is checked into `evals/snapshots/`. CI runs them through the current engine and compares to stored outputs.
- **Pass bar:** every stored number within rounding tolerance.
- **When a snapshot's number changes:** CI fails, PR author must either acknowledge the change ("yes, we intentionally changed how X is computed") and update the frozen outputs, or fix the regression.
- **Why:** this is what makes the tool trustworthy over time.

### 5.4 Pricing freshness evals (automated, scheduled)

- **Scope:** `pricing.json` vs. live provider pages.
- **How:** the weekly scraper itself is the eval. If the diff-check finds a change > 50% (sanity-check fail) or > 7 days since last successful run, it opens a GitHub Issue labeled `pricing-alert`.
- **Pass bar:** ≥95% of weekly runs succeed with a merged PR within 72 hours.
- **Secondary check:** a spot-check job fetches 3 random prices daily and compares against the stored values. If they diverge, issue opens.

### 5.5 UX / task-success evals (manual, quarterly)

- **Scope:** real user studies with 5 AI PMs.
- **Tasks** (each timed, each scored):
  1. Given these inputs, tell me the monthly savings.
  2. The CFO asks "what if volume doubles" — answer in 2 minutes.
  3. Compare GPT-6.2 Sol vs. Claude Opus — which one and why?
  4. Export a one-pager for Monday's leadership meeting.
  5. Someone else sent you their saved comparison. Review it and leave a comment.
- **Measures:** time-to-complete, error rate, task-completion score (1-5), post-task SUS.
- **Pass bar:** median SUS ≥ 72, task completion ≥ 90%, no user takes >3× the target time on any task.

### 5.6 Decision-quality evals (manual, one-time per release)

- **Scope:** does the tool lead to the right answer?
- **How:** 10 pre-defined scenarios with a "correct" recommendation (vetted by senior AI PMs). Give each to a PM who hasn't seen the scenario before. Score whether they reach the correct recommendation using the tool.
- **Pass bar:** ≥8/10 reach the correct recommendation.
- **Why:** correctness evals verify the math; decision-quality evals verify the *product*.

### 5.7 Performance & accessibility evals (automated, CI)

- **Lighthouse CI** on every PR. Pass bar: Performance ≥90, Accessibility ≥95, Best Practices ≥95.
- **Bundle size budget**: main chunk ≤150 KB gzipped, lazy chunks ≤300 KB gzipped (ExcelJS is grandfathered).
- **axe-core** run against each tab. Pass bar: zero violations.
- **Keyboard nav test**: scripted Playwright test tabs through the whole app, submits forms, opens drawers, downloads export. Zero traps.

---

## 6. Risks & dependencies

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Pricing scraper breaks silently when a provider redesigns their page | High | High | Multiple sanity checks; alert if no change detected for >14 days (suggests the selector stopped matching); each adapter has an "if nothing found, fail loudly" branch |
| GitHub Gist backend (v2.1) rate-limited or deprecated | Medium | Medium | Local snapshots always work; Gist is an enhancement, not a dependency |
| Monte Carlo in the browser feels slow on low-end devices | Medium | Low | Web Worker + sample size cap (1000); progressive update with "estimating…" |
| Tokenizer WASM breaks CSP | Medium | Low | Host WASM on same origin; avoids loosening CSP |
| A new model fits none of our tier shapes (e.g. per-cached-token pricing nuance) | Medium | Medium | `long_context` already generalizes to "tiered pricing"; add `cache_tiers`, `volume_tiers` as optional fields; keep the engine data-driven, never model-ID-aware |
| Snapshot explosion (users creating hundreds) | Low | Low | Hard cap at 50; oldest-first eviction with warning |

---

## 7. Phasing & rough effort

Three releases, each shippable on its own.

### v2.0 — "Decision aid" (3-4 weeks)

1. Sensitivity analysis + tornado chart (§4.1.1)
2. Deflection as headline input + break-even tiles (§4.1.3, §4.1.4)
3. Compare tab recommendation (§4.1.6)
4. Local snapshots + diff view + inline comments (§4.2 Option A)
5. Weekly pricing scraper (§4.3.1)
6. Correctness + regression + Excel-fidelity evals (§5.1, §5.2, §5.3)
7. Freshness UI (§4.3.1)
8. **Pipeline-model refactor** (§4.5a) — invisible to users today but unlocks v3.

### v2.1 — "Risk & reach" (3-4 weeks)

1. Monte Carlo + probability bands (§4.1.2)
2. Revenue impact card (§4.1.5)
3. Cohort / growth modeling (§4.1.7)
4. One-pager PNG/PDF export (§4.4)
5. Hosted pricing endpoint (§4.3.2)
6. tiktoken-wasm integration (§4.5)
7. Pricing freshness eval scheduled runs (§5.4)

### v2.2 — "Collaboration" (4-5 weeks)

1. GitHub OAuth + Gist publishing (§4.2 Option B)
2. Threaded comments via Gist
3. Version history read from Gist revisions
4. UX eval round + decision-quality eval round (§5.5, §5.6)
5. Performance & accessibility CI (§5.7)

### v3.0 — "Agents" (6-8 weeks)

1. Agent pipeline template (§4.5a v3.0)
2. Tool palette with per-call pricing
3. Session modeling (turns per session × sessions per month)
4. Headline UI shift: cost per *turn* and per *session*
5. Expanded evals for multi-call pipelines
6. Agent-specific presets (support agent, coding agent, research agent)

### v3.1+ — Multi-agent + custom pipelines

1. Orchestrator + workers model with fan-out/fan-in
2. Visual DAG editor
3. Imports from LangGraph / CrewAI / Mastra

---

## 8. Open questions for sign-off

| # | Question | Who decides |
| --- | --- | --- |
| 1 | OK to commit to the three-phase roll-out above, or compress into one release? | You |
| 2 | Comments & versioning: Option A (local) → Option B (Gist) path OK? Or go straight to Option B? | You |
| 3 | Pricing scraper: PR-based (weekly, human-in-loop) first, then endpoint — OK? | You |
| 4 | How many providers do we commit to scraping on day one? (Suggest: Anthropic + OpenAI + Voyage AI) | You |
| 5 | Monte Carlo: show P10/P50/P90 numbers, or also a histogram? Histogram is +½ day of work. | You |
| 6 | One-pager export: PDF + PNG, or PNG only? | You |
| 7 | Is a 50-snapshot cap enough, or do you want unlimited with a "pack" export? | You |

---

## 9. Appendix — what v1 shipped (for reference)

- 4 tabs + Learn; 5 presets; 150k queries/mo class-example defaults.
- Pure-function engine; 34 acceptance tests passing.
- ExcelJS + JSZip workbook export with `tblModels`, `tblEmbeddingModels`, `tblCompare`, all `calculatedColumnFormula`-wired.
- Model management (add / edit / delete / hide / star / paste / CSV).
- Local persistence + URL-hash share links; preferences drawer; saved comparisons (20).
- Deployment configs for Vercel, Netlify, GitHub Pages; CI + monthly price-reminder workflow.
- Bundle: main 109 KB (30 KB gz), ExcelJS 270 KB gz lazy, recharts 152 KB gz.

Everything v2 does is additive — v1 continues to work unchanged for anyone who just wants the class calculator.
