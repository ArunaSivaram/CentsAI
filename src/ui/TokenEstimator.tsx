import { useRef, useState } from 'react';
import { estimateTokensFromText } from '../engine/tokens';

type Props = {
  onPick: (tokens: number) => void;
  tokensPerWord?: number;
  mode?: 'single' | 'per-item';
  label?: string;
};

export function TokenEstimatorPopover({ onPick, tokensPerWord = 1.3, mode = 'single', label = 'Help me estimate' }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [itemCount, setItemCount] = useState(1);
  const [fileResult, setFileResult] = useState<{ words: number; items?: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const r = estimateTokensFromText(text, tokensPerWord);
  const perItemWords = mode === 'per-item' && itemCount > 0 ? r.words / itemCount : r.words;
  const perItemTokensByWords = Math.ceil(perItemWords * tokensPerWord);
  const perItemTokensByChars = Math.ceil((text.length / Math.max(1, itemCount)) / 4);
  const fileWords = fileResult?.words ?? 0;
  const fileItems = fileResult?.items ?? itemCount;
  const filePerItem = fileItems > 0 ? fileWords / fileItems : fileWords;
  const fileTokensByWords = Math.ceil(filePerItem * tokensPerWord);

  const handleFile = async (file: File) => {
    const ext = file.name.toLowerCase().split('.').pop();
    try {
      if (ext === 'pdf') {
        const pdfjs = await import('./pdf');
        const r = await pdfjs.readPdfWordCount(file);
        setFileResult(r);
      } else if (ext === 'docx') {
        const mammoth = await import('./docx');
        const r = await mammoth.readDocxWordCount(file);
        setFileResult(r);
      } else if (ext === 'xlsx' || ext === 'csv') {
        const xlsx = await import('./xlsx');
        const r = await xlsx.readSpreadsheetWordCount(file);
        setFileResult(r);
      } else {
        const txt = await file.text();
        const words = txt.trim().split(/\s+/).filter(Boolean).length;
        const items = txt.split(/\n{2,}/).filter((p) => p.trim()).length;
        setFileResult({ words, items });
      }
    } catch (err) {
      console.error(err);
      alert('Could not read that file. Try plain text or another format.');
    }
  };

  const pick = (tokens: number) => {
    onPick(Math.max(1, tokens));
    setOpen(false);
  };

  return (
    <div className="relative inline-block">
      <button type="button" className="btn-ghost btn text-xs" onClick={() => setOpen(!open)}>
        {label}
      </button>
      {open && (
        <div
          className="absolute right-0 top-9 z-40 w-[360px] rounded-xl p-4 shadow-xl"
          style={{ background: 'rgb(var(--surface-0))', border: '1px solid rgb(var(--surface-2))' }}
        >
          <p className="mb-2 text-xs" style={{ color: 'rgb(var(--mute))' }}>
            Rule of thumb: <strong>1 token ≈ 4 characters ≈ ¾ word</strong>, so tokens ≈ words × {tokensPerWord}.
            Every model's tokenizer differs slightly.
          </p>
          <textarea
            className="textarea mb-2"
            rows={4}
            placeholder="Paste text here…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {mode === 'per-item' && (
            <div className="mb-2 flex items-center gap-2 text-xs">
              <span style={{ color: 'rgb(var(--mute))' }}>Number of items in pasted text:</span>
              <input
                type="number"
                className="input num w-20"
                min={1}
                value={itemCount}
                onChange={(e) => setItemCount(Math.max(1, Number(e.target.value)))}
              />
            </div>
          )}
          <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
            <div className="surface-2 p-2">
              <div style={{ color: 'rgb(var(--mute))' }}>Words</div>
              <div className="num font-semibold">{r.words}</div>
            </div>
            <div className="surface-2 p-2">
              <div style={{ color: 'rgb(var(--mute))' }}>Chars</div>
              <div className="num font-semibold">{r.chars}</div>
            </div>
            <div className="surface-2 p-2">
              <div style={{ color: 'rgb(var(--mute))' }}>Tokens (words × {tokensPerWord})</div>
              <div className="num font-semibold">{mode === 'per-item' ? perItemTokensByWords : r.tokensByWords}</div>
            </div>
            <div className="surface-2 p-2">
              <div style={{ color: 'rgb(var(--mute))' }}>Tokens (chars ÷ 4)</div>
              <div className="num font-semibold">{mode === 'per-item' ? perItemTokensByChars : r.tokensByChars}</div>
            </div>
          </div>

          <div className="mb-3 flex items-center gap-2">
            <button
              type="button"
              className="btn text-xs"
              onClick={() => inputRef.current?.click()}
            >
              📎 Upload PDF / DOCX / XLSX / CSV
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.xlsx,.csv,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
            {fileResult && (
              <span className="text-xs" style={{ color: 'rgb(var(--mute))' }}>
                {fileResult.words} words
                {fileResult.items ? ` · ${fileResult.items} items` : ''} · ~{fileTokensByWords} tokens
                {mode === 'per-item' ? ' / item' : ''}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-primary btn text-xs"
              onClick={() => pick(mode === 'per-item' ? perItemTokensByWords : r.tokensByWords)}
            >
              Use {mode === 'per-item' ? perItemTokensByWords : r.tokensByWords} tokens
            </button>
            {fileResult && (
              <button
                type="button"
                className="btn text-xs"
                onClick={() => pick(fileTokensByWords)}
              >
                Use file: {fileTokensByWords} tokens
              </button>
            )}
            <button type="button" className="btn-ghost btn text-xs ml-auto" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
