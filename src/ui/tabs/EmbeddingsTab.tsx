import { useMemo } from 'react';
import type { EmbeddingResult } from '../../engine/types';
import { fmtInt, fmtMoney } from '../../engine/format';
import { useStore } from '../../store';
import { Badge, Card, LabelRow, NumberInput, Toggle } from '../primitives';

export function EmbeddingsTab({ result }: { result: EmbeddingResult }) {
  const store = useStore();

  const embeddingModels = store.embeddingModels;
  const provOrder = useMemo(() => {
    const groups: Record<string, typeof embeddingModels> = {};
    for (const m of embeddingModels.filter((m) => !m.hidden)) {
      (groups[m.provider] ??= []).push(m);
    }
    const sortedKeys = Object.keys(groups).sort((a, b) => {
      const order = ['Claude (Voyage AI)', 'OpenAI'];
      const ai = order.indexOf(a);
      const bi = order.indexOf(b);
      if (ai === -1 && bi === -1) return a.localeCompare(b);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });
    return sortedKeys.map((k) => ({ provider: k, models: groups[k] }));
  }, [embeddingModels]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col gap-5">
        <Card
          title="Tokens per word"
          subtitle="Used everywhere on this tab. 1.3 is the common rule of thumb for English prose."
        >
          <LabelRow label="Tokens per word">
            <NumberInput
              value={store.embedding.tokensPerWord}
              step={0.01}
              yellow
              onChange={(n) => store.updateEmbedding({ tokensPerWord: n })}
            />
          </LabelRow>
        </Card>

        <Card title="RAG embedding (one-time)" subtitle="One card per knowledge base. These are embedded once, when the chatbot is set up.">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KbCard
              label="Database Input"
              count={store.embedding.tickets.count}
              wordsPer={store.embedding.tickets.wordsPer}
              onCount={(n) =>
                store.updateEmbedding({ tickets: { ...store.embedding.tickets, count: n } })
              }
              onWords={(n) =>
                store.updateEmbedding({ tickets: { ...store.embedding.tickets, wordsPer: n } })
              }
              totalWords={result.blocks[0].totalWords}
              totalTokens={result.blocks[0].totalTokens}
            />
            <KbCard
              label="FAQs"
              count={store.embedding.faqs.count}
              wordsPer={store.embedding.faqs.wordsPer}
              onCount={(n) =>
                store.updateEmbedding({ faqs: { ...store.embedding.faqs, count: n } })
              }
              onWords={(n) =>
                store.updateEmbedding({ faqs: { ...store.embedding.faqs, wordsPer: n } })
              }
              totalWords={result.blocks[1].totalWords}
              totalTokens={result.blocks[1].totalTokens}
            />
            <KbCard
              label="PDFs"
              count={store.embedding.pdfs.count}
              wordsPer={store.embedding.pdfs.wordsPer}
              onCount={(n) =>
                store.updateEmbedding({ pdfs: { ...store.embedding.pdfs, count: n } })
              }
              onWords={(n) =>
                store.updateEmbedding({ pdfs: { ...store.embedding.pdfs, wordsPer: n } })
              }
              totalWords={result.blocks[2].totalWords}
              totalTokens={result.blocks[2].totalTokens}
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <SummaryTile label="Total RAG embedding tokens" value={fmtInt(result.ragEmbeddingTokens)} />
            <SummaryTile
              label={`Cost at $${result.pricePerMillion} / 1M`}
              value={fmtMoney(result.ragEmbeddingCost, 4)}
            />
            <SummaryTile label="One-time cost" value={fmtMoney(result.ragEmbeddingCost, 2)} badge="one-time" />
          </div>
        </Card>

        <Card title="User-query embedding (monthly)">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <LabelRow label="Tokens per user query" hint="Linked to Inference by default.">
              <NumberInput
                value={store.embedding.userQueryTokens}
                yellow
                onChange={(n) => store.updateEmbedding({ userQueryTokens: n })}
              />
            </LabelRow>
            <LabelRow label="Queries per month" hint="Linked to Inference by default (queries/day × days).">
              <NumberInput
                value={store.embedding.queriesPerMonth}
                yellow
                onChange={(n) => store.updateEmbedding({ queriesPerMonth: n })}
              />
            </LabelRow>
            <div>
              <div className="label">Tokens per month</div>
              <div className="headline-num mt-1 text-xl">{fmtInt(result.userQueryTokensTotal)}</div>
            </div>
          </div>
          <div className="mt-3 text-xs" style={{ color: 'rgb(var(--mute))' }}>
            {result.steps[2]}
          </div>
        </Card>
      </div>

      <div className="flex flex-col gap-5">
        <Card title="Pick an embedding model">
          <select
            className="select"
            value={store.embedding.embeddingModelId}
            onChange={(e) => store.updateEmbedding({ embeddingModelId: e.target.value })}
          >
            {provOrder.map((group) => (
              <optgroup key={group.provider} label={group.provider}>
                {group.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — ${m.price}/1M{m.note ? ` · ${m.note}` : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <div className="mt-3 text-xs" style={{ color: 'rgb(var(--mute))' }}>
            Embedding is nearly free next to inference — scroll down to see the side-by-side.
          </div>
        </Card>

        <Card title="Total embedding cost">
          <div className="mb-3 flex items-center gap-3">
            <Toggle
              checked={store.savings.embeddingFirstMonth}
              onChange={(v) => store.updateSavings({ embeddingFirstMonth: v })}
              label={store.savings.embeddingFirstMonth ? 'First month (one-time + monthly)' : 'Ongoing month (monthly only)'}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <SummaryTile label="One-time RAG embedding" value={fmtMoney(result.ragEmbeddingCost, 4)} />
            <SummaryTile
              label="User-query embedding (monthly)"
              value={fmtMoney(result.userQueryEmbeddingCost, 4)}
            />
            <SummaryTile
              label={store.savings.embeddingFirstMonth ? 'First-month total' : 'Ongoing month'}
              value={fmtMoney(
                store.savings.embeddingFirstMonth ? result.firstMonthTotal : result.ongoingMonthTotal,
                2,
              )}
              accent
            />
          </div>
        </Card>

        <Card title="Compare across every embedding model">
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th className="num">$ / 1M</th>
                  <th className="num">RAG one-time</th>
                  <th className="num">Monthly (queries)</th>
                  <th className="num">First month</th>
                </tr>
              </thead>
              <tbody>
                {result.perEmbeddingModel.map((row) => (
                  <tr
                    key={row.model.id}
                    style={{
                      background: row.model.id === store.embedding.embeddingModelId
                        ? 'rgb(var(--accent) / 0.08)'
                        : undefined,
                    }}
                  >
                    <td>
                      <div className="font-medium">{row.model.name}</div>
                      <div className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
                        {row.model.provider}
                        {row.model.note ? ` · ${row.model.note}` : ''}
                      </div>
                    </td>
                    <td className="num">${row.model.price}</td>
                    <td className="num">{fmtMoney(row.ragCost, 4)}</td>
                    <td className="num">{fmtMoney(row.queryCost, 4)}</td>
                    <td className="num font-semibold">{fmtMoney(row.firstMonthTotal, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

function KbCard({
  label,
  count,
  wordsPer,
  totalWords,
  totalTokens,
  onCount,
  onWords,
}: {
  label: string;
  count: number;
  wordsPer: number;
  totalWords: number;
  totalTokens: number;
  onCount: (n: number) => void;
  onWords: (n: number) => void;
}) {
  return (
    <div className="surface-2 p-3">
      <div className="mb-2 font-semibold">{label}</div>
      <div className="flex flex-col gap-2">
        <LabelRow label="Count">
          <NumberInput value={count} yellow onChange={onCount} />
        </LabelRow>
        <LabelRow label="Words per item">
          <NumberInput value={wordsPer} yellow onChange={onWords} />
        </LabelRow>
        <div className="mt-1 flex items-center justify-between text-xs" style={{ color: 'rgb(var(--mute))' }}>
          <span>{fmtInt(totalWords)} words</span>
          <span className="num font-semibold" style={{ color: 'rgb(var(--ink))' }}>
            {fmtInt(totalTokens)} tokens
          </span>
        </div>
      </div>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  badge,
  accent,
}: {
  label: string;
  value: string;
  badge?: string;
  accent?: boolean;
}) {
  return (
    <div className="surface-2 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="label">{label}</span>
        {badge && <Badge variant="muted">{badge}</Badge>}
      </div>
      <div
        className="headline-num mt-1 text-xl"
        style={{ color: accent ? 'rgb(var(--accent))' : undefined }}
      >
        {value}
      </div>
    </div>
  );
}
