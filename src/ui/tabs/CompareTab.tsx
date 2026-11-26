import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts';
import { fmtMoney, fmtPct, runComparison, type ComparisonSetup } from '../../engine';
import { useStore } from '../../store';
import { Badge, Card, useLocalToast } from '../primitives';

const QUICK_STARTS: Array<{ id: string; label: string; make: (customStarred: string[]) => ComparisonSetup[] }> = [
  {
    id: 'class-vs-claude',
    label: 'Class example vs Claude',
    make: () => [
      { id: 'q1-class', name: 'Class example', llmModelId: 'gpt-6-2-sol', embeddingModelId: 'text-embedding-3-large', discountPct: 0 },
      { id: 'q1-sonnet', name: 'Sonnet 5.5', llmModelId: 'claude-sonnet-5-5', embeddingModelId: 'voyage-4', discountPct: 0 },
      { id: 'q1-opus', name: 'Opus 5.5', llmModelId: 'claude-opus-5-5', embeddingModelId: 'voyage-4', discountPct: 0 },
      { id: 'q1-haiku', name: 'Haiku 5.5', llmModelId: 'claude-haiku-5-5', embeddingModelId: 'voyage-4-lite', discountPct: 0 },
    ],
  },
  {
    id: 'all-claude',
    label: 'All Claude with voyage-4',
    make: () => [
      { id: 'q2-fable52', name: 'Fable 5.2', llmModelId: 'claude-fable-5-2', embeddingModelId: 'voyage-4', discountPct: 0 },
      { id: 'q2-opus', name: 'Opus 5.5', llmModelId: 'claude-opus-5-5', embeddingModelId: 'voyage-4', discountPct: 0 },
      { id: 'q2-sonnet', name: 'Sonnet 5.5', llmModelId: 'claude-sonnet-5-5', embeddingModelId: 'voyage-4', discountPct: 0 },
      { id: 'q2-haiku', name: 'Haiku 5.5', llmModelId: 'claude-haiku-5-5', embeddingModelId: 'voyage-4', discountPct: 0 },
      { id: 'q2-fable51', name: 'Fable 5.1', llmModelId: 'claude-fable-5-1', embeddingModelId: 'voyage-4', discountPct: 0 },
    ],
  },
];

export function CompareTab() {
  const store = useStore();
  const { show, toast } = useLocalToast();

  const context = useMemo(
    () => ({
      inference: store.inference,
      embedding: store.embedding,
      savings: store.savings,
      llmModels: store.llmModels,
      embeddingModels: store.embeddingModels,
      baselineId: store.comparison.baselineId,
    }),
    [
      store.inference,
      store.embedding,
      store.savings,
      store.llmModels,
      store.embeddingModels,
      store.comparison.baselineId,
    ],
  );

  const result = useMemo(() => runComparison(store.comparison.setups, context), [store.comparison.setups, context]);

  const budget = store.comparison.monthlyBudgetCap;
  const cheapestWithinBudget = budget
    ? result.rows
        .filter((r) => r.chatbotCost <= budget)
        .sort((a, b) => a.chatbotCost - b.chatbotCost)[0]
    : undefined;

  const chartData = result.rows.map((r) => ({
    name: r.setup.name,
    chatbot: r.chatbotCost,
    savings: Math.max(0, r.savings),
  }));

  const addSetup = () => {
    const id = `setup-${Date.now().toString(36)}`;
    store.addComparisonSetup({
      id,
      name: `Setup ${store.comparison.setups.length + 1}`,
      llmModelId: store.llmModels[0]?.id ?? '',
      embeddingModelId: store.embeddingModels[0]?.id ?? '',
      discountPct: 0,
    });
    show('Setup added — edit the row');
  };

  const duplicate = (s: ComparisonSetup) => {
    const id = `setup-${Date.now().toString(36)}`;
    store.addComparisonSetup({ ...s, id, name: `${s.name} (copy)` });
  };

  const remove = (s: ComparisonSetup) => {
    store.removeComparisonSetup(s.id);
    show(`Removed “${s.name}”`, {
      label: 'Undo',
      run: () => store.addComparisonSetup(s),
    });
  };

  // Monthly cost over 12 months: first month includes embedding first-month cost, 2-12 use ongoing
  const monthlyLine = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, i) => `M${i + 1}`);
    const data: any[] = months.map((m, idx) => {
      const row: any = { month: m };
      result.rows.forEach((r) => {
        if (idx === 0) row[r.setup.name] = r.inferenceMonthlyCost + r.embeddingCostFirstMonth;
        else row[r.setup.name] = r.inferenceMonthlyCost + r.embeddingCostOngoing;
      });
      return row;
    });
    return data;
  }, [result.rows]);

  return (
    <div className="flex flex-col gap-5">
      <Card
        title="Side-by-side comparison"
        subtitle="Model one workload across multiple LLM + embedding setups. Add 2–6 setups and pick a baseline."
        action={
          <div className="flex items-center gap-2">
            {QUICK_STARTS.map((qs) => (
              <button
                key={qs.id}
                className="btn text-xs"
                onClick={() => store.setComparison(qs.make([]), qs.make([])[0].id)}
              >
                {qs.label}
              </button>
            ))}
            <button className="btn-primary btn text-xs" onClick={addSetup}>
              + Add setup
            </button>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2">
            <span style={{ color: 'rgb(var(--mute))' }}>Budget cap (monthly, optional):</span>
            <input
              type="number"
              className="input num w-28"
              value={budget ?? ''}
              onChange={(e) => store.setBudgetCap(e.target.value ? Number(e.target.value) : undefined)}
            />
          </label>
          {result.cheapestId && (
            <Badge variant="accent">Lowest cost: {setupName(result, result.cheapestId)}</Badge>
          )}
          {result.highestSavingsId && (
            <Badge variant="accent">Highest savings: {setupName(result, result.highestSavingsId)}</Badge>
          )}
          {cheapestWithinBudget && (
            <Badge variant="muted">Cheapest within budget: {cheapestWithinBudget.setup.name}</Badge>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="table min-w-[900px]">
            <thead>
              <tr>
                <th>Setup</th>
                <th>LLM model</th>
                <th>Embedding model</th>
                <th className="num">Discount</th>
                <th className="num">Rating</th>
                <th className="num">Inference ($/mo)</th>
                <th className="num">Embed (1st mo)</th>
                <th className="num">Chatbot ($/mo)</th>
                <th className="num">Human ($/mo)</th>
                <th className="num">Savings ($/mo)</th>
                <th className="num">Savings %</th>
                <th className="num">Δ vs base</th>
                <th>Baseline</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => {
                const isBaseline = row.setup.id === store.comparison.baselineId;
                const neg = row.differenceVsBaseline > 0; // more expensive than baseline
                return (
                  <tr
                    key={row.setup.id}
                    style={{ background: isBaseline ? 'rgb(var(--accent) / 0.06)' : undefined }}
                  >
                    <td className="font-medium">
                      <input
                        className="input"
                        value={row.setup.name}
                        onChange={(e) =>
                          store.updateComparisonSetup(row.setup.id, { name: e.target.value })
                        }
                      />
                      {row.warning && (
                        <div className="mt-1">
                          <Badge variant="warn">{row.warning}</Badge>
                        </div>
                      )}
                    </td>
                    <td>
                      <ModelSelect
                        kind="llm"
                        value={row.setup.llmModelId}
                        onChange={(v) => store.updateComparisonSetup(row.setup.id, { llmModelId: v })}
                      />
                    </td>
                    <td>
                      <ModelSelect
                        kind="embedding"
                        value={row.setup.embeddingModelId}
                        onChange={(v) => store.updateComparisonSetup(row.setup.id, { embeddingModelId: v })}
                      />
                    </td>
                    <td className="num">
                      <input
                        type="number"
                        step={1}
                        className="input num w-20"
                        value={Math.round((row.setup.discountPct ?? 0) * 100)}
                        onChange={(e) =>
                          store.updateComparisonSetup(row.setup.id, {
                            discountPct: Math.max(0, Math.min(100, Number(e.target.value))) / 100,
                          })
                        }
                      />
                      <span className="ml-1 text-xs" style={{ color: 'rgb(var(--mute))' }}>
                        %
                      </span>
                    </td>
                    <td className="num">
                      <input
                        type="number"
                        min={1}
                        max={5}
                        className="input num w-16"
                        value={row.setup.rating ?? ''}
                        onChange={(e) =>
                          store.updateComparisonSetup(row.setup.id, {
                            rating: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                      />
                    </td>
                    <td className="num">{fmtMoney(row.inferenceMonthlyCost)}</td>
                    <td className="num">{fmtMoney(row.embeddingCostFirstMonth, 2)}</td>
                    <td className="num font-semibold">{fmtMoney(row.chatbotCost)}</td>
                    <td className="num">{fmtMoney(row.humanCost)}</td>
                    <td
                      className="num font-semibold"
                      style={{ color: row.savings < 0 ? 'rgb(var(--danger))' : undefined }}
                    >
                      {fmtMoney(row.savings)}
                    </td>
                    <td className="num">{fmtPct(row.savingsPct)}</td>
                    <td className="num" style={{ color: neg ? 'rgb(var(--danger))' : 'rgb(var(--accent))' }}>
                      {fmtMoney(row.differenceVsBaseline)}
                    </td>
                    <td>
                      <button
                        className="btn-ghost btn text-xs"
                        onClick={() => store.setBaseline(row.setup.id)}
                      >
                        {isBaseline ? '★ baseline' : 'set'}
                      </button>
                    </td>
                    <td className="whitespace-nowrap">
                      <button className="btn-ghost btn text-xs" onClick={() => duplicate(row.setup)}>
                        Duplicate
                      </button>
                      <button className="btn-ghost btn text-xs" onClick={() => remove(row.setup)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs" style={{ color: 'rgb(var(--mute))' }}>
          The <em>rating</em> and <em>notes</em> fields are your own quality judgement — they're never used in the calculations.
        </p>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="Chatbot cost vs savings">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => fmtMoney(v, 0)} tick={{ fontSize: 11 }} width={80} />
                <RTooltip formatter={(v: number) => fmtMoney(v)} />
                <Legend />
                <Bar dataKey="chatbot" name="Chatbot ($/mo)" fill="#2a9869" />
                <Bar dataKey="savings" name="Savings ($/mo)" fill="#7ba6c0">
                  {chartData.map((_, i) => (
                    <Cell key={i} fill="#7ba6c0" />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Monthly cost over 12 months" subtitle="Month 1 includes the one-time RAG embedding.">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyLine}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => fmtMoney(v, 0)} tick={{ fontSize: 11 }} width={80} />
                <RTooltip formatter={(v: number) => fmtMoney(v)} />
                <Legend />
                {result.rows.map((r, i) => (
                  <Line
                    key={r.setup.id}
                    type="monotone"
                    dataKey={r.setup.name}
                    strokeWidth={2}
                    stroke={PALETTE[i % PALETTE.length]}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <SavedComparisons />
      {toast}
    </div>
  );
}

const PALETTE = ['#2a9869', '#7ba6c0', '#e3756a', '#a781d1', '#f0b840', '#4a7fb5'];

function ModelSelect({
  kind,
  value,
  onChange,
}: {
  kind: 'llm' | 'embedding';
  value: string;
  onChange: (v: string) => void;
}) {
  const store = useStore();
  const starred = kind === 'llm' ? store.prefs.starredLlmIds : store.prefs.starredEmbeddingIds;
  const list = kind === 'llm' ? store.llmModels : store.embeddingModels;
  const visible = list.filter((m) => !m.hidden);
  const starSet = new Set(starred);
  const starredModels = visible.filter((m) => starSet.has(m.id));
  const others = visible.filter((m) => !starSet.has(m.id));
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value)}>
      {starredModels.length > 0 && (
        <optgroup label="★ My models">
          {starredModels.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label={kind === 'llm' ? 'All LLM models' : 'All embedding models'}>
        {others.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </optgroup>
    </select>
  );
}

function setupName(result: ReturnType<typeof runComparison>, id?: string) {
  return result.rows.find((r) => r.setup.id === id)?.setup.name ?? '—';
}

function SavedComparisons() {
  const store = useStore();
  const { show, toast } = useLocalToast();
  const [name, setName] = useState('');

  return (
    <Card title="Saved comparisons" subtitle="Save up to 20 comparisons locally. Shareable via the header's 🔗 Share button.">
      <div className="mb-3 flex items-center gap-2">
        <input
          className="input"
          placeholder="e.g. Q1 vendor review"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          className="btn-primary btn"
          disabled={!name.trim()}
          onClick={() => {
            store.saveComparison(name.trim());
            setName('');
            show('Comparison saved');
          }}
        >
          Save current
        </button>
      </div>
      {store.savedComparisons.length === 0 ? (
        <p className="text-sm" style={{ color: 'rgb(var(--mute))' }}>
          No saved comparisons yet.
        </p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Last edited</th>
              <th>Setups</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {store.savedComparisons.map((c) => (
              <tr key={c.id}>
                <td>
                  <input
                    className="input"
                    value={c.name}
                    onChange={(e) => store.renameSavedComparison(c.id, e.target.value)}
                  />
                </td>
                <td className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
                  {new Date(c.savedAt).toLocaleString()}
                </td>
                <td>{c.setups.length}</td>
                <td className="whitespace-nowrap">
                  <button className="btn-ghost btn text-xs" onClick={() => store.loadComparison(c.id)}>
                    Load
                  </button>
                  <button className="btn-ghost btn text-xs" onClick={() => store.deleteSavedComparison(c.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {toast}
    </Card>
  );
}
