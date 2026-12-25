const assert = require('node:assert/strict');

module.exports = async function checkDecisions(page) {
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
  const board = page.locator('.board-frame');
  const piece = (sq, id) => board.locator('[data-square="' + sq + '"] [data-piece="' + id + '"]');
  const menu = async (p, name, role = 'link') => {
    await p.locator('.game-menu summary').click();
    await p.locator('.game-menu').getByRole(role, { name, exact: true }).click();
  };
  await piece('g4','wP').waitFor();
  const square = await board.locator('[data-square="a1"]').elementHandle();
  await button('Compare choices').click();
  await button('Next step').click();
  await piece('h4','bQ').waitFor();
  await button('B · 2. g3').click();
  await piece('g3','wP').waitFor();
  await button('Next step').click();
  await piece('h4','wP').waitFor();
  await page.getByLabel('My takeaway').fill('Stopping one square earlier lets my pawn take the queen.');
  await button('Save decision').click();
  await page.getByText('Saved on this device.', { exact: true }).waitFor();
  if (process.env.DECISION_SCREENSHOT) await page.screenshot({path:process.env.DECISION_SCREENSHOT});
  await button('Back to study').click();
  await piece('g4','wP').waitFor();
  assert(await square.evaluate((el) => el.isConnected));

  // Reproduce the original no-snapshot import/reload loss. Check a new tab as well.
  await menu(page,'Import PGN or FEN');
  await page.locator('#game-input').fill('[Event "Autosave test"]\n\n1. d4 d5 2. c4');
  await page.locator('.import-button').click();
  await button('c4').click();
  await page.reload();
  await piece('c4','wP').waitFor();
  assert.equal(await page.locator('.position-tree summary span').innerText(),'0');
  const other = await page.context().newPage();
  try {
    await other.goto(page.url());
    await other.locator('.board-frame [data-square="c4"] [data-piece="wP"]').waitFor();
    await menu(other,'Saved decisions');
    await other.getByRole('button',{name:/Fool’s mate.*g4 or .*g3/}).click();
    await other.getByRole('region',{name:'Decision comparison'}).waitFor();
    assert.equal(await other.getByLabel('My takeaway').inputValue(),'Stopping one square earlier lets my pawn take the queen.');
    await button('B · 2. g3',other).click();
    await other.locator('.board-frame [data-square="g3"] [data-piece="wP"]').waitFor();
    await button('Back to study',other).click();
    await other.locator('.board-frame [data-square="c4"] [data-piece="wP"]').waitFor();
  } finally { await other.close(); }
  await menu(page,'Open narrated example','button');
  await piece('g4','wP').waitFor();
  console.log('PASS single-board comparison, legal replies, saved takeaway, zero-snapshot autosave and fresh-tab resume');
};
