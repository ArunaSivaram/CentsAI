// Node script that invokes the real export flow and writes an xlsx file.
// We stub out the browser-only bits (document, URL, etc.) so the module
// runs under Node.
import { writeFileSync } from 'fs';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import pricing from '../src/config/pricing.json' with { type: 'json' };

const { postProcessWorkbook } = await import('../src/export/xlsxPostProcess.ts');

// Build a representative workbook with the same structure as the UI exports
const wb = new ExcelJS.Workbook();
wb.calcProperties.fullCalcOnLoad = true;

const inf = wb.addWorksheet('Inference');
inf.getCell('C12').value = 2490;
inf.getCell('C13').value = 300;
inf.getCell('C15').value = 5000;
inf.getCell('C16').value = 30;
inf.getCell('C17').value = 150000;

const emb = wb.addWorksheet('Embeddings');
emb.getCell('C3').value = 1.3;
emb.getCell('C16').value = 5551000;
emb.getCell('C25').value = 3000000;
emb.getCell('C29').value = 1.11;
const sav = wb.addWorksheet('Cost Savings');
sav.getCell('E19').value = 4166.67;

const models = pricing.llm_models.map((m) => [m.name, m.input, m.output, null, null, null, null]);
inf.addTable({
  name: 'tblModels',
  ref: 'E6',
  headerRow: true,
  columns: [
    { name: 'Model Name' },
    { name: 'Input cost($) per 1M token' },
    { name: 'Output cost($) per 1M token' },
    { name: 'Cost per input query($)' },
    { name: 'Cost per output query($)' },
    { name: 'Total cost per query($)' },
    { name: 'Total cost per month' },
  ],
  rows: models,
});

const embs = pricing.embedding_models.map((m) => [m.provider, m.name, m.price, m.note ?? '']);
emb.addTable({
  name: 'tblEmbeddingModels',
  ref: 'L6',
  headerRow: true,
  columns: [
    { name: 'Provider' },
    { name: 'Model' },
    { name: 'Price per 1M tokens' },
    { name: 'Notes' },
  ],
  rows: embs,
});

const cmp = wb.addWorksheet('Compare');
cmp.addTable({
  name: 'tblCompare',
  ref: 'B6',
  headerRow: true,
  columns: [
    { name: 'Setup' },
    { name: 'LLM model' },
    { name: 'Embedding model' },
    { name: 'Your discount %' },
    { name: 'Your rating (1–5)' },
    { name: 'Monthly inference cost ($)' },
    { name: 'Embedding cost, first month ($)' },
    { name: 'RAG chatbot cost ($/month)' },
    { name: 'Human cost ($/month)' },
    { name: 'Savings ($/month)' },
    { name: 'Savings %' },
    { name: 'Difference vs baseline ($/month)' },
  ],
  rows: [
    ['Class example', 'GPT-6.2 Sol (class example)', 'text-embedding-3-large', 0, null, null, null, null, null, null, null, null],
    ['Claude Sonnet 5.5', 'Claude Sonnet 5.5', 'voyage-4', 0, null, null, null, null, null, null, null, null],
  ],
});

const rawBuf = await wb.xlsx.writeBuffer();
const patched = await postProcessWorkbook(rawBuf);
writeFileSync('/tmp/rag-cost-planner-sample.xlsx', Buffer.from(patched));

// Verify formulas are injected
const zip = await JSZip.loadAsync(patched);
const tableFiles = Object.keys(zip.files).filter((f) => f.startsWith('xl/tables/'));
for (const f of tableFiles) {
  const xml = await zip.files[f].async('string');
  const nameMatch = xml.match(/\bname="([^"]+)"/);
  const calcCount = (xml.match(/<calculatedColumnFormula>/g) ?? []).length;
  console.log(`  ${f.padEnd(28)}  table=${nameMatch?.[1].padEnd(22)}  calcColumns=${calcCount}`);
}
console.log('\nWrote /tmp/rag-cost-planner-sample.xlsx');
