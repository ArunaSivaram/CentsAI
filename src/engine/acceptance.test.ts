import { describe, expect, it } from 'vitest';
import pricing from '../config/pricing.json';
import {
  DEFAULT_EMBEDDING_INPUTS,
  DEFAULT_INFERENCE_INPUTS,
  DEFAULT_SAVINGS_INPUTS,
  calcEmbedding,
  calcInference,
  calcSavings,
  runComparison,
} from './index';
import type { ComparisonSetup, LLMModel, EmbeddingModel } from './types';

const LLM_MODELS = pricing.llm_models as LLMModel[];
const EMBED_MODELS = pricing.embedding_models as EmbeddingModel[];

const round2 = (n: number) => Math.round(n * 100) / 100;
const round4 = (n: number) => Math.round(n * 10000) / 10000;

describe('Inference — token math (model-independent)', () => {
  const result = calcInference(DEFAULT_INFERENCE_INPUTS, LLM_MODELS);

  it('total input tokens per query = 2,490', () => {
    expect(result.totalInputTokens).toBe(2490);
  });

  it('total tokens per query = 2,790', () => {
    expect(result.totalTokensPerQuery).toBe(2790);
  });

  it('monthly volume = 150,000', () => {
    expect(result.monthlyVolume).toBe(150000);
  });
});

describe('Inference — real OpenAI models', () => {
  const result = calcInference(DEFAULT_INFERENCE_INPUTS, LLM_MODELS);
  const byName = (name: string) => result.perModel.find((m) => m.model.name === name)!;

  it('GPT-4o mini: cost per input query = $0.0003735', () => {
    expect(byName('GPT-4o mini').costPerInputQuery).toBeCloseTo(0.0003735, 6);
  });

  it('GPT-4o mini: cost per output query = $0.00018', () => {
    expect(byName('GPT-4o mini').costPerOutputQuery).toBeCloseTo(0.00018, 6);
  });

  it('GPT-4o mini: cost per month = $83.03', () => {
    expect(round2(byName('GPT-4o mini').costPerMonth)).toBe(83.03);
  });

  it('GPT-4o: cost per month = $1,383.75', () => {
    expect(round2(byName('GPT-4o').costPerMonth)).toBe(1383.75);
  });

  it('GPT-5: cost per month = $916.88', () => {
    expect(round2(byName('GPT-5').costPerMonth)).toBe(916.88);
  });

  it('GPT-5 mini: cost per month = $183.38', () => {
    expect(round2(byName('GPT-5 mini').costPerMonth)).toBe(183.38);
  });

  it('GPT-5 nano: cost per month ≈ $36.68', () => {
    expect(byName('GPT-5 nano').costPerMonth).toBeCloseTo(36.675, 2);
  });

  it('o1: cost per month = $8,302.50', () => {
    expect(round2(byName('o1').costPerMonth)).toBe(8302.5);
  });
});

describe('Inference — Claude models (unchanged)', () => {
  const result = calcInference(DEFAULT_INFERENCE_INPUTS, LLM_MODELS);
  const byName = (name: string) => result.perModel.find((m) => m.model.name === name)!;

  it('Claude Opus 5.5 per month = $2,394.00', () => {
    expect(round2(byName('Claude Opus 5.5').costPerMonth)).toBe(2394);
  });

  it('Claude Sonnet 5.5 per month = $1,197.00 (median model of the pool)', () => {
    expect(round2(byName('Claude Sonnet 5.5').costPerMonth)).toBe(1197);
  });

  it('Claude Haiku 5.5 per month = $59.85', () => {
    expect(round2(byName('Claude Haiku 5.5').costPerMonth)).toBe(59.85);
  });

  it('median model (closest to pool median) = Claude Sonnet 5.5', () => {
    expect(result.medianModelId).toBe('claude-sonnet-5-5');
  });

  it('cheapest model = GPT-5 nano', () => {
    expect(result.cheapestModelId).toBe('gpt-5-nano');
  });

  it('most expensive model = o1', () => {
    expect(result.mostExpensiveModelId).toBe('o1');
  });
});

describe('Embedding — defaults (unchanged)', () => {
  const result = calcEmbedding(DEFAULT_EMBEDDING_INPUTS, EMBED_MODELS);

  it('database-input embedding tokens = 5,200,000', () => {
    expect(result.blocks.find((b) => b.key === 'tickets')!.totalTokens).toBe(5_200_000);
  });

  it('FAQ embedding tokens = 26,000', () => {
    expect(result.blocks.find((b) => b.key === 'faqs')!.totalTokens).toBe(26_000);
  });

  it('PDF embedding tokens = 325,000', () => {
    expect(result.blocks.find((b) => b.key === 'pdfs')!.totalTokens).toBe(325_000);
  });

  it('total RAG embedding tokens = 5,551,000', () => {
    expect(result.ragEmbeddingTokens).toBe(5_551_000);
  });

  it('RAG embedding cost at $0.13 = $0.72', () => {
    expect(round2(result.ragEmbeddingCost)).toBe(0.72);
  });

  it('user query embedding: tokens per month = 3,000,000', () => {
    expect(result.userQueryTokensTotal).toBe(3_000_000);
  });

  it('user query embedding: cost = $0.39', () => {
    expect(round2(result.userQueryEmbeddingCost)).toBe(0.39);
  });

  it('total cost of embedding (first month) = $1.11', () => {
    expect(round2(result.firstMonthTotal)).toBe(1.11);
  });
});

describe('Cost Savings — default preset (GPT-4o mini + text-embedding-3-large)', () => {
  const inference = calcInference(DEFAULT_INFERENCE_INPUTS, LLM_MODELS);
  const embedding = calcEmbedding(DEFAULT_EMBEDDING_INPUTS, EMBED_MODELS);
  const savings = calcSavings(
    { ...DEFAULT_SAVINGS_INPUTS, chatbotModelId: 'gpt-4o-mini' },
    inference,
    embedding,
  );

  it('human agents required ≈ 8.33', () => {
    expect(savings.agentsRequiredRaw).toBeCloseTo(8.3333, 3);
  });

  it('total cost for human agents per month = $4,166.67', () => {
    expect(round2(savings.humanMonthlyCost)).toBe(4166.67);
  });

  it('total RAG chatbot cost (GPT-4o mini + embeddings) = $84.14', () => {
    expect(round2(savings.chatbotMonthlyCost)).toBe(84.14);
  });

  it('monthly savings = $4,082.53', () => {
    expect(round2(savings.monthlySavings)).toBe(4082.53);
  });

  it('savings % ≈ 98.0%', () => {
    expect(round4(savings.savingsPct)).toBeCloseTo(0.9798, 4);
  });

  it('annual savings = $48,990.36', () => {
    expect(round2(savings.annualSavings)).toBe(48990.36);
  });
});

describe('Claude + Voyage preset (Opus 5.5 + voyage-4)', () => {
  const inference = calcInference(DEFAULT_INFERENCE_INPUTS, LLM_MODELS);
  const embedding = calcEmbedding({ ...DEFAULT_EMBEDDING_INPUTS, embeddingModelId: 'voyage-4' }, EMBED_MODELS);
  const savings = calcSavings(
    { ...DEFAULT_SAVINGS_INPUTS, chatbotModelId: 'claude-opus-5-5' },
    inference,
    embedding,
  );

  it('chatbot cost = $2,394.51', () => {
    expect(round2(savings.chatbotMonthlyCost)).toBe(2394.51);
  });

  it('savings = $1,772.15', () => {
    expect(round2(savings.monthlySavings)).toBe(1772.15);
  });

  it('savings % ≈ 42.5%', () => {
    expect(Math.round(savings.savingsPct * 1000) / 10).toBeCloseTo(42.5, 1);
  });
});

describe('Compare — "GPT vs Claude" scenarios', () => {
  const setups: ComparisonSetup[] = [
    {
      id: 'setup-gpt4omini',
      name: 'GPT-4o mini + text-embedding-3-large',
      llmModelId: 'gpt-4o-mini',
      embeddingModelId: 'text-embedding-3-large',
      discountPct: 0,
    },
    {
      id: 'setup-sonnet',
      name: 'Claude Sonnet 5.5 + voyage-4',
      llmModelId: 'claude-sonnet-5-5',
      embeddingModelId: 'voyage-4',
      discountPct: 0,
    },
    {
      id: 'setup-opus',
      name: 'Claude Opus 5.5 + voyage-4',
      llmModelId: 'claude-opus-5-5',
      embeddingModelId: 'voyage-4',
      discountPct: 0,
    },
    {
      id: 'setup-haiku',
      name: 'Claude Haiku 5.5 + voyage-4-lite',
      llmModelId: 'claude-haiku-5-5',
      embeddingModelId: 'voyage-4-lite',
      discountPct: 0,
    },
    {
      id: 'setup-opus-discount',
      name: 'Claude Opus 5.5 + voyage-4 (20% off)',
      llmModelId: 'claude-opus-5-5',
      embeddingModelId: 'voyage-4',
      discountPct: 0.2,
    },
    {
      id: 'setup-gpt5',
      name: 'GPT-5 + text-embedding-3-large',
      llmModelId: 'gpt-5',
      embeddingModelId: 'text-embedding-3-large',
      discountPct: 0,
    },
  ];

  const result = runComparison(setups, {
    inference: DEFAULT_INFERENCE_INPUTS,
    embedding: DEFAULT_EMBEDDING_INPUTS,
    savings: DEFAULT_SAVINGS_INPUTS,
    llmModels: LLM_MODELS,
    embeddingModels: EMBED_MODELS,
    baselineId: 'setup-gpt4omini',
  });
  const rowOf = (id: string) => result.rows.find((r) => r.setup.id === id)!;

  it('baseline: GPT-4o mini + text-embedding-3-large — chatbot $84.14, savings $4,082.53', () => {
    const r = rowOf('setup-gpt4omini');
    expect(round2(r.chatbotCost)).toBe(84.14);
    expect(round2(r.savings)).toBe(4082.53);
    expect(round2(r.differenceVsBaseline)).toBe(0);
  });

  it('Sonnet 5.5 + voyage-4: chatbot $1,197.51, savings $2,969.15, Δ ≈ $1,113.38', () => {
    const r = rowOf('setup-sonnet');
    expect(round2(r.chatbotCost)).toBe(1197.51);
    expect(round2(r.savings)).toBe(2969.15);
    expect(r.differenceVsBaseline).toBeCloseTo(1113.376, 2);
  });

  it('Opus 5.5 + voyage-4: chatbot $2,394.51, savings $1,772.15, Δ ≈ $2,310.38', () => {
    const r = rowOf('setup-opus');
    expect(round2(r.chatbotCost)).toBe(2394.51);
    expect(round2(r.savings)).toBe(1772.15);
    expect(r.differenceVsBaseline).toBeCloseTo(2310.376, 2);
  });

  it('Haiku 5.5 + voyage-4-lite: chatbot $60.02, savings $4,106.65 (98.6%), Δ −$24.12', () => {
    const r = rowOf('setup-haiku');
    expect(round2(r.chatbotCost)).toBe(60.02);
    expect(round2(r.savings)).toBe(4106.65);
    expect(Math.round(r.savingsPct * 1000) / 10).toBeCloseTo(98.6, 1);
    expect(round2(r.differenceVsBaseline)).toBe(-24.12);
  });

  it('Opus 5.5 + voyage-4 (20% off): inference $1,915.20, chatbot $1,915.71, savings $2,250.95', () => {
    const r = rowOf('setup-opus-discount');
    expect(round2(r.inferenceMonthlyCost)).toBe(1915.2);
    expect(round2(r.chatbotCost)).toBe(1915.71);
    expect(round2(r.savings)).toBe(2250.95);
  });

  it('GPT-5 + text-embedding-3-large: chatbot $917.99, savings $3,248.68', () => {
    const r = rowOf('setup-gpt5');
    expect(round2(r.chatbotCost)).toBe(917.99);
    expect(round2(r.savings)).toBe(3248.68);
  });
});
