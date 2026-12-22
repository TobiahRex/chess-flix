// Run against a running UI and API with Chrome installed. TRACE_PATH enables a Playwright trace.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { Chess } = require('chess.js');

async function check(page) {
  const button = (name, root = page) => root.getByRole('button', { name, exact: true });
  const review = page.locator('.current-game');
  const board = review.locator('.board-frame');
  const cards = page.locator('.variation-card');
  const input = page.locator('#game-input');
  const load = async (text) => {
    await input.fill(text);
    await page.locator('.import-button').click();
  };
  const current = review.locator('[aria-current="step"]');
  const score = review.locator('.evaluation-banner strong');
  const sample = await input.inputValue();
  const game = new Chess();
  game.loadPgn(sample);
  const moves = game.history({ verbose: true });
  const exportValue = async (format) => {
    const panel = page.locator('.notation-panel');
    if (!(await panel.evaluate((el) => el.open))) await panel.locator('summary').click();
    await button(format, panel).click();
    return panel.locator('textarea').inputValue();
  };
  const setRange = async (selector, steps) => {
    const slider = page.locator(selector);
    await slider.press('Home');
    for (let i = 0; i < steps; i++) await slider.press('ArrowRight');
  };
  const drop = async (source, target) => {
    const from = board.locator(`[data-square="${source}"] [data-piece]`);
    await from.dragTo(board.locator(`[data-square="${target}"]`));
  };

  await button('Try a narrated game').click();
  const note = page.getByRole('region', { name: 'Move explanation' });
  await note.getByText(/checkmate in one move with the queen/).waitFor();
  await button('Compare replies', note).click();
  const evidence = page.getByRole('region', { name: 'Continuation comparison' });
  await button('Next step', evidence).click();
  await evidence.locator('[data-square="h4"] [data-piece="bQ"]').nth(1).waitFor();
  await button('Close comparison', evidence).click();
  await button('Go to start').click();
  await note.getByRole('button', { name: /Turning point/ }).click();
  assert.equal(await current.innerText(), 'g4');
  console.log('PASS narrated turning point and synchronized engine evidence');
  await load('bad input');
  await page.locator('.import-panel [role="alert"]').waitFor();
  await input.fill('   ');
  assert.equal(await page.locator('.import-panel [role="alert"]').count(), 0);
  assert(await page.locator('.import-button').isDisabled());
  await load(sample);
  await current.filter({ hasText: moves[0].san }).waitFor();
  await button('Nf3', review).click();
  assert.equal(await exportValue('FEN'), moves[2].after);
  await page.locator('.copy-button').click();
  await page.locator('.copy-button').filter({ hasText: 'Copied' }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), moves[2].after);
  assert((await exportValue('PGN')).includes('O-O Be7'));
  await button('Go to start').click();
  assert.equal(await exportValue('FEN'), moves[0].before);
  await button('Next move').click();
  await button('Previous move').click();
  await setRange('#speed-current-game', 0);
  await button('Play game').click();
  await current.waitFor();
  await button('Pause game').click();
  const beforeFlip = await board.locator('[data-square]').first().getAttribute('data-square');
  await button('Flip board').click();
  assert.notEqual(await board.locator('[data-square]').first().getAttribute('data-square'), beforeFlip);
  await button('Nf3', review).click();
  await review.locator('svg[role="img"] circle').nth(9).waitFor();
  console.log('PASS import validation, all playback controls, selection, chart and clipboard');

  await setRange('#analysis-depth', 4);
  await setRange('#preview-size', 1);
  await page.route('**/eval/previews', (route) => route.fulfill({
    status: 503, contentType: 'application/x-ndjson',
    body: JSON.stringify({ type: 'error', data: 'Analysis temporarily unavailable' }) + '\n',
  }), { times: 1 });
  await page.locator('.analyze-button').click();
  await page.locator('.analysis-panel [role="alert"]').filter({ hasText: 'Analysis temporarily unavailable' }).waitFor();
  await page.getByRole('link', { name: 'Retry from analysis controls' }).click();
  assert.equal(new URL(page.url()).hash, '#analysis-title');
  const waitLines = page.waitForResponse((r) => r.url().endsWith('/eval/previews') && r.request().method() === 'POST');
  await page.locator('.analyze-button').click();
  const response = await waitLines;
  assert.equal(response.request().postDataJSON().fen, moves[2].after);
  assert.match(response.headers()['content-type'], /ndjson/);
  const firstPick = page.locator('.candidate-picks').getByRole('button').first();
  const firstMove = (await firstPick.innerText()).replace(/^Study /, '');
  const picked = new Chess(moves[2].after);
  picked.move(firstMove);
  await firstPick.click();
  assert.equal(await exportValue('FEN'), picked.fen());
  await load(sample);
  await button('Nf3', review).click();
  await setRange('#analysis-depth', 4);
  await setRange('#preview-size', 1);
  await page.locator('.analyze-button').click();
  await cards.nth(1).waitFor();
  assert.equal(await cards.count(), 2);
  for (const card of await cards.all()) assert.equal(await card.locator('.variation-moves button').count(), 5);
  const line = cards.first();
  await button('Pause variation', line).click();
  await setRange('#speed-0', 0);
  await button('Play variation', line).click();
  await line.locator('.variation-moves .is-current').waitFor();
  await button('Pause variation', line).click();
  await line.locator('.variation-moves button').first().click();
  await button('Previous line move', line).click();
  await button('Next line move', line).click();
  await button('Flip variation board', line).click();
  await line.locator('.variation-moves button').nth(3).click();
  const selected = new Chess(moves[2].after);
  const labels = await line.locator('.variation-moves button').allTextContents();
  labels.slice(0, 4).forEach((label) => selected.move(label.split(' ')[1]));
  await line.locator('.use-line-button').click();
  assert.equal(await exportValue('FEN'), selected.fen());
  console.log('PASS two streamed engine lines, independent playback, exact position handoff');

  await page.locator('.review-card-header button').click();
  const corner = await board.locator('[data-square="a1"]').elementHandle();
  const rook = await board.locator('[data-square="a1"] [data-piece="wR"]').elementHandle();
  await drop('e2', 'e5');
  assert.equal(await exportValue('FEN'), new Chess().fen());
  await drop('e2', 'e4');
  await button('e4', review).waitFor();
  const points = review.locator('svg[role="img"] circle');
  await points.first().waitFor();
  const firstScore = await points.first().textContent();
  const gameRoute = '**/eval/game';
  let hold;
  const intercepted = new Promise((resolve) => { hold = resolve; });
  await page.route(gameRoute, (route) => hold(route), { times: 1 });
  await drop('e7', 'e5');
  const route = await intercepted;
  try {
    assert.equal(route.request().postDataJSON().afterPly, 1);
    await board.locator('[data-square="e5"] [data-piece="bP"]').waitFor();
    assert.equal(await points.first().textContent(), firstScore);
    await button('Go to start').click();
    await setRange('#speed-current-game', 0);
    await button('Play game').click();
    await board.locator('[data-square="e4"] [data-piece="wP"]').waitFor();
    await board.locator('[data-square="e5"] [data-piece="bP"]').waitFor();
    await button('Pause game').click();
    assert(await corner.evaluate((el) => el.isConnected));
    assert(await rook.evaluate((el) => el.isConnected));
  } finally {
    await route.continue();
  }
  await points.nth(1).waitFor();
  console.log('PASS board and untouched piece stay mounted through moves and playback with analysis held');
  assert((await exportValue('PGN')).includes('1. e4 e5'));
  await load('7k/P7/8/8/8/8/8/7K w - - 0 44');
  await drop('a7', 'a8');
  await button('Knight').click();
  await button('a8=N', review).waitFor();
  assert((await exportValue('FEN')).startsWith('N6k/'));
  await load('7k/6Q1/5K2/8/8/8/8/8 b - - 0 34');
  await score.filter({ hasText: 'White wins' }).waitFor();
  await page.locator('.analyze-button').click();
  await page.getByText('This position has ended.', { exact: false }).waitFor();
  console.log('PASS new game, legal and illegal drags, move history, underpromotion, terminal FEN');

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
  const link = await games.first().locator('a').getAttribute('href');
  assert.match(link, /^https:\/\/www.chess.com\/game\//);
  await button('Study this game', games.first()).click();
  await current.waitFor();
  const archiveGame = new Chess();
  archiveGame.loadPgn(await exportValue('PGN'));
  assert(archiveGame.history().length > 0);
  await review.locator('svg[role="img"] circle').nth(archiveGame.history().length - 1).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  console.log('PASS live Chess.com month, paging, game link and full archived game on mobile');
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
    await check(page);
    assert.deepEqual(errors, []);
  } finally {
    if (errors.length) console.error(errors);
    if (process.env.TRACE_PATH) await context.tracing.stop({ path: process.env.TRACE_PATH });
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
