import { useMemo, useState } from 'react';
import { useIsMobile } from '../../hooks/useMediaQuery';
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
import { fmtMoney, fmtPct, runComparison, type ComparisonSetup, type ComparisonRow } from '../../engine';
import { useStore } from '../../store';
import { Badge, Card, useLocalToast } from '../primitives';

const QUICK_STARTS: Array<{ id: string; label: string; make: () => ComparisonSetup[] }> = [
  {
    id: 'reference-vs-claude',
    label: 'GPT vs Claude',
    make: () => [
      { id: 'q1-ref', name: 'GPT-4o mini + text-embedding-3-large', llmModelId: 'gpt-4o-mini', embeddingModelId: 'text-embedding-3-large', discountPct: 0 },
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
  const isMobile = useIsMobile();

  const context = useMemo(
    () => ({
      inference: store.inference,
      embedding: store.embedding,
      savings: store.savings,
      llmModels: store.llmModels,
      embeddingModels: store.embeddingModels,
      baselineId: store.comparison.baselineId,
    }),
    [store.inference, store.embedding, store.savings, store.llmModels, store.embeddingModels, store.comparison.baselineId],
  );

  const result = useMemo(() => runComparison(store.comparison.setups, context), [store.comparison.setups, context]);

  const budget = store.comparison.monthlyBudgetCap;
  const cheapestWithinBudget = budget
    ? result.rows.filter((r) => r.chatbotCost <= budget).sort((a, b) => a.chatbotCost - b.chatbotCost)[0]
    : undefined;

  const addSetup = () => {
    const id = `setup-${Date.now().toString(36)}`;
    store.addComparisonSetup({
      id,
      name: `Setup ${store.comparison.setups.length + 1}`,
      llmModelId: store.llmModels[0]?.id ?? '',
      embeddingModelId: store.embeddingModels[0]?.id ?? '',
      discountPct: 0,
    });
    show('Setup added — edit the card');
  };

  const chartData = result.rows.map((r) => ({
    name: r.setup.name,
    chatbot: r.chatbotCost,
    savings: Math.max(0, r.savings),
  }));

  const monthlyLine = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, i) => `M${i + 1}`);
    return months.map((m, idx) => {
      const row: any = { month: m };
      result.rows.forEach((r) => {
        const value = idx === 0 ? r.inferenceMonthlyCost + r.embeddingCostFirstMonth : r.inferenceMonthlyCost + r.embeddingCostOngoing;
        row[r.setup.name] = Math.round(value * 100) / 100;
      });
      return row;
    });
  }, [result.rows]);

  const recommendation = useMemo(() => pickRecommendation(result.rows, budget), [result.rows, budget]);

  return (
    <div className="flex flex-col gap-5">
      {/* Top strip: quick starts + add setup */}
      <Card
        title="Side-by-side comparison"
        subtitle="Model one workload across several LLM + embedding setups. 2–6 cards side by side."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_STARTS.map((qs) => (
              <button
                key={qs.id}
                className="btn text-xs"
                onClick={() => store.setComparison(qs.make(), qs.make()[0].id)}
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
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2">
            <span style={{ color: 'rgb(var(--mute))' }}>Budget cap / month:</span>
            <input
              type="number"
              className="input num w-28"
              placeholder="optional"
              value={budget ?? ''}
              onChange={(e) => store.setBudgetCap(e.target.value ? Number(e.target.value) : undefined)}
            />
          </label>
          {result.cheapestId && (
            <Badge variant="accent">
              Lowest cost: {setupName(result.rows, result.cheapestId)}
            </Badge>
          )}
          {result.highestSavingsId && (
            <Badge variant="accent">
              Highest savings: {setupName(result.rows, result.highestSavingsId)}
            </Badge>
          )}
          {cheapestWithinBudget && (
            <Badge variant="muted">
              Cheapest within budget: {cheapestWithinBudget.setup.name}
            </Badge>
          )}
        </div>

        {recommendation && (
          <div
            className="mt-4 rounded-lg px-4 py-3 text-sm"
            style={{
              background: 'rgb(var(--accent) / 0.08)',
              border: '1px solid rgb(var(--accent) / 0.2)',
              color: 'rgb(var(--ink))',
            }}
          >
            <span className="font-semibold" style={{ color: 'rgb(var(--accent))' }}>
              💡 Recommended:
            </span>{' '}
            <RichRecommendation parts={recommendation} />
          </div>
        )}
      </Card>

      {/* Setup cards — side-by-side responsive grid */}
      <div
        className="grid gap-4"
        style={{
          gridTemplateColumns: `repeat(auto-fit, minmax(300px, 1fr))`,
        }}
      >
        {result.rows.map((row) => (
          <SetupCard
            key={row.setup.id}
            row={row}
            isBaseline={row.setup.id === store.comparison.baselineId}
            isCheapest={row.setup.id === result.cheapestId}
            isHighestSavings={row.setup.id === result.highestSavingsId}
            inBudget={budget != null && row.chatbotCost <= budget}
          />
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="Chatbot cost vs savings per setup">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => fmtMoney(v, 0)} tick={{ fontSize: 11 }} width={80} />
                <RTooltip formatter={(v: number) => fmtMoney(v)} />
                {!isMobile && <Legend />}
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
                {!isMobile && <Legend />}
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

function SetupCard({
  row,
  isBaseline,
  isCheapest,
  isHighestSavings,
  inBudget,
}: {
  row: ComparisonRow;
  isBaseline: boolean;
  isCheapest: boolean;
  isHighestSavings: boolean;
  inBudget: boolean;
}) {
  const store = useStore();
  const { show, toast } = useLocalToast();
  const [overridesOpen, setOverridesOpen] = useState(false);

  const duplicate = () => {
    const id = `setup-${Date.now().toString(36)}`;
    store.addComparisonSetup({ ...row.setup, id, name: `${row.setup.name} (copy)` });
    show('Setup duplicated');
  };

  const remove = () => {
    const snapshot = row.setup;
    store.removeComparisonSetup(row.setup.id);
    show(`Removed "${snapshot.name}"`, {
      label: 'Undo',
      run: () => store.addComparisonSetup(snapshot),
    });
  };

  const negativeSavings = row.savings < 0;
  const vsBaselineCheaper = row.differenceVsBaseline < -0.005;
  const vsBaselinePricier = row.differenceVsBaseline > 0.005;

  return (
    <article
      className="surface relative flex flex-col gap-3 p-4"
      style={{
        borderColor: isBaseline ? 'rgb(var(--accent))' : undefined,
        borderWidth: isBaseline ? '2px' : '1px',
      }}
    >
      {/* Badges row */}
      <div className="flex flex-wrap items-center gap-1">
        {isBaseline && <Badge variant="accent">★ baseline</Badge>}
        {isCheapest && !isBaseline && <Badge variant="accent">lowest cost</Badge>}
        {isHighestSavings && !isBaseline && <Badge variant="accent">highest savings</Badge>}
        {inBudget && !isBaseline && !isCheapest && <Badge variant="muted">within budget</Badge>}
        {negativeSavings && <Badge variant="danger">negative savings</Badge>}
        {row.warning && <Badge variant="warn">{row.warning}</Badge>}
      </div>

      {/* Editable name */}
      <input
        className="input text-base font-semibold"
        value={row.setup.name}
        aria-label="Setup name"
        onChange={(e) => store.updateComparisonSetup(row.setup.id, { name: e.target.value })}
      />

      {/* Model pickers */}
      <div className="flex flex-col gap-2">
        <label className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
          LLM model
        </label>
        <ModelSelect
          kind="llm"
          value={row.setup.llmModelId}
          onChange={(v) => store.updateComparisonSetup(row.setup.id, { llmModelId: v })}
        />
        <label className="mt-1 text-xs" style={{ color: 'rgb(var(--mute))' }}>
          Embedding model
        </label>
        <ModelSelect
          kind="embedding"
          value={row.setup.embeddingModelId}
          onChange={(v) => store.updateComparisonSetup(row.setup.id, { embeddingModelId: v })}
        />
      </div>

      {/* Key metrics block */}
      <div className="grid grid-cols-2 gap-2">
        <Metric label="Chatbot / mo" value={fmtMoney(row.chatbotCost)} big primary />
        <Metric
          label="Savings / mo"
          value={fmtMoney(row.savings)}
          big
          color={negativeSavings ? 'danger' : 'accent'}
        />
        <Metric label="Savings %" value={fmtPct(row.savingsPct)} />
        <Metric
          label="Δ vs baseline"
          value={isBaseline ? '—' : fmtMoney(row.differenceVsBaseline)}
          color={isBaseline ? undefined : vsBaselineCheaper ? 'accent' : vsBaselinePricier ? 'danger' : undefined}
        />
      </div>

      {/* Breakdown */}
      <div className="rounded-lg p-2.5 text-xs" style={{ background: 'rgb(var(--surface-2))' }}>
        <div className="mb-1 flex items-center justify-between">
          <span style={{ color: 'rgb(var(--mute))' }}>Inference</span>
          <span className="num">{fmtMoney(row.inferenceMonthlyCost)}</span>
        </div>
        <div className="mb-1 flex items-center justify-between">
          <span style={{ color: 'rgb(var(--mute))' }}>Embedding (1st month)</span>
          <span className="num">{fmtMoney(row.embeddingCostFirstMonth, 2)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span style={{ color: 'rgb(var(--mute))' }}>Human alternative</span>
          <span className="num">{fmtMoney(row.humanCost)}</span>
        </div>
      </div>

      {/* Discount + rating */}
      <div className="flex items-center gap-2 text-xs">
        <label className="flex flex-1 items-center gap-1">
          <span style={{ color: 'rgb(var(--mute))' }}>Discount</span>
          <input
            type="number"
            step={1}
            min={0}
            max={100}
            className="input num w-16"
            value={Math.round((row.setup.discountPct ?? 0) * 100)}
            onChange={(e) =>
              store.updateComparisonSetup(row.setup.id, {
                discountPct: Math.max(0, Math.min(100, Number(e.target.value))) / 100,
              })
            }
          />
          <span>%</span>
        </label>
        <label className="flex flex-1 items-center gap-1">
          <span style={{ color: 'rgb(var(--mute))' }}>Rating</span>
          <input
            type="number"
            min={1}
            max={5}
            className="input num w-14"
            value={row.setup.rating ?? ''}
            onChange={(e) =>
              store.updateComparisonSetup(row.setup.id, {
                rating: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          />
        </label>
      </div>

      {/* Overrides (collapsed) */}
      <div>
        <button
          type="button"
          className="btn-ghost btn w-full justify-start text-xs"
          onClick={() => setOverridesOpen(!overridesOpen)}
        >
          {overridesOpen ? '▾' : '▸'} Per-setup overrides
        </button>
        {overridesOpen && (
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            <label className="flex flex-col gap-1">
              <span style={{ color: 'rgb(var(--mute))' }}>Prompt caching %</span>
              <input
                type="number"
                className="input num"
                value={Math.round((row.setup.promptCachingPct ?? 0) * 100)}
                onChange={(e) =>
                  store.updateComparisonSetup(row.setup.id, {
                    promptCachingPct: Math.max(0, Math.min(100, Number(e.target.value))) / 100,
                  })
                }
              />
            </label>
            <label className="flex flex-col gap-1">
              <span style={{ color: 'rgb(var(--mute))' }}>Output tokens</span>
              <input
                type="number"
                className="input num"
                value={row.setup.outputTokensOverride ?? ''}
                placeholder="(default)"
                onChange={(e) =>
                  store.updateComparisonSetup(row.setup.id, {
                    outputTokensOverride: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
            </label>
            <label className="col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={!!row.setup.batchApi}
                onChange={(e) => store.updateComparisonSetup(row.setup.id, { batchApi: e.target.checked })}
              />
              <span>Batch API (50% off, async)</span>
            </label>
            <label className="col-span-2 flex flex-col gap-1">
              <span style={{ color: 'rgb(var(--mute))' }}>Notes</span>
              <textarea
                className="textarea text-xs"
                rows={2}
                placeholder="Your own quality judgment, risks, etc. (not used in calculations)"
                value={row.setup.notes ?? ''}
                onChange={(e) => store.updateComparisonSetup(row.setup.id, { notes: e.target.value })}
              />
            </label>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="mt-auto flex items-center gap-1 pt-2">
        {!isBaseline ? (
          <button
            className="btn-ghost btn text-xs"
            onClick={() => store.setBaseline(row.setup.id)}
            aria-label="Set as baseline"
          >
            Set baseline
          </button>
        ) : (
          <span className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
            This is the baseline
          </span>
        )}
        <span className="ml-auto flex gap-1">
          <button className="btn-ghost btn text-xs" onClick={duplicate} aria-label="Duplicate setup">
            Duplicate
          </button>
          <button
            className="btn-ghost btn text-xs"
            onClick={remove}
            aria-label="Remove setup"
            style={{ color: 'rgb(var(--danger))' }}
          >
            Remove
          </button>
        </span>
      </div>
      {toast}
    </article>
  );
}

function Metric({
  label,
  value,
  big,
  color,
  primary,
}: {
  label: string;
  value: string;
  big?: boolean;
  color?: 'accent' | 'danger';
  primary?: boolean;
}) {
  const fg = color === 'accent' ? 'rgb(var(--accent))' : color === 'danger' ? 'rgb(var(--danger))' : 'rgb(var(--ink))';
  return (
    <div
      className="rounded-lg p-2"
      style={{
        background: primary ? 'rgb(var(--accent) / 0.08)' : 'rgb(var(--surface-2))',
      }}
    >
      <div className="text-[10px] uppercase tracking-wide" style={{ color: 'rgb(var(--mute))' }}>
        {label}
      </div>
      <div className={`num headline-num ${big ? 'text-base' : 'text-sm'} mt-0.5`} style={{ color: fg }}>
        {value}
      </div>
    </div>
  );
}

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
    <select className="select text-xs" value={value} onChange={(e) => onChange(e.target.value)}>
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

function setupName(rows: ComparisonRow[], id?: string) {
  return rows.find((r) => r.setup.id === id)?.setup.name ?? '—';
}

type RecoPart = { kind: 'text'; text: string } | { kind: 'bold'; text: string };

function pickRecommendation(rows: ComparisonRow[], budget?: number): RecoPart[] | null {
  if (rows.length < 2) return null;
  const inBudget = budget ? rows.filter((r) => r.chatbotCost <= budget) : rows;
  if (inBudget.length === 0) {
    return [
      { kind: 'text', text: 'None of your setups fit the budget cap. Raise the cap or pick a cheaper LLM/embedding combo.' },
    ];
  }
  const ranked = [...inBudget].sort((a, b) => b.savings - a.savings || a.chatbotCost - b.chatbotCost);
  const winner = ranked[0];
  const runnerUp = ranked[1];
  const cheapest = [...rows].sort((a, b) => a.chatbotCost - b.chatbotCost)[0];

  if (winner.savings < 0) {
    return [
      { kind: 'text', text: 'All setups cost more than human agents at this volume. Consider raising volume or picking cheaper models.' },
    ];
  }

  const parts: RecoPart[] = [];
  parts.push({ kind: 'bold', text: winner.setup.name });
  parts.push({ kind: 'text', text: ` — ${fmtMoney(winner.savings)}/mo savings (${fmtPct(winner.savingsPct)}).` });
  if (runnerUp && runnerUp.setup.id !== winner.setup.id) {
    const delta = winner.savings - runnerUp.savings;
    if (delta < 5) {
      parts.push({ kind: 'text', text: ' Close call with ' });
      parts.push({ kind: 'bold', text: runnerUp.setup.name });
      parts.push({ kind: 'text', text: ` — only ${fmtMoney(delta)}/mo apart.` });
    }
  }
  if (cheapest.setup.id !== winner.setup.id && cheapest.chatbotCost < winner.chatbotCost * 0.5) {
    parts.push({ kind: 'text', text: ' If budget trumps savings, pick ' });
    parts.push({ kind: 'bold', text: cheapest.setup.name });
    parts.push({ kind: 'text', text: ` at ${fmtMoney(cheapest.chatbotCost)}/mo.` });
  }
  return parts;
}

function RichRecommendation({ parts }: { parts: RecoPart[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.kind === 'bold' ? (
          <strong key={i}>{p.text}</strong>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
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
