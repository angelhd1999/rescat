// Spanish and English: every round starts, with its own words, letters and saved data.
const { chromium } = require('playwright');
const assert = require('assert');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 412, height: 760 } });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.env.GAME_URL);
  assert.equal(await page.getAttribute('html', 'lang'), 'ca'); // the default
  await page.evaluate(() => store.set('bestTotal', 77));

  for (const [lang, name, start] of [['es', 'Español', 'Partida completa'], ['en', 'English', 'Full game']]) {
    await Promise.all([page.waitForEvent('load'), page.click(`#languages >> text=${name}`)]);
    assert.equal(await page.getAttribute('html', 'lang'), lang);
    assert((await page.textContent('#btn-start')).startsWith(start));
    assert.equal(await page.textContent('#best-total'), '', 'records are per language');

    // No text left out, and no Catalan left behind.
    const empty = await page.evaluate(() => [...document.querySelectorAll('[data-t], [data-t-end]')].filter(el => !el.textContent.trim()).length);
    assert.equal(empty, 0);
    const everything = await page.evaluate(() => document.body.textContent);
    assert(!/undefined|\[object|paraula|Lletres/.test(everything));

    await page.click('#btn-start1');
    await page.evaluate(() => { l1.base = BASE_WORDS[0]; l1.order = [...l1.base].map((_, i) => i); renderTiles(); });
    const word = await page.evaluate(() => [...DICTIONARY].find(([k, v]) => v.common && k.length === 5 && canForm(k, l1.base))[0]);
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.type(word.toLowerCase());
    await page.keyboard.press('Enter');
    assert.equal(await page.textContent('#score'), '5');
    await page.evaluate(() => session.finish());
    assert((await page.getAttribute('#end-base a', 'href')).startsWith(`https://${lang}.wiktionary.org/`));

    await page.evaluate(() => { level2.chooseTopic(); level2.start(Object.keys(TOPICS)[0]); });
    assert.equal(await page.locator('.key[data-key="Ñ"]').count(), lang === 'es' ? 1 : 0);
    if (lang === 'es') {
      await page.evaluate(() => { l2.words = ['castaño']; l2.purse = 99; loadWord(); });
      for (const key of 'CASTÑO') if (!await page.locator(`.key[data-key="${key}"]`).isDisabled()) await page.click(`.key[data-key="${key}"]`);
      assert.equal(await page.evaluate(() => l2.results[0].gain !== null), true);
    }
    await page.evaluate(() => { session.stop(); level3.intro(); level3.start(RIVALS[2]); session.finish(); });
    await page.evaluate(() => { level4.intro(); level4.start(); });
    for (let i = 0; i < 5; i++) await page.evaluate(() => climb(l4.rungs[l4.index].answers[0], 5));
    assert.equal(await page.textContent('#end4-score'), '50');
    await page.click('#overlay-end4 .btn-home');
  }

  await Promise.all([page.waitForEvent('load'), page.click('#languages >> text=Català')]);
  assert(/77/.test(await page.textContent('#best-total')), 'Catalan records survive');
  assert.deepEqual(errors, []);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
