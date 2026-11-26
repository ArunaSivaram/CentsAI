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

describe('Inference — reference defaults', () => {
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

  const byName = (name: string) => result.perModel.find((m) => m.model.name === name)!;

  it('GPT-6.2 Astra: cost per input query = $0.01992', () => {
    expect(round4(byName('GPT-6.2 Astra (reference)').costPerInputQuery)).toBe(0.0199);
    expect(byName('GPT-6.2 Astra (reference)').costPerInputQuery).toBeCloseTo(0.01992, 5);
  });

  it('GPT-6.2 Astra: cost per output query = $0.012', () => {
    expect(byName('GPT-6.2 Astra (reference)').costPerOutputQuery).toBeCloseTo(0.012, 5);
  });

  it('GPT-6.2 Astra: total cost per query = $0.03192', () => {
    expect(byName('GPT-6.2 Astra (reference)').costPerQuery).toBeCloseTo(0.03192, 5);
  });

  it('GPT-6.2 Astra: total cost per month = $4,788.00', () => {
    expect(round2(byName('GPT-6.2 Astra (reference)').costPerMonth)).toBe(4788);
  });

  it('GPT-6.2 Sol: total cost per month = $1,197.00', () => {
    expect(round2(byName('GPT-6.2 Sol (reference)').costPerMonth)).toBe(1197);
  });

  it('GPT-6.1 Terra: total cost per month = $598.50', () => {
    expect(round2(byName('GPT-6.1 Terra (reference)').costPerMonth)).toBe(598.5);
  });

  it('GPT-6 Luna: total cost per month = $59.85', () => {
    expect(round2(byName('GPT-6 Luna (reference)').costPerMonth)).toBe(59.85);
  });

  it('Claude Opus 5.5 per month = $2,394.00 (median Claude)', () => {
    expect(round2(byName('Claude Opus 5.5').costPerMonth)).toBe(2394);
  });

  it('Claude Sonnet 5.5 per month = $1,197.00', () => {
    expect(round2(byName('Claude Sonnet 5.5').costPerMonth)).toBe(1197);
  });

  it('Claude Haiku 5.5 per month = $59.85', () => {
    expect(round2(byName('Claude Haiku 5.5').costPerMonth)).toBe(59.85);
  });
});

describe('Embedding — reference defaults', () => {
  const result = calcEmbedding(DEFAULT_EMBEDDING_INPUTS, EMBED_MODELS);

  it('ticket embedding tokens = 5,200,000', () => {
    expect(result.blocks.find((b) => b.key === 'tickets')!.totalTokens).toBe(5_200_000);
  });

  it('FAQ embedding tokens = 26,000 (from 20,000 words)', () => {
    const faq = result.blocks.find((b) => b.key === 'faqs')!;
    expect(faq.totalWords).toBe(20_000);
    expect(faq.totalTokens).toBe(26_000);
  });

  it('PDF embedding tokens = 325,000 (from 250,000 words)', () => {
    const pdf = result.blocks.find((b) => b.key === 'pdfs')!;
    expect(pdf.totalWords).toBe(250_000);
    expect(pdf.totalTokens).toBe(325_000);
  });

  it('total RAG embedding tokens = 5,551,000', () => {
    expect(result.ragEmbeddingTokens).toBe(5_551_000);
  });

  it('RAG embedding cost at $0.13 ≈ $0.72 ($0.721630)', () => {
    expect(result.ragEmbeddingCost).toBeCloseTo(0.72163, 5);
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

describe('Cost Savings — reference defaults (GPT-6.2 Sol + text-embedding-3-large)', () => {
  const inference = calcInference(DEFAULT_INFERENCE_INPUTS, LLM_MODELS);
  const embedding = calcEmbedding(DEFAULT_EMBEDDING_INPUTS, EMBED_MODELS);
  const savings = calcSavings(
    { ...DEFAULT_SAVINGS_INPUTS, chatbotModelId: 'gpt-6-2-sol' },
    inference,
    embedding,
  );

  it('human agents required ≈ 8.33', () => {
    expect(savings.agentsRequiredRaw).toBeCloseTo(8.3333, 3);
  });

  it('total cost for human agents per month = $4,166.67', () => {
    expect(round2(savings.humanMonthlyCost)).toBe(4166.67);
  });

  it('total RAG chatbot cost (Sol + embeddings) = $1,198.11', () => {
    expect(round2(savings.chatbotMonthlyCost)).toBe(1198.11);
  });

  it('monthly savings = $2,968.56', () => {
    expect(round2(savings.monthlySavings)).toBe(2968.56);
  });

  it('savings % ≈ 71.2%', () => {
    expect(round4(savings.savingsPct)).toBeCloseTo(0.7125, 4);
    expect(Math.round(savings.savingsPct * 1000) / 10).toBeCloseTo(71.2, 1);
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

describe('Compare — "Reference vs Claude" scenarios', () => {
  const setups: ComparisonSetup[] = [
    {
      id: 'setup-reference',
      name: 'Reference defaults',
      llmModelId: 'gpt-6-2-sol',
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
  ];

  const result = runComparison(setups, {
    inference: DEFAULT_INFERENCE_INPUTS,
    embedding: DEFAULT_EMBEDDING_INPUTS,
    savings: DEFAULT_SAVINGS_INPUTS,
    llmModels: LLM_MODELS,
    embeddingModels: EMBED_MODELS,
    baselineId: 'setup-reference',
  });
  const rowOf = (id: string) => result.rows.find((r) => r.setup.id === id)!;

  it('Reference defaults (Sol + text-embedding-3-large): chatbot $1,198.11, savings $2,968.56, difference $0', () => {
    const r = rowOf('setup-reference');
    expect(round2(r.chatbotCost)).toBe(1198.11);
    expect(round2(r.savings)).toBe(2968.56);
    expect(round2(r.differenceVsBaseline)).toBe(0);
  });

  it('Sonnet 5.5 + voyage-4: chatbot $1,197.51, savings $2,969.15, difference −$0.60', () => {
    const r = rowOf('setup-sonnet');
    expect(round2(r.chatbotCost)).toBe(1197.51);
    expect(round2(r.savings)).toBe(2969.15);
    expect(round2(r.differenceVsBaseline)).toBe(-0.6);
  });

  it('Opus 5.5 + voyage-4: chatbot $2,394.51, savings $1,772.15, difference +$1,196.40', () => {
    const r = rowOf('setup-opus');
    expect(round2(r.chatbotCost)).toBe(2394.51);
    expect(round2(r.savings)).toBe(1772.15);
    expect(round2(r.differenceVsBaseline)).toBe(1196.4);
  });

  it('Haiku 5.5 + voyage-4-lite: chatbot $60.02, savings $4,106.65 (98.6%), difference −$1,138.09', () => {
    const r = rowOf('setup-haiku');
    expect(round2(r.chatbotCost)).toBe(60.02);
    expect(round2(r.savings)).toBe(4106.65);
    expect(Math.round(r.savingsPct * 1000) / 10).toBeCloseTo(98.6, 1);
    expect(round2(r.differenceVsBaseline)).toBe(-1138.09);
  });

  it('Opus 5.5 + voyage-4 (20% off): inference $1,915.20, chatbot $1,915.71, savings $2,250.95', () => {
    const r = rowOf('setup-opus-discount');
    expect(round2(r.inferenceMonthlyCost)).toBe(1915.2);
    expect(round2(r.chatbotCost)).toBe(1915.71);
    expect(round2(r.savings)).toBe(2250.95);
  });
});
