# CentsAI

> **Unit economics for AI systems.** RAG chatbots today, agents next.

A polished web app that helps AI PMs model what an AI system (today: a RAG
retrieval-augmented chatbot) costs to run, and how much it saves compared
with human support agents. It shows every formula, exports an Excel workbook
with **live formulas**, and is being generalized to cover agents and
multi-agent systems in v2.x.

**Live site:** https://arunasivaram.github.io/CentsAI/ *(once GitHub Pages is enabled — see below)*

## What's in v1

- **Five tabs:** Inference · Embeddings · Cost Savings · Compare · Learn.
- **Pure-function engine** in `src/engine/` with **34 acceptance tests** covering the full reference scenario.
- **Excel export** uses ExcelJS plus a JSZip post-processor that injects `calculatedColumnFormula` into every table column, so adding a new row below any table (Models, Embeddings, Compare) auto-fills the formulas.
- **Model management** — add, edit, delete, duplicate, hide, star, paste from spreadsheet, import/export JSON and CSV.
- **Comparison setups** with per-setup overrides for discount, caching, batch, output tokens, and human escalation.
- **Shareable links** encode every input in the URL hash. Nothing goes to a server.
- **Everything runs in your browser** — no backend, no API keys, no accounts.

## Defaults used

- Volume: 5,000 queries/day × 30 days = **150,000 queries/month**.
- Tokens: user query 20, system prompt 250, PDFs 600×3 = 1,800, FAQs 60×3 = 180, tickets 80×3 = 240 → **2,490 input + 300 output = 2,790 total**.
- Chatbot default is **GPT-4o mini** ($0.15 input / $0.60 output per 1M), a widely-used production RAG model.
- Embedding default is `text-embedding-3-large` ($0.13 / 1M).
- Human agents: 600 queries/day, $400 salary + $100 admin = **$500/agent/month**.
- Advanced options (caching, Batch, thinking tokens, Claude 4.7+ tokenizer) **off by default** for a clean baseline.

## Roadmap — what's coming

CentsAI is being generalized from a RAG planner into a general **AI system cost planner**:

- **v2.0** — Decision support: sensitivity (tornado chart), deflection-as-headline, break-even tiles, local snapshots + diff view, weekly auto-updating prices.
- **v2.1** — Risk + reach: Monte Carlo P10/P50/P90 bands, revenue impact, cohort/ramp, one-pager export, tiktoken-wasm.
- **v2.2** — Collaboration: GitHub-based comments and version history.
- **v3.0** — **Agent systems**: multi-call pipelines with growing context, tool-execution costs, reasoning tokens.
- **v3.1** — **Multi-agent systems**: trees of agents with orchestrator + worker dynamics.

See [`docs/PRD-v2.md`](./docs/PRD-v2.md) for the full plan including evals.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173.

Other scripts:
- `npm test` — acceptance tests (every row of Section 9 of the spec).
- `npm run build` — type-check and build for production.
- `npm run preview` — serve the production build on port 4173.
- `npm run lint` — ESLint.

## Update prices

1. Open `src/config/pricing.json`.
2. Change the model's `input` / `output` / `price` field.
3. **Bump the `as_of` date** to today.
4. Run `npm test` — a test fails if prices are negative or dates are malformed.
5. Commit with a message like `Update Claude prices (as of 2026-12-05)` and push.

**Add a new model** — append an entry to `llm_models` or `embedding_models` in `pricing.json`. It appears in every dropdown (UI + Excel) automatically. Example:

```json
{
  "id": "gpt-6-2-nova",
  "name": "GPT-6.2 Nova",
  "provider": "OpenAI",
  "input": 3,
  "output": 15
}
```

**Add a model only on your own machine** — use **Manage models** on the Inference tab.

## Share with others

- **🔗 Share** in the header copies a link encoding every input, including the comparison setups.
- **⚙︎ Preferences → Export preferences** writes a JSON pack (starred models, custom models, saved comparisons) that others can import.
- **⬇ Excel** downloads a `centsai-YYYY-MM-DD.xlsx` with live formulas and dropdowns.

## Deploy to GitHub Pages

The repo at `https://github.com/ArunaSivaram/CentsAI` ships a GitHub Actions workflow that builds and deploys to GitHub Pages on every push to `main`.

**One-time setup:**

1. Go to [the repo's Settings → Pages](https://github.com/ArunaSivaram/CentsAI/settings/pages).
2. Under **Build and deployment → Source**, pick **GitHub Actions**.
3. Push to `main`. The site goes live at **https://arunasivaram.github.io/CentsAI/** within a couple of minutes.

The workflow builds with `BASE_PATH=/CentsAI/` so every asset resolves correctly under the Pages sub-path.

## Alternative hosts

- **Vercel** — `vercel.json` provides security headers and caching; just import the repo at vercel.com. Builds use `npm run build`, output `dist`.
- **Netlify** — `netlify.toml` provides the same.

## What this does NOT include

- Live price fetching from provider APIs (prices live in `pricing.json`; v2.0 adds a weekly auto-update PR; v2.1 adds a hosted pricing endpoint).
- User accounts or server-side storage.
- Development, infra, MLOps, compliance or redundancy costs — toggle the **Optional realism inputs** on the Cost Savings tab to add other running costs and payback.

## Project layout

```
src/
  engine/            Pure TS calculation engine (no React). The source of truth.
    inference.ts     tokens → per-model monthly cost
    embedding.ts     one-time RAG embedding + monthly user-query embedding
    savings.ts       human vs chatbot, incl. escalation + other costs + payback
    compare.ts       side-by-side setups with per-setup overrides
    presets.ts       GPT-4o mini + text-embedding-3-large, Claude + Voyage, Blank
    acceptance.test.ts     every row of Section 9 of the spec
  config/pricing.json      LLM + embedding models (edit here to update prices)
  export/excel.ts          ExcelJS workbook mirroring the reference workbook
  export/xlsxPostProcess.ts  JSZip injection of calculatedColumnFormula
  ui/                      React components, five tabs
  store/index.ts           Zustand store with localStorage persistence
  lib/shareLink.ts         URL-hash encode/decode
docs/
  PRD-v2.md                Product requirements for v2, including evals.
```

## License

MIT — see [LICENSE](./LICENSE).
