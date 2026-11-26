import type {
  EmbeddingResult,
  InferenceResult,
  ModelInferenceCost,
  SavingsInputs,
  SavingsResult,
} from './types';
import { fmtInt, fmtMoney, fmtPct } from './format';

export const DEFAULT_SAVINGS_INPUTS: SavingsInputs = {
  queriesPerDay: 5000,
  queriesPerAgentPerDay: 600,
  daysPerMonth: 30,
  salaryPerAgent: 400,
  adminCostPerAgent: 100,
  roundAgentsUp: false,
  chatbotModelId: '',
  embeddingFirstMonth: true,
  humanEscalationPct: 0,
  otherMonthlyCosts: 0,
  oneTimeBuildCost: 0,
};

export function pickChatbotModel(
  inference: InferenceResult,
  chatbotModelId: string,
): ModelInferenceCost | undefined {
  if (chatbotModelId) {
    const found = inference.perModel.find((m) => m.model.id === chatbotModelId);
    if (found) return found;
  }
  if (inference.medianModelId) {
    return inference.perModel.find((m) => m.model.id === inference.medianModelId);
  }
  return inference.perModel[0];
}

export function calcSavings(
  inputs: SavingsInputs,
  inference: InferenceResult,
  embedding: EmbeddingResult,
): SavingsResult {
  const monthlyVolume = inputs.queriesPerDay * inputs.daysPerMonth;
  const queriesPerAgentPerMonth = inputs.queriesPerAgentPerDay * inputs.daysPerMonth;
  const agentsRequiredRaw = queriesPerAgentPerMonth > 0 ? monthlyVolume / queriesPerAgentPerMonth : 0;
  const agentsRequired = inputs.roundAgentsUp ? Math.ceil(agentsRequiredRaw) : agentsRequiredRaw;
  const costPerAgentPerMonth = inputs.salaryPerAgent + inputs.adminCostPerAgent;
  const humanMonthlyCost = agentsRequired * costPerAgentPerMonth;

  const chatbotCostEntry = pickChatbotModel(inference, inputs.chatbotModelId);
  const inferenceMonthlyCost = chatbotCostEntry?.costPerMonth ?? 0;
  const embeddingMonthlyCost = inputs.embeddingFirstMonth
    ? embedding.firstMonthTotal
    : embedding.ongoingMonthTotal;

  const escalationPerQuery =
    queriesPerAgentPerMonth > 0 ? costPerAgentPerMonth / queriesPerAgentPerMonth : 0;
  const escalationCost = inputs.humanEscalationPct * monthlyVolume * escalationPerQuery;
  const otherCosts = inputs.otherMonthlyCosts;

  const chatbotMonthlyCost = inferenceMonthlyCost + embeddingMonthlyCost + escalationCost + otherCosts;
  const monthlySavings = humanMonthlyCost - chatbotMonthlyCost;
  const savingsPct = humanMonthlyCost > 0 ? monthlySavings / humanMonthlyCost : 0;
  const annualSavings = monthlySavings * 12;
  const paybackMonths =
    inputs.oneTimeBuildCost > 0 && monthlySavings > 0
      ? inputs.oneTimeBuildCost / monthlySavings
      : null;

  const steps = [
    `Human agents required = ${fmtInt(monthlyVolume)} queries/month ÷ (${fmtInt(
      inputs.queriesPerAgentPerDay,
    )} × ${fmtInt(inputs.daysPerMonth)}) = ${agentsRequiredRaw.toFixed(2)}`,
    `Cost of human support = ${agentsRequired.toFixed(2)} × (${fmtMoney(
      inputs.salaryPerAgent,
    )} + ${fmtMoney(inputs.adminCostPerAgent)}) = ${fmtMoney(humanMonthlyCost)} / month`,
    `RAG chatbot cost = inference ${fmtMoney(inferenceMonthlyCost)} + embedding ${fmtMoney(
      embeddingMonthlyCost,
      2,
    )}${escalationCost ? ` + escalation ${fmtMoney(escalationCost)}` : ''}${
      otherCosts ? ` + other ${fmtMoney(otherCosts)}` : ''
    } = ${fmtMoney(chatbotMonthlyCost)} / month`,
    `Monthly savings = ${fmtMoney(humanMonthlyCost)} − ${fmtMoney(chatbotMonthlyCost)} = ${fmtMoney(
      monthlySavings,
    )} (${fmtPct(savingsPct)})`,
  ];

  return {
    queriesPerAgentPerMonth,
    monthlyVolume,
    agentsRequiredRaw,
    agentsRequired,
    costPerAgentPerMonth,
    humanMonthlyCost,
    inferenceMonthlyCost,
    embeddingMonthlyCost,
    escalationCost,
    otherCosts,
    chatbotMonthlyCost,
    monthlySavings,
    savingsPct,
    annualSavings,
    paybackMonths,
    steps,
  };
}
