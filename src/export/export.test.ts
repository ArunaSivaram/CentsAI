import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import pricing from '../config/pricing.json';
import {
  DEFAULT_EMBEDDING_INPUTS,
  DEFAULT_INFERENCE_INPUTS,
  DEFAULT_SAVINGS_INPUTS,
} from '../engine';
import { postProcessWorkbook } from './xlsxPostProcess';

async function buildTestWorkbook(): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.calcProperties.fullCalcOnLoad = true;

  // Minimal Inference sheet needed by references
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

  // tblModels
  const models = (pricing.llm_models as any[]).map((m) => [m.name, m.input, m.output, null, null, null, null]);
  inf.addTable({
    name: 'tblModels',
    ref: 'E6',
    headerRow: true,
    totalsRow: false,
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

  // tblEmbeddingModels
  const embeds = (pricing.embedding_models as any[]).map((m) => [m.provider, m.name, m.price, m.note ?? '']);
  emb.addTable({
    name: 'tblEmbeddingModels',
    ref: 'L6',
    headerRow: true,
    totalsRow: false,
    columns: [
      { name: 'Provider' },
      { name: 'Model' },
      { name: 'Price per 1M tokens' },
      { name: 'Notes' },
    ],
    rows: embeds,
  });

  // tblCompare
  const cmp = wb.addWorksheet('Compare');
  cmp.addTable({
    name: 'tblCompare',
    ref: 'B6',
    headerRow: true,
    totalsRow: false,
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
      ['ChatGPT + text-embedding-3-large', 'GPT-6.2 Sol (reference)', 'text-embedding-3-large', 0, null, null, null, null, null, null, null, null],
    ],
  });

  // Params match the real export so the post-processor has something to patch
  void DEFAULT_INFERENCE_INPUTS;
  void DEFAULT_EMBEDDING_INPUTS;
  void DEFAULT_SAVINGS_INPUTS;

  return await wb.xlsx.writeBuffer() as ArrayBuffer;
}

describe('Excel export post-processor', () => {
  it('injects calculatedColumnFormula for every expected column', async () => {
    const buf = await buildTestWorkbook();
    const patched = await postProcessWorkbook(buf);
    const zip = await JSZip.loadAsync(patched);
    const tableFiles = Object.keys(zip.files).filter((f) => f.startsWith('xl/tables/') && f.endsWith('.xml'));
    const xmls = await Promise.all(tableFiles.map((f) => zip.files[f].async('string')));

    const tblModels = xmls.find((x) => /name="tblModels"/.test(x))!;
    expect(tblModels).toBeTruthy();
    expect(tblModels).toContain('<calculatedColumnFormula>');
    expect(tblModels).toContain("tblModels[[#This Row],[Input cost($) per 1M token]]");
    expect(tblModels).toContain("tblModels[[#This Row],[Output cost($) per 1M token]]");
    expect(tblModels).toContain("Cost per input query");
    expect(tblModels).toContain("Total cost per month");

    const tblCompare = xmls.find((x) => /name="tblCompare"/.test(x))!;
    expect(tblCompare).toBeTruthy();
    expect(tblCompare).toContain('IFERROR(INDEX(tblModels[Total cost per month]');
    expect(tblCompare).toContain('IFERROR(INDEX(tblEmbeddingModels[Price per 1M tokens]');
    expect(tblCompare).toContain('(1-tblCompare[[#This Row],[Your discount %]])');
    expect(tblCompare).toContain("'Cost Savings'!$E$19");
    // All 7 calculated columns
    const calcCols = (tblCompare.match(/<calculatedColumnFormula>/g) ?? []).length;
    expect(calcCols).toBe(7);
  });
});
