import { useState } from 'react';
import { Card } from './primitives';

export function HowItWorks() {
  const [open, setOpen] = useState(false);
  return (
    <Card
      title="How a RAG chatbot works — and where it costs money"
      action={
        <button className="btn-ghost btn text-xs" onClick={() => setOpen(!open)}>
          {open ? 'Hide' : 'Show'}
        </button>
      }
    >
      {open ? <HowItWorksBody /> : <p className="text-sm" style={{ color: 'rgb(var(--mute))' }}>A one-minute refresher on the pipeline and the three places it costs money.</p>}
    </Card>
  );
}

function HowItWorksBody() {
  const steps: Array<{ num: string; title: string; body: string; cost: string }> = [
    {
      num: '1',
      title: 'Ingestion / indexing',
      body:
        'Documents (PDFs, FAQs, support tickets) are split into chunks. Each chunk is turned into an embedding vector and stored in a vector DB.',
      cost: 'Cost: embedding tokens (one-time)',
    },
    {
      num: '2',
      title: 'Retrieval',
      body:
        "On every query, the user's question is embedded, a vector search picks the top K most relevant chunks, and the chunks come back as text.",
      cost: 'Cost: query embedding tokens (vector search is negligible)',
    },
    {
      num: '3',
      title: 'Augment + generate',
      body:
        'System prompt + user query + retrieved chunks are sent to the LLM, which writes the answer.',
      cost: 'Cost: LLM input + output tokens — by far the biggest cost',
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {steps.map((s, i) => (
        <div key={s.num} className="surface-2 relative p-4">
          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'rgb(var(--accent))' }}>
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full text-white"
              style={{ background: 'rgb(var(--accent))' }}
            >
              {s.num}
            </span>
            {s.title}
          </div>
          <p className="mt-2 text-sm">{s.body}</p>
          <p className="mt-2 text-xs font-medium" style={{ color: 'rgb(var(--accent))' }}>
            💰 {s.cost}
          </p>
          {i < steps.length - 1 && (
            <span className="absolute -right-3 top-1/2 hidden -translate-y-1/2 text-xl md:block" style={{ color: 'rgb(var(--mute))' }}>
              →
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
