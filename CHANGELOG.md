# Changelog

## 1.0.0 — 2026-11-26

Initial public release of **CentsAI** — unit economics for AI systems. RAG
chatbots today, agents next.

- Five tabs: Inference · Embeddings · Cost Savings · Compare · Learn.
- System-type picker in the header with RAG chatbot active; Agent and
  Multi-agent surfaced as *Coming soon* so visitors see the roadmap.
- Pure-function engine with 34 acceptance tests that reproduce the reference
  Session 8 workbook exactly, plus pricing-integrity and Excel
  post-processor tests. 39 tests, all green.
- Excel export with live Excel-Table formulas that mirror the reference
  workbook, including `tblModels`, `tblEmbeddingModels`, `tblCompare`, and
  the defined names `ModelList` / `EmbeddingModelList`.
- Model management: add, edit, delete, duplicate, hide, star, paste from
  spreadsheet, import / export JSON and CSV.
- Comparison setups and preferences stored in localStorage; shareable links
  via URL hash.
- Presets: Class example, Claude + Voyage, Blank.
- Vercel + Netlify + GitHub Pages deployment configs, CI workflow, monthly
  price-reminder workflow.
