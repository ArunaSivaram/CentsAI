import type {
  ComponentKey,
  ComponentTotal,
  InferenceInputs,
  InferenceResult,
  LLMModel,
  ModelInferenceCost,
} from './types';
import { fmtInt, fmtMoney, fmtMoneyMicro } from './format';

export const DEFAULT_INFERENCE_INPUTS: InferenceInputs = {
  userQueryTokens: 20,
  systemPromptTokens: 250,
  pdfChunkSize: 600,
  pdfTopK: 3,
  faqTokensPerItem: 60,
  faqTopK: 3,
  ticketTokensPerItem: 80,
  ticketTopK: 3,
  enabled: {
    userQuery: true,
    systemPrompt: true,
    pdfs: true,
    faqs: true,
    tickets: true,
  },
  outputTokens: 300,
  queriesPerDay: 5000,
  daysPerMonth: 30,
  cachedInputPct: 0,
  batchApi: false,
  thinkingOutputTokens: 0,
  claudeTokenizerAdjustment: false,
};

const COMPONENT_LABELS: Record<ComponentKey, string> = {
  userQuery: 'User query',
  systemPrompt: 'System prompt',
  pdfs: 'PDFs (RAG)',
  faqs: 'FAQs (RAG)',
  tickets: 'Database Input (RAG)',
};

export function computeComponentTokens(inputs: InferenceInputs): ComponentTotal[] {
  const { enabled } = inputs;
  const components: ComponentTotal[] = [
    {
      key: 'userQuery',
      label: COMPONENT_LABELS.userQuery,
      enabled: !!enabled.userQuery,
      tokens: inputs.userQueryTokens,
      formula: `${fmtInt(inputs.userQueryTokens)} tokens`,
    },
    {
      key: 'systemPrompt',
      label: COMPONENT_LABELS.systemPrompt,
      enabled: !!enabled.systemPrompt,
      tokens: inputs.systemPromptTokens,
      formula: `${fmtInt(inputs.systemPromptTokens)} tokens`,
    },
    {
      key: 'pdfs',
      label: COMPONENT_LABELS.pdfs,
      enabled: !!enabled.pdfs,
      tokens: inputs.pdfChunkSize * inputs.pdfTopK,
      formula: `${fmtInt(inputs.pdfChunkSize)} × ${fmtInt(inputs.pdfTopK)} = ${fmtInt(
        inputs.pdfChunkSize * inputs.pdfTopK,
      )}`,
    },
    {
      key: 'faqs',
      label: COMPONENT_LABELS.faqs,
      enabled: !!enabled.faqs,
      tokens: inputs.faqTokensPerItem * inputs.faqTopK,
      formula: `${fmtInt(inputs.faqTokensPerItem)} × ${fmtInt(inputs.faqTopK)} = ${fmtInt(
        inputs.faqTokensPerItem * inputs.faqTopK,
      )}`,
    },
    {
      key: 'tickets',
      label: COMPONENT_LABELS.tickets,
      enabled: !!enabled.tickets,
      tokens: inputs.ticketTokensPerItem * inputs.ticketTopK,
      formula: `${fmtInt(inputs.ticketTokensPerItem)} × ${fmtInt(inputs.ticketTopK)} = ${fmtInt(
        inputs.ticketTokensPerItem * inputs.ticketTopK,
      )}`,
    },
  ];
  return components;
}

function tokenizerMultiplier(model: LLMModel, claudeAdjustment: boolean): number {
  if (claudeAdjustment && model.new_tokenizer) return 1.3;
  return 1;
}

function priceTier(
  model: LLMModel,
  effectiveInput: number,
): { input: number; output: number; cache_hit?: number; tier: 'standard' | 'long' } {
  if (model.long_context && effectiveInput >= model.long_context.threshold) {
    return {
      input: model.long_context.input,
      output: model.long_context.output,
      cache_hit: model.long_context.cache_hit,
      tier: 'long',
    };
  }
  return { input: model.input, output: model.output, cache_hit: model.cache_hit, tier: 'standard' };
}

export function computeModelCost(
  model: LLMModel,
  inputs: InferenceInputs,
  totalInputTokensRaw: number,
  outputTokensBase: number,
): ModelInferenceCost {
  const multiplier = tokenizerMultiplier(model, inputs.claudeTokenizerAdjustment);
  const effectiveInput = totalInputTokensRaw * multiplier;
  const outputWithThinking = outputTokensBase + inputs.thinkingOutputTokens;
  const effectiveOutput = outputWithThinking;

  const tier = priceTier(model, effectiveInput);
  const pricePerMillion = 1_000_000;

  const cachedTokens = effectiveInput * (inputs.cachedInputPct ?? 0);
  const freshTokens = effectiveInput - cachedTokens;

  const batchMultiplier = inputs.batchApi ? 0.5 : 1;

  const inputCostFresh = (freshTokens * tier.input) / pricePerMillion;
  const inputCostCached =
    tier.cache_hit != null
      ? (cachedTokens * tier.cache_hit) / pricePerMillion
      : (cachedTokens * tier.input) / pricePerMillion; // no cache price → treat as full
  const costPerInputQuery = (inputCostFresh + inputCostCached) * batchMultiplier;
  const costPerOutputQuery = ((effectiveOutput * tier.output) / pricePerMillion) * batchMultiplier;
  const costPerQuery = costPerInputQuery + costPerOutputQuery;
  const monthlyVolume = inputs.queriesPerDay * inputs.daysPerMonth;
  const costPerMonth = costPerQuery * monthlyVolume;

  return {
    model,
    effectiveInput,
    effectiveOutput,
    effectiveCacheHit: tier.cache_hit,
    tier: tier.tier,
    costPerInputQuery,
    costPerOutputQuery,
    costPerQuery,
    costPerMonth,
    tokenizerMultiplierApplied: multiplier,
  };
}

function pickMedian(models: ModelInferenceCost[]): string | undefined {
  if (!models.length) return undefined;
  const sorted = [...models].sort((a, b) => a.costPerMonth - b.costPerMonth);
  const costs = sorted.map((m) => m.costPerMonth);
  let median: number;
  if (costs.length % 2 === 1) {
    median = costs[(costs.length - 1) / 2];
  } else {
    median = (costs[costs.length / 2 - 1] + costs[costs.length / 2]) / 2;
  }
  // find the model whose cost is closest to median; on ties, the cheaper one wins
  let best: ModelInferenceCost | undefined;
  let bestDelta = Infinity;
  for (const m of sorted) {
    const delta = Math.abs(m.costPerMonth - median);
    if (delta < bestDelta - 1e-9 || (Math.abs(delta - bestDelta) < 1e-9 && best && m.costPerMonth < best.costPerMonth)) {
      best = m;
      bestDelta = delta;
    }
  }
  return best?.model.id;
}

export function calcInference(inputs: InferenceInputs, models: LLMModel[]): InferenceResult {
  const components = computeComponentTokens(inputs);
  const totalInputTokensRaw = components
    .filter((c) => c.enabled)
    .reduce((sum, c) => sum + c.tokens, 0);
  const outputTokensBase = inputs.outputTokens;
  const monthlyVolume = inputs.queriesPerDay * inputs.daysPerMonth;
  const visibleModels = models.filter((m) => !m.hidden);
  const perModel = visibleModels.map((m) =>
    computeModelCost(m, inputs, totalInputTokensRaw, outputTokensBase),
  );

  const cheapest = perModel.length
    ? perModel.reduce((a, b) => (a.costPerMonth <= b.costPerMonth ? a : b))
    : undefined;
  const mostExpensive = perModel.length
    ? perModel.reduce((a, b) => (a.costPerMonth >= b.costPerMonth ? a : b))
    : undefined;
  const medianId = pickMedian(perModel);

  const steps: string[] = [];
  steps.push(
    `Total input tokens per query = ${components
      .filter((c) => c.enabled)
      .map((c) => `${c.label} ${fmtInt(c.tokens)}`)
      .join(' + ')} = ${fmtInt(totalInputTokensRaw)}`,
  );
  steps.push(
    `Total tokens per query = ${fmtInt(totalInputTokensRaw)} input + ${fmtInt(
      outputTokensBase + inputs.thinkingOutputTokens,
    )} output = ${fmtInt(totalInputTokensRaw + outputTokensBase + inputs.thinkingOutputTokens)}`,
  );
  steps.push(
    `Monthly volume = ${fmtInt(inputs.queriesPerDay)} queries/day × ${fmtInt(
      inputs.daysPerMonth,
    )} days = ${fmtInt(monthlyVolume)}`,
  );
  if (cheapest) {
    steps.push(
      `Cheapest: ${cheapest.model.name} at ${fmtMoneyMicro(
        cheapest.costPerQuery,
      )} per query → ${fmtMoney(cheapest.costPerMonth)} / month`,
    );
  }

  return {
    components,
    totalInputTokens: totalInputTokensRaw,
    totalInputTokensRaw,
    outputTokens: outputTokensBase + inputs.thinkingOutputTokens,
    totalTokensPerQuery: totalInputTokensRaw + outputTokensBase + inputs.thinkingOutputTokens,
    monthlyVolume,
    perModel,
    cheapestModelId: cheapest?.model.id,
    mostExpensiveModelId: mostExpensive?.model.id,
    medianModelId: medianId,
    steps,
  };
}
