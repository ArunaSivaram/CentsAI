// Lazy-loaded DOCX word counter via mammoth (ESM build).
export async function readDocxWordCount(file: File): Promise<{ words: number; items: number }> {
  const mammothMod: any = await import(
    /* @vite-ignore */ 'https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js' as string
  );
  const mammoth = mammothMod.default ?? (globalThis as any).mammoth ?? mammothMod;
  const buf = await file.arrayBuffer();
  const { value } = await mammoth.extractRawText({ arrayBuffer: buf });
  const words = value.trim().split(/\s+/).filter(Boolean).length;
  return { words, items: 1 };
}
