// An interrupted game must come back exactly as it was, in every level.
const { chromium } = require('playwright');
const assert = require('assert');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 412, height: 760 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.env.GAME_URL);

  const overlayGone = () => page.waitForSelector('#game:not([inert])');
  const interrupt = async () => { // reload fires pagehide, like the phone closing the page
    await page.reload();
    assert(await page.isVisible('#btn-continue'));
    await page.tap('#btn-continue');
  };
  const same = async expression => {
    const before = await page.evaluate(expression);
    await interrupt();
    assert.deepEqual(await page.evaluate(expression), before);
  };
  const type = async (tiles, word) => {
    for (const ch of word) await page.locator(`${tiles} .tile:not(.used)`, { hasText: ch }).first().tap();
  };

  assert(!await page.isVisible('#btn-continue'));

  // Level 1: found words, score, letters being typed and time
  await page.tap('#btn-start');
  const [three, four] = await page.evaluate(() => [3, 4].map(n =>
    [...DICTIONARY.keys()].find(k => k.length === n && canForm(k, l1.base))));
  for (const word of [three, four]) { await type('#tiles', word); await page.tap('#btn-submit'); }
  await type('#tiles', three.slice(0, 2));
  const timeLeft = await page.evaluate('session.remaining');
  await same(`[l1.base, l1.order, l1.selected, [...l1.found], [...l1.rungs], l1.score, $('score').textContent,
    $('found-list').textContent, $('current').textContent]`);
  assert(await page.isVisible('#overlay-pause'));
  assert(Math.abs(await page.evaluate('session.remaining') - timeLeft) < 3000);
  await page.tap('#btn-resume');
  await overlayGone();
  assert(await page.evaluate('session.running'));

  // Between levels: straight to the next one, with a minimum purse
  await page.tap('#btn-pause');
  await page.tap('#btn-end');
  await interrupt();
  assert.equal(await page.evaluate('l2.purse'), 20);
  assert(/regalat 17/.test(await page.textContent('#topic-purse')));
  await page.locator('#topic-list .btn').first().tap();

  // Level 2: bought letters, and an answer on display with the clock stopped
  await page.tap('[data-key="A"]');
  await same(`[l2.words, l2.purse, [...l2.bought], $('l2-board').textContent, $('l2-keys').querySelectorAll('.hit,.miss').length]`);
  await page.tap('#btn-resume');
  await page.tap('#l2-pass');
  await same(`[l2.revealed, l2.results, $('l2-board').textContent, session.running]`);
  await page.tap('#btn-resume');
  assert.equal(await page.evaluate('session.running'), false);
  await page.tap('#btn-pause'); // pausing must also work while an answer is showing
  assert(await page.isVisible('#overlay-pause'));
  await page.tap('#btn-resume');
  assert.equal(await page.evaluate('session.running'), false);
  await page.tap('#l2-next');
  assert(await page.evaluate('session.running && l2.index === 1'));
  await page.tap('#btn-pause');
  await page.tap('#btn-end');
  await page.tap('#btn-level3');

  // Level 3
  await page.locator('#duel-rivals .btn').first().tap();
  await type('#l3-tiles', await page.evaluate('l3.base'));
  await page.tap('#l3-submit');
  await same(`[l3.base, l3.rounds, l3.purse, $('l3-round').textContent, $('l3-next').textContent, $('l3-duel').textContent]`);
  await page.tap('#btn-resume');
  for (let i = 0; i < 2; i++) {
    await page.tap('#l3-next');
    await type('#l3-tiles', await page.evaluate('l3.base'));
    await page.tap('#l3-submit');
  }
  await page.tap('#l3-next');
  assert(/^https:\/\/ca\.wiktionary\.org\/wiki\/./.test(await page.getAttribute('#end3-rounds a', 'href')));
  await interrupt();
  await page.tap('#btn-final');

  // Level 4: the spent wildcard stays spent
  await page.tap('#l4-rescue');
  await same(`[l4.index, l4.purse, l4.rungs.map(r => [r.clue, r.solution]), $('l4-clue').textContent, $('l4-rescue').disabled]`);
  await page.tap('#btn-resume');

  // No level overflows small screens
  for (const [width, height] of [[320, 520], [360, 640], [412, 760]]) {
    await page.setViewportSize({ width, height });
    const [scroll, bottom] = await page.evaluate(() =>
      [document.documentElement.scrollWidth, $('l4-rescue').getBoundingClientRect().bottom]);
    assert(scroll <= width && bottom <= height, `overflow at ${width}x${height}`);
  }
  await page.tap('#btn-pause');
  await page.tap('#btn-end');
  await page.reload();
  assert(!await page.isVisible('#btn-continue'), 'a finished game must not be offered again');

  // The daily challenge cannot be restarted by reloading, and damaged data is ignored
  await page.tap('#btn-daily');
  const base = await page.evaluate('l1.base');
  await page.reload();
  await page.tap('#btn-daily');
  assert(await page.isVisible('#overlay-pause'));
  assert.equal(await page.evaluate('l1.base'), base);
  await page.evaluate(() => { progress.where = null; localStorage.setItem('rescat.game', '"{broken"'); });
  await page.reload();
  assert(await page.isVisible('#btn-start') && !await page.isVisible('#btn-continue'));

  assert.deepEqual(errors, []);
  console.log('ok');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
