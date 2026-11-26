import { useState, type ClipboardEvent } from 'react';
import { useStore } from '../store';
import { Badge, useLocalToast } from './primitives';
import type { EmbeddingModel, LLMModel } from '../engine/types';

type Tab = 'llm' | 'embedding';

export function ManageModelsPanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('llm');
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ background: 'rgb(0 0 0 / 0.5)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-xl p-5 shadow-2xl"
        style={{ background: 'rgb(var(--surface-0))', maxHeight: '92vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Manage models</h2>
            <p className="mt-1 text-sm" style={{ color: 'rgb(var(--mute))' }}>
              A new model dropped? Add it here with a name and its price. Your custom models
              appear in every dropdown (Inference, Compare, Cost Savings) and in the Excel
              export. They're saved to your browser only — nothing goes to a server.
            </p>
          </div>
          <button className="btn-ghost btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="mb-4 flex items-center gap-1 rounded-xl p-1" style={{ background: 'rgb(var(--surface-2))' }}>
          <button
            role="tab"
            aria-selected={tab === 'llm'}
            className="tab-button flex-1"
            onClick={() => setTab('llm')}
          >
            🧠 LLM models
          </button>
          <button
            role="tab"
            aria-selected={tab === 'embedding'}
            className="tab-button flex-1"
            onClick={() => setTab('embedding')}
          >
            🔎 Embedding models
          </button>
        </div>

        {tab === 'llm' ? <LlmModelsTable /> : <EmbeddingModelsTable />}
      </div>
    </div>
  );
}

function LlmModelsTable() {
  const models = useStore((s) => s.llmModels);
  const updateLlmModel = useStore((s) => s.updateLlmModel);
  const deleteLlmModel = useStore((s) => s.deleteLlmModel);
  const addLlmModel = useStore((s) => s.addLlmModel);
  const toggleHidden = useStore((s) => s.toggleLlmHidden);
  const resetDefaults = useStore((s) => s.resetDefaults);
  const { show, toast } = useLocalToast();

  const [newModel, setNewModel] = useState({ name: '', provider: 'Custom', input: 0, output: 0 });

  const add = () => {
    if (!newModel.name.trim()) return;
    if (models.some((m) => m.name.trim() === newModel.name.trim())) {
      show('A model with that name already exists');
      return;
    }
    const id = `custom-${Date.now().toString(36)}`;
    addLlmModel({
      id,
      name: newModel.name.trim(),
      provider: newModel.provider || 'Custom',
      input: Number(newModel.input),
      output: Number(newModel.output),
    });
    setNewModel({ name: '', provider: 'Custom', input: 0, output: 0 });
  };

  const duplicate = (m: LLMModel) => {
    const id = `custom-${Date.now().toString(36)}`;
    addLlmModel({ ...m, id, name: `${m.name} (copy)`, custom: true });
  };

  const del = (m: LLMModel) => {
    deleteLlmModel(m.id);
    show(`Deleted “${m.name}”`, {
      label: 'Undo',
      run: () => addLlmModel(m),
    });
  };

  const exportCsv = () => {
    const rows = [
      ['name', 'provider', 'input', 'output', 'cache_hit', 'hidden'],
      ...models.map((m) => [
        m.name,
        m.provider,
        String(m.input),
        String(m.output),
        String(m.cache_hit ?? ''),
        String(!!m.hidden),
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\n');
    downloadFile(csv, 'llm-models.csv', 'text/csv');
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const data = e.clipboardData.getData('text');
    if (!data || !data.includes('\t')) return;
    e.preventDefault();
    const lines = data.split(/\n/).map((l) => l.split('\t')).filter((cols) => cols[0]?.trim());
    let added = 0;
    for (const cols of lines) {
      const [name, input, output] = cols;
      if (!name || !input || !output) continue;
      if (models.some((m) => m.name.trim() === name.trim())) continue;
      addLlmModel({
        id: `custom-${Date.now().toString(36)}-${added}`,
        name: name.trim(),
        provider: 'Pasted',
        input: Number(input),
        output: Number(output),
        custom: true,
      });
      added++;
    }
    show(`Added ${added} models from clipboard`);
  };

  return (
    <div>
      {/* Prominent "Add a model" card at the top */}
      <section
        className="mb-5 rounded-xl p-4"
        style={{
          background: 'rgb(var(--accent) / 0.08)',
          border: '1px solid rgb(var(--accent) / 0.2)',
        }}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold" style={{ color: 'rgb(var(--accent))' }}>
              + Add a new model
            </div>
            <div className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
              Prices are USD per 1 million tokens.
            </div>
          </div>
          <span
            className="chip text-[11px]"
            style={{ background: 'rgb(var(--surface-0))', color: 'rgb(var(--mute))' }}
            title="Coming in v2.1 — paste a provider's model page URL and we'll auto-fill the price."
          >
            Add from URL · coming in v2.1
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <label className="col-span-2 flex flex-col gap-1 text-xs">
            <span style={{ color: 'rgb(var(--mute))' }}>Model name</span>
            <input
              className="input"
              placeholder="e.g. GPT-6.3 Nova"
              value={newModel.name}
              onChange={(e) => setNewModel({ ...newModel, name: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span style={{ color: 'rgb(var(--mute))' }}>Provider</span>
            <input
              className="input"
              placeholder="OpenAI, Anthropic…"
              value={newModel.provider}
              onChange={(e) => setNewModel({ ...newModel, provider: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span style={{ color: 'rgb(var(--mute))' }}>Input $ / 1M</span>
            <input
              type="number"
              className="input num"
              step={0.01}
              placeholder="e.g. 3"
              value={newModel.input || ''}
              onChange={(e) => setNewModel({ ...newModel, input: Number(e.target.value) })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span style={{ color: 'rgb(var(--mute))' }}>Output $ / 1M</span>
            <input
              type="number"
              className="input num"
              step={0.01}
              placeholder="e.g. 15"
              value={newModel.output || ''}
              onChange={(e) => setNewModel({ ...newModel, output: Number(e.target.value) })}
            />
          </label>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button
            className="btn-primary btn"
            onClick={add}
            disabled={!newModel.name.trim() || newModel.input <= 0 || newModel.output <= 0}
          >
            + Add model
          </button>
          <button
            className="btn text-xs"
            onClick={() =>
              setNewModel({
                name: 'GPT-6.3 Nova',
                provider: 'OpenAI',
                input: 3,
                output: 15,
              })
            }
          >
            Fill example
          </button>
          <span className="ml-auto text-xs" style={{ color: 'rgb(var(--mute))' }}>
            Or <strong>paste rows</strong> from a spreadsheet below ↓
          </span>
        </div>
      </section>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold">All models</div>
        <div className="flex items-center gap-2">
          <button className="btn text-xs" onClick={exportCsv}>
            Export CSV
          </button>
          <button
            className="btn text-xs"
            onClick={() => {
              resetDefaults(true);
              show('Built-in models restored (custom kept)');
            }}
          >
            Reset to defaults
          </button>
        </div>
      </div>
      <p className="mb-2 text-xs" style={{ color: 'rgb(var(--mute))' }}>
        Built-in models can be hidden but not edited (edit creates a custom copy). Prices are $ per 1M tokens.
      </p>

      <table className="table">
        <thead>
          <tr>
            <th>Model</th>
            <th className="num">Input $ / 1M</th>
            <th className="num">Output $ / 1M</th>
            <th className="num">Cache hit $</th>
            <th>Visible</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {models.map((m) => (
            <tr key={m.id}>
              <td>
                <div className="font-medium">{m.name}</div>
                <div className="flex items-center gap-1 text-xs" style={{ color: 'rgb(var(--mute))' }}>
                  <span>{m.provider}</span>
                  {m.reference && <Badge variant="muted">reference</Badge>}
                  {m.custom && <Badge variant="accent">custom</Badge>}
                </div>
              </td>
              <td className="num">
                <input
                  type="number"
                  className="input num w-24"
                  value={m.input}
                  step={0.01}
                  disabled={!m.custom}
                  onChange={(e) => updateLlmModel(m.id, { input: Number(e.target.value) })}
                />
              </td>
              <td className="num">
                <input
                  type="number"
                  className="input num w-24"
                  value={m.output}
                  step={0.01}
                  disabled={!m.custom}
                  onChange={(e) => updateLlmModel(m.id, { output: Number(e.target.value) })}
                />
              </td>
              <td className="num">
                <input
                  type="number"
                  className="input num w-24"
                  value={m.cache_hit ?? 0}
                  step={0.01}
                  disabled={!m.custom}
                  onChange={(e) => updateLlmModel(m.id, { cache_hit: Number(e.target.value) })}
                />
              </td>
              <td>
                <input
                  type="checkbox"
                  checked={!m.hidden}
                  onChange={() => toggleHidden(m.id)}
                  aria-label={`Show ${m.name}`}
                />
              </td>
              <td className="whitespace-nowrap">
                <button className="btn-ghost btn text-xs" onClick={() => duplicate(m)}>
                  Duplicate
                </button>
                {m.custom && (
                  <button className="btn-ghost btn text-xs" onClick={() => del(m)}>
                    Delete
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="surface-2 mt-5 p-3">
        <div className="mb-2 text-sm font-semibold">Paste from spreadsheet</div>
        <p className="mb-2 text-xs" style={{ color: 'rgb(var(--mute))' }}>
          Add many models at once. Paste rows copied from Excel/Sheets in this exact order:{' '}
          <code>Name&nbsp;&nbsp;Input&nbsp;&nbsp;Output</code> (tab-separated).
        </p>
        <textarea className="textarea" rows={3} placeholder="Paste here…" onPaste={handlePaste} />
      </div>
      {toast}
    </div>
  );
}

function EmbeddingModelsTable() {
  const models = useStore((s) => s.embeddingModels);
  const updateModel = useStore((s) => s.updateEmbeddingModel);
  const deleteModel = useStore((s) => s.deleteEmbeddingModel);
  const addModel = useStore((s) => s.addEmbeddingModel);
  const toggleHidden = useStore((s) => s.toggleEmbeddingHidden);
  const { show, toast } = useLocalToast();

  const [newModel, setNewModel] = useState({ name: '', provider: 'Custom', price: 0, note: '' });

  const add = () => {
    if (!newModel.name.trim()) return;
    if (models.some((m) => m.name.trim() === newModel.name.trim())) {
      show('A model with that name already exists');
      return;
    }
    const id = `custom-emb-${Date.now().toString(36)}`;
    addModel({
      id,
      name: newModel.name.trim(),
      provider: newModel.provider || 'Custom',
      price: Number(newModel.price),
      note: newModel.note || undefined,
    });
    setNewModel({ name: '', provider: 'Custom', price: 0, note: '' });
  };

  const del = (m: EmbeddingModel) => {
    deleteModel(m.id);
    show(`Deleted “${m.name}”`, { label: 'Undo', run: () => addModel(m) });
  };

  return (
    <div>
      <section
        className="mb-5 rounded-xl p-4"
        style={{
          background: 'rgb(var(--accent) / 0.08)',
          border: '1px solid rgb(var(--accent) / 0.2)',
        }}
      >
        <div className="mb-2">
          <div className="text-sm font-semibold" style={{ color: 'rgb(var(--accent))' }}>
            + Add a new embedding model
          </div>
          <div className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
            Prices are USD per 1 million tokens.
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <label className="col-span-2 flex flex-col gap-1 text-xs">
            <span style={{ color: 'rgb(var(--mute))' }}>Model name</span>
            <input
              className="input"
              placeholder="e.g. text-embedding-4"
              value={newModel.name}
              onChange={(e) => setNewModel({ ...newModel, name: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span style={{ color: 'rgb(var(--mute))' }}>Provider</span>
            <input
              className="input"
              placeholder="OpenAI, Voyage AI…"
              value={newModel.provider}
              onChange={(e) => setNewModel({ ...newModel, provider: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span style={{ color: 'rgb(var(--mute))' }}>$ / 1M tokens</span>
            <input
              type="number"
              className="input num"
              step={0.01}
              placeholder="e.g. 0.08"
              value={newModel.price || ''}
              onChange={(e) => setNewModel({ ...newModel, price: Number(e.target.value) })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span style={{ color: 'rgb(var(--mute))' }}>Note (optional)</span>
            <input
              className="input"
              placeholder="e.g. Next-gen"
              value={newModel.note}
              onChange={(e) => setNewModel({ ...newModel, note: e.target.value })}
            />
          </label>
        </div>
        <div className="mt-3">
          <button
            className="btn-primary btn"
            onClick={add}
            disabled={!newModel.name.trim() || newModel.price <= 0}
          >
            + Add model
          </button>
        </div>
      </section>

      <div className="mb-2 text-sm font-semibold">All embedding models</div>
      <table className="table">
        <thead>
          <tr>
            <th>Provider</th>
            <th>Model</th>
            <th className="num">$ / 1M tokens</th>
            <th>Note</th>
            <th>Visible</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {models.map((m) => (
            <tr key={m.id}>
              <td className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
                {m.provider}
              </td>
              <td className="font-medium">
                {m.name}{' '}
                {m.custom && <Badge variant="accent">custom</Badge>}
              </td>
              <td className="num">
                <input
                  type="number"
                  className="input num w-24"
                  value={m.price}
                  step={0.01}
                  disabled={!m.custom}
                  onChange={(e) => updateModel(m.id, { price: Number(e.target.value) })}
                />
              </td>
              <td className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
                {m.note}
              </td>
              <td>
                <input
                  type="checkbox"
                  checked={!m.hidden}
                  onChange={() => toggleHidden(m.id)}
                  aria-label={`Show ${m.name}`}
                />
              </td>
              <td>
                {m.custom && (
                  <button className="btn-ghost btn text-xs" onClick={() => del(m)}>
                    Delete
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {toast}
    </div>
  );
}

function downloadFile(contents: string, filename: string, type: string) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
