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
  const type = async (w) => {
    for (const ch of w) await p.locator('#l3-tiles .tile:not(.used)', { hasText: ch }).first().tap();
  };
  const word = (n) =>
    p.evaluate((n) => [...DICTIONARY].find(([k, v]) => v.common && k.length == n && canForm(k, l3.base))[0], n);
  const play = async (n) => {
    await type(await word(n));
    await p.tap('#l3-submit');
  };
  await p.tap('#btn-start3');
  await p.locator('#duel-rivals .btn').nth(1).tap();
  const plan = (...a) =>
    p.evaluate(async (a) => {
      l3.plan = a.map(([n, at]) => ({
        word: [...DICTIONARY].filter(([k, v]) => v.common && k.length == n && canForm(k, l3.base)).at(-1)[0],
        at,
      }));
    }, a);
  // R1 tie: cpu first => lose
  await plan([5, 3000]);
  await p.clock.runFor(4000);
  assert.equal(await p.locator('.masked i').count(), 5);
  await play(5);
  assert.equal(await p.textContent('#l3-message'), 'Encara et guanya');
  await play(4);
  assert(/més llarga/.test(await p.textContent('#l3-message')));
  await p.tap('#btn-pause');
  await p.clock.runFor(60000);
  assert(await p.isVisible('#overlay-pause'));
  await p.tap('#btn-resume');
  await p.clock.runFor(27000);
  assert(await p.isVisible('#l3-next'));
  assert.equal(await p.evaluate('l3.rounds[0].won'), false);
  await p.tap('#l3-next');
  // R2 tie: you first => win
  await plan([5, 5000]);
  await play(5);
  await p.clock.runFor(31000);
  assert.equal(await p.evaluate('l3.rounds[1].won'), true);
  assert.equal(await num(), 5);
  await p.tap('#l3-next');
  // R3 all letters ends at once
  await type(await p.evaluate('l3.base'));
  await p.tap('#l3-submit');
  assert(await p.isVisible('#l3-next'));
  await p.tap('#l3-next');
  // R4 keyboard, longer beats earlier
  await plan([5, 100]);
  await p.clock.runFor(500);
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.type((await word(6)).toLowerCase());
  await p.keyboard.press('Enter');
  await p.clock.runFor(31000);
  assert.equal(await p.textContent('#l3-next'), 'Mira el resultat');
  const pts = await num();
  await p.tap('#l3-next');
  assert.equal(+(await p.textContent('#end3-score')), pts + 20);
  assert(await p.isVisible('#btn-level4'));
  assert(!(await p.isVisible('#btn-rematch')));
  await p.tap('#btn-level4');
  await p.tap('#btn-final');
  assert.equal(await num(), pts + 20);
  // lose a full game by idling
  await p.evaluate('session.stop();level3.intro(50,true)');
  await p.locator('#duel-rivals .btn').nth(2).tap();
  for (let i = 0; i < 3; i++) {
    await p.clock.runFor(31000);
    await p.tap('#l3-next');
  }
  assert(await p.isVisible('#btn-lost'));
  assert(!(await p.isVisible('#btn-level4')));
  console.log(await p.textContent('#end3-title'), '|', await p.textContent('#end3-summary'));
  // quit
  await p.tap('#overlay-end3 .btn-home');
  await p.tap('#btn-start3');
  await p.locator('#duel-rivals .btn').first().tap();
  await p.tap('#btn-pause');
  await p.tap('#btn-end');
  assert(await p.isVisible('#btn-rematch'));
  await p.tap('#btn-rematch');
  await p.locator('#duel-rivals .btn').first().tap();
  // rival stats
  console.log(
    await p.evaluate(() =>
      RIVALS.map((r) => {
        const c = {};
        let bad = 0;
        for (let i = 0; i < 3000; i++) {
          const base = BASE_WORDS[i % BASE_WORDS.length];
          const q = planRival(base, r.steps);
          if (!q.length || q.some((s, j) => s.at >= 30000 || (j && s.at <= q[j - 1].at) || !canForm(s.word, base)))
            bad++;
          const n = q.at(-1)?.word.length;
          c[n] = (c[n] || 0) + 1;
        }
        return r.name + ' ' + JSON.stringify(c) + ' bad ' + bad;
      }).join('\n'),
    ),
  );
  await p.evaluate(() => {
    l3.base = 'PERSONATGE';
    l3.order = [...l3.base].map((_, i) => i);
    l3.selected = [];
    shuffleL3();
    l3.you = { word: 'PERSONATGE', at: 1 };
    l3.cpu = { word: 'PERSONATGE', at: 2 };
    renderDuel();
  });
  for (const [w, h] of [
    [320, 520],
    [360, 640],
    [412, 760],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    console.log(
      w,
      h,
      JSON.stringify(
        await p.evaluate(() => [
          document.documentElement.scrollWidth,
          $('l3-submit').getBoundingClientRect().bottom,
          $('l3-round').getBoundingClientRect().bottom,
          $('l3-duel').firstChild.getBoundingClientRect().top,
          $('l3-duel').lastChild.getBoundingClientRect().bottom,
          $('l3-message').getBoundingClientRect().top,
        ]),
      ),
    );
  }

  const q = await c.newPage();
  await q.goto(process.env.GAME_URL);
  await q.evaluate(() => navigator.serviceWorker.ready);
  await q.reload();
  await c.setOffline(true);
  await q.reload();
  await q.tap('#btn-start3');
  assert(await q.isVisible('#overlay-duel'));
  assert.deepEqual(errs, []);
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
