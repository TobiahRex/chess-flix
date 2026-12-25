// Exercises the same review → analysis → candidate loop at three successive depths.
const assert = require('node:assert/strict');
const { Chess } = require('chess.js');

module.exports = async function checkTree(page) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const tree = page.getByRole('navigation', { name: 'Position snapshots' });
  const rows = tree.locator('button[data-snapshot]');
  const ids = () => rows.evaluateAll((items) => items.map((e) => Number(e.dataset.snapshot)));
  const current = async () =>
    Number(await tree.locator('[aria-current="location"]').getAttribute('data-snapshot'));
  const visit = (id) => tree.locator('[data-snapshot="' + id + '"]').click();
  const parent = () => page.locator('.back-to-game').click();
  const candidates = page.locator('.candidate');
  const fen = new Map();
  const board = page.locator('.board-frame');
  const menu = async (role, name) => {
    await page.locator('.game-menu summary').click();
    await page.locator('.game-menu').getByRole(role, { name, exact: true }).click();
  };
  async function checkPosition(id) {
    assert.equal(await current(), id);
    const expected = new Chess(fen.get(id));
    const pieces = expected
      .board()
      .flat()
      .filter(Boolean)
      .map((p) => p.square + ':' + p.color + p.type.toUpperCase())
      .sort();
    await page.waitForFunction(
      (target) => {
        const squares = Array.from(
          document.querySelectorAll('.board-frame [data-square] [data-piece]'),
          (el) => el.closest('[data-square]').dataset.square + ':' + el.dataset.piece,
        ).sort();
        return squares.length === target.length && squares.every((piece, i) => piece === target[i]);
      },
      pieces,
      { timeout: 3000 },
    );
  }
  async function checkFen(id) {
    await menu('link', 'Export notation');
    await button('FEN').click();
    assert.equal(await page.locator('#game-notation').inputValue(), fen.get(id));
    await page.getByRole('link', { name: /Back to study/ }).click();
  }
  async function expand(id) {
    await button('Engine lines').click();
    const request = page.waitForRequest(
      (r) => r.url().endsWith('/eval/previews') && r.method() === 'POST',
    );
    await button('Analyze position').click();
    assert.equal((await request).postDataJSON().fen, fen.get(id));
    await candidates.nth(1).waitFor();
    await button('Analyze position').waitFor();
    const moves = await candidates.locator('strong').allTextContents();
    const children = await tree
      .locator('[data-parent="' + id + '"]')
      .evaluateAll((items) => items.map((e) => Number(e.dataset.snapshot)));
    assert.equal(children.length, 2);
    for (const [index, child] of children.entries()) {
      const game = new Chess(fen.get(id));
      game.move(moves[index]);
      fen.set(child, game.fen());
    }
    return children;
  }

  await menu('link', 'Import PGN or FEN');
  await page.locator('#game-input').fill('1. e4 e5 2. Nf3 Nc6 3. Bb5');
  await page.locator('.import-button').click();
  await button('Nf3').click();
  await button('Previous move').click();
  const start = new Chess();
  start.move('e4');
  start.move('e5');
  fen.set(0, start.fen());
  const square = await board.locator('[data-square="a1"]').elementHandle();
  await tree.locator('summary').click();
  await button('Engine lines').click();
  const length = page.getByRole('slider', { name: /Line length/ });
  await length.press('Home');
  await length.press('ArrowRight');
  await length.press('ArrowRight');
  const width = page.getByRole('slider', { name: /Candidate lines/ });
  await width.press('Home');
  await width.press('ArrowRight');

  const [left, right] = await expand(0);
  await candidates.first().click();
  await checkPosition(left);
  await button('Next move').click();
  await button('Previous move').click();
  const [leftA, leftB] = await expand(left);
  await candidates.first().click();
  const [deepA, deepB] = await expand(leftA);
  await candidates.nth(1).click();
  await checkPosition(deepB);
  await button('Next unvisited position').click();
  await checkPosition(right);
  await visit(deepB);
  await parent();
  await checkPosition(leftA);
  await parent();
  await checkPosition(left);
  await parent();
  await checkPosition(0);
  // Re-enter a sibling without running the root search again.
  await candidates.nth(1).click();
  const [rightA, rightB] = await expand(right);
  const breadth = [0, left, right, leftA, leftB, rightA, rightB, deepA, deepB];
  const depth = [0, left, leftA, deepA, deepB, leftB, right, rightA, rightB];
  for (const [order, expected] of [
    ['breadth', breadth],
    ['depth', depth],
  ]) {
    await page.getByRole('combobox', { name: 'Traversal order', exact: true }).selectOption(order);
    assert.deepEqual(await ids(), expected);
    await visit(0);
    assert(await button('Previous snapshot').isDisabled());
    for (const id of expected.slice(1)) {
      await button('Next snapshot').click();
      await checkPosition(id);
    }
    assert(await button('Next snapshot').isDisabled());
    await button('Previous snapshot').click();
    await checkPosition(expected.at(-2));
  }

  // Keep a live request outstanding while navigating and analyzing elsewhere.
  await visit(0);
  await button('Engine lines').click();
  let release, signal;
  const gate = new Promise((r) => {
    release = r;
  });
  const started = new Promise((r) => {
    signal = r;
  });
  await page.route(
    '**/eval/previews',
    async (route) => {
      signal();
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  await button('Analyze position').click();
  await started;
  try {
    await visit(right);
    await expand(right);
  } finally {
    release();
  }
  await visit(0);
  await button('Analyze position').waitFor();
  assert.deepEqual(await ids(), depth);

  await visit(left);
  await button('Next move').click();
  await button('Next move').click();
  await button('Save position').click();
  const saved = await current();
  assert.equal((await ids()).length, 10);
  await button('Save position').click();
  assert.equal(await current(), saved);
  await menu('link', 'Export notation');
  await button('FEN').click();
  fen.set(saved, await page.locator('#game-notation').inputValue());
  await page.getByRole('link', { name: /Back to study/ }).click();
  await rows.first().waitFor();
  const [fromSaved] = await expand(saved);
  await candidates.first().click();
  await checkPosition(fromSaved);
  await parent();
  const allIds = await ids();
  assert(await square.evaluate((el) => el.isConnected));
  await page.reload();
  await tree.locator('summary').click();
  await rows.first().waitFor();
  assert.deepEqual(await ids(), allIds);
  await checkPosition(saved);
  await checkFen(saved);
  await parent();
  await checkPosition(left);
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(deepA);
  await checkPosition(deepA);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1360, height: 900 });
  if (process.env.TREE_SCREENSHOT_PATH) {
    await page.getByRole('combobox', { name: 'Traversal order', exact: true }).selectOption('breadth');
    await visit(left);
    await page.locator('.workspace').screenshot({ path: process.env.TREE_SCREENSHOT_PATH });
  }
  await menu('button', 'Open narrated example');
  assert.equal(await rows.count(), 0);
  console.log(
    'PASS recursive Stockfish searches, 9-position BFS and DFS, immediate parents, overlapping requests, snapshot reload and mobile traversal',
  );
};
