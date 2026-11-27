// Load the live CentsAI site, navigate to the Compare tab, and capture
// screenshots + diagnostics. Exits non-zero on obvious errors.
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';

const BASE = process.env.BASE_URL ?? 'https://arunasivaram.github.io/CentsAI/';
const OUT = process.env.OUT_DIR ?? '/tmp/centsai-live';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1360, height: 900 } });
const page = await context.newPage();

const errors = [];
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
});
page.on('requestfailed', (req) => {
  errors.push(`request failed: ${req.url()} — ${req.failure()?.errorText}`);
});

console.log(`→ Loading ${BASE}`);
await page.goto(BASE, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForSelector('text=CentsAI', { timeout: 10000 });

console.log('→ Taking home screenshot');
await page.screenshot({ path: `${OUT}/01-home.png`, fullPage: false });

console.log('→ Clicking Compare tab');
await page.getByRole('tab', { name: /Compare/i }).click();
await page.waitForTimeout(600);

console.log('→ Desktop Compare screenshot (full page)');
await page.screenshot({ path: `${OUT}/02-compare-desktop-fullpage.png`, fullPage: true });

console.log('→ Desktop Compare screenshot (viewport)');
await page.screenshot({ path: `${OUT}/03-compare-desktop-viewport.png`, fullPage: false });

// Diagnostics on the Compare tab
const diag = await page.evaluate(() => {
  const headings = [...document.querySelectorAll('h1, h2, h3')].map((h) => h.textContent?.trim()).slice(0, 10);
  const articleCount = document.querySelectorAll('article').length;
  const setupNames = [...document.querySelectorAll('article input[aria-label="Setup name"]')]
    .map((el) => (el).value);
  const hasRecommendation = !!document.querySelector('[class*="accent"]')?.textContent?.includes('Recommended');
  const metrics = [...document.querySelectorAll('article .headline-num')]
    .map((el) => el.textContent?.trim())
    .slice(0, 16);
  const budgetInput = document.querySelector('input[placeholder="optional"]');
  const addButtons = [...document.querySelectorAll('button')].map((b) => b.textContent?.trim()).filter((t) => t?.includes('Add setup'));
  const bodyText = document.body.innerText;
  return { headings, articleCount, setupNames, hasRecommendation, metrics, budgetInputPresent: !!budgetInput, addButtons, hasClassWord: /class example|class mode|Class example/.test(bodyText) };
});
console.log('Diagnostics:', JSON.stringify(diag, null, 2));

// Try mobile layout
console.log('→ Switching to mobile viewport');
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/04-compare-mobile.png`, fullPage: true });

// Try clicking "Set baseline" on the second card to verify interactivity
console.log('→ Back to desktop + testing baseline switch');
await page.setViewportSize({ width: 1360, height: 900 });
await page.waitForTimeout(400);
const articles = await page.locator('article').all();
if (articles.length >= 2) {
  await articles[1].getByRole('button', { name: 'Set baseline' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/05-compare-baseline-changed.png`, fullPage: false });
}

// Check the PRD
console.log('→ Loading PRD page');
await page.goto(`${BASE}prd.html`, { waitUntil: 'networkidle' });
await page.screenshot({ path: `${OUT}/06-prd.png`, fullPage: false });

if (errors.length) {
  console.log(`\n⚠ ${errors.length} errors captured:`);
  errors.forEach((e) => console.log(`  - ${e}`));
} else {
  console.log('\n✓ No console/network errors.');
}

await browser.close();
console.log(`\nScreenshots saved to ${OUT}`);
