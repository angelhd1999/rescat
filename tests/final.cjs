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
    for (const ch of w) await p.locator('#l4-tiles .tile:not(.used)', { hasText: ch }).first().tap();
  };
  const sol = () => p.evaluate('[...l4.rungs[l4.index].accepted.keys()][0]');
  await p.tap('#btn-start4');
  await p.tap('#btn-final');
  let exp = 0;
  await type(await p.evaluate('l4.letters'));
  assert.equal(await p.textContent('#l4-message'), 'Ha de ser una paraula diferent');
  assert.equal(await p.locator('#l4-tiles .used').count(), 0);
  await type(await sol());
  exp += 5;
  assert.equal(await num(), exp);
  await p.tap('#l4-rescue');
  assert.equal(await num(), exp);
  assert(await p.isDisabled('#l4-rescue'));
  await type((await sol()).slice(0, 3));
  await p.tap('#l4-shuffle');
  assert.equal(await p.locator('#l4-current .letter').count(), 3);
  await p.tap('#l4-clear');
  await type(await sol());
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.type((await sol()).toLowerCase());
  exp += 35;
  assert.equal(await num(), exp);
  await type(await sol());
  exp += 25;
  assert(await p.isVisible('#overlay-end4'));
  assert.equal(+(await p.textContent('#end4-score')), exp * 2);
  assert.equal(await p.evaluate("store.get('bestTotal',0)"), 0);
  // full game chain
  assert(!(await p.isVisible('#btn-new')));
  await p.tap('#overlay-end4 .btn-home');
  await p.tap('#btn-start');
  await p.evaluate('l1.score=50');
  await p.tap('#btn-pause');
  await p.tap('#btn-end');
  await p.tap('#btn-level2');
  await p.locator('#topic-list .btn').first().tap();
  assert.equal(await num(), 50);
  await p.tap('#btn-pause');
  await p.tap('#btn-end');
  await p.tap('#btn-level3');
  await p.evaluate(
    'level3.start(RIVALS[0]);l3.rounds=[1,1,1].map(()=>({won:true,gain:0,you:null,cpu:null}));l3.revealed=true;session.stop();level3.showResult()',
  );
  await p.tap('#btn-level4');
  await p.tap('#btn-final');
  await type(await sol());
  assert.equal(await num(), 65);
  await p.clock.runFor(61000);
  assert(await p.isVisible('#overlay-end4'));
  console.log(await p.textContent('#end4-title'), await p.textContent('#end4-summary'));
  await p.tap('#overlay-end4 .btn-home');
  console.log(await p.textContent('#best-total'));
  await p.tap('#btn-start4');
  await p.tap('#btn-final');
  assert.equal(await num(), 0);
  // all data solvable: every accepted word uses exactly the clue's letters
  console.log(
    await p.evaluate(() => {
      let n = 0;
      for (const len of L4_LENGTHS)
        for (let i = 0; i < ANAGRAMS[len].length; i++) {
          const r = makeRung(len);
          const s = (w) => [...normalise(w)].sort().join('');
          for (const k of r.accepted.keys())
            if (s(k) !== s(r.clue) || k === normalise(r.clue) || k.length !== len) throw r.clue;
          if (!r.answers.length) throw r.clue;
          n++;
        }
      return n;
    }),
  );
  await p.evaluate(() => {
    l4.rungs.forEach((r, i) => {
      if (i < 4) {
        r.gain = 5;
        r.solution = r.answers[0];
      }
    });
    l4.index = 4;
    loadRung();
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
          $('l4-rescue').getBoundingClientRect().bottom,
          $('l4-climb').getBoundingClientRect().top,
          $('l4-climb').lastChild.getBoundingClientRect().top,
          $('l4-climb').lastChild.getBoundingClientRect().height,
          Math.max(...[...document.querySelectorAll('#l4-climb li')].map((e) => e.scrollWidth - e.clientWidth)),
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
  await q.tap('#btn-start4');
  await q.tap('#btn-final');
  assert(await q.isVisible('#l4-tiles'));
  assert.deepEqual(errs, []);
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
