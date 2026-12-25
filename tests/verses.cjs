// La lletra inacabada: every verse can be solved, points fall with time, and wrong syllables go away.
const { chromium } = require('playwright');
const assert = require('assert');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 412, height: 760 }, hasTouch: true, isMobile: true });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.install();
  await page.goto(process.env.GAME_URL);

  // The lists
  for (const lang of ['ca', 'es', 'en']) {
    await page.evaluate(l => store.set('lang', l), lang);
    await page.reload();
    const problems = await page.evaluate(() => VERSES.flatMap(entry => {
      const v = parseVerse(entry);
      const bad = entry.split('|').length !== 3 || !v.author || !v.title || v.after === undefined || entry.split('[').length !== 2
        || v.syllables.some(s => !/^\p{L}{1,7}$/u.test(s)) || v.syllables.length < 2 || (v.before + v.after).length > 90;
      return bad ? [entry] : [];
    }));
    assert.deepEqual(problems, []);
    const n = await page.evaluate(() => [VERSES.length, new Set(VERSES).size]);
    assert(n[0] >= 25 && n[0] === n[1], `${lang}: ${n}`);
  }
  await page.evaluate(() => store.set('lang', 'ca'));
  await page.reload();

  const answer = async () => {
    const syllables = await page.evaluate(() => lv.verse.syllables.map((_, i) => i));
    for (const i of syllables) await page.tap(`#lv-tiles [data-idx="${i}"]`);
    await page.tap('#lv-submit');
  };
  await page.tap('#btn-start5');
  assert.equal(await page.locator('#lv-tiles .tile').count(), 10);
  assert.equal(await page.locator('#lv-verse .gap').count(), 1);
  assert.equal(await page.textContent('#lv-source'), '');

  // A wrong try costs nothing but time
  const wrong = await page.evaluate(() => lv.fades[0]);
  await page.tap(`#lv-tiles [data-idx="${wrong}"]`);
  await page.tap('#lv-submit');
  assert(/^No és/.test(await page.textContent('#lv-message')));
  await answer();
  assert.equal(await page.textContent('#score'), '60');
  assert((await page.textContent('#lv-source')).includes(' · '));
  assert.equal(await page.evaluate('session.running'), false);

  // Later: fewer points, and wrong syllables gone even if they were selected
  await page.tap('#lv-next');
  await page.tap(`#lv-tiles [data-idx="${await page.evaluate(() => lv.fades[0])}"]`);
  await page.clock.runFor(16000);
  assert.equal(await page.locator('#lv-tiles .tile:disabled').count(), 1);
  assert.equal(await page.locator('#lv-current .letter').count(), 0);
  assert.equal(await page.textContent('#lv-points'), '+45');
  await page.clock.runFor(15000);
  await answer();
  assert.equal(await page.textContent('#score'), '90');

  // Time up
  await page.tap('#lv-next');
  await page.clock.runFor(46000);
  assert.equal(await page.locator('#lv-tiles .tile:disabled').count(), 3);
  assert.equal(await page.textContent('#lv-points'), '+15');
  for (const [width, height] of [[320, 520], [360, 640], [412, 760]]) {
    await page.setViewportSize({ width, height });
    const box = await page.evaluate(() => [document.documentElement.scrollWidth, $('lv-submit').getBoundingClientRect().bottom,
      $('lv-verse').getBoundingClientRect().top - document.querySelector('.header').getBoundingClientRect().bottom]);
    assert(box[0] <= width && box[1] <= height && box[2] >= 0, `${width}x${height}: ${box}`);
  }
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-verse.png` });
  await page.clock.runFor(15000);
  assert(await page.isVisible('#lv-next'));
  assert.equal(await page.locator('#lv-verse strong').count(), 1);
  await page.tap('#lv-next');
  assert.equal(await page.textContent('#end5-score'), '90');
  assert((await page.textContent('#end5-summary')).startsWith('2 de 3 versos'));
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-verse-end.png` });
  await page.tap('#overlay-end5 .btn-home');
  assert(/90/.test(await page.textContent('#best-5')));

  assert.deepEqual(errors, []);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
