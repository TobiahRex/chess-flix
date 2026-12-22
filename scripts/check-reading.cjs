// The delayed fixture checks navigation races without sending the test positions to a paid model.
const assert = require('node:assert/strict');

module.exports = async function checkReading(page) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const panel = page.getByRole('region', { name: 'AI position story' });
  const requests = [];
  let started, release;
  const waiting = new Promise((resolve) => {
    started = resolve;
  });
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const responder = async (route) => {
    const { moves } = route.request().postDataJSON();
    requests.push(moves);
    let status = 200;
    let body = {
      text: moves.at(-1) === 'd8h4' ? 'The game is over.' : 'White has opened a path to its king.',
    };
    if (requests.length === 1) {
      started();
      await gate;
    } else if (requests.length === 2) {
      status = 503;
      body = { error: 'Temporary model error.' };
    }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  };
  await page.route('**/position-reading', responder);
  try {
    await button('Position story').click();
    await waiting;
    await button('Next move').click();
    await panel.getByText('Temporary model error.').waitFor();
    release();
    await button('Retry reading').click();
    await panel.getByText('The game is over.').waitFor();
    assert.deepEqual(requests[0], ['f2f3', 'e7e5', 'g2g4']);
    assert.deepEqual(requests[2], ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
    await button('Previous move').click();
    await panel.getByText('White has opened a path to its king.').waitFor();
    await button('Next move').click();
    await panel.getByText('The game is over.').waitFor();
    assert.equal(requests.length, 4);
    await button('Previous move').click();
    await button('Game review').click();
  } finally {
    release();
    await page.unroute('**/position-reading', responder);
  }
  console.log(
    'PASS vision reading follows board, cancels stale text, retries errors and reuses completed readings',
  );
};
