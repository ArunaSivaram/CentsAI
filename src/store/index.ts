import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import pricing from '../config/pricing.json';
import { PRESETS, type PresetId } from '../engine/presets';
import type {
  ComparisonSetup,
  EmbeddingInputs,
  EmbeddingModel,
  InferenceInputs,
  LLMModel,
  SavingsInputs,
} from '../engine/types';

export type TabKey = 'inference' | 'embeddings' | 'savings' | 'compare' | 'learn';
export type SystemTypeKey = 'rag' | 'agent' | 'multi-agent' | 'custom';

export type SystemTypeInfo = {
  id: SystemTypeKey;
  label: string;
  tagline: string;
  available: boolean;
  planned?: string; // version number, e.g. 'v3.0'
};

export const SYSTEM_TYPES: SystemTypeInfo[] = [
  {
    id: 'rag',
    label: 'RAG chatbot',
    tagline: '1 LLM call per query, with retrieved context',
    available: true,
  },
  {
    id: 'agent',
    label: 'Agent',
    tagline: 'Multi-call reasoning with tool use',
    available: false,
    planned: 'v3.0',
  },
  {
    id: 'multi-agent',
    label: 'Multi-agent',
    tagline: 'Orchestrator + workers, trees of calls',
    available: false,
    planned: 'v3.1',
  },
  {
    id: 'custom',
    label: 'Custom pipeline',
    tagline: 'Define your own call graph',
    available: false,
    planned: 'v3.2',
  },
];

export type SavedComparison = {
  id: string;
  name: string;
  savedAt: string;
  setups: ComparisonSetup[];
  baselineId: string;
};

export type Preferences = {
  starredLlmIds: string[];
  starredEmbeddingIds: string[];
  defaultChatbotModelId: string | 'median';
  defaultEmbeddingModelId: string | 'first';
  providerDiscounts: Record<string, number>; // provider name → 0..1
  currency: 'USD' | 'INR' | 'SGD';
  exchangeRate: number;
  defaultEmbeddingView: 'first-month' | 'ongoing';
};

type Store = {
  version: number;
  preset: PresetId;
  activeTab: TabKey;
  systemType: SystemTypeKey;
  theme: 'light' | 'dark';
  inference: InferenceInputs;
  embedding: EmbeddingInputs;
  savings: SavingsInputs;
  llmModels: LLMModel[];
  embeddingModels: EmbeddingModel[];
  comparison: {
    setups: ComparisonSetup[];
    baselineId: string;
    monthlyBudgetCap?: number;
  };
  prefs: Preferences;
  savedComparisons: SavedComparison[];
  setPreset: (id: PresetId) => void;
  setTab: (tab: TabKey) => void;
  setSystemType: (id: SystemTypeKey) => void;
  setTheme: (t: 'light' | 'dark') => void;
  updateInference: (patch: Partial<InferenceInputs>) => void;
  updateEmbedding: (patch: Partial<EmbeddingInputs>) => void;
  updateSavings: (patch: Partial<SavingsInputs>) => void;
  addLlmModel: (m: LLMModel) => void;
  updateLlmModel: (id: string, patch: Partial<LLMModel>) => void;
  deleteLlmModel: (id: string) => void;
  toggleLlmHidden: (id: string) => void;
  addEmbeddingModel: (m: EmbeddingModel) => void;
  updateEmbeddingModel: (id: string, patch: Partial<EmbeddingModel>) => void;
  deleteEmbeddingModel: (id: string) => void;
  toggleEmbeddingHidden: (id: string) => void;
  setComparison: (setups: ComparisonSetup[], baselineId?: string) => void;
  addComparisonSetup: (setup: ComparisonSetup) => void;
  updateComparisonSetup: (id: string, patch: Partial<ComparisonSetup>) => void;
  removeComparisonSetup: (id: string) => void;
  setBaseline: (id: string) => void;
  setBudgetCap: (n?: number) => void;
  updatePrefs: (patch: Partial<Preferences>) => void;
  starLlm: (id: string) => void;
  unstarLlm: (id: string) => void;
  starEmbedding: (id: string) => void;
  unstarEmbedding: (id: string) => void;
  saveComparison: (name: string) => string;
  loadComparison: (id: string) => void;
  renameSavedComparison: (id: string, name: string) => void;
  deleteSavedComparison: (id: string) => void;
  resetDefaults: (keepCustom: boolean) => void;
  importState: (patch: Partial<Store>) => void;
};

const BUILTIN_LLMS = pricing.llm_models as LLMModel[];
const BUILTIN_EMBEDS = pricing.embedding_models as EmbeddingModel[];

const DEFAULT_COMPARISON_SETUPS: ComparisonSetup[] = [
  {
    id: 'setup-reference',
    name: 'GPT-4o mini + text-embedding-3-large',
    llmModelId: 'gpt-4o-mini',
    embeddingModelId: 'text-embedding-3-large',
    discountPct: 0,
  },
  {
    id: 'setup-sonnet',
    name: 'Claude Sonnet 5.5',
    llmModelId: 'claude-sonnet-5-5',
    embeddingModelId: 'voyage-4',
    discountPct: 0,
  },
  {
    id: 'setup-opus',
    name: 'Claude Opus 5.5',
    llmModelId: 'claude-opus-5-5',
    embeddingModelId: 'voyage-4',
    discountPct: 0,
  },
  {
    id: 'setup-haiku',
    name: 'Claude Haiku 5.5',
    llmModelId: 'claude-haiku-5-5',
    embeddingModelId: 'voyage-4-lite',
    discountPct: 0,
  },
];

function initialState(preset: PresetId): Pick<Store, 'inference' | 'embedding' | 'savings' | 'preset'> {
  const p = PRESETS[preset];
  return {
    preset,
    inference: { ...p.inference },
    embedding: { ...p.embedding },
    savings: { ...p.savings },
  };
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      version: 1,
      ...initialState('reference'),
      activeTab: 'inference',
      systemType: 'rag',
      theme: 'light',
      llmModels: BUILTIN_LLMS.map((m) => ({ ...m })),
      embeddingModels: BUILTIN_EMBEDS.map((m) => ({ ...m })),
      comparison: {
        setups: DEFAULT_COMPARISON_SETUPS,
        baselineId: 'setup-reference',
        monthlyBudgetCap: undefined,
      },
      prefs: {
        starredLlmIds: [],
        starredEmbeddingIds: [],
        defaultChatbotModelId: 'median',
        defaultEmbeddingModelId: 'first',
        providerDiscounts: {},
        currency: 'USD',
        exchangeRate: 1,
        defaultEmbeddingView: 'first-month',
      },
      savedComparisons: [],
      setPreset: (id) => {
        const p = PRESETS[id];
        set({
          preset: id,
          inference: { ...p.inference },
          embedding: { ...p.embedding },
          savings: { ...p.savings },
        });
      },
      setTab: (tab) => set({ activeTab: tab }),
      setSystemType: (id) => {
        // Only the RAG system type is active in v1; others are placeholders for v3.
        const info = SYSTEM_TYPES.find((s) => s.id === id);
        if (info?.available) set({ systemType: id });
      },
      setTheme: (t) => {
        set({ theme: t });
        document.documentElement.classList.toggle('dark', t === 'dark');
      },
      updateInference: (patch) => {
        set({ inference: { ...get().inference, ...patch } });
      },
      updateEmbedding: (patch) => set({ embedding: { ...get().embedding, ...patch } }),
      updateSavings: (patch) => set({ savings: { ...get().savings, ...patch } }),
      addLlmModel: (m) => set({ llmModels: [...get().llmModels, { ...m, custom: true }] }),
      updateLlmModel: (id, patch) =>
        set({
          llmModels: get().llmModels.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        }),
      deleteLlmModel: (id) => {
        const next = get().llmModels.filter((m) => m.id !== id);
        set({ llmModels: next });
        // If the chatbot model was just deleted, fall back to median (picked at compute time when ''
        if (get().savings.chatbotModelId === id) {
          set({ savings: { ...get().savings, chatbotModelId: '' } });
        }
      },
      toggleLlmHidden: (id) =>
        set({
          llmModels: get().llmModels.map((m) => (m.id === id ? { ...m, hidden: !m.hidden } : m)),
        }),
      addEmbeddingModel: (m) =>
        set({ embeddingModels: [...get().embeddingModels, { ...m, custom: true }] }),
      updateEmbeddingModel: (id, patch) =>
        set({
          embeddingModels: get().embeddingModels.map((m) =>
            m.id === id ? { ...m, ...patch } : m,
          ),
        }),
      deleteEmbeddingModel: (id) => {
        const next = get().embeddingModels.filter((m) => m.id !== id);
        set({ embeddingModels: next });
        if (get().embedding.embeddingModelId === id) {
          const fallback = next.find((m) => !m.hidden)?.id ?? '';
          set({ embedding: { ...get().embedding, embeddingModelId: fallback } });
        }
      },
      toggleEmbeddingHidden: (id) =>
        set({
          embeddingModels: get().embeddingModels.map((m) =>
            m.id === id ? { ...m, hidden: !m.hidden } : m,
          ),
        }),
      setComparison: (setups, baselineId) =>
        set({
          comparison: {
            ...get().comparison,
            setups,
            baselineId: baselineId ?? setups[0]?.id ?? '',
          },
        }),
      addComparisonSetup: (setup) => {
        const c = get().comparison;
        set({
          comparison: { ...c, setups: [...c.setups, setup] },
        });
      },
      updateComparisonSetup: (id, patch) => {
        const c = get().comparison;
        set({
          comparison: {
            ...c,
            setups: c.setups.map((s) => (s.id === id ? { ...s, ...patch } : s)),
          },
        });
      },
      removeComparisonSetup: (id) => {
        const c = get().comparison;
        const remaining = c.setups.filter((s) => s.id !== id);
        set({
          comparison: {
            ...c,
            setups: remaining,
            baselineId: c.baselineId === id ? remaining[0]?.id ?? '' : c.baselineId,
          },
        });
      },
      setBaseline: (id) => set({ comparison: { ...get().comparison, baselineId: id } }),
      setBudgetCap: (n) => set({ comparison: { ...get().comparison, monthlyBudgetCap: n } }),
      updatePrefs: (patch) => set({ prefs: { ...get().prefs, ...patch } }),
      starLlm: (id) => {
        const prefs = get().prefs;
        if (prefs.starredLlmIds.includes(id)) return;
        set({ prefs: { ...prefs, starredLlmIds: [...prefs.starredLlmIds, id] } });
      },
      unstarLlm: (id) => {
        const prefs = get().prefs;
        set({ prefs: { ...prefs, starredLlmIds: prefs.starredLlmIds.filter((x) => x !== id) } });
      },
      starEmbedding: (id) => {
        const prefs = get().prefs;
        if (prefs.starredEmbeddingIds.includes(id)) return;
        set({ prefs: { ...prefs, starredEmbeddingIds: [...prefs.starredEmbeddingIds, id] } });
      },
      unstarEmbedding: (id) => {
        const prefs = get().prefs;
        set({
          prefs: {
            ...prefs,
            starredEmbeddingIds: prefs.starredEmbeddingIds.filter((x) => x !== id),
          },
        });
      },
      saveComparison: (name) => {
        const id = `cmp-${Date.now().toString(36)}`;
        const { comparison, savedComparisons } = get();
        const entry: SavedComparison = {
          id,
          name,
          savedAt: new Date().toISOString(),
          setups: comparison.setups,
          baselineId: comparison.baselineId,
        };
        set({ savedComparisons: [entry, ...savedComparisons].slice(0, 20) });
        return id;
      },
      loadComparison: (id) => {
        const entry = get().savedComparisons.find((c) => c.id === id);
        if (!entry) return;
        set({
          comparison: {
            ...get().comparison,
            setups: entry.setups,
            baselineId: entry.baselineId,
          },
        });
      },
      renameSavedComparison: (id, name) => {
        set({
          savedComparisons: get().savedComparisons.map((c) =>
            c.id === id ? { ...c, name } : c,
          ),
        });
      },
      deleteSavedComparison: (id) => {
        set({
          savedComparisons: get().savedComparisons.filter((c) => c.id !== id),
        });
      },
      resetDefaults: (keepCustom) => {
        const custom = keepCustom
          ? {
              llmModels: [
                ...BUILTIN_LLMS.map((m) => ({ ...m })),
                ...get().llmModels.filter((m) => m.custom),
              ],
              embeddingModels: [
                ...BUILTIN_EMBEDS.map((m) => ({ ...m })),
                ...get().embeddingModels.filter((m) => m.custom),
              ],
            }
          : {
              llmModels: BUILTIN_LLMS.map((m) => ({ ...m })),
              embeddingModels: BUILTIN_EMBEDS.map((m) => ({ ...m })),
            };
        set({ ...custom });
      },
      importState: (patch) => set({ ...get(), ...patch }),
    }),
    {
      name: 'centsai.state.v1',
      storage: createJSONStorage(() => localStorage),
      version: 2,
      // v1 → v2 migration: force a refresh of built-in models for everyone.
      migrate: (state: any, _fromVersion) => {
        if (!state) return state;
        return refreshBuiltInModels(state);
      },
      // Fires on every page load after persist restores state. Keeps the
      // built-in model slice in sync with pricing.json even without a
      // version bump, so adding/removing a model in the config never leaves
      // old visitors stuck on stale data.
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const refreshed = refreshBuiltInModels(state);
        if (refreshed !== state) {
          useStore.setState(refreshed);
        }
      },
    },
  ),
);

// Rebuild the built-in LLM/embedding model slice from pricing.json while
// preserving the user's custom models. Then repair any references in
// comparison setups, savings, and prefs that point at models that no longer
// exist. Returns a new state if anything changed, otherwise the same ref.
function refreshBuiltInModels<T extends Partial<Store>>(state: T): T {
  const custom = (state.llmModels ?? []).filter((m) => (m as LLMModel).custom);
  const customEmbed = (state.embeddingModels ?? []).filter((m) => (m as EmbeddingModel).custom);
  const nextLlms = [...BUILTIN_LLMS.map((m) => ({ ...m })), ...custom];
  const nextEmbeds = [...BUILTIN_EMBEDS.map((m) => ({ ...m })), ...customEmbed];
  const llmIds = new Set(nextLlms.map((m) => m.id));
  const embedIds = new Set(nextEmbeds.map((m) => m.id));

  let comparison = state.comparison as Store['comparison'] | undefined;
  if (comparison) {
    const stale = comparison.setups.some(
      (s) => !llmIds.has(s.llmModelId) || !embedIds.has(s.embeddingModelId),
    );
    if (stale) {
      comparison = {
        ...comparison,
        setups: DEFAULT_COMPARISON_SETUPS,
        baselineId: 'setup-reference',
      };
    }
  }

  let savings = state.savings as Store['savings'] | undefined;
  if (savings && savings.chatbotModelId && !llmIds.has(savings.chatbotModelId)) {
    savings = { ...savings, chatbotModelId: 'gpt-4o-mini' };
  }

  let embedding = state.embedding as Store['embedding'] | undefined;
  if (embedding && embedding.embeddingModelId && !embedIds.has(embedding.embeddingModelId)) {
    embedding = { ...embedding, embeddingModelId: 'text-embedding-3-large' };
  }

  let prefs = state.prefs as Store['prefs'] | undefined;
  if (prefs) {
    const newStarredLlm = prefs.starredLlmIds.filter((id) => llmIds.has(id));
    const newStarredEmbed = prefs.starredEmbeddingIds.filter((id) => embedIds.has(id));
    const defaultChatbot =
      prefs.defaultChatbotModelId !== 'median' && !llmIds.has(prefs.defaultChatbotModelId)
        ? 'median'
        : prefs.defaultChatbotModelId;
    const defaultEmbed =
      prefs.defaultEmbeddingModelId !== 'first' && !embedIds.has(prefs.defaultEmbeddingModelId)
        ? 'first'
        : prefs.defaultEmbeddingModelId;
    if (
      newStarredLlm.length !== prefs.starredLlmIds.length ||
      newStarredEmbed.length !== prefs.starredEmbeddingIds.length ||
      defaultChatbot !== prefs.defaultChatbotModelId ||
      defaultEmbed !== prefs.defaultEmbeddingModelId
    ) {
      prefs = {
        ...prefs,
        starredLlmIds: newStarredLlm,
        starredEmbeddingIds: newStarredEmbed,
        defaultChatbotModelId: defaultChatbot,
        defaultEmbeddingModelId: defaultEmbed,
      };
    }
  }

  return {
    ...state,
    llmModels: nextLlms,
    embeddingModels: nextEmbeds,
    ...(comparison !== state.comparison ? { comparison } : {}),
    ...(savings !== state.savings ? { savings } : {}),
    ...(embedding !== state.embedding ? { embedding } : {}),
    ...(prefs !== state.prefs ? { prefs } : {}),
  } as T;
}

export function selectVisibleLlmModels(s: Store): LLMModel[] {
  return s.llmModels.filter((m) => !m.hidden);
}
export function selectVisibleEmbeddingModels(s: Store): EmbeddingModel[] {
  return s.embeddingModels.filter((m) => !m.hidden);
}
