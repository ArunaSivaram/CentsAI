import { useRef } from 'react';
import { useStore } from '../store';
import { Badge, useLocalToast } from './primitives';

export function PreferencesDrawer({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const { show, toast } = useLocalToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const exportPrefs = () => {
    const payload = {
      version: 1,
      prefs: store.prefs,
      llmModels: store.llmModels.filter((m) => m.custom),
      embeddingModels: store.embeddingModels.filter((m) => m.custom),
      savedComparisons: store.savedComparisons,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'centsai-prefs.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importPrefs = async (file: File) => {
    try {
      const txt = await file.text();
      const data = JSON.parse(txt);
      // Simple version migration hook
      if (data.version !== 1) {
        show('Importing from an unknown version — proceeding carefully.');
      }
      store.updatePrefs({ ...(data.prefs ?? {}) });
      if (Array.isArray(data.llmModels)) {
        data.llmModels.forEach((m: any) => {
          if (!store.llmModels.find((x) => x.id === m.id)) store.addLlmModel(m);
        });
      }
      if (Array.isArray(data.embeddingModels)) {
        data.embeddingModels.forEach((m: any) => {
          if (!store.embeddingModels.find((x) => x.id === m.id)) store.addEmbeddingModel(m);
        });
      }
      if (Array.isArray(data.savedComparisons)) {
        data.savedComparisons.forEach((c: any) => {
          if (!store.savedComparisons.find((x) => x.id === c.id)) {
            store.importState({ savedComparisons: [c, ...store.savedComparisons] });
          }
        });
      }
      show('Preferences imported');
    } catch (err) {
      console.error(err);
      show('Could not import that file');
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex"
      style={{ background: 'rgb(0 0 0 / 0.4)' }}
      onClick={onClose}
    >
      <div
        className="ml-auto h-full w-full max-w-md overflow-y-auto p-5"
        style={{ background: 'rgb(var(--surface-0))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">My preferences</h2>
          <button className="btn-ghost btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <section className="mb-5">
          <h3 className="mb-2 text-sm font-semibold">Starred LLM models</h3>
          <div className="flex flex-wrap gap-1">
            {store.llmModels.filter((m) => !m.hidden).map((m) => {
              const starred = store.prefs.starredLlmIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  className="chip"
                  style={{
                    background: starred ? 'rgb(var(--accent) / 0.12)' : 'rgb(var(--surface-2))',
                    color: starred ? 'rgb(var(--accent))' : undefined,
                  }}
                  onClick={() => (starred ? store.unstarLlm(m.id) : store.starLlm(m.id))}
                >
                  {starred ? '★' : '☆'} {m.name}
                </button>
              );
            })}
          </div>
        </section>

        <section className="mb-5">
          <h3 className="mb-2 text-sm font-semibold">Starred embedding models</h3>
          <div className="flex flex-wrap gap-1">
            {store.embeddingModels.filter((m) => !m.hidden).map((m) => {
              const starred = store.prefs.starredEmbeddingIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  className="chip"
                  style={{
                    background: starred ? 'rgb(var(--accent) / 0.12)' : 'rgb(var(--surface-2))',
                    color: starred ? 'rgb(var(--accent))' : undefined,
                  }}
                  onClick={() => (starred ? store.unstarEmbedding(m.id) : store.starEmbedding(m.id))}
                >
                  {starred ? '★' : '☆'} {m.name}
                </button>
              );
            })}
          </div>
        </section>

        <section className="mb-5">
          <h3 className="mb-2 text-sm font-semibold">Default chatbot model</h3>
          <select
            className="select"
            value={store.prefs.defaultChatbotModelId}
            onChange={(e) =>
              store.updatePrefs({ defaultChatbotModelId: e.target.value as any })
            }
          >
            <option value="median">Median-priced (dynamic)</option>
            {store.llmModels.filter((m) => !m.hidden).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </section>

        <section className="mb-5">
          <h3 className="mb-2 text-sm font-semibold">Default embedding model</h3>
          <select
            className="select"
            value={store.prefs.defaultEmbeddingModelId}
            onChange={(e) =>
              store.updatePrefs({ defaultEmbeddingModelId: e.target.value as any })
            }
          >
            <option value="first">First visible model</option>
            {store.embeddingModels.filter((m) => !m.hidden).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </section>

        <section className="mb-5">
          <h3 className="mb-2 text-sm font-semibold">Provider discounts (enterprise agreements)</h3>
          <div className="space-y-1">
            {['Anthropic', 'OpenAI', 'Claude (Voyage AI)'].map((provider) => (
              <label key={provider} className="flex items-center gap-2 text-xs">
                <span className="w-32">{provider}</span>
                <input
                  type="number"
                  className="input num w-24"
                  step={1}
                  value={Math.round((store.prefs.providerDiscounts[provider] ?? 0) * 100)}
                  onChange={(e) =>
                    store.updatePrefs({
                      providerDiscounts: {
                        ...store.prefs.providerDiscounts,
                        [provider]: Math.max(0, Math.min(100, Number(e.target.value))) / 100,
                      },
                    })
                  }
                />
                <span>%</span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs" style={{ color: 'rgb(var(--mute))' }}>
            Applies to inference only. Per-setup overrides take precedence.
          </p>
        </section>

        <section className="mb-5">
          <h3 className="mb-2 text-sm font-semibold">Display currency</h3>
          <div className="flex items-center gap-2">
            <select
              className="select w-auto"
              value={store.prefs.currency}
              onChange={(e) => store.updatePrefs({ currency: e.target.value as any })}
            >
              <option value="USD">USD</option>
              <option value="INR">INR</option>
              <option value="SGD">SGD</option>
            </select>
            {store.prefs.currency !== 'USD' && (
              <>
                <span className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
                  rate (per USD)
                </span>
                <input
                  type="number"
                  step={0.01}
                  className="input num w-24"
                  value={store.prefs.exchangeRate}
                  onChange={(e) => store.updatePrefs({ exchangeRate: Number(e.target.value) })}
                />
              </>
            )}
          </div>
          <p className="mt-2 text-xs" style={{ color: 'rgb(var(--mute))' }}>
            Calculations stay in USD. This is for display only.
          </p>
        </section>

        <section className="mb-5">
          <h3 className="mb-2 text-sm font-semibold">Import / Export</h3>
          <div className="flex items-center gap-2">
            <button className="btn text-xs" onClick={exportPrefs}>
              Export preferences
            </button>
            <button className="btn text-xs" onClick={() => fileRef.current?.click()}>
              Import preferences
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importPrefs(f);
              }}
            />
          </div>
          <p className="mt-2 text-xs" style={{ color: 'rgb(var(--mute))' }}>
            <Badge variant="muted">v1</Badge> Starred models, custom models, defaults and saved comparisons.
          </p>
        </section>

        {toast}
      </div>
    </div>
  );
}
