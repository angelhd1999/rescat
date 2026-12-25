// El duel: five clues whose answers come with their letters out of order.
const { chromium } = require('playwright');
const assert = require('assert');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 412, height: 760 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.install();
  await page.goto(process.env.GAME_URL);
  const type = async word => {
    for (const ch of word) await page.locator('#l3-tiles .tile:not(.used)', { hasText: ch }).first().tap();
  };
  const letters = () => page.evaluate('l3.letters');

  await page.tap('#btn-start3');
  await page.tap('#btn-duel');
  assert.equal(await page.textContent('#l3-answer'), '');
  // Wrong tries are free
  await page.evaluate(() => { l3.answer = 'Volcà'; l3.letters = 'VOLCA'; l3.order = [0, 1, 2, 3, 4]; level3.redraw(); });
  await type('CAVOL');
  assert(/no és correcta/.test(await page.textContent('#l3-message')));
  await type('VOLCA');
  assert.equal(await page.textContent('#score'), '20 €');
  assert.equal(await page.textContent('#l3-answer'), 'Volcà');

  // Time up shows the answer and the clock waits
  await page.tap('#l3-next');
  await page.clock.runFor(16000);
  assert(await page.isVisible('#l3-next'));
  assert.notEqual(await page.textContent('#l3-answer'), '');
  await page.clock.runFor(20000);
  await page.tap('#l3-next');

  await page.tap('#l3-shuffle');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.type((await letters()).toLowerCase());
  await page.tap('#l3-next');
  await type(await letters());
  await page.tap('#l3-next');

  // The longest answer and the longest clue fit
  await page.evaluate(() => {
    const longest = part => CLUES.map(c => c.split('|')[part]).sort((a, b) => b.length - a.length)[0];
    l3.clue = longest(0); l3.letters = normalise(longest(1)); l3.order = [...l3.letters].map((_, i) => i); level3.redraw();
  });
  for (const [width, height] of [[320, 520], [360, 640], [412, 760]]) {
    await page.setViewportSize({ width, height });
    const [scroll, bottom, clue, message] = await page.evaluate(() => [document.documentElement.scrollWidth,
      $('l3-shuffle').getBoundingClientRect().bottom, $('l3-clue').getBoundingClientRect().bottom, $('l3-message').getBoundingClientRect().top]);
    assert(scroll <= width && bottom <= height && clue <= message, `${width}x${height}: ${[scroll, bottom, clue, message]}`);
  }
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-duel.png` });

  // Quitting goes to the results
  await page.tap('#btn-pause');
  await page.tap('#btn-end');
  assert.equal(await page.textContent('#end3-score'), '60');
  assert(/^3 de 5 pistes · Nou rècord!/.test(await page.textContent('#end3-summary')));
  assert.equal(await page.locator('#end3-rounds li').count(), 5);
  assert(!await page.isVisible('#btn-level4'));
  await page.tap('#btn-rematch');
  assert(await page.isVisible('#overlay-duel'));

  assert.deepEqual(errors, []);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
