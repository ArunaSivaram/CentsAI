import { useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts';
import type { EmbeddingResult, InferenceResult, SavingsResult } from '../../engine/types';
import { fmtInt, fmtMoney, fmtNum, fmtPct, calcSavings } from '../../engine';
import { useStore } from '../../store';
import { Badge, Card, LabelRow, NumberInput, Toggle } from '../primitives';

export function SavingsTab({
  inference,
  embedding,
  savings,
}: {
  inference: InferenceResult;
  embedding: EmbeddingResult;
  savings: SavingsResult;
}) {
  const store = useStore();
  const [showRealism, setShowRealism] = useState(false);
  const [showCurrency, setShowCurrency] = useState(false);

  const perModel = useMemo(() => {
    return inference.perModel
      .map((m) => {
        const s = calcSavings(
          { ...store.savings, chatbotModelId: m.model.id },
          inference,
          embedding,
        );
        return {
          model: m.model,
          inference: m.costPerMonth,
          chatbot: s.chatbotMonthlyCost,
          saving: s.monthlySavings,
          pct: s.savingsPct,
        };
      })
      .sort((a, b) => a.chatbot - b.chatbot);
  }, [inference, embedding, store.savings]);

  const chartData = [
    { name: 'Human agents', value: savings.humanMonthlyCost, fill: '#7ba6c0' },
    { name: 'RAG chatbot', value: savings.chatbotMonthlyCost, fill: '#2a9869' },
  ];

  const headlineColor = savings.monthlySavings >= 0 ? 'rgb(var(--accent))' : 'rgb(var(--danger))';

  return (
    <div className="flex flex-col gap-5">
      <header className="surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Cost savings dashboard</h2>
            <p className="text-sm" style={{ color: 'rgb(var(--mute))' }}>
              The cost-benefit case a PM presents to stakeholders: recurring unit economics only.
              Development, MLOps, monitoring, compliance and redundancy are excluded.
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-wide" style={{ color: 'rgb(var(--mute))' }}>
              Monthly savings
            </div>
            <div className="headline-num text-4xl" style={{ color: headlineColor }}>
              {fmtMoney(savings.monthlySavings)}
            </div>
            <div className="text-sm" style={{ color: 'rgb(var(--mute))' }}>
              {fmtPct(savings.savingsPct)} · {fmtMoney(savings.annualSavings)}/yr
            </div>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="Human agents">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <LabelRow label="User queries per day" hint="Linked to Inference.">
              <NumberInput
                value={store.savings.queriesPerDay}
                yellow
                onChange={(n) => store.updateSavings({ queriesPerDay: n })}
              />
            </LabelRow>
            <LabelRow label="Queries handled per agent per day">
              <NumberInput
                value={store.savings.queriesPerAgentPerDay}
                yellow
                onChange={(n) => store.updateSavings({ queriesPerAgentPerDay: n })}
              />
            </LabelRow>
            <LabelRow label="Days per month">
              <NumberInput
                value={store.savings.daysPerMonth}
                yellow
                onChange={(n) => store.updateSavings({ daysPerMonth: n })}
              />
            </LabelRow>
            <div>
              <div className="label">Agents required</div>
              <div className="headline-num mt-1 text-xl">
                {fmtNum(savings.agentsRequired, store.savings.roundAgentsUp ? 0 : 2)}
              </div>
              <Toggle
                checked={store.savings.roundAgentsUp}
                onChange={(v) => store.updateSavings({ roundAgentsUp: v })}
                label="Round up to whole people"
              />
            </div>
          </div>

          <div className="mt-4 surface-2 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold">Total monthly expense of human agents</span>
              <button className="btn-ghost btn text-xs" onClick={() => setShowCurrency(!showCurrency)}>
                {showCurrency ? 'Hide' : 'Currency helper'}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <LabelRow label="Salary per agent (USD)">
                <NumberInput
                  value={store.savings.salaryPerAgent}
                  yellow
                  onChange={(n) => store.updateSavings({ salaryPerAgent: n })}
                />
              </LabelRow>
              <LabelRow label="Admin cost per agent (USD)">
                <NumberInput
                  value={store.savings.adminCostPerAgent}
                  yellow
                  onChange={(n) => store.updateSavings({ adminCostPerAgent: n })}
                />
              </LabelRow>
              <div>
                <div className="label">Cost per agent / month</div>
                <div className="headline-num mt-1 text-xl">
                  {fmtMoney(savings.costPerAgentPerMonth)}
                </div>
              </div>
            </div>
            {showCurrency && <CurrencyHelper />}
            <div className="mt-3 text-sm">
              <span style={{ color: 'rgb(var(--mute))' }}>
                {fmtNum(savings.agentsRequired, store.savings.roundAgentsUp ? 0 : 2)} agents ×{' '}
                {fmtMoney(savings.costPerAgentPerMonth)} =
              </span>{' '}
              <strong>{fmtMoney(savings.humanMonthlyCost)} / month</strong>
            </div>
          </div>
        </Card>

        <Card title="RAG chatbot">
          <LabelRow
            label="Model used for the chatbot"
            hint="Default is the median-priced model — not too expensive, not too cheap."
          >
            <select
              className="select"
              value={store.savings.chatbotModelId || inference.medianModelId || ''}
              onChange={(e) => store.updateSavings({ chatbotModelId: e.target.value })}
            >
              {inference.perModel.map((m) => (
                <option key={m.model.id} value={m.model.id}>
                  {m.model.name} — {fmtMoney(m.costPerMonth)}/mo
                </option>
              ))}
            </select>
          </LabelRow>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <TileStat label="Inference cost" value={fmtMoney(savings.inferenceMonthlyCost)} />
            <TileStat
              label={store.savings.embeddingFirstMonth ? 'Embedding (first month)' : 'Embedding (ongoing)'}
              value={fmtMoney(savings.embeddingMonthlyCost, 2)}
            />
            <TileStat label="Total chatbot cost" value={fmtMoney(savings.chatbotMonthlyCost)} accent />
          </div>

          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v: number) => fmtMoney(v, 0)} tick={{ fontSize: 11 }} width={80} />
                <RTooltip formatter={(v: number) => fmtMoney(v)} />
                <Bar dataKey="value">
                  {chartData.map((d) => (
                    <Cell key={d.name} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 text-center text-sm">
            <span style={{ color: 'rgb(var(--mute))' }}>Gap =</span>{' '}
            <strong style={{ color: headlineColor }}>
              {fmtMoney(savings.monthlySavings)} / month
            </strong>{' '}
            <span style={{ color: 'rgb(var(--mute))' }}>({fmtPct(savings.savingsPct)})</span>
          </div>
        </Card>
      </div>

      <Card
        title="Optional realism inputs"
        subtitle="Default 0 so the class example reproduces exactly. Turn on when modelling production."
        action={
          <button className="btn-ghost btn text-xs" onClick={() => setShowRealism(!showRealism)}>
            {showRealism ? 'Hide' : 'Show'}
          </button>
        }
      >
        {showRealism && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <LabelRow
              label="Human escalation %"
              hint="Queries the bot can't resolve go to agents. 10–20% is common in production."
            >
              <NumberInput
                value={store.savings.humanEscalationPct * 100}
                onChange={(n) =>
                  store.updateSavings({ humanEscalationPct: Math.max(0, Math.min(100, n)) / 100 })
                }
              />
            </LabelRow>
            <LabelRow label="Other monthly running costs ($)" hint="Infra, vector DB, monitoring, MLOps.">
              <NumberInput
                value={store.savings.otherMonthlyCosts}
                onChange={(n) => store.updateSavings({ otherMonthlyCosts: n })}
              />
            </LabelRow>
            <LabelRow label="One-time build cost ($)">
              <NumberInput
                value={store.savings.oneTimeBuildCost}
                onChange={(n) => store.updateSavings({ oneTimeBuildCost: n })}
              />
            </LabelRow>
            <div>
              <div className="label">Payback period</div>
              <div className="headline-num mt-1 text-xl">
                {savings.paybackMonths != null
                  ? `${fmtNum(savings.paybackMonths, 1)} months`
                  : '—'}
              </div>
            </div>
          </div>
        )}
      </Card>

      <Card title="Savings by model"
        subtitle="Expensive models can produce negative savings at this volume. Those are shown in red.">
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Model</th>
                <th className="num">Inference / month</th>
                <th className="num">Chatbot / month</th>
                <th className="num">Savings / month</th>
                <th className="num">Savings %</th>
              </tr>
            </thead>
            <tbody>
              {perModel.map((r) => (
                <tr
                  key={r.model.id}
                  style={{
                    background:
                      r.saving < 0 ? 'rgb(var(--danger) / 0.06)' : undefined,
                  }}
                >
                  <td className="font-medium">{r.model.name}</td>
                  <td className="num">{fmtMoney(r.inference)}</td>
                  <td className="num">{fmtMoney(r.chatbot)}</td>
                  <td
                    className="num font-semibold"
                    style={{ color: r.saving < 0 ? 'rgb(var(--danger))' : undefined }}
                  >
                    {fmtMoney(r.saving)}
                  </td>
                  <td className="num">{fmtPct(r.pct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="What this number excludes" subtitle="Keep these in mind when presenting to stakeholders.">
        <ul className="ml-4 list-disc text-sm">
          <li>Development and infrastructure costs</li>
          <li>MLOps, monitoring and observability</li>
          <li>Compliance, data governance, security review</li>
          <li>Redundancy, backups, disaster recovery</li>
          <li>Human escalation on bot misses (toggle it on under realism inputs)</li>
        </ul>
        <div className="mt-3">
          <Badge variant="muted">{`Monthly volume: ${fmtInt(savings.monthlyVolume)} queries`}</Badge>
        </div>
      </Card>
    </div>
  );
}

function TileStat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="surface-2 p-3">
      <div className="label">{label}</div>
      <div
        className="headline-num mt-1 text-xl"
        style={{ color: accent ? 'rgb(var(--accent))' : undefined }}
      >
        {value}
      </div>
    </div>
  );
}

function CurrencyHelper() {
  const [currency, setCurrency] = useState<'INR' | 'SGD'>('INR');
  const [amount, setAmount] = useState(40000);
  const [rate, setRate] = useState(currency === 'INR' ? 83 : 1.34);
  const usd = amount / rate;
  return (
    <div className="mt-3 surface-2 p-3 text-xs">
      <div className="mb-1 font-medium">Convert local salary → USD</div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="select w-auto"
          value={currency}
          onChange={(e) => {
            const c = e.target.value as 'INR' | 'SGD';
            setCurrency(c);
            setRate(c === 'INR' ? 83 : 1.34);
          }}
        >
          <option value="INR">INR</option>
          <option value="SGD">SGD</option>
        </select>
        <input
          className="input num w-28"
          type="number"
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
        />
        <span>÷</span>
        <input
          className="input num w-20"
          type="number"
          step={0.01}
          value={rate}
          onChange={(e) => setRate(Number(e.target.value))}
        />
        <span>=</span>
        <strong className="num">{fmtMoney(usd, 2)} USD</strong>
      </div>
    </div>
  );
}
