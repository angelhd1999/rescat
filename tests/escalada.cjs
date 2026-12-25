// L'Escalada: one word per rung, checked only at the end; also pause, small screens and offline use.
const { chromium } = require('playwright');
const assert = require('assert');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 412, height: 760 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.clock.install();
  await page.goto(process.env.GAME_URL);
  await page.evaluate(() => store.set('bag', ['PRINCESA', 'PERSONATGE']));
  await page.tap('#btn-start1');
  assert.equal(await page.evaluate('l1.base'), 'PERSONATGE');
  assert.equal(await page.textContent('#l1-base'), 'personatge');

  const type = async word => {
    for (const ch of word) await page.locator('#tiles .tile:not(.used)', { hasText: ch }).first().tap();
  };
  const write = async word => { await type(word); await page.tap('#btn-submit'); };
  const rung = len => page.locator(`.rung[data-len="${len}"]`).textContent();
  const words = await page.evaluate(() =>
    Object.fromEntries(RUNGS.map(n => [n, [...DICTIONARY].find(([k, v]) => v.common && k.length === n && canForm(k, l1.base))[0]])));

  // Any order; nothing says whether a word is right; a longer or shorter selection has no rung
  await type('PE');
  assert(await page.isDisabled('#btn-submit'));
  await page.tap('#btn-clear');
  await type('PERSONAT');
  assert(await page.isDisabled('#btn-submit'));
  await page.tap('.tile.used >> nth=0'); // a used tile comes back
  assert.equal(await page.locator('.letter').count(), 7);
  await page.tap('#btn-shuffle');
  assert.equal(await page.locator('.tile.used').count(), 7);
  await page.tap('#btn-clear');
  await write(words[7]);
  await write('GTP');
  assert.equal(await rung(3), 'GTP');
  assert.equal(await page.textContent('#score'), '0');

  // A written word can be replaced, or picked up again
  await write(words[3]);
  assert.equal(await rung(3), words[3]);
  await page.tap('.rung[data-len="7"]');
  assert.equal(await rung(7), '');
  assert.equal(await page.locator('.letter').count(), 7);
  await page.tap('#btn-submit');
  await write('RSTG');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.type(words[5].toLowerCase());
  await page.keyboard.press('Enter');
  assert.equal(await rung(5), words[5]);

  // The clock stops while paused
  await page.clock.runFor(5000);
  await page.tap('#btn-pause');
  const time = await page.textContent('#timer');
  await page.clock.runFor(60000);
  assert.equal(await page.textContent('#timer'), time);
  await page.tap('#btn-resume');
  await page.clock.runFor(61000);

  // Three right, one wrong, one empty
  assert(await page.isVisible('#overlay-end'));
  assert.equal(await page.textContent('#end-score'), '60');
  assert((await page.textContent('#end-summary')).startsWith('3 de 5'));
  assert.equal(await page.locator('#end-words s').textContent(), 'rstg');
  assert.equal(await page.locator('#end-words .lost').count(), 2);
  assert.equal(await page.locator('#end-words .lost a').count(), 4, 'suggestions for both');

  // A full ladder can be checked before the time is up, and beats the record
  await page.tap('#btn-again');
  assert.equal(await page.evaluate('l1.base'), 'PRINCESA');
  const more = await page.evaluate(() => RUNGS.map(n => [...DICTIONARY.keys()].find(k => k.length === n && canForm(k, l1.base))));
  for (const word of more) await write(word);
  assert.equal(await page.textContent('#btn-submit'), 'Corregeix');
  for (const [width, height] of [[320, 520], [360, 640], [412, 760]]) {
    await page.setViewportSize({ width, height });
    const box = await page.evaluate(() => {
      const r = s => document.querySelector(s).getBoundingClientRect();
      return { wide: document.documentElement.scrollWidth, end: r('#btn-submit').bottom, top: r('.rung').top, head: r('.header').bottom, last: r('.rung:last-child').bottom, base: r('.original').top };
    });
    assert(box.wide <= width && box.end <= height && box.top >= box.head && box.last <= box.base, `${width}x${height} ${JSON.stringify(box)}`);
  }
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-full.png` });
  await page.tap('#btn-submit');
  assert.equal(await page.textContent('#end-score'), '100');
  assert.equal(await page.textContent('#end-title'), 'Nou rècord!');
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-end.png` });

  const other = await context.newPage();
  await other.goto(process.env.GAME_URL);
  await other.evaluate(() => navigator.serviceWorker.ready);
  await other.reload();
  await context.setOffline(true);
  await other.reload();
  assert(await other.isVisible('#btn-start'));
  assert.deepEqual(errors, []);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
