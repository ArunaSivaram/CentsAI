export const DEFAULT_TOKENS_PER_WORD = 1.3;

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function countCharacters(text: string): number {
  return text.length;
}

export function estimateTokensFromText(
  text: string,
  tokensPerWord = DEFAULT_TOKENS_PER_WORD,
): {
  words: number;
  chars: number;
  tokensByWords: number;
  tokensByChars: number;
} {
  const words = countWords(text);
  const chars = countCharacters(text);
  return {
    words,
    chars,
    tokensByWords: Math.ceil(words * tokensPerWord),
    tokensByChars: Math.ceil(chars / 4),
  };
}
