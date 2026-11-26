import type {
  ComparisonResult,
  ComparisonRow,
  ComparisonSetup,
  EmbeddingModel,
  InferenceInputs,
  LLMModel,
  EmbeddingInputs,
  SavingsInputs,
} from './types';
import { calcInference, computeModelCost } from './inference';
import { calcEmbedding } from './embedding';
import { calcSavings } from './savings';

export type CompareContext = {
  inference: InferenceInputs;
  embedding: EmbeddingInputs;
  savings: SavingsInputs;
  llmModels: LLMModel[];
  embeddingModels: EmbeddingModel[];
  baselineId: string;
};

export function runComparison(
  setups: ComparisonSetup[],
  ctx: CompareContext,
): ComparisonResult {
  const rows: ComparisonRow[] = setups.map((s) => {
    const llmModel = ctx.llmModels.find((m) => m.id === s.llmModelId);
    const embeddingModel = ctx.embeddingModels.find((m) => m.id === s.embeddingModelId);

    let warning: string | undefined;
    if (!llmModel) warning = `LLM model "${s.llmModelId}" not found`;
    else if (!embeddingModel) warning = `Embedding model "${s.embeddingModelId}" not found`;

    // Build per-setup inference inputs
    const inferenceInputs: InferenceInputs = {
      ...ctx.inference,
      cachedInputPct: s.promptCachingPct ?? ctx.inference.cachedInputPct,
      batchApi: s.batchApi ?? ctx.inference.batchApi,
      outputTokens: s.outputTokensOverride ?? ctx.inference.outputTokens,
    };
    const inference = calcInference(inferenceInputs, llmModel ? [llmModel] : []);
    const modelCost = llmModel
      ? computeModelCost(
          llmModel,
          inferenceInputs,
          inference.totalInputTokensRaw,
          inferenceInputs.outputTokens,
        )
      : null;
    const inferenceMonthlyCost = modelCost
      ? modelCost.costPerMonth * (1 - (s.discountPct ?? 0))
      : 0;

    // Embedding — recalculate with this setup's embedding model
    const embedding = embeddingModel
      ? calcEmbedding(
          { ...ctx.embedding, embeddingModelId: embeddingModel.id },
          [embeddingModel],
        )
      : null;
    const embeddingCostFirstMonth = embedding?.firstMonthTotal ?? 0;
    const embeddingCostOngoing = embedding?.ongoingMonthTotal ?? 0;
    const embeddingCost = s.firstMonth === false ? embeddingCostOngoing : embeddingCostFirstMonth;
    const chatbotCost = inferenceMonthlyCost + embeddingCost;

    // Human cost — use setup's escalation override if present
    const savingsInputs: SavingsInputs = {
      ...ctx.savings,
      humanEscalationPct: s.humanEscalationPct ?? ctx.savings.humanEscalationPct,
    };
    const savings = calcSavings(
      savingsInputs,
      { ...inference, perModel: modelCost ? [modelCost] : [] },
      embedding ?? {
        blocks: [],
        ragEmbeddingTokens: 0,
        ragEmbeddingCost: 0,
        userQueryTokensTotal: 0,
        userQueryEmbeddingCost: 0,
        firstMonthTotal: 0,
        ongoingMonthTotal: 0,
        pricePerMillion: 0,
        perEmbeddingModel: [],
        steps: [],
      },
    );
    const humanCost = savings.humanMonthlyCost;

    const monthSavings = humanCost - chatbotCost;
    const savingsPct = humanCost > 0 ? monthSavings / humanCost : 0;
    const annualSavings = monthSavings * 12;

    return {
      setup: s,
      llmModel,
      embeddingModel,
      inferenceMonthlyCost,
      embeddingCostFirstMonth,
      embeddingCostOngoing,
      chatbotCost,
      humanCost,
      savings: monthSavings,
      savingsPct,
      annualSavings,
      differenceVsBaseline: 0, // filled in below
      warning,
    };
  });

  // Baseline
  const baselineIndex = Math.max(
    0,
    rows.findIndex((r) => r.setup.id === ctx.baselineId),
  );
  const baseline = rows[baselineIndex];
  if (baseline) {
    for (const r of rows) {
      r.differenceVsBaseline = r.chatbotCost - baseline.chatbotCost;
    }
  }

  const cheapest = rows.length
    ? rows.reduce((a, b) => (a.chatbotCost <= b.chatbotCost ? a : b))
    : undefined;
  const highest = rows.length
    ? rows.reduce((a, b) => (a.savings >= b.savings ? a : b))
    : undefined;

  return {
    rows,
    baselineId: baseline?.setup.id ?? '',
    cheapestId: cheapest?.setup.id,
    highestSavingsId: highest?.setup.id,
  };
}
