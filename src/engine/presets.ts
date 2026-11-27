import type { EmbeddingInputs, InferenceInputs, SavingsInputs } from './types';
import { DEFAULT_INFERENCE_INPUTS } from './inference';
import { DEFAULT_EMBEDDING_INPUTS } from './embedding';
import { DEFAULT_SAVINGS_INPUTS } from './savings';

export type PresetId = 'reference' | 'claude-voyage' | 'blank';

export type Preset = {
  id: PresetId;
  label: string;
  description: string;
  inference: InferenceInputs;
  embedding: EmbeddingInputs;
  savings: SavingsInputs;
  defaultChatbotModelId: string;
  defaultEmbeddingModelId: string;
};

export const PRESETS: Record<PresetId, Preset> = {
  reference: {
    id: 'reference',
    label: 'ChatGPT + text-embedding-3-large',
    description:
      'OpenAI stack: GPT-6.2 Sol as the chatbot model, OpenAI\'s text-embedding-3-large for embeddings. Starting point for a mid-size customer-support RAG chatbot with numbers that round cleanly.',
    inference: { ...DEFAULT_INFERENCE_INPUTS },
    embedding: { ...DEFAULT_EMBEDDING_INPUTS, embeddingModelId: 'text-embedding-3-large' },
    savings: { ...DEFAULT_SAVINGS_INPUTS, chatbotModelId: 'gpt-6-2-sol' },
    defaultChatbotModelId: 'gpt-6-2-sol',
    defaultEmbeddingModelId: 'text-embedding-3-large',
  },
  'claude-voyage': {
    id: 'claude-voyage',
    label: 'Claude + Voyage',
    description:
      'Same token inputs as the ChatGPT preset, using the median-priced Claude model (Opus 5.5) and Voyage AI voyage-4 embeddings.',
    inference: { ...DEFAULT_INFERENCE_INPUTS },
    embedding: { ...DEFAULT_EMBEDDING_INPUTS, embeddingModelId: 'voyage-4' },
    savings: { ...DEFAULT_SAVINGS_INPUTS, chatbotModelId: 'claude-opus-5-5' },
    defaultChatbotModelId: 'claude-opus-5-5',
    defaultEmbeddingModelId: 'voyage-4',
  },
  blank: {
    id: 'blank',
    label: 'Blank',
    description: 'All counts set to 0 so you can model your own project from scratch.',
    inference: {
      ...DEFAULT_INFERENCE_INPUTS,
      userQueryTokens: 0,
      systemPromptTokens: 0,
      pdfChunkSize: 0,
      pdfTopK: 0,
      faqTokensPerItem: 0,
      faqTopK: 0,
      ticketTokensPerItem: 0,
      ticketTopK: 0,
      outputTokens: 0,
      queriesPerDay: 0,
    },
    embedding: {
      ...DEFAULT_EMBEDDING_INPUTS,
      tickets: { count: 0, wordsPer: 0 },
      faqs: { count: 0, wordsPer: 0 },
      pdfs: { count: 0, wordsPer: 0 },
      userQueryTokens: 0,
      queriesPerMonth: 0,
    },
    savings: { ...DEFAULT_SAVINGS_INPUTS, queriesPerDay: 0, salaryPerAgent: 0, adminCostPerAgent: 0 },
    defaultChatbotModelId: 'gpt-6-2-sol',
    defaultEmbeddingModelId: 'text-embedding-3-large',
  },
};
