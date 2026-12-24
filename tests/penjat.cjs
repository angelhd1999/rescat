const { chromium } = require('playwright');
const assert = require('assert');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 412, height: 760 }, hasTouch: true, isMobile: true });
  const p = await c.newPage();
  p.setDefaultTimeout(5000);
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() == 'error' && errs.push(m.text()));
  await p.clock.install();
  await p.goto(process.env.GAME_URL);
  const num = async () => +(await p.textContent('#score'));
  const key = (k) => p.tap(`[data-key="${k}"]`);
  await p.evaluate(() => localStorage.setItem('rescat.bag', '["PERSONATGE"]'));
  await p.tap('#btn-start');
  for (const ch of 'PERSONATGE') await p.locator('.tile:not(.used)', { hasText: ch }).first().tap();
  await p.tap('#btn-submit');
  assert.equal(await num(), 20);
  await p.tap('#btn-pause');
  await p.tap('#btn-end');
  await p.tap('#btn-level2');
  assert(/Tens 20 punts/.test(await p.textContent('#topic-purse')));
  await p.evaluate(() => {
    localStorage.setItem(
      'rescat.topic.Cuina catalana',
      JSON.stringify(['botifarra', 'suquet', 'mel i mató', 'calçots', 'pa amb tomàquet']),
    );
    level2.start('Cuina catalana');
  });
  // buy miss & hits
  await key('X');
  assert.equal(await num(), 18);
  await key('A');
  assert.equal(await num(), 15);
  await key('M');
  assert.equal(await num(), 13);
  // wrong then right
  await p.tap('#l2-solve');
  for (const k of 'PBTOQUET') await key(k);
  await p.tap('#l2-back');
  await key('S');
  await p.tap('#l2-submit');
  assert.equal(await num(), 8);
  assert(await p.isDisabled('[data-key="A"]'));
  for (const k of 'PBTOQUET'.slice(0, 3)) await key(k);
  for (const k of 'OQUET') await key(k);
  console.log('typed', await p.evaluate('l2.typed.join("")'), await p.evaluate('hiddenCells().map(c=>c.key).join("")'));
  await p.evaluate(
    'eraseTyped(),eraseTyped(),eraseTyped(),eraseTyped(),eraseTyped(),eraseTyped(),eraseTyped(),eraseTyped()',
  );
  const ans = await p.evaluate('hiddenCells().map(c=>c.key)');
  for (const k of ans) await key(k);
  const pr = await p.evaluate('prize()');
  await p.tap('#l2-submit');
  assert.equal(await num(), 8 + pr);
  const t = await p.textContent('#timer');
  await p.clock.runFor(20000);
  assert.equal(await p.textContent('#timer'), t);
  await p.tap('#l2-next'); // calçots by buying everything
  let before = await num();
  for (const k of 'CALOTS') await key(k);
  assert(await p.evaluate('l2.revealed'));
  assert.equal(await num(), before - 4 * 2 - 2 * 3 + 15);
  await p.tap('#l2-next');
  await p.tap('#l2-pass');
  await p.tap('#l2-next');
  // keyboard
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.press('Enter');
  await p.keyboard.type('suquet');
  await p.keyboard.press('Enter');
  assert(await p.evaluate('l2.revealed&&l2.results.at(-1).gain==33'));
  await p.keyboard.press('Enter');
  assert.equal(await p.evaluate('l2.index'), 4);
  // zero purse
  await p.evaluate('l2.purse=2;renderLevel2()');
  assert(await p.isDisabled('[data-key="E"]'));
  assert(!(await p.isDisabled('[data-key="F"]')));
  await p.evaluate('l2.purse=60;renderLevel2()');
  await p.clock.runFor(245000);
  assert(await p.isVisible('#overlay-end2'));
  console.log(await p.textContent('#end2-title'), await p.textContent('#end2-summary'));
  await p.tap('#overlay-end2 .btn-home');
  console.log(await p.textContent('#best-total'));
  await p.tap('#btn-start2');
  await p.locator('#topic-list .btn').first().tap();
  assert.equal(await num(), 40);
  // layout sweep
  for (const [w, h] of [
    [320, 520],
    [360, 640],
    [412, 760],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    const r = await p.evaluate(() => {
      let bad = [];
      for (const [t, ws] of Object.entries(TOPICS))
        for (const x of ws) {
          l2.words = [x];
          l2.index = 0;
          loadWord();
          const bd = $('l2-board').getBoundingClientRect(),
            ar = $('l2-round').getBoundingClientRect(),
            ms = $('l2-message').getBoundingClientRect(),
            pz = $('l2-prize').getBoundingClientRect();
          const cells = [...document.querySelectorAll('.cell')].map((e) => e.getBoundingClientRect());
          if (cells.some((c) => c.left < 0 || c.right > innerWidth) || bd.top < ar.bottom - 1 || pz.bottom > ms.top + 1)
            bad.push(x);
        }
      return [document.documentElement.scrollWidth, Math.round($('l2-buy').getBoundingClientRect().bottom), bad];
    });
    assert.deepEqual([r[0] <= w, r[1] <= h, r[2]], [true, true, []], `layout at ${w}x${h}: ${JSON.stringify(r)}`);
    if (w == 320) {
      await p.evaluate(() => {
        l2.words = ['arc de Sant Martí'];
        loadWord();
      });
    }
  }
  const q = await c.newPage();
  await q.goto(process.env.GAME_URL);
  await q.evaluate(() => navigator.serviceWorker.ready);
  await q.reload();
  await c.setOffline(true);
  await q.reload();
  await q.tap('#btn-start2');
  assert(await q.isVisible('#overlay-topic'));
  assert.deepEqual(errs, []);
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
