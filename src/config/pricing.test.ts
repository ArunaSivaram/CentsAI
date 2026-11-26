import { describe, expect, it } from 'vitest';
import pricing from './pricing.json';

describe('pricing.json integrity', () => {
  it('has a valid as_of date', () => {
    expect(pricing.as_of).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(pricing.as_of))).toBe(false);
  });

  it('has no negative or missing LLM prices', () => {
    for (const m of pricing.llm_models) {
      expect(m.input).toBeGreaterThanOrEqual(0);
      expect(m.output).toBeGreaterThanOrEqual(0);
      expect(m.name).toBeTruthy();
      expect(m.id).toBeTruthy();
      expect(m.provider).toBeTruthy();
    }
  });

  it('has no negative or missing embedding prices', () => {
    for (const m of pricing.embedding_models) {
      expect(m.price).toBeGreaterThanOrEqual(0);
      expect(m.name).toBeTruthy();
      expect(m.id).toBeTruthy();
      expect(m.provider).toBeTruthy();
    }
  });

  it('has unique model IDs', () => {
    const ids = pricing.llm_models.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    const eids = pricing.embedding_models.map((m) => m.id);
    expect(new Set(eids).size).toBe(eids.length);
  });
});
