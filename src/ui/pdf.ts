// Lazy-loaded PDF text extractor using pdf.js from unpkg's ESM build.
// Loaded only when the user opens the file-upload feature.
export async function readPdfWordCount(file: File): Promise<{ words: number; items: number }> {
  const pdfjs: any = await import(/* @vite-ignore */ 'https://unpkg.com/pdfjs-dist@4.6.82/build/pdf.min.mjs' as string);
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://unpkg.com/pdfjs-dist@4.6.82/build/pdf.worker.min.mjs';
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  let full = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const text = await page.getTextContent();
    full += ' ' + text.items.map((it: any) => it.str).join(' ');
  }
  const words = full.trim().split(/\s+/).filter(Boolean).length;
  return { words, items: 1 };
}
