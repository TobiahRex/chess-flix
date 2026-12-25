// Run against a running UI and API with Chrome installed. TRACE_PATH enables a Playwright trace.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { Chess } = require('chess.js');

async function check(page) {
  const button = (name, root = page) => root.getByRole('button', { name, exact: true });
  const board = page.locator('.board-frame');
  const piece = (sq, code) => board.locator(`[data-square="${sq}"] [data-piece="${code}"]`);
  const drop = (from, to) => board.locator(`[data-square="${from}"] [data-piece]`).dragTo(board.locator(`[data-square="${to}"]`));
  const menu = async (name, role = 'link') => {
    await page.locator('.game-menu summary').click();
    await page.locator('.game-menu').getByRole(role, { name, exact: true }).click();
  };
  const back = () => page.getByRole('link', { name: 'Back to study', exact: false }).click();
  const load = async (text) => {
    await menu('Import PGN or FEN');
    await page.locator('#game-input').fill(text);
    await page.locator('.import-button').click();
  };
  const notation = async (format) => {
    await menu('Export notation');
    await button(format).click();
    const value = await page.locator('#game-notation').inputValue();
    await back();
    return value;
  };
  const current = page.locator('.move-list [aria-current="step"]');
  const preview = page.getByRole('region', { name: 'Engine lines' });
  const story = page.getByRole('region', { name: 'Move explanation' });
  const game = new Chess();
  const sample = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7';
  game.loadPgn(sample);
  const moves = game.history({ verbose: true });

  await piece('g4', 'wP').waitFor();
  assert.equal(await page.locator('[data-square="a1"]').count(), 1);
  const square = await board.locator('[data-square="a1"]').elementHandle();
  await button('Hide path', story).click();
  assert.equal(await button('Show path', story).getAttribute('aria-pressed'), 'false');
  await button('Show path', story).click();
  await button('Try 2. g3 ↗', story).click();
  await piece('g3', 'wP').waitFor();
  await button('Next move').click();
  await piece('h4', 'bQ').waitFor();
  await button('Next move').click();
  await piece('h4', 'wP').waitFor();
  await page.locator('.back-to-game').click();
  await piece('g4', 'wP').waitFor();
  assert(await square.evaluate((el) => el.isConnected));
  await story.getByRole('button', { name: /Play the reply/ }).click();
  await piece('h4', 'bQ').waitFor();
  await button('Previous move').click();
  await piece('d8', 'bQ').waitFor();
  console.log('PASS one persistent board, illustrative alternative, exact return and mate replay');

  await load('invalid chess');
  await page.locator('.import-panel [role="alert"]').waitFor();
  await page.locator('#game-input').fill('  ');
  assert(await page.locator('.import-button').isDisabled());
  await page.locator('#game-input').fill(sample);
  await page.locator('.import-button').click();
  await button('Nf3').click();
  assert.equal(await notation('FEN'), moves[2].after);
  await menu('Export notation');
  await button('PGN').click();
  await page.locator('.copy-button').click();
  await button('Copied').waitFor();
  assert((await page.evaluate(() => navigator.clipboard.readText())).includes('O-O Be7'));
  await back();
  const top = await board.locator('[data-square]').first().getAttribute('data-square');
  await button('Flip board').click();
  assert.notEqual(await board.locator('[data-square]').first().getAttribute('data-square'), top);
  await button('Go to start').click();
  await page.getByLabel('Playback speed').selectOption('0.5');
  await button('Play game').click();
  await current.waitFor();
  await button('Pause game').click();
  await button('Nf3').click();
  await page.locator('.graph-targets button').nth(9).waitFor();
  await button('Be7').click();
  await story.getByRole('button', { name: /Explore engine move/ }).click();
  await page.locator('.back-to-game').click();
  assert.equal(await current.innerText(), 'Be7');
  await story.getByRole('button', { name: /Explore engine reply/ }).click();
  await page.locator('.back-to-game').click();
  assert.equal(await current.innerText(), 'Be7');
  await page.locator('.graph-targets button').nth(1).click();
  assert.equal(await current.innerText(), 'e5');
  await button('Nf3').click();
  console.log('PASS import, notation export, clipboard, playback, flip and evaluation seeking');

  await button('Engine lines').click();
  await preview.getByRole('slider', { name: /Line length/ }).press('Home');
  for (let i = 0; i < 4; i++) await preview.getByRole('slider', { name: /Line length/ }).press('ArrowRight');
  await preview.getByRole('slider', { name: /Candidate lines/ }).press('Home');
  await preview.getByRole('slider', { name: /Candidate lines/ }).press('ArrowRight');
  await page.route('**/eval/previews', (route) => route.fulfill({ status: 503, contentType: 'application/x-ndjson',
    body: JSON.stringify({ type: 'error', data: 'Analysis temporarily unavailable' }) + '\n' }), { times: 1 });
  await button('Analyze position').click();
  await preview.getByRole('alert').waitFor();
  const pending = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/eval/previews'));
  await button('Analyze position').click();
  assert.equal((await pending).postDataJSON().fen, moves[2].after);
  await page.locator('.candidate').first().waitFor();
  await button('Analyze position').waitFor();
  assert.equal(await page.locator('.candidate').count(), 2);
  const [first, second] = await page.locator('.candidate strong').allTextContents();
  await button('Compare choices').click();
  const pair = page.getByRole('region', { name: 'Decision comparison' });
  await pair.waitFor();
  const fromFirst = new Chess(moves[2].after);
  fromFirst.move(first);
  assert.equal(await notation('FEN'), fromFirst.fen());
  await pair.getByRole('button', { name: /^B ·/ }).click();
  const fromSecond = new Chess(moves[2].after);
  fromSecond.move(second);
  assert.equal(await notation('FEN'), fromSecond.fen());
  await button('Back to study', pair).click();
  await page.locator('.candidate').first().click();
  const candidate = new Chess(moves[2].after);
  candidate.move(first);
  assert.equal(await notation('FEN'), candidate.fen());
  await button('Compare with sibling').click();
  await pair.waitFor();
  await button('Back to study', pair).click();
  await button('Next move').click();
  await page.locator('.back-to-game').click();
  await page.locator('.candidate').nth(1).waitFor();
  assert.equal(await notation('FEN'), moves[2].after);
  console.log('PASS ranked engine lines, error recovery, branch playback and parent position');

  await menu('New game', 'button');
  const rook = await piece('a1', 'wR').elementHandle();
  await drop('e2', 'e5');
  assert.equal(await notation('FEN'), new Chess().fen());
  await drop('e2', 'e4');
  await piece('e4', 'wP').waitFor();
  await page.locator('.graph-targets button').first().waitFor();
  const gameRoute = '**/eval/game';
  let hold;
  const request = new Promise((resolve) => { hold = resolve; });
  await page.route(gameRoute, (route) => hold(route), { times: 1 });
  await drop('e7', 'e5');
  const route = await request;
  try {
    assert.equal(route.request().postDataJSON().afterPly, 1);
    await piece('e5', 'bP').waitFor();
    assert.equal(await page.locator('.graph-targets button').count(), 1);
    await button('Go to start').click();
    await button('Play game').click();
    await piece('e5', 'bP').waitFor();
    assert(await rook.evaluate((el) => el.isConnected));
  } finally { await route.continue(); }
  await page.locator('.graph-targets button').nth(1).waitFor();
  await load('7k/P7/8/8/8/8/8/7K w - - 0 44');
  await drop('a7', 'a8');
  await button('Knight').click();
  await piece('a8', 'wN').waitFor();
  await load('7k/6Q1/5K2/8/8/8/8/8 b - - 0 34');
  await page.locator('.evaluation-banner strong').filter({ hasText: 'White wins' }).waitFor();
  await button('Engine lines').click();
  await button('Analyze position').click();
  await page.getByText('This position has ended.', { exact: false }).waitFor();
  console.log('PASS illegal and legal moves, retained DOM and evaluations during latency, promotion and terminal FEN');

  await menu('Chess.com archive');
  await page.locator('#year-select option').nth(1).waitFor({ state: 'attached' });
  await page.locator('#year-select').selectOption({ index: 1 });
  await page.locator('.archive-controls .secondary-button').click();
  const games = page.locator('.archive-game-card');
  await games.first().waitFor();
  const pages = page.getByRole('navigation', { name: 'Archive pages' });
  if (await pages.count()) {
    const first = await games.first().locator('a').getAttribute('href');
    await button('Next page', pages).click();
    assert.notEqual(await games.first().locator('a').getAttribute('href'), first);
    await button('Previous page', pages).click();
  }
  assert.match(await games.first().locator('a').getAttribute('href'), /^https:\/\/www\.chess\.com\/game\//);
  await button('Study this game', games.first()).click();
  await current.waitFor();
  const archived = new Chess();
  archived.loadPgn(await notation('PGN'));
  assert(archived.history().length > 0);
  await page.locator('.graph-targets button').nth(archived.history().length - 1).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel('Choose a move').selectOption('2');
  assert.equal(await notation('FEN'), archived.history({ verbose: true })[1].after);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  console.log('PASS archive import, paging, full-game analysis and mobile move selection');
}

(async () => {
  const url = process.env.STUDY_URL || 'http://127.0.0.1:3000';
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const errors = [];
  try {
    if (process.env.TRACE_PATH) await context.tracing.start({ screenshots: true, snapshots: true });
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    if (await page.getByRole('button', { name: 'Position story', exact: true }).isVisible()) await require('./check-reading.cjs')(page);
    await require('./check-decisions.cjs')(page);
    await require('./check-layers.cjs')(page);
    await require('./check-tree.cjs')(page);
    await check(page);
    assert.deepEqual(errors, []);
  } finally {
    if (errors.length) console.error(errors);
    if (process.env.TRACE_PATH) await context.tracing.stop({ path: process.env.TRACE_PATH });
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
