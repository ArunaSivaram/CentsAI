import type {
  ComparisonSetup,
  EmbeddingInputs,
  EmbeddingModel,
  InferenceInputs,
  LLMModel,
  SavingsInputs,
} from '../engine/types';
import { postProcessWorkbook } from './xlsxPostProcess';

type ExportInputs = {
  inference: InferenceInputs;
  embedding: EmbeddingInputs;
  savings: SavingsInputs;
  llmModels: LLMModel[];
  embeddingModels: EmbeddingModel[];
  comparison: {
    setups: ComparisonSetup[];
    baselineId: string;
  };
};

// Styles
const YELLOW = 'FFFFF7CD';
const GRAY = 'FFEEEEF1';
const HEADER_BG = 'FFF7F7F8';

function moneyFmt(digits: number) {
  const zeros = '0'.repeat(digits);
  return `"$"#,##0.${zeros || ''};-"$"#,##0.${zeros || ''}`;
}
const FMT_INT = '#,##0';
const FMT_MICRO = '"$"0.00000';
const FMT_PCT = '0.0%';

export async function exportWorkbook(data: ExportInputs): Promise<void> {
  const ExcelJS = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'CentsAI';
  wb.calcProperties.fullCalcOnLoad = true;

  // Keep models visible (not the hidden ones) so dropdowns stay consistent
  const visibleLlms = data.llmModels.filter((m) => !m.hidden);
  const visibleEmbeddings = data.embeddingModels.filter((m) => !m.hidden);

  const inferenceSheet = wb.addWorksheet('Inference', { views: [{ state: 'frozen', ySplit: 4 }] });
  const embeddingsSheet = wb.addWorksheet('Embeddings', { views: [{ state: 'frozen', ySplit: 12 }] });
  const savingsSheet = wb.addWorksheet('Cost Savings');
  const compareSheet = wb.addWorksheet('Compare', { views: [{ state: 'frozen', xSplit: 3, ySplit: 6 }] });

  buildInferenceSheet(inferenceSheet, data, visibleLlms);
  buildEmbeddingsSheet(embeddingsSheet, data, visibleEmbeddings);
  buildSavingsSheet(savingsSheet, data);
  buildCompareSheet(compareSheet, data);

  // Defined names so dropdowns reference live tables
  (wb as any).definedNames.add('ModelList', 'tblModels[Model Name]');
  (wb as any).definedNames.add('EmbeddingModelList', 'tblEmbeddingModels[Model]');

  const buf = await wb.xlsx.writeBuffer();
  const patched = await postProcessWorkbook(buf);
  const blob = new Blob([patched], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `centsai-${new Date().toISOString().slice(0, 10)}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setValue(ws: any, cell: string, value: any, opts: { fmt?: string; yellow?: boolean; bold?: boolean; gray?: boolean; header?: boolean } = {}) {
  const c = ws.getCell(cell);
  if (typeof value === 'string' && value.startsWith('=')) {
    c.value = { formula: value.slice(1) };
  } else {
    c.value = value;
  }
  if (opts.fmt) c.numFmt = opts.fmt;
  if (opts.yellow) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: YELLOW } };
  if (opts.gray) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRAY } };
  if (opts.header) {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_BG } };
    c.font = { bold: true };
  }
  if (opts.bold) c.font = { ...(c.font ?? {}), bold: true };
}

function buildInferenceSheet(ws: any, data: ExportInputs, models: LLMModel[]) {
  ws.getColumn('A').width = 2;
  ws.getColumn('B').width = 36;
  ws.getColumn('C').width = 18;
  ws.getColumn('D').width = 2;
  ws.getColumn('E').width = 32;
  ws.getColumn('F').width = 14;
  ws.getColumn('G').width = 14;
  ws.getColumn('H').width = 14;
  ws.getColumn('I').width = 14;
  ws.getColumn('J').width = 14;
  ws.getColumn('K').width = 16;

  // Title
  setValue(ws, 'B2', 'Inference — tokens → model → monthly cost', { bold: true });

  // Base Calculations header
  setValue(ws, 'B5', 'Base Calculations', { bold: true });
  setValue(ws, 'B6', 'Description', { header: true });
  setValue(ws, 'C6', 'Quantity', { header: true });

  const inf = data.inference;
  setValue(ws, 'B7', 'User Query'); setValue(ws, 'C7', inf.userQueryTokens, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'B8', 'System prompt'); setValue(ws, 'C8', inf.systemPromptTokens, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'B9', 'PDFs'); setValue(ws, 'C9', `=${inf.pdfChunkSize}*${inf.pdfTopK}`, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'B10', 'FAQs'); setValue(ws, 'C10', `=${inf.faqTokensPerItem}*${inf.faqTopK}`, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'B11', 'Database Input'); setValue(ws, 'C11', `=${inf.ticketTokensPerItem}*${inf.ticketTopK}`, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'B12', 'Total Input tokens per query', { bold: true });
  setValue(ws, 'C12', '=SUM(C7:C11)', { fmt: FMT_INT, gray: true, bold: true });
  setValue(ws, 'B13', 'Total output tokens per query');
  setValue(ws, 'C13', inf.outputTokens, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'B14', 'Total tokens per query', { bold: true });
  setValue(ws, 'C14', '=C12+C13', { fmt: FMT_INT, gray: true, bold: true });
  setValue(ws, 'B15', 'Total queries received per day');
  setValue(ws, 'C15', inf.queriesPerDay, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'B16', 'Total number of days per month');
  setValue(ws, 'C16', inf.daysPerMonth, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'B17', 'Total monthly volume of queries', { bold: true });
  setValue(ws, 'C17', '=C15*C16', { fmt: FMT_INT, gray: true, bold: true });

  // Model table (tblModels) starting row 6 at column E
  const headers = [
    'Model Name',
    'Input cost($) per 1M token',
    'Output cost($) per 1M token',
    'Cost per input query($)',
    'Cost per output query($)',
    'Total cost per query($)',
    'Total cost per month',
  ];
  const tableRows = models.map((m) => [m.name, m.input, m.output, null, null, null, null]);

  ws.addTable({
    name: 'tblModels',
    ref: 'E6',
    headerRow: true,
    totalsRow: false,
    style: { theme: 'TableStyleLight9', showRowStripes: true },
    columns: [
      { name: headers[0], filterButton: false },
      { name: headers[1], filterButton: false },
      { name: headers[2], filterButton: false },
      { name: headers[3], filterButton: false },
      { name: headers[4], filterButton: false },
      { name: headers[5], filterButton: false },
      { name: headers[6], filterButton: false },
    ],
    rows: tableRows,
  });

  // Write formulas into H..K for each row (table rows start at row 7)
  for (let i = 0; i < tableRows.length; i++) {
    const row = 7 + i;
    setValue(ws, `H${row}`, `=tblModels[[#This Row],[Input cost($) per 1M token]]*$C$12/1000000`, { fmt: FMT_MICRO });
    setValue(ws, `I${row}`, `=tblModels[[#This Row],[Output cost($) per 1M token]]*$C$13/1000000`, { fmt: FMT_MICRO });
    setValue(ws, `J${row}`, `=tblModels[[#This Row],[Cost per input query($)]]+tblModels[[#This Row],[Cost per output query($)]]`, { fmt: FMT_MICRO });
    setValue(ws, `K${row}`, `=tblModels[[#This Row],[Total cost per query($)]]*$C$17`, { fmt: moneyFmt(2) });
  }

  // Number formats for the input/output price columns
  for (let i = 0; i < tableRows.length; i++) {
    const row = 7 + i;
    ws.getCell(`F${row}`).numFmt = '0.00';
    ws.getCell(`G${row}`).numFmt = '0.00';
  }

  // How-to hints
  const lastRow = 7 + tableRows.length + 1;
  setValue(ws, `E${lastRow}`, 'To add a model: type in the first empty row under the table; formulas fill in automatically.', { bold: false });
  ws.getCell(`E${lastRow}`).font = { italic: true, color: { argb: 'FF6C6E7C' } };
  setValue(ws, `E${lastRow + 1}`, 'To delete: right-click the row > Delete > Table Rows.', { bold: false });
  ws.getCell(`E${lastRow + 1}`).font = { italic: true, color: { argb: 'FF6C6E7C' } };
}

function buildEmbeddingsSheet(ws: any, data: ExportInputs, embeddings: EmbeddingModel[]) {
  ws.getColumn('A').width = 2;
  ws.getColumn('B').width = 30;
  ws.getColumn('C').width = 14;
  ws.getColumn('D').width = 2;
  ws.getColumn('E').width = 26;
  ws.getColumn('F').width = 14;
  ws.getColumn('G').width = 2;
  ws.getColumn('H').width = 2;
  ws.getColumn('I').width = 26;
  ws.getColumn('J').width = 14;
  ws.getColumn('K').width = 2;
  ws.getColumn('L').width = 22;
  ws.getColumn('M').width = 24;
  ws.getColumn('N').width = 18;
  ws.getColumn('O').width = 28;

  setValue(ws, 'B2', 'Embeddings — one-time RAG + monthly user query', { bold: true });
  setValue(ws, 'B3', 'Token/Word');
  setValue(ws, 'C3', data.embedding.tokensPerWord, { yellow: true, fmt: '0.00' });

  // Three KB tables
  setValue(ws, 'B6', 'Database Input', { bold: true });
  setValue(ws, 'B8', 'Number of rows'); setValue(ws, 'C8', data.embedding.tickets.count, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'B9', 'Words per row'); setValue(ws, 'C9', data.embedding.tickets.wordsPer, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'B10', 'Total words'); setValue(ws, 'C10', '=C8*C9', { fmt: FMT_INT });
  setValue(ws, 'B11', 'Total Tokens', { bold: true }); setValue(ws, 'C11', '=C10*C3', { fmt: FMT_INT, bold: true });

  setValue(ws, 'E6', 'FAQs', { bold: true });
  setValue(ws, 'E8', 'Number of FAQs'); setValue(ws, 'F8', data.embedding.faqs.count, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'E9', 'Words per FAQ'); setValue(ws, 'F9', data.embedding.faqs.wordsPer, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'E10', 'Total words'); setValue(ws, 'F10', '=F8*F9', { fmt: FMT_INT });
  setValue(ws, 'E11', 'Total Tokens', { bold: true }); setValue(ws, 'F11', '=F10*C3', { fmt: FMT_INT, bold: true });

  setValue(ws, 'I6', 'PDFs', { bold: true });
  setValue(ws, 'I8', 'Number of PDFs'); setValue(ws, 'J8', data.embedding.pdfs.count, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'I9', 'Words per PDF'); setValue(ws, 'J9', data.embedding.pdfs.wordsPer, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'I10', 'Total words'); setValue(ws, 'J10', '=J8*J9', { fmt: FMT_INT });
  setValue(ws, 'I11', 'Total Tokens', { bold: true }); setValue(ws, 'J11', '=J10*C3', { fmt: FMT_INT, bold: true });

  // RAG embedding totals (rows 14..18)
  setValue(ws, 'B14', 'RAG Embedding cost', { bold: true });
  setValue(ws, 'B16', 'Total number of tokens'); setValue(ws, 'C16', '=C11+F11+J11', { fmt: FMT_INT });
  setValue(ws, 'B17', 'Cost per 1M Token');
  setValue(
    ws,
    'C17',
    '=IFERROR(INDEX(tblEmbeddingModels[Price per 1M tokens],MATCH($E$15,tblEmbeddingModels[Model],0)),0)',
    { fmt: '0.000' },
  );
  setValue(ws, 'B18', 'Total cost for RAG', { bold: true });
  setValue(ws, 'C18', '=C16*C17/1000000', { fmt: moneyFmt(4), bold: true });

  // Dropdown for embedding model at E15
  setValue(ws, 'E14', 'Embedding model (pick one)');
  setValue(ws, 'E15', data.embedding.embeddingModelId
    ? (embeddings.find((m) => m.id === data.embedding.embeddingModelId)?.name ?? embeddings[0]?.name ?? '')
    : (embeddings[0]?.name ?? ''), { yellow: true });
  ws.getCell('E15').dataValidation = {
    type: 'list',
    allowBlank: false,
    formulae: ['=EmbeddingModelList'],
  };

  // User-query embedding (rows 21..27)
  setValue(ws, 'B21', 'User Query Embeddings (monthly)', { bold: true });
  setValue(ws, 'B23', 'Tokens per user query'); setValue(ws, 'C23', '=Inference!C7', { fmt: FMT_INT, yellow: true });
  setValue(ws, 'B24', 'Queries per month'); setValue(ws, 'C24', '=Inference!C17', { fmt: FMT_INT, yellow: true });
  setValue(ws, 'B25', 'Total tokens per month'); setValue(ws, 'C25', '=C23*C24', { fmt: FMT_INT });
  setValue(ws, 'B26', 'Cost per 1M token'); setValue(ws, 'C26', '=C17', { fmt: '0.000' });
  setValue(ws, 'B27', 'Total cost of user query embedding', { bold: true });
  setValue(ws, 'C27', '=C25*C26/1000000', { fmt: moneyFmt(4), bold: true });

  setValue(ws, 'B29', 'Total cost of Embeddings', { bold: true });
  setValue(ws, 'C29', '=C18+C27', { fmt: moneyFmt(4), gray: true, bold: true });

  // tblEmbeddingModels at L6
  const embedRows = embeddings.map((m) => [m.provider, m.name, m.price, m.note ?? '']);
  ws.addTable({
    name: 'tblEmbeddingModels',
    ref: 'L6',
    headerRow: true,
    totalsRow: false,
    style: { theme: 'TableStyleLight9', showRowStripes: true },
    columns: [
      { name: 'Provider', filterButton: true },
      { name: 'Model', filterButton: true },
      { name: 'Price per 1M tokens', filterButton: false },
      { name: 'Notes', filterButton: false },
    ],
    rows: embedRows,
  });
  for (let i = 0; i < embedRows.length; i++) {
    ws.getCell(`N${7 + i}`).numFmt = '0.000';
  }

  const emLast = 7 + embedRows.length + 1;
  setValue(ws, `L${emLast}`, 'To add a model: type in the first empty row under the table; the dropdown at E15 picks it up automatically.', {});
  ws.getCell(`L${emLast}`).font = { italic: true, color: { argb: 'FF6C6E7C' } };
  setValue(ws, `L${emLast + 1}`, 'To delete: right-click the row > Delete > Table Rows.', {});
  ws.getCell(`L${emLast + 1}`).font = { italic: true, color: { argb: 'FF6C6E7C' } };
}

function buildSavingsSheet(ws: any, data: ExportInputs) {
  ws.getColumn('A').width = 2;
  ws.getColumn('B').width = 2;
  ws.getColumn('C').width = 2;
  ws.getColumn('D').width = 42;
  ws.getColumn('E').width = 22;

  setValue(ws, 'D2', 'Cost Savings — RAG chatbot vs human agents', { bold: true });

  setValue(ws, 'D4', 'Calculation for human agents', { bold: true });
  setValue(ws, 'D5', 'User Queries Per day'); setValue(ws, 'E5', '=Inference!C15', { fmt: FMT_INT });
  setValue(ws, 'D6', 'Queries handled per human agent'); setValue(ws, 'E6', data.savings.queriesPerAgentPerDay, { yellow: true, fmt: FMT_INT });
  setValue(ws, 'D7', 'Days per month'); setValue(ws, 'E7', '=Inference!C16', { fmt: FMT_INT });
  setValue(ws, 'D8', 'Queries per agent per month'); setValue(ws, 'E8', '=E6*E7', { fmt: FMT_INT });
  setValue(ws, 'D9', 'Total monthly volume'); setValue(ws, 'E9', '=E5*E7', { fmt: FMT_INT });
  setValue(ws, 'D10', 'Number of human agents required', { bold: true });
  setValue(ws, 'E10', '=E9/E8', { fmt: '0.00', bold: true });

  setValue(ws, 'D13', 'Monthly expense of human agents', { bold: true });
  setValue(ws, 'D15', 'Salary'); setValue(ws, 'E15', data.savings.salaryPerAgent, { yellow: true, fmt: moneyFmt(0) });
  setValue(ws, 'D16', 'Admin cost'); setValue(ws, 'E16', data.savings.adminCostPerAgent, { yellow: true, fmt: moneyFmt(0) });
  setValue(ws, 'D17', 'Total cost per human per month'); setValue(ws, 'E17', '=E15+E16', { fmt: moneyFmt(0), gray: true });
  setValue(ws, 'D19', 'Total cost for Human agent per month', { bold: true });
  setValue(ws, 'E19', '=E17*E10', { fmt: moneyFmt(2), gray: true, bold: true });

  setValue(ws, 'D20', 'Median-priced model (auto)');
  setValue(
    ws,
    'E20',
    '=INDEX(tblModels[Model Name],MATCH(MIN(ABS(tblModels[Total cost per month]-MEDIAN(tblModels[Total cost per month]))),ABS(tblModels[Total cost per month]-MEDIAN(tblModels[Total cost per month])),0))',
  );

  // Model dropdown at E21
  const defaultModelName =
    data.llmModels.find((m) => m.id === data.savings.chatbotModelId)?.name ?? '';
  setValue(ws, 'D21', 'Model used for the RAG chatbot'); setValue(ws, 'E21', defaultModelName || 'GPT-6.2 Sol (reference)', { yellow: true });
  ws.getCell('E21').dataValidation = {
    type: 'list',
    allowBlank: false,
    formulae: ['=ModelList'],
  };

  setValue(ws, 'D23', 'Cost of RAG chatbot', { bold: true });
  setValue(ws, 'D25', 'Inference cost');
  setValue(ws, 'E25', '=IFERROR(INDEX(tblModels[Total cost per month],MATCH(E21,tblModels[Model Name],0)),0)', { fmt: moneyFmt(2) });
  setValue(ws, 'D26', 'Embeddings cost (first month)'); setValue(ws, 'E26', '=Embeddings!C29', { fmt: moneyFmt(4) });
  setValue(ws, 'D28', 'Total RAG Chatbot Agent Cost', { bold: true });
  setValue(ws, 'E28', '=E25+E26', { fmt: moneyFmt(2), gray: true, bold: true });

  setValue(ws, 'D31', 'Total Savings', { bold: true });
  setValue(ws, 'E31', '=E19-E28', { fmt: moneyFmt(2), bold: true });
  setValue(ws, 'D33', '% Savings', { bold: true });
  setValue(ws, 'E33', '=E31/E19', { fmt: FMT_PCT, bold: true });
}

function buildCompareSheet(ws: any, data: ExportInputs) {
  ws.getColumn('A').width = 2;
  ws.getColumn('B').width = 24;
  ws.getColumn('C').width = 28;
  ws.getColumn('D').width = 28;
  ws.getColumn('E').width = 12;
  ws.getColumn('F').width = 14;
  ws.getColumn('G').width = 18;
  ws.getColumn('H').width = 20;
  ws.getColumn('I').width = 20;
  ws.getColumn('J').width = 18;
  ws.getColumn('K').width = 18;
  ws.getColumn('L').width = 14;
  ws.getColumn('M').width = 22;

  setValue(ws, 'B2', 'Compare setups — your own model preferences', { bold: true });

  const rows = data.comparison.setups.map((s) => {
    const llm = data.llmModels.find((m) => m.id === s.llmModelId)?.name ?? '';
    const emb = data.embeddingModels.find((m) => m.id === s.embeddingModelId)?.name ?? '';
    return [s.name, llm, emb, s.discountPct ?? 0, s.rating ?? null, null, null, null, null, null, null, null];
  });

  ws.addTable({
    name: 'tblCompare',
    ref: 'B6',
    headerRow: true,
    totalsRow: false,
    style: { theme: 'TableStyleLight9', showRowStripes: true },
    columns: [
      { name: 'Setup', filterButton: false },
      { name: 'LLM model', filterButton: false },
      { name: 'Embedding model', filterButton: false },
      { name: 'Your discount %', filterButton: false },
      { name: 'Your rating (1–5)', filterButton: false },
      { name: 'Monthly inference cost ($)', filterButton: false },
      { name: 'Embedding cost, first month ($)', filterButton: false },
      { name: 'RAG chatbot cost ($/month)', filterButton: false },
      { name: 'Human cost ($/month)', filterButton: false },
      { name: 'Savings ($/month)', filterButton: false },
      { name: 'Savings %', filterButton: false },
      { name: 'Difference vs baseline ($/month)', filterButton: false },
    ],
    rows,
  });

  // Row formulas (G..M; here cols are F..M? Let me re-count: B..M → B=Setup C=LLM D=Embed E=Discount F=Rating G=Infer H=Embed$ I=Chatbot$ J=Human$ K=Savings L=Savings% M=Diff)
  for (let i = 0; i < rows.length; i++) {
    const r = 7 + i;
    // Col G: Monthly inference cost ($)
    setValue(
      ws,
      `G${r}`,
      `=IFERROR(INDEX(tblModels[Total cost per month],MATCH(tblCompare[[#This Row],[LLM model]],tblModels[Model Name],0)),0)*(1-tblCompare[[#This Row],[Your discount %]])`,
      { fmt: moneyFmt(2) },
    );
    // Col H: Embedding cost first month
    setValue(
      ws,
      `H${r}`,
      `=(Embeddings!$C$16+Embeddings!$C$25)*IFERROR(INDEX(tblEmbeddingModels[Price per 1M tokens],MATCH(tblCompare[[#This Row],[Embedding model]],tblEmbeddingModels[Model],0)),0)/1000000`,
      { fmt: moneyFmt(4) },
    );
    // Col I: RAG chatbot cost
    setValue(
      ws,
      `I${r}`,
      `=tblCompare[[#This Row],[Monthly inference cost ($)]]+tblCompare[[#This Row],[Embedding cost, first month ($)]]`,
      { fmt: moneyFmt(2) },
    );
    // Col J: Human cost
    setValue(ws, `J${r}`, `='Cost Savings'!$E$19`, { fmt: moneyFmt(2) });
    // Col K: Savings
    setValue(
      ws,
      `K${r}`,
      `=tblCompare[[#This Row],[Human cost ($/month)]]-tblCompare[[#This Row],[RAG chatbot cost ($/month)]]`,
      { fmt: moneyFmt(2) },
    );
    // Col L: Savings %
    setValue(
      ws,
      `L${r}`,
      `=IF(tblCompare[[#This Row],[Human cost ($/month)]]=0,"",tblCompare[[#This Row],[Savings ($/month)]]/tblCompare[[#This Row],[Human cost ($/month)]])`,
      { fmt: FMT_PCT },
    );
    // Col M: Difference vs baseline
    setValue(
      ws,
      `M${r}`,
      `=tblCompare[[#This Row],[RAG chatbot cost ($/month)]]-INDEX(tblCompare[RAG chatbot cost ($/month)],1)`,
      { fmt: moneyFmt(2) },
    );
    // Discount percentage format
    ws.getCell(`E${r}`).numFmt = '0%';
  }

  // Data validations on 40 rows down
  const lastRow = 7 + Math.max(rows.length - 1, 39);
  ws.dataValidations.add(`C7:C${lastRow}`, {
    type: 'list',
    allowBlank: true,
    formulae: ['=ModelList'],
  });
  ws.dataValidations.add(`D7:D${lastRow}`, {
    type: 'list',
    allowBlank: true,
    formulae: ['=EmbeddingModelList'],
  });
  ws.dataValidations.add(`E7:E${lastRow}`, {
    type: 'decimal',
    operator: 'between',
    allowBlank: true,
    formulae: [0, 1],
    promptTitle: 'Discount %',
    prompt: 'Enter as a decimal (0 = 0%, 0.2 = 20%)',
  });
  ws.dataValidations.add(`F7:F${lastRow}`, {
    type: 'whole',
    operator: 'between',
    allowBlank: true,
    formulae: [1, 5],
  });

  // How-to lines
  const hint = 7 + rows.length + 1;
  setValue(ws, `B${hint}`, 'To add a setup: type in the first empty row; dropdowns and formulas fill in automatically.', {});
  ws.getCell(`B${hint}`).font = { italic: true, color: { argb: 'FF6C6E7C' } };
  setValue(ws, `B${hint + 1}`, 'To delete: right-click the row > Delete > Table Rows.', {});
  ws.getCell(`B${hint + 1}`).font = { italic: true, color: { argb: 'FF6C6E7C' } };
}
