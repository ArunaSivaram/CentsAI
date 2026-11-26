import type { EmbeddingInputs, EmbeddingModel, EmbeddingResult, KBBlock, KBKey } from './types';
import { fmtInt, fmtMoney } from './format';

export const DEFAULT_EMBEDDING_INPUTS: EmbeddingInputs = {
  tokensPerWord: 1.3,
  tickets: { count: 10000, wordsPer: 400 },
  faqs: { count: 50, wordsPer: 400 },
  pdfs: { count: 50, wordsPer: 5000 },
  userQueryTokens: 20,
  queriesPerMonth: 150000,
  embeddingModelId: 'text-embedding-3-large',
};

const KB_LABELS: Record<KBKey, string> = {
  tickets: 'Database Input',
  faqs: 'FAQs',
  pdfs: 'PDFs',
};

function buildBlocks(inputs: EmbeddingInputs): KBBlock[] {
  const sources: Array<{ key: KBKey; count: number; wordsPer: number }> = [
    { key: 'tickets', count: inputs.tickets.count, wordsPer: inputs.tickets.wordsPer },
    { key: 'faqs', count: inputs.faqs.count, wordsPer: inputs.faqs.wordsPer },
    { key: 'pdfs', count: inputs.pdfs.count, wordsPer: inputs.pdfs.wordsPer },
  ];
  return sources.map((src) => {
    const totalWords = src.count * src.wordsPer;
    const totalTokens = totalWords * inputs.tokensPerWord;
    return {
      key: src.key,
      label: KB_LABELS[src.key],
      count: src.count,
      wordsPer: src.wordsPer,
      totalWords,
      totalTokens,
    };
  });
}

export function calcEmbedding(inputs: EmbeddingInputs, models: EmbeddingModel[]): EmbeddingResult {
  const blocks = buildBlocks(inputs);
  const ragEmbeddingTokens = blocks.reduce((sum, b) => sum + b.totalTokens, 0);
  const userQueryTokensTotal = inputs.userQueryTokens * inputs.queriesPerMonth;

  const selected = models.find((m) => m.id === inputs.embeddingModelId && !m.hidden)
    ?? models.find((m) => !m.hidden);
  const price = selected?.price ?? 0;

  const ragEmbeddingCost = (ragEmbeddingTokens * price) / 1_000_000;
  const userQueryEmbeddingCost = (userQueryTokensTotal * price) / 1_000_000;
  const firstMonthTotal = ragEmbeddingCost + userQueryEmbeddingCost;
  const ongoingMonthTotal = userQueryEmbeddingCost;

  const perEmbeddingModel = models
    .filter((m) => !m.hidden)
    .map((m) => {
      const r = (ragEmbeddingTokens * m.price) / 1_000_000;
      const q = (userQueryTokensTotal * m.price) / 1_000_000;
      return {
        model: m,
        ragCost: r,
        queryCost: q,
        firstMonthTotal: r + q,
        ongoingMonthTotal: q,
      };
    });

  const steps = [
    `RAG embedding tokens = Database Input ${fmtInt(blocks[0].totalTokens)} + FAQs ${fmtInt(
      blocks[1].totalTokens,
    )} + PDFs ${fmtInt(blocks[2].totalTokens)} = ${fmtInt(ragEmbeddingTokens)}`,
    `RAG embedding cost (one-time) = ${fmtInt(ragEmbeddingTokens)} × $${price} / 1,000,000 = ${fmtMoney(
      ragEmbeddingCost,
      4,
    )}`,
    `User-query embedding (monthly) = ${fmtInt(inputs.userQueryTokens)} tok × ${fmtInt(
      inputs.queriesPerMonth,
    )} queries = ${fmtInt(userQueryTokensTotal)} tok → ${fmtMoney(userQueryEmbeddingCost, 4)}`,
    `First-month total = ${fmtMoney(firstMonthTotal, 4)}; ongoing month = ${fmtMoney(
      ongoingMonthTotal,
      4,
    )}`,
  ];

  return {
    blocks,
    ragEmbeddingTokens,
    ragEmbeddingCost,
    userQueryTokensTotal,
    userQueryEmbeddingCost,
    firstMonthTotal,
    ongoingMonthTotal,
    pricePerMillion: price,
    model: selected,
    perEmbeddingModel,
    steps,
  };
}
