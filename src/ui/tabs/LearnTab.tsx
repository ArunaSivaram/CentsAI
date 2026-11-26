type LearnCard = { title: string; body: string };

const CARDS: LearnCard[] = [
  {
    title: 'The RAG pipeline',
    body:
      'A RAG chatbot has three stages: ingest documents into a vector DB (one-time), retrieve the top K relevant chunks on each query (cheap embeddings), and generate an answer with the LLM using the retrieved context (the big cost).',
  },
  {
    title: 'Tokens — the 1.3 rule',
    body:
      'A rough rule for English prose: tokens ≈ words × 1.3, or characters ÷ 4. Every model has its own tokenizer, so counts vary by 10–30%.',
  },
  {
    title: 'The system prompt',
    body:
      'The "gatekeeper" instructions that shape the bot\'s tone, scope and refusals. Developers own the text; PMs shape it. Count it as fixed input tokens on every call.',
  },
  {
    title: 'Chunk size',
    body:
      'Set by AI/data engineers. 500–600 tokens is a good starting point, ideally one idea per chunk. FAQs and tickets are naturally one chunk each.',
  },
  {
    title: 'Top K',
    body:
      'How many chunks the retriever sends to the LLM. 3 is common; engineers tune it, sometimes up to 10. We ignore chunk overlap in this estimate.',
  },
  {
    title: 'Context length',
    body:
      'Everything you send in one call: system prompt + retrieved chunks + user query. PMs control it through prompt size, chunk size and top K.',
  },
  {
    title: 'Output tokens',
    body:
      'Controlled by response-length limits. Output tokens are much more expensive per million than input tokens — usually 3–5×.',
  },
  {
    title: 'Prompt caching',
    body:
      'Repeated input served from cache can be 80–99% cheaper. Useful when the system prompt and retrieved context change little across calls.',
  },
  {
    title: 'Batch API',
    body:
      'About 50% off, in exchange for async responses (minutes to hours). Great for offline enrichment; not for live customer chat.',
  },
  {
    title: 'Embeddings are nearly free',
    body:
      'Embedding your entire knowledge base often costs less than $1. The recurring cost is inference, which is 100–10,000× larger.',
  },
  {
    title: 'What a production budget adds',
    body:
      'On top of this unit-economics number: development, infra & cloud, vector DB, monitoring (Langfuse), MLOps, compliance, redundancy, and human escalation on bot misses.',
  },
  {
    title: 'ROI beyond support deflection',
    body:
      "Other PM levers: conversion lift, time-to-find, and search recovery. Example: 50,000 site searches / month with 25% failing = 12,500 lost searches a chatbot could recover.",
  },
];

export function LearnTab() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {CARDS.map((c) => (
        <article key={c.title} className="surface p-5">
          <h3 className="text-sm font-semibold">{c.title}</h3>
          <p className="mt-2 text-sm" style={{ color: 'rgb(var(--mute))' }}>
            {c.body}
          </p>
        </article>
      ))}
    </div>
  );
}
