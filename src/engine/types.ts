export type LongContext = {
  threshold: number;
  input: number;
  output: number;
  cache_hit?: number;
};

export type LLMModel = {
  id: string;
  name: string;
  provider: string;
  input: number;
  output: number;
  cache_hit?: number;
  new_tokenizer?: boolean;
  long_context?: LongContext;
  class_example?: boolean;
  custom?: boolean;
  hidden?: boolean;
};

export type EmbeddingModel = {
  id: string;
  name: string;
  provider: string;
  price: number;
  free_tokens?: number;
  note?: string;
  custom?: boolean;
  hidden?: boolean;
};

export type PricingConfig = {
  as_of: string;
  notes?: string;
  sources?: string[];
  llm_models: LLMModel[];
  embedding_models: EmbeddingModel[];
};

export type ComponentKey = 'userQuery' | 'systemPrompt' | 'pdfs' | 'faqs' | 'tickets';

export type InferenceInputs = {
  userQueryTokens: number;
  systemPromptTokens: number;
  pdfChunkSize: number;
  pdfTopK: number;
  faqTokensPerItem: number;
  faqTopK: number;
  ticketTokensPerItem: number;
  ticketTopK: number;
  enabled: Record<ComponentKey, boolean>;
  outputTokens: number;
  queriesPerDay: number;
  daysPerMonth: number;
  // advanced
  cachedInputPct: number; // 0..1
  batchApi: boolean;
  thinkingOutputTokens: number;
  claudeTokenizerAdjustment: boolean;
};

export type ComponentTotal = {
  key: ComponentKey;
  label: string;
  enabled: boolean;
  tokens: number;
  formula: string;
};

export type ModelInferenceCost = {
  model: LLMModel;
  effectiveInput: number;
  effectiveOutput: number;
  effectiveCacheHit?: number;
  tier: 'standard' | 'long';
  costPerInputQuery: number;
  costPerOutputQuery: number;
  costPerQuery: number;
  costPerMonth: number;
  tokenizerMultiplierApplied: number;
};

export type InferenceResult = {
  components: ComponentTotal[];
  totalInputTokens: number;
  totalInputTokensRaw: number;
  outputTokens: number;
  totalTokensPerQuery: number;
  monthlyVolume: number;
  perModel: ModelInferenceCost[];
  medianModelId?: string;
  cheapestModelId?: string;
  mostExpensiveModelId?: string;
  steps: string[];
};

export type KBKey = 'tickets' | 'faqs' | 'pdfs';

export type EmbeddingInputs = {
  tokensPerWord: number;
  tickets: { count: number; wordsPer: number };
  faqs: { count: number; wordsPer: number };
  pdfs: { count: number; wordsPer: number };
  userQueryTokens: number;
  queriesPerMonth: number;
  embeddingModelId: string;
};

export type KBBlock = {
  key: KBKey;
  label: string;
  count: number;
  wordsPer: number;
  totalWords: number;
  totalTokens: number;
};

export type EmbeddingResult = {
  blocks: KBBlock[];
  ragEmbeddingTokens: number;
  ragEmbeddingCost: number;
  userQueryTokensTotal: number;
  userQueryEmbeddingCost: number;
  firstMonthTotal: number;
  ongoingMonthTotal: number;
  pricePerMillion: number;
  model?: EmbeddingModel;
  perEmbeddingModel: Array<{
    model: EmbeddingModel;
    ragCost: number;
    queryCost: number;
    firstMonthTotal: number;
    ongoingMonthTotal: number;
  }>;
  steps: string[];
};

export type SavingsInputs = {
  queriesPerDay: number;
  queriesPerAgentPerDay: number;
  daysPerMonth: number;
  salaryPerAgent: number;
  adminCostPerAgent: number;
  roundAgentsUp: boolean;
  chatbotModelId: string;
  embeddingFirstMonth: boolean;
  humanEscalationPct: number; // 0..1
  otherMonthlyCosts: number;
  oneTimeBuildCost: number;
};

export type SavingsResult = {
  queriesPerAgentPerMonth: number;
  monthlyVolume: number;
  agentsRequiredRaw: number;
  agentsRequired: number;
  costPerAgentPerMonth: number;
  humanMonthlyCost: number;
  inferenceMonthlyCost: number;
  embeddingMonthlyCost: number;
  escalationCost: number;
  otherCosts: number;
  chatbotMonthlyCost: number;
  monthlySavings: number;
  savingsPct: number;
  annualSavings: number;
  paybackMonths: number | null;
  steps: string[];
};

export type ComparisonSetup = {
  id: string;
  name: string;
  llmModelId: string;
  embeddingModelId: string;
  discountPct: number; // 0..1, per-setup LLM discount
  promptCachingPct?: number;
  batchApi?: boolean;
  outputTokensOverride?: number;
  humanEscalationPct?: number;
  rating?: number;
  notes?: string;
  firstMonth?: boolean;
};

export type ComparisonRow = {
  setup: ComparisonSetup;
  llmModel?: LLMModel;
  embeddingModel?: EmbeddingModel;
  inferenceMonthlyCost: number;
  embeddingCostFirstMonth: number;
  embeddingCostOngoing: number;
  chatbotCost: number;
  humanCost: number;
  savings: number;
  savingsPct: number;
  annualSavings: number;
  differenceVsBaseline: number;
  warning?: string;
};

export type ComparisonResult = {
  rows: ComparisonRow[];
  baselineId: string;
  cheapestId?: string;
  highestSavingsId?: string;
};
