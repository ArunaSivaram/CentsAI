// Injects <calculatedColumnFormula> into each Excel Table so that typing a new
// row below the table causes formulas to autofill. ExcelJS does not write
// those elements, so we rewrite the table XML after the workbook is built.

const FORMULAS: Record<string, Record<string, string>> = {
  tblModels: {
    'Cost per input query($)':
      'tblModels[[#This Row],[Input cost($) per 1M token]]*Inference!$C$12/1000000',
    'Cost per output query($)':
      'tblModels[[#This Row],[Output cost($) per 1M token]]*Inference!$C$13/1000000',
    'Total cost per query($)':
      'tblModels[[#This Row],[Cost per input query($)]]+tblModels[[#This Row],[Cost per output query($)]]',
    'Total cost per month':
      'tblModels[[#This Row],[Total cost per query($)]]*Inference!$C$17',
  },
  tblCompare: {
    'Monthly inference cost ($)':
      "IFERROR(INDEX(tblModels[Total cost per month],MATCH(tblCompare[[#This Row],[LLM model]],tblModels[Model Name],0)),0)*(1-tblCompare[[#This Row],[Your discount %]])",
    'Embedding cost, first month ($)':
      '(Embeddings!$C$16+Embeddings!$C$25)*IFERROR(INDEX(tblEmbeddingModels[Price per 1M tokens],MATCH(tblCompare[[#This Row],[Embedding model]],tblEmbeddingModels[Model],0)),0)/1000000',
    'RAG chatbot cost ($/month)':
      'tblCompare[[#This Row],[Monthly inference cost ($)]]+tblCompare[[#This Row],[Embedding cost, first month ($)]]',
    'Human cost ($/month)': "'Cost Savings'!$E$19",
    'Savings ($/month)':
      'tblCompare[[#This Row],[Human cost ($/month)]]-tblCompare[[#This Row],[RAG chatbot cost ($/month)]]',
    'Savings %':
      'IF(tblCompare[[#This Row],[Human cost ($/month)]]=0,"",tblCompare[[#This Row],[Savings ($/month)]]/tblCompare[[#This Row],[Human cost ($/month)]])',
    'Difference vs baseline ($/month)':
      'tblCompare[[#This Row],[RAG chatbot cost ($/month)]]-INDEX(tblCompare[RAG chatbot cost ($/month)],1)',
  },
};

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function patchTableXml(xml: string): string {
  // Detect table name
  const nameMatch = xml.match(/<table[^>]*\sname="([^"]+)"/);
  if (!nameMatch) return xml;
  const name = nameMatch[1];
  const mapping = FORMULAS[name];
  if (!mapping) return xml;

  return xml.replace(/<tableColumn\b([^>]*?)\s*(\/>|>\s*<\/tableColumn>)/g, (match, attrs) => {
    const nameAttr = attrs.match(/\bname="([^"]+)"/);
    if (!nameAttr) return match;
    const colName = nameAttr[1];
    const formula = mapping[colName];
    if (!formula) return match;
    const esc = escapeXml(formula);
    return `<tableColumn${attrs}><calculatedColumnFormula>${esc}</calculatedColumnFormula></tableColumn>`;
  });
}

export async function postProcessWorkbook(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(buf);
  const tableFiles = Object.keys(zip.files).filter(
    (f) => f.startsWith('xl/tables/') && f.endsWith('.xml'),
  );
  for (const f of tableFiles) {
    const original = await zip.files[f].async('string');
    const patched = patchTableXml(original);
    if (patched !== original) zip.file(f, patched);
  }
  return await zip.generateAsync({ type: 'arraybuffer' });
}
