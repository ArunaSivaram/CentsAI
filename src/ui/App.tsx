import { useEffect, useMemo, useState } from 'react';
import { useIsMobile } from '../hooks/useMediaQuery';
import pricing from '../config/pricing.json';
import {
  calcEmbedding,
  calcInference,
  calcSavings,
  fmtMoney,
  fmtPct,
  pickChatbotModel,
  type InferenceResult,
  type EmbeddingResult,
  type SavingsResult,
} from '../engine';
import { useStore, type TabKey } from '../store';
import { Header } from './Header';
import { SystemTypePicker } from './SystemTypePicker';
import { InferenceTab } from './tabs/InferenceTab';
import { EmbeddingsTab } from './tabs/EmbeddingsTab';
import { SavingsTab } from './tabs/SavingsTab';
import { CompareTab } from './tabs/CompareTab';
import { LearnTab } from './tabs/LearnTab';
import { decodeShareHash } from '../lib/shareLink';
import { Badge } from './primitives';

const TABS: Array<{ id: TabKey; label: string; sub: string }> = [
  { id: 'inference', label: '1. Inference', sub: 'tokens → model → monthly cost' },
  { id: 'embeddings', label: '2. Embeddings', sub: 'RAG + user query embeddings' },
  { id: 'savings', label: '3. Cost Savings', sub: 'chatbot vs human agents' },
  { id: 'compare', label: '4. Compare', sub: 'side-by-side setups' },
  { id: 'learn', label: 'Learn', sub: 'the pipeline, tokens, prompts' },
];

export function App() {
  const store = useStore();

  // Apply theme + import share hash on mount
  useEffect(() => {
    document.documentElement.classList.toggle('dark', store.theme === 'dark');
    if (window.location.hash && window.location.hash.length > 1) {
      const data = decodeShareHash(window.location.hash);
      if (data) {
        store.importState({
          inference: { ...store.inference, ...data.inference },
          embedding: { ...store.embedding, ...data.embedding },
          savings: { ...store.savings, ...data.savings },
          activeTab: (data.tab as TabKey) ?? store.activeTab,
          comparison: data.comparison
            ? { ...store.comparison, ...data.comparison }
            : store.comparison,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inference: InferenceResult = useMemo(
    () => calcInference(store.inference, store.llmModels),
    [store.inference, store.llmModels],
  );

  const embedding: EmbeddingResult = useMemo(
    () => calcEmbedding(store.embedding, store.embeddingModels),
    [store.embedding, store.embeddingModels],
  );

  const effectiveSavings = useMemo(() => {
    // If no chatbot model selected, let engine pick median via pickChatbotModel('')
    return { ...store.savings };
  }, [store.savings]);

  const savings: SavingsResult = useMemo(
    () => calcSavings(effectiveSavings, inference, embedding),
    [effectiveSavings, inference, embedding],
  );

  const chatbotEntry = pickChatbotModel(inference, store.savings.chatbotModelId);

  return (
    <div className="min-h-screen pb-24">
      <Header />
      <SystemTypePicker />
      <StickySummary
        inference={inference}
        embedding={embedding}
        savings={savings}
        chatbotName={chatbotEntry?.model.name ?? '—'}
      />

      <main className="mx-auto max-w-[1360px] px-4 pb-16 pt-5 lg:px-6">
        <TabRow />
        <div className="mt-5">
          {store.activeTab === 'inference' && <InferenceTab result={inference} />}
          {store.activeTab === 'embeddings' && <EmbeddingsTab result={embedding} />}
          {store.activeTab === 'savings' && (
            <SavingsTab inference={inference} embedding={embedding} savings={savings} />
          )}
          {store.activeTab === 'compare' && <CompareTab />}
          {store.activeTab === 'learn' && <LearnTab />}
        </div>
      </main>

      <Footer />
    </div>
  );
}

function TabRow() {
  const active = useStore((s) => s.activeTab);
  const setTab = useStore((s) => s.setTab);
  return (
    <div className="relative">
      <div
        role="tablist"
        className="scroll-smooth flex items-center gap-1 overflow-x-auto rounded-xl p-1 sm:flex-wrap"
        style={{
          background: 'rgb(var(--surface-2))',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        <style>{`[role="tablist"]::-webkit-scrollbar{display:none}`}</style>
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={active === t.id}
            className="tab-button min-h-[44px] whitespace-nowrap"
            onClick={() => setTab(t.id)}
          >
            <span className="text-sm">{t.label}</span>
            <span className="hidden text-xs opacity-70 sm:inline">· {t.sub}</span>
          </button>
        ))}
      </div>
      <div
        className="pointer-events-none absolute right-0 top-0 h-full w-8 sm:hidden"
        style={{ background: 'linear-gradient(to left, rgb(var(--surface-1)) 0%, transparent 100%)' }}
        aria-hidden="true"
      />
    </div>
  );
}

function StickySummary({
  inference,
  embedding,
  savings,
  chatbotName,
}: {
  inference: InferenceResult;
  embedding: EmbeddingResult;
  savings: SavingsResult;
  chatbotName: string;
}) {
  const [stuck, setStuck] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const isMobile = useIsMobile();
  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 72);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const showAll = !isMobile || expanded;
  return (
    <div
      className={`sticky top-0 z-20 border-b transition-shadow ${stuck ? 'shadow-sm' : ''}`}
      style={{
        background: 'rgb(var(--surface-0))',
        borderColor: 'rgb(var(--surface-2))',
      }}
    >
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-3 px-4 py-2 lg:px-6">
        {showAll && (
          <Stat label="Inference (monthly)" value={fmtMoney(savings.inferenceMonthlyCost)} sub={chatbotName} />
        )}
        {showAll && (
          <Stat label="Embedding" value={fmtMoney(embedding.firstMonthTotal, 2)} sub="first month" />
        )}
        {showAll && (
          <Stat label="Human cost" value={fmtMoney(savings.humanMonthlyCost)} sub="per month" />
        )}
        <Stat
          label="Monthly savings"
          value={fmtMoney(savings.monthlySavings)}
          sub={fmtPct(savings.savingsPct)}
          accent={savings.monthlySavings >= 0 ? 'accent' : 'danger'}
        />
        {isMobile && (
          <button
            type="button"
            className="btn-ghost btn ml-auto text-xs"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Hide other metrics' : 'Show all metrics'}
          >
            {expanded ? 'Less ▴' : 'More ▾'}
          </button>
        )}
        <div className="ml-auto hidden sm:flex items-center gap-2">
          <Badge variant="muted">{inference.totalTokensPerQuery.toLocaleString()} tokens/query</Badge>
          <Badge variant="muted">as of {pricing.as_of}</Badge>
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: 'accent' | 'danger';
}) {
  const color =
    accent === 'accent'
      ? 'rgb(var(--accent))'
      : accent === 'danger'
      ? 'rgb(var(--danger))'
      : 'rgb(var(--ink))';
  return (
    <div className="flex min-w-[140px] flex-col gap-0.5">
      <span className="text-[11px] uppercase tracking-wide" style={{ color: 'rgb(var(--mute))' }}>
        {label}
      </span>
      <span className="headline-num text-lg sm:text-xl" style={{ color }}>
        {value}
      </span>
      {sub && (
        <span className="text-[11px]" style={{ color: 'rgb(var(--mute))' }}>
          {sub}
        </span>
      )}
    </div>
  );
}

function Footer() {
  return (
    <footer
      className="mx-auto mt-10 max-w-[1360px] px-4 pb-10 pt-6 text-xs lg:px-6"
      style={{ color: 'rgb(var(--mute))' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          Prices as of <strong>{pricing.as_of}</strong>. List prices change; taxes, volume discounts and negotiated rates are not included.
        </div>
        <div>
          Everything runs in your browser. Inputs are saved only on this device (localStorage).
        </div>
      </div>
      <div className="mt-2">
        CentsAI · v1.0.0 · unit economics for AI systems
      </div>
    </footer>
  );
}
