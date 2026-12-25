// New releases arrive whole and never interrupt a game; the daily challenge allows a single try.
const { chromium } = require('playwright');
const assert = require('assert');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 412, height: 760 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const version = () => page.getAttribute('body', 'data-version');
  const publish = () => context.request.get(`${process.env.GAME_URL}__publish`);

  // First visit, then a release: opening the game shows the new version by itself
  await page.goto(process.env.GAME_URL);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  assert.equal(await version(), '1');
  await publish();
  await page.reload();
  await page.waitForSelector('body[data-version="2"]');
  assert.deepEqual(await page.evaluate(() => caches.keys()), ['rescat-2']);

  // A release during a game waits until the player is back at the start screen
  await publish();
  await page.tap('#btn-start4');
  await page.tap('#btn-final');
  await page.evaluate(async () => {
    const changed = new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', done));
    await (await navigator.serviceWorker.ready).update();
    await changed;
  });
  assert(await page.evaluate('session.running'));
  assert.equal(await version(), '2');
  await page.tap('#btn-pause');
  await page.tap('#btn-end');
  await page.tap('#overlay-end4 .btn-home');
  await page.waitForSelector('body[data-version="3"]');

  // A round played on its own can be replayed, and leads nowhere else
  await page.tap('#btn-start2');
  await page.locator('#topic-list .btn').first().tap();
  await page.tap('#l2-solve');
  await page.evaluate(() => hiddenKeys(l2.words[0]).forEach(typeKey));
  await page.tap('#btn-pause');
  await page.tap('#btn-end');
  assert(!await page.isVisible('#btn-level3'));
  assert(/Nou rècord/.test(await page.textContent('#end2-summary')));
  await page.tap('#btn-again2');
  assert(await page.isVisible('#overlay-topic'));
  await page.reload();
  assert.equal(await page.textContent('#best-2'), 'Rècord 15');

  // Playing something else must not reset the daily challenge, nor the other way round
  await page.tap('#btn-daily');
  const daily = await page.evaluate('l1.base');
  await page.reload();
  await page.tap('#btn-start');
  const normal = await page.evaluate('l1.base');
  await page.reload();
  assert(/A mitges/.test(await page.textContent('#daily-text')));
  await page.tap('#btn-daily');
  assert(await page.isVisible('#overlay-pause'));
  assert.equal(await page.evaluate('l1.base'), daily);
  await page.reload();
  await page.tap('#btn-continue');
  assert.equal(await page.evaluate('l1.base'), normal);
  assert.equal(await page.evaluate('deal.day'), null);

  // Consecutive days go through a whole list before repeating
  const repeats = await page.evaluate(() => {
    const bad = [];
    const check = (name, items, perDay) => {
      const seen = new Set();
      for (let day = 0; day < Math.floor(items.length / perDay); day++) {
        deal.reset(20000 + day);
        for (let i = 0; i < perDay; i++) seen.add(deal.draw(name, items, perDay));
      }
      if (seen.size !== Math.floor(items.length / perDay) * perDay) bad.push(name);
    };
    check('bag', BASE_WORDS, 1);
    check('clues', CLUES, 5);
    check('verses', VERSES, 3);
    for (const [length, items] of Object.entries(ANAGRAMS)) check(`anagrams.${length}`, items, 1);
    for (const [topic, items] of Object.entries(TOPICS)) for (const n of L2_LENGTHS) check(`topic.${topic}.${n}`, items.filter(w => normalise(w).length === n), 1);
    return bad;
  });
  assert.deepEqual(repeats, []);

  assert.deepEqual(errors, []);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
