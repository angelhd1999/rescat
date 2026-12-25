// L'anagrama ascendent, on its own and at the end of a full game.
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
    for (const ch of word) await page.locator('#l4-tiles .tile:not(.used)', { hasText: ch }).first().tap();
  };
  const answer = () => page.evaluate('[...l4.rungs[l4.index].accepted.keys()][0]');

  await page.tap('#btn-start4');
  await page.tap('#btn-final');
  // The clue itself is a slip, not a mistake
  await type(await page.evaluate('l4.letters'));
  assert.equal(await page.textContent('#l4-message'), 'Ha de ser una paraula diferent');
  await type(await answer());
  assert.equal(await page.textContent('#score'), '5 €');
  // "Rescat!" leaves one for later
  await page.tap('#l4-rescue');
  assert.equal(await page.evaluate('l4.index'), 2);
  await type((await answer()).slice(0, 3));
  await page.tap('#l4-shuffle');
  assert.equal(await page.locator('#l4-current .letter').count(), 3);
  await page.tap('#l4-clear');
  for (let i = 0; i < 3; i++) await type(await answer());
  assert.equal(await page.evaluate('l4.index'), 1);
  assert(await page.isDisabled('#l4-rescue'));
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.type((await answer()).toLowerCase());
  assert.equal(await page.textContent('#end4-title'), 'Rescat aconseguit!');
  assert.equal(await page.textContent('#end4-score'), '150');
  assert.equal(await page.evaluate("store.get('bestPot', 0)"), 0);

  // A mistake ends it
  await page.tap('#btn-again4');
  await page.tap('#btn-final');
  await page.evaluate(() => {
    l4.rungs[0] = { clue: 'son', answers: ['nos'], accepted: new Map([['NOS', 'nos']]), solution: '', gain: null };
    loadRung();
  });
  await type('OSN');
  assert.equal(await page.textContent('#end4-title'), 'OSN no és correcta');
  await page.tap('#overlay-end4 .btn-home');

  // A full game carries the euros to the end and always reaches the final
  await page.tap('#btn-start');
  const quit = async () => { await page.tap('#btn-pause'); await page.tap('#btn-end'); };
  await quit();
  await page.tap('#btn-verse');
  await quit();
  await page.tap('#btn-level2');
  await page.locator('#topic-list .btn').first().tap();
  await page.tap('#l2-solve');
  await page.evaluate(() => hiddenKeys(l2.words[0]).forEach(typeKey));
  await quit();
  await page.tap('#btn-level3');
  assert(/15 €/.test(await page.textContent('#duel-purse')));
  await page.tap('#btn-duel');
  await quit();
  await page.tap('#btn-level4');
  await page.tap('#btn-final');
  await type(await answer());
  assert.equal(await page.textContent('#score'), '20 €');
  await page.clock.runFor(61000);
  assert.equal(await page.textContent('#end4-title'), 'Temps!');
  assert(/Nou rècord/.test(await page.textContent('#end4-summary')));
  await page.tap('#overlay-end4 .btn-home');
  assert(/20/.test(await page.textContent('#best-total')));

  // Every anagram can be solved with exactly the clue's letters
  await page.tap('#btn-start4');
  await page.tap('#btn-final');
  await page.evaluate(() => {
    for (const len of L4_LENGTHS) {
      for (let i = 0; i < ANAGRAMS[len].length; i++) {
        const rung = makeRung(len);
        const sorted = w => [...normalise(w)].sort().join('');
        for (const k of rung.accepted.keys()) if (sorted(k) !== sorted(rung.clue) || k === normalise(rung.clue) || k.length !== len) throw rung.clue;
        if (!rung.answers.length) throw rung.clue;
      }
    }
  });
  for (const [width, height] of [[320, 520], [360, 640], [412, 760]]) {
    await page.setViewportSize({ width, height });
    const [scroll, bottom] = await page.evaluate(() => [document.documentElement.scrollWidth, $('l4-rescue').getBoundingClientRect().bottom]);
    assert(scroll <= width && bottom <= height, `${width}x${height}`);
  }

  // Everything works without a connection
  const second = await context.newPage();
  await second.goto(process.env.GAME_URL);
  await second.evaluate(() => navigator.serviceWorker.ready);
  await second.reload();
  await context.setOffline(true);
  await second.reload();
  await second.tap('#btn-start4');
  assert(await second.isVisible('#overlay-final'));

  assert.deepEqual(errors, []);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
