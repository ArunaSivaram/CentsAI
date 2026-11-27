import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { PRESETS, type PresetId } from '../engine/presets';
import { exportWorkbook } from '../export/excel';
import { currentShareUrl } from '../lib/shareLink';
import { Pill, useLocalToast } from './primitives';
import { PreferencesDrawer } from './PreferencesDrawer';
import { ManageModelsPanel } from './ManageModels';
import { useIsMobile } from '../hooks/useMediaQuery';

export function Header() {
  const store = useStore();
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const { show, toast } = useLocalToast();

  useEffect(() => {
    if (!moreOpen) return;
    const onClick = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [moreOpen]);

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
            <div className="hidden text-xs sm:block" style={{ color: 'rgb(var(--mute))' }}>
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
          {isMobile ? (
            <>
              {/* Mobile: primary action + overflow menu */}
              <button className="btn-primary btn" onClick={doExport} aria-label="Download Excel">
                ⬇ Excel
              </button>
              <div className="relative" ref={moreRef}>
                <button
                  className="btn"
                  onClick={() => setMoreOpen(!moreOpen)}
                  aria-label="More actions"
                  aria-expanded={moreOpen}
                >
                  ⋯
                </button>
                {moreOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-11 z-40 flex min-w-[180px] flex-col rounded-xl p-1 shadow-xl"
                    style={{
                      background: 'rgb(var(--surface-0))',
                      border: '1px solid rgb(var(--surface-2))',
                    }}
                  >
                    <MenuLink
                      href={`${import.meta.env.BASE_URL}prd.html`}
                      icon="📘"
                      label="PRD"
                      onClick={() => setMoreOpen(false)}
                    />
                    <MenuButton
                      icon="🧠"
                      label="Models"
                      onClick={() => {
                        setMoreOpen(false);
                        setModelsOpen(true);
                      }}
                    />
                    <MenuButton
                      icon="🔗"
                      label="Share link"
                      onClick={() => {
                        setMoreOpen(false);
                        copyShare();
                      }}
                    />
                    <MenuButton
                      icon="⚙︎"
                      label="Preferences"
                      onClick={() => {
                        setMoreOpen(false);
                        setPrefsOpen(true);
                      }}
                    />
                    <MenuButton
                      icon={store.theme === 'light' ? '🌙' : '☀'}
                      label={store.theme === 'light' ? 'Dark mode' : 'Light mode'}
                      onClick={() => {
                        setMoreOpen(false);
                        store.setTheme(store.theme === 'light' ? 'dark' : 'light');
                      }}
                    />
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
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
            </>
          )}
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

function MenuButton({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-black/5"
      style={{ color: 'rgb(var(--ink))' }}
    >
      <span className="w-5 text-center">{icon}</span>
      <span>{label}</span>
    </button>
  );
}

function MenuLink({
  href,
  icon,
  label,
  onClick,
}: {
  href: string;
  icon: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <a
      role="menuitem"
      href={href}
      target="_blank"
      rel="noopener"
      onClick={onClick}
      className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-black/5"
      style={{ color: 'rgb(var(--ink))' }}
    >
      <span className="w-5 text-center">{icon}</span>
      <span>{label}</span>
    </a>
  );
}
