import { useState, type ReactNode } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts';
import type { ComponentKey, InferenceResult, ModelInferenceCost } from '../../engine/types';
import { fmtInt, fmtMoney, fmtMoneyMicro, fmtPct } from '../../engine/format';
import { useStore } from '../../store';
import { Badge, Card, LabelRow, NumberInput, Pill, Toggle, useLocalToast } from '../primitives';
import { TokenEstimatorPopover } from '../TokenEstimator';
import { HowItWorks } from '../HowItWorks';
import { ManageModelsPanel } from '../ManageModels';
import { LlmBadges } from '../ModelBadge';

const COMPONENTS: Array<{ key: ComponentKey; label: string; hint: string }> = [
  { key: 'userQuery', label: 'User query', hint: 'A typical question is ~12 words × 1.3 ≈ 16, rounded up to 20.' },
  { key: 'systemPrompt', label: 'System prompt', hint: 'Words × 1.3. A typical production system prompt is ~230 words, rounded up to 250.' },
  { key: 'pdfs', label: 'PDFs (RAG)', hint: 'Top K × chunk size. Chunk size is set by AI/data engineers; 500–600 is typical.' },
  { key: 'faqs', label: 'FAQs (RAG)', hint: 'One FAQ is usually one chunk. Words × 1.3.' },
  { key: 'tickets', label: 'Database Input (RAG)', hint: 'Each row (ticket, transaction, record) is usually one chunk. Words × 1.3.' },
];

export function InferenceTab({ result }: { result: InferenceResult }) {
  const store = useStore();
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const { show, toast } = useLocalToast();

  const totalInputRaw = result.totalInputTokensRaw;
  const total = result.totalTokensPerQuery;

  const chartData = result.perModel.map((m) => ({
    name: m.model.name,
    cost: m.costPerMonth,
    cheapest: m.model.id === result.cheapestModelId,
    median: m.model.id === result.medianModelId,
    expensive: m.model.id === result.mostExpensiveModelId,
  }));

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col gap-5">
        <HowItWorks />

        <Card title="Input tokens per query" subtitle="Switch each component on or off. Each card shows its token count and share of the total.">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {COMPONENTS.map((c) => {
              const component = result.components.find((x) => x.key === c.key)!;
              const share = totalInputRaw > 0 && component.enabled ? component.tokens / totalInputRaw : 0;
              const yellow = component.enabled;
              return (
                <div key={c.key} className="surface-2 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <Toggle
                      checked={component.enabled}
                      label={c.label}
                      onChange={(v) =>
                        store.updateInference({ enabled: { ...store.inference.enabled, [c.key]: v } })
                      }
                    />
                    <TokenEstimatorPopover
                      mode={c.key === 'faqs' || c.key === 'tickets' ? 'per-item' : 'single'}
                      onPick={(n) => {
                        const patch =
                          c.key === 'userQuery'
                            ? { userQueryTokens: n }
                            : c.key === 'systemPrompt'
                            ? { systemPromptTokens: n }
                            : c.key === 'pdfs'
                            ? { pdfChunkSize: n }
                            : c.key === 'faqs'
                            ? { faqTokensPerItem: n }
                            : { ticketTokensPerItem: n };
                        store.updateInference(patch);
                      }}
                    />
                  </div>
                  <div className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
                    {c.hint}
                  </div>
                  {c.key === 'userQuery' && (
                    <div className="mt-2 flex items-center gap-2">
                      <NumberInput
                        value={store.inference.userQueryTokens}
                        yellow={yellow}
                        onChange={(n) => store.updateInference({ userQueryTokens: n })}
                      />
                      <span className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
                        tokens
                      </span>
                    </div>
                  )}
                  {c.key === 'systemPrompt' && (
                    <div className="mt-2 flex items-center gap-2">
                      <NumberInput
                        value={store.inference.systemPromptTokens}
                        yellow={yellow}
                        onChange={(n) => store.updateInference({ systemPromptTokens: n })}
                      />
                      <span className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
                        tokens
                      </span>
                    </div>
                  )}
                  {c.key === 'pdfs' && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <LabelRow label="Chunk size">
                        <NumberInput
                          value={store.inference.pdfChunkSize}
                          yellow={yellow}
                          onChange={(n) => store.updateInference({ pdfChunkSize: n })}
                        />
                      </LabelRow>
                      <LabelRow label="Top K">
                        <NumberInput
                          value={store.inference.pdfTopK}
                          yellow={yellow}
                          onChange={(n) => store.updateInference({ pdfTopK: n })}
                        />
                      </LabelRow>
                    </div>
                  )}
                  {c.key === 'faqs' && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <LabelRow label="Tokens per FAQ">
                        <NumberInput
                          value={store.inference.faqTokensPerItem}
                          yellow={yellow}
                          onChange={(n) => store.updateInference({ faqTokensPerItem: n })}
                        />
                      </LabelRow>
                      <LabelRow label="Top K">
                        <NumberInput
                          value={store.inference.faqTopK}
                          yellow={yellow}
                          onChange={(n) => store.updateInference({ faqTopK: n })}
                        />
                      </LabelRow>
                    </div>
                  )}
                  {c.key === 'tickets' && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <LabelRow label="Tokens per row">
                        <NumberInput
                          value={store.inference.ticketTokensPerItem}
                          yellow={yellow}
                          onChange={(n) => store.updateInference({ ticketTokensPerItem: n })}
                        />
                      </LabelRow>
                      <LabelRow label="Top K">
                        <NumberInput
                          value={store.inference.ticketTopK}
                          yellow={yellow}
                          onChange={(n) => store.updateInference({ ticketTopK: n })}
                        />
                      </LabelRow>
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="num font-semibold">{fmtInt(component.tokens)} tokens</span>
                    <span style={{ color: 'rgb(var(--mute))' }}>
                      {component.enabled ? fmtPct(share, 1) : 'off'} of input
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <SummaryTile label="Total input tokens / query" value={fmtInt(totalInputRaw)} />
            <SummaryTile
              label="Output tokens / query"
              value={fmtInt(store.inference.outputTokens)}
              input={
                <NumberInput
                  value={store.inference.outputTokens}
                  yellow
                  onChange={(n) => store.updateInference({ outputTokens: n })}
                />
              }
            />
            <SummaryTile label="Total tokens / query" value={fmtInt(total)} />
          </div>
        </Card>

        <Card title="Volume">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <LabelRow label="Queries per day">
              <NumberInput
                value={store.inference.queriesPerDay}
                yellow
                onChange={(n) => store.updateInference({ queriesPerDay: n })}
              />
            </LabelRow>
            <LabelRow label="Days per month">
              <NumberInput
                value={store.inference.daysPerMonth}
                yellow
                onChange={(n) => store.updateInference({ daysPerMonth: n })}
              />
            </LabelRow>
            <div>
              <div className="label">Monthly volume</div>
              <div className="headline-num mt-1 text-xl">{fmtInt(result.monthlyVolume)}</div>
            </div>
          </div>
          <div className="mt-3 text-xs" style={{ color: 'rgb(var(--mute))' }}>
            {result.steps[2]}
          </div>
        </Card>

        <Card title="Advanced options" subtitle="Off by default for a clean baseline. Turn on when modelling production nuances."
          action={
            <button className="btn-ghost btn text-xs" onClick={() => setShowAdvanced(!showAdvanced)}>
              {showAdvanced ? 'Hide' : 'Show'}
            </button>
          }
        >
          {showAdvanced && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <LabelRow
                label="Prompt caching %"
                hint="Share of input tokens served from cache, priced at each model's cache-hit rate."
              >
                <NumberInput
                  value={store.inference.cachedInputPct * 100}
                  onChange={(n) => store.updateInference({ cachedInputPct: Math.max(0, Math.min(100, n)) / 100 })}
                />
              </LabelRow>
              <Toggle
                checked={store.inference.batchApi}
                onChange={(v) => store.updateInference({ batchApi: v })}
                label="Batch API — 50% off, not real-time"
              />
              <LabelRow
                label="Thinking/reasoning tokens added to output"
                hint="Excluded by default. Turn on when modelling reasoning-class models."
              >
                <NumberInput
                  value={store.inference.thinkingOutputTokens}
                  onChange={(n) => store.updateInference({ thinkingOutputTokens: n })}
                />
              </LabelRow>
              <Toggle
                checked={store.inference.claudeTokenizerAdjustment}
                onChange={(v) => store.updateInference({ claudeTokenizerAdjustment: v })}
                label="Claude 4.7+ tokenizer adjustment (×1.3 input)"
              />
            </div>
          )}
        </Card>
      </div>

      <div className="flex flex-col gap-5">
        <Card title="Monthly cost by model" subtitle="Numbers update instantly as you change inputs on the left."
          action={
            <button className="btn-primary btn text-xs" onClick={() => setShowManage(true)}>
              + Add new model
            </button>
          }
        >
          <div className="mb-3 overflow-x-auto">
            <div className="h-64 min-w-[340px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 20, bottom: 5, left: 20 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={160} tick={{ fontSize: 11 }} />
                  <RTooltip
                    formatter={(v: number) => fmtMoney(v)}
                    labelStyle={{ color: 'black' }}
                    contentStyle={{ fontSize: 12 }}
                  />
                  <Bar dataKey="cost">
                    {chartData.map((d) => (
                      <Cell
                        key={d.name}
                        fill={d.cheapest ? '#2a9869' : d.expensive ? '#e3756a' : '#7ba6c0'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th className="num">Input $/1M</th>
                  <th className="num">Output $/1M</th>
                  <th className="num">Cost / query</th>
                  <th className="num">Cost / month</th>
                </tr>
              </thead>
              <tbody>
                {result.perModel.map((m) => (
                  <ModelRow key={m.model.id} m={m} result={result} />
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <Pill>
              <span style={{ color: '#2a9869' }}>●</span> cheapest
            </Pill>
            <Pill>
              <span>●</span> median
            </Pill>
            <Pill>
              <span style={{ color: '#e3756a' }}>●</span> most expensive
            </Pill>
            <button
              className="btn text-xs"
              onClick={() => {
                const header = 'Model\tInput $/1M\tOutput $/1M\tCost per query\tCost per month\n';
                const rows = result.perModel
                  .map((m) =>
                    [
                      m.model.name,
                      m.model.input,
                      m.model.output,
                      m.costPerQuery.toFixed(6),
                      m.costPerMonth.toFixed(2),
                    ].join('\t'),
                  )
                  .join('\n');
                navigator.clipboard.writeText(header + rows);
                show('Table copied — paste into Google Sheets');
              }}
            >
              📋 Copy table
            </button>
          </div>
        </Card>
      </div>
      {showManage && <ManageModelsPanel onClose={() => setShowManage(false)} />}
      {toast}
    </div>
  );
}

function SummaryTile({ label, value, input }: { label: string; value: string; input?: ReactNode }) {
  return (
    <div className="surface-2 p-3">
      <div className="label">{label}</div>
      {input ?? <div className="headline-num mt-1 text-xl">{value}</div>}
    </div>
  );
}

function ModelRow({ m, result }: { m: ModelInferenceCost; result: InferenceResult }) {
  const isCheapest = m.model.id === result.cheapestModelId;
  const isMedian = m.model.id === result.medianModelId;
  const isExpensive = m.model.id === result.mostExpensiveModelId;
  return (
    <tr style={{ background: isCheapest ? 'rgb(var(--accent) / 0.08)' : isExpensive ? 'rgb(var(--danger) / 0.06)' : undefined }}>
      <td>
        <div className="font-medium">{m.model.name}</div>
        <div className="mt-0.5">
          <LlmBadges model={m.model} />
          {isCheapest && <Badge variant="accent">cheapest</Badge>}
          {isMedian && !isCheapest && !isExpensive && <Badge>median</Badge>}
          {isExpensive && <Badge variant="danger">most expensive</Badge>}
        </div>
      </td>
      <td className="num">{m.model.input.toFixed(2)}</td>
      <td className="num">{m.model.output.toFixed(2)}</td>
      <td className="num">{fmtMoneyMicro(m.costPerQuery)}</td>
      <td className="num font-semibold">{fmtMoney(m.costPerMonth)}</td>
    </tr>
  );
}
