import type { ComparisonSetup, EmbeddingInputs, InferenceInputs, SavingsInputs } from '../engine/types';

export type Shareable = {
  tab: string;
  preset: string;
  inference: InferenceInputs;
  embedding: EmbeddingInputs;
  savings: SavingsInputs;
  comparison?: { setups: ComparisonSetup[]; baselineId: string };
};

function toBase64(s: string): string {
  // utf-8 safe
  return btoa(unescape(encodeURIComponent(s)));
}
function fromBase64(s: string): string {
  return decodeURIComponent(escape(atob(s)));
}

export function encodeShareHash(data: Shareable): string {
  return 's=' + toBase64(JSON.stringify(data));
}

export function decodeShareHash(hash: string): Shareable | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const s = params.get('s');
  if (!s) return null;
  try {
    return JSON.parse(fromBase64(s));
  } catch {
    return null;
  }
}

export function currentShareUrl(data: Shareable): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#${encodeShareHash(data)}`;
}
