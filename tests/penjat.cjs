// El penjat: buying letters for the whole grid, then solving it against the clock.
const { chromium } = require('playwright');
const assert = require('assert');
const WORDS = ['gos', 'lleó', 'tigre', 'cérvol', 'girafa', 'papallo', 'cocodrils'];

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 412, height: 760 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.install();
  await page.goto(process.env.GAME_URL);
  const score = () => page.textContent('#score');
  const key = k => page.tap(`[data-key="${k}"]`);

  // A real grid: seven words, 3 to 9 letters
  await page.tap('#btn-start2');
  assert.equal(await page.locator('#topic-list .btn').count(), 4);
  assert(/Tens 120 punts/.test(await page.textContent('#topic-purse')));
  await page.locator('#topic-list .btn').first().tap();
  assert.deepEqual(await page.evaluate(() => l2.words.map(w => w.keys.length)), [3, 4, 5, 6, 7, 8, 9]);
  assert.equal(await page.locator('.grid-row').count(), 7);

  // Buying: the price depends on the letter, and it counts for every word
  await page.evaluate(words => level2.load('Animals', words), WORDS);
  assert.equal(await page.textContent('[data-key="A"]'), 'A30');
  await key('O');
  assert.equal(await score(), '90');
  assert.equal(await page.textContent('#l2-message'), 'O: 6 vegades');
  await key('X');
  assert.equal(await score(), '80');
  await key('G');
  assert.equal(await score(), '65');
  await key('S');
  assert.equal(await score(), '45');
  await key('E');
  assert.equal(await score(), '15');
  assert(await page.isDisabled('[data-key="A"]'));
  assert(!await page.isDisabled('[data-key="B"]'));

  // The minute ends: the clock waits before solving
  await page.clock.runFor(61000);
  assert(await page.isVisible('#l2-solve'));
  assert(!await page.isVisible('#l2-keys'));
  await page.clock.runFor(30000);
  assert(!await page.isVisible('#overlay-end2'));
  await page.tap('#l2-solve');
  assert.equal(await score(), '15 €'); // "gos" was complete
  assert.equal(await page.evaluate('l2.index'), 1);

  // Free guesses, and "Rescat!" goes on to the next word
  await key('R');
  await key('R');
  assert.equal(await page.textContent('#l2-message'), 'No és aquesta');
  await key('L');
  await page.tap('#l2-back');
  await key('L');
  await key('L');
  assert.equal(await score(), '35 €');
  await page.tap('#l2-pass');
  assert.equal(await page.evaluate('l2.index'), 3);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.type('crvl');
  assert.equal(await score(), '65 €');
  for (let i = 0; i < 3; i++) await page.tap('#l2-pass');
  assert.equal(await page.evaluate('l2.index'), 2); // back round to the one skipped
  await page.clock.runFor(61000);
  assert(await page.isVisible('#overlay-end2'));
  assert.equal(await page.textContent('#end2-score'), '65');
  assert(/^3 de 7 paraules/.test(await page.textContent('#end2-summary')));
  await page.tap('#btn-again2');

  // Solving everything ends at once
  await page.locator('#topic-list .btn').first().tap();
  await page.tap('#l2-solve');
  await page.evaluate(() => { for (let w; (w = l2.words[l2.index]).gain === null;) hiddenKeys(w).forEach(typeKey); });
  assert.equal(await page.textContent('#end2-title'), 'Graella completa!');
  assert.equal(await page.textContent('#end2-score'), '210');
  await page.tap('#overlay-end2 .btn-home');
  assert(/210/.test(await page.textContent('#best-2')));

  // It fits on small screens in both halves
  await page.tap('#btn-start2');
  await page.locator('#topic-list .btn').first().tap();
  for (const phase of ['buy', 'solve']) {
    if (phase === 'solve') await page.tap('#l2-solve');
    for (const [width, height] of [[320, 520], [360, 640], [412, 760]]) {
      await page.setViewportSize({ width, height });
      const [scroll, bottom, grid, round, message, cell] = await page.evaluate(phase => {
        const box = id => $(id).getBoundingClientRect();
        const rows = [...document.querySelectorAll('.grid-row')].map(el => el.getBoundingClientRect());
        return [document.documentElement.scrollWidth, box(phase === 'buy' ? 'l2-solve' : 'l2-pass').bottom,
          rows.at(-1).bottom, box('l2-round').bottom - rows[0].top, box('l2-message').top, rows[0].height];
      }, phase);
      assert(scroll <= width && bottom <= height && grid <= message + 1 && round <= 1 && cell >= 17,
        `${phase} at ${width}x${height}: ${[scroll, bottom, grid, round, message, cell]}`);
    }
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-penjat-${phase}.png` });
  }

  assert.deepEqual(errors, []);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
