import { useState } from 'react';
import { useStore } from '../store';
import { PRESETS, type PresetId } from '../engine/presets';
import { exportWorkbook } from '../export/excel';
import { currentShareUrl } from '../lib/shareLink';
import { Pill, useLocalToast } from './primitives';
import { PreferencesDrawer } from './PreferencesDrawer';
import { ManageModelsPanel } from './ManageModels';

export function Header() {
  const store = useStore();
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const { show, toast } = useLocalToast();

  const copyShare = async () => {
    const url = currentShareUrl({
      tab: store.activeTab,
      preset: store.preset,
      inference: store.inference,
      embedding: store.embedding,
      savings: store.savings,
      comparison: store.comparison,
    });
    try {
      await navigator.clipboard.writeText(url);
      show('Shareable link copied to clipboard');
    } catch {
      show(`Copy failed. URL: ${url}`);
    }
  };

  const doExport = async () => {
    try {
      show('Building Excel…');
      await exportWorkbook({
        inference: store.inference,
        embedding: store.embedding,
        savings: store.savings,
        llmModels: store.llmModels,
        embeddingModels: store.embeddingModels,
        comparison: store.comparison,
      });
      show('Excel downloaded');
    } catch (err) {
      console.error(err);
      show('Excel export failed — see console');
    }
  };

  return (
    <header className="border-b" style={{ borderColor: 'rgb(var(--surface-2))', background: 'rgb(var(--surface-0))' }}>
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-3 px-4 py-3 lg:px-6">
        <div className="flex items-center gap-3">
          <Logo />
          <div>
            <div className="text-sm font-semibold">CentsAI</div>
            <div className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
              Unit economics for AI systems · RAG today, agents next
            </div>
          </div>
        </div>

        <div className="mx-2 hidden h-8 border-l sm:block" style={{ borderColor: 'rgb(var(--surface-2))' }} />

        <div className="flex items-center gap-1.5">
          <span className="hidden text-xs sm:inline" style={{ color: 'rgb(var(--mute))' }}>
            Preset:
          </span>
          {(Object.keys(PRESETS) as PresetId[]).map((id) => (
            <Pill key={id} active={store.preset === id} onClick={() => store.setPreset(id)}>
              {PRESETS[id].label}
            </Pill>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <a
            className="btn hidden sm:inline-flex"
            href={`${import.meta.env.BASE_URL}prd.html`}
            target="_blank"
            rel="noopener"
            aria-label="View the PRD"
          >
            📘 PRD
          </a>
          <button
            className="btn"
            onClick={() => setModelsOpen(true)}
            aria-label="Manage models"
            title="New model released? Add it here."
          >
            🧠 Models
          </button>
          <button className="btn" onClick={copyShare} aria-label="Copy shareable link">
            🔗 Share
          </button>
          <button className="btn-primary btn" onClick={doExport} aria-label="Download Excel">
            ⬇ Excel
          </button>
          <button className="btn" onClick={() => setPrefsOpen(true)} aria-label="Preferences">
            ⚙︎
          </button>
          <button
            className="btn"
            onClick={() => store.setTheme(store.theme === 'light' ? 'dark' : 'light')}
            aria-label="Toggle theme"
          >
            {store.theme === 'light' ? '🌙' : '☀'}
          </button>
        </div>
      </div>
      {prefsOpen && <PreferencesDrawer onClose={() => setPrefsOpen(false)} />}
      {modelsOpen && <ManageModelsPanel onClose={() => setModelsOpen(false)} />}
      {toast}
    </header>
  );
}

function Logo() {
  return (
    <div
      className="flex h-9 w-9 items-center justify-center rounded-lg text-xl font-bold text-white"
      style={{ background: 'rgb(var(--accent))' }}
    >
      ¢
    </div>
  );
}
