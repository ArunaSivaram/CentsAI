// Convert docs/PRD-v2.md -> public/prd.html with a matching theme.
// Runs as part of `npm run build`.
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { marked } from 'marked';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const mdPath = resolve(root, 'docs/PRD-v2.md');
const outPath = resolve(root, 'public/prd.html');

marked.setOptions({
  gfm: true,
  breaks: false,
  headerIds: true,
  mangle: false,
});

const md = readFileSync(mdPath, 'utf8');
const body = marked.parse(md);

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>CentsAI v2 — PRD</title>
  <meta name="description" content="Product requirements document for CentsAI v2 — decision support, collaboration, auto-updating prices, and the roadmap to agent systems." />
  <link rel="icon" type="image/svg+xml" href="favicon.svg" />
  <meta name="theme-color" content="#2a9869" />
  <meta property="og:title" content="CentsAI v2 — PRD" />
  <meta property="og:description" content="Roadmap for CentsAI: decision support, collaboration, dynamic pricing, agents." />
  <meta property="og:type" content="article" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #f7f7f8;
      --surface: #ffffff;
      --surface-2: #eeeef1;
      --ink: #161722;
      --mute: #6c6e7c;
      --accent: #2a9869;
      --accent-ink: #144832;
      --border: #e5e5ea;
      --warn-bg: #fff7cd;
      --code-bg: #f2f2f5;
      --max-w: 820px;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #16172a;
        --surface: #1f2230;
        --surface-2: #272a39;
        --ink: #ecedf0;
        --mute: #9d9faa;
        --accent: #4cbe8b;
        --accent-ink: #e8f8f0;
        --border: #2d3042;
        --warn-bg: #3b3824;
        --code-bg: #272a39;
      }
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      background: var(--bg);
      color: var(--ink);
      font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      font-variant-numeric: tabular-nums;
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 10;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 12px 20px;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .logo {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: var(--accent);
      color: white;
      font-weight: 700;
      font-size: 20px;
    }
    .topbar h1 {
      font-size: 14px;
      font-weight: 600;
      margin: 0;
    }
    .topbar h1 .sub {
      font-weight: 400;
      color: var(--mute);
      margin-left: 6px;
    }
    .topbar .actions { margin-left: auto; display: flex; gap: 8px; }
    .btn {
      font-size: 12px;
      font-weight: 500;
      padding: 7px 12px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--ink);
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .btn:hover { filter: brightness(0.97); }
    .btn-primary {
      background: var(--accent);
      color: white;
      border-color: var(--accent);
    }
    main {
      max-width: var(--max-w);
      margin: 0 auto;
      padding: 40px 20px 80px;
    }
    main > h1:first-of-type {
      margin-top: 0;
      letter-spacing: -0.02em;
      font-size: 2.2rem;
      line-height: 1.15;
    }
    h1, h2, h3, h4 {
      font-weight: 700;
      letter-spacing: -0.01em;
      scroll-margin-top: 70px;
    }
    h2 {
      font-size: 1.5rem;
      margin-top: 2.6rem;
      padding-top: 0.6rem;
      border-top: 1px solid var(--border);
    }
    h3 {
      font-size: 1.15rem;
      margin-top: 2rem;
      color: var(--accent-ink);
    }
    @media (prefers-color-scheme: dark) {
      h3 { color: var(--accent); }
    }
    h4 {
      font-size: 1rem;
      margin-top: 1.4rem;
    }
    p, li { color: var(--ink); }
    code {
      font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
      font-size: 0.86em;
      background: var(--code-bg);
      padding: 2px 6px;
      border-radius: 4px;
    }
    pre {
      background: var(--code-bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px 16px;
      overflow-x: auto;
      font-size: 0.86rem;
      line-height: 1.55;
    }
    pre code { padding: 0; background: transparent; }
    blockquote {
      margin: 1.4rem 0;
      padding: 10px 16px;
      border-left: 3px solid var(--accent);
      background: var(--surface);
      border-radius: 0 10px 10px 0;
      color: var(--ink);
    }
    blockquote p { margin: 0.3rem 0; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 1.4rem 0;
      font-size: 0.92rem;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
    }
    th, td {
      text-align: left;
      padding: 8px 12px;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
    }
    th {
      background: var(--surface-2);
      font-weight: 600;
      font-size: 0.82rem;
      text-transform: uppercase;
      letter-spacing: 0.02em;
      color: var(--mute);
    }
    tbody tr:last-child td { border-bottom: 0; }
    a {
      color: var(--accent);
      text-decoration: none;
      border-bottom: 1px solid transparent;
    }
    a:hover { border-bottom-color: var(--accent); }
    ul, ol { padding-left: 22px; }
    li { margin: 0.2rem 0; }
    hr {
      border: 0;
      border-top: 1px solid var(--border);
      margin: 2.4rem 0;
    }
    .meta {
      color: var(--mute);
      font-size: 0.9rem;
      margin: 0.5rem 0 2rem;
    }
    footer {
      max-width: var(--max-w);
      margin: 60px auto 40px;
      padding: 0 20px;
      font-size: 0.85rem;
      color: var(--mute);
      text-align: center;
    }
    @media (max-width: 640px) {
      main { padding: 24px 16px 60px; }
      main > h1:first-of-type { font-size: 1.7rem; }
      h2 { font-size: 1.25rem; }
      table { font-size: 0.85rem; }
      th, td { padding: 6px 8px; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <a href="./" class="logo" aria-label="CentsAI home">¢</a>
    <h1>CentsAI <span class="sub">— unit economics for AI systems</span></h1>
    <nav class="actions">
      <a class="btn" href="./">App</a>
      <a class="btn btn-primary" href="https://github.com/ArunaSivaram/CentsAI" target="_blank" rel="noopener">GitHub</a>
    </nav>
  </header>

  <main>
${body}
  </main>

  <footer>
    Generated from <code>docs/PRD-v2.md</code> · <a href="https://github.com/ArunaSivaram/CentsAI/blob/main/docs/PRD-v2.md">Edit on GitHub</a>
  </footer>
</body>
</html>
`;

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, html);
console.log(`Wrote ${outPath} (${html.length.toLocaleString()} chars)`);
