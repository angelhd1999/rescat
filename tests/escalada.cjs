const { chromium } = require('playwright');
const assert = require('assert');
(async () => {
  const b = await chromium.launch();

  const c = await b.newContext({ viewport: { width: 412, height: 760 }, hasTouch: true, isMobile: true });
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() == 'error' && errs.push(m.text()));
  await p.clock.install();
  await p.goto(process.env.GAME_URL);
  await p.evaluate(() => localStorage.setItem('rescat.bag', '["PRINCESA","PERSONATGE"]'));
  await p.tap('#btn-start');
  const type = async (w) => {
    for (const ch of w) await p.locator('.tile:not(.used)', { hasText: ch }).first().tap();
  };
  const sub = async (w) => {
    await type(w);
    await p.tap('#btn-submit');
    return p.textContent('#message');
  };
  assert.equal(await p.evaluate('l1.base'), 'PERSONATGE');
  const words = await p.evaluate(() =>
    RUNGS.slice(0, 5).map((r) => [...DICTIONARY].find(([k, v]) => v.common && k.length == r && canForm(k, l1.base))[0]),
  );
  console.log(words);
  let exp = 0;
  for (const w of words) {
    const m = await sub(w);
    exp += w.length == 3 ? 1 : w.length == 4 ? 2 : w.length;
    assert.equal(+(await p.textContent('#score')), exp, m);
  }
  assert.equal(await sub(words[0]), 'Ja la tens!');
  await p.tap('#btn-clear');
  assert.equal(await sub('GTP'), 'No és al diccionari');
  await p.tap('#btn-clear');
  console.log(await sub('PERSONATGE'));
  assert.equal(+(await p.textContent('#score')), exp + 35);
  await type('PERSONATG');
  await p.tap('.tile.used >> nth=0');
  assert.equal(await p.locator('.letter').count(), 8);
  await p.tap('#btn-shuffle');
  assert.equal(await p.locator('.tile.used').count(), 8);

  await p.keyboard.press('Escape');
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.type('son');
  await p.keyboard.press('Enter');
  console.log('kbd', await p.textContent('#message'));
  await p.clock.runFor(10000);
  await p.tap('#btn-pause');
  const t = await p.textContent('#timer');
  await p.clock.runFor(60000);
  assert.equal(await p.textContent('#timer'), t);
  await p.tap('#btn-resume');
  await p.clock.runFor(181000);
  assert(await p.isVisible('#overlay-end'));
  console.log(await p.textContent('#end-title'), await p.textContent('#end-summary'));
  await p.tap('#btn-again');
  assert.equal(await p.evaluate('l1.base'), 'PRINCESA');
  for (const [w, h] of [
    [320, 520],
    [360, 640],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    const o = await p.evaluate(() => [
      document.documentElement.scrollWidth,
      document.querySelector('.controls').getBoundingClientRect().bottom,
      document.querySelector('.found').clientHeight,
    ]);
    console.log(w, h, o);
  }
  await type('PRINCESA');
  const q = await c.newPage();
  await q.goto(process.env.GAME_URL);
  await q.evaluate(() => navigator.serviceWorker.ready);
  await q.reload();
  await c.setOffline(true);
  await q.reload();
  assert(await q.isVisible('#btn-start'));
  assert.deepEqual(errs, []);
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
