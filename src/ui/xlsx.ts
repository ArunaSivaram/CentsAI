// Lazy-loaded xlsx/csv word counter via SheetJS (CDN ESM build).
export async function readSpreadsheetWordCount(
  file: File,
): Promise<{ words: number; items: number }> {
  const XLSX: any = await import(
    /* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm' as string
  );
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  let totalWords = 0;
  let rows = 0;
  for (const name of wb.SheetNames) {
    const sheet = wb.Sheets[name];
    const csv: string = XLSX.utils.sheet_to_csv(sheet);
    const lines = csv.split(/\n/).filter((l) => l.trim());
    rows += lines.length;
    for (const line of lines) {
      totalWords += line.split(/[,\s]+/).filter(Boolean).length;
    }
  }
  return { words: totalWords, items: Math.max(1, rows) };
}
