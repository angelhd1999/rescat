const { chromium } = require('playwright');
const assert = require('assert');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const phone = async (day) => {
    const c = await b.newContext({
      viewport: { width: 412, height: 760 },
      hasTouch: true,
      isMobile: true,
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    await c.addInitScript(() => {
      window.__s = [];
      navigator.share = async (d) => {
        window.__s.push(d.text);
      };
      window.__w = 0;
      Object.defineProperty(navigator, 'wakeLock', {
        value: {
          request: async () => {
            window.__w++;
            const l = new EventTarget();
            l.release = async () => {
              window.__w--;
              l.dispatchEvent(new Event('release'));
            };
            return l;
          },
        },
      });
    });
    const p = await c.newPage();
    p.setDefaultTimeout(5000);
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => m.type() == 'error' && errs.push(m.text()));
    await p.clock.install({ time: new Date(day) });
    await p.goto(process.env.GAME_URL);
    return p;
  };
  // plays daily; shuffles a lot if messy, returns puzzles
  const run = async (p, messy, lose) => {
    const o = {};
    await p.tap('#btn-daily');
    if (messy) for (let i = 0; i < 7; i++) await p.tap('#btn-shuffle');
    o.b = await p.evaluate('l1.base');
    await p.tap('#btn-pause');
    await p.tap('#btn-end');
    assert(!(await p.isVisible('#btn-again')));
    await p.tap('#btn-level2');
    o.t = await p.locator('#topic-list .btn').allTextContents();
    await p.locator('#topic-list .btn').first().tap();
    o.w = await p.evaluate('l2.words');
    await p.tap('#btn-pause');
    await p.tap('#btn-end');
    await p.tap('#btn-level3');
    await p.locator('#duel-rivals .btn').first().tap();
    o.d = [];
    for (let i = 0; i < 3; i++) {
      o.d.push(await p.evaluate('[l3.base,JSON.stringify(l3.plan)]'));
      if (lose) await p.clock.runFor(31000);
      else {
        const w = await p.evaluate('l3.base');
        for (const ch of w) await p.locator('#l3-tiles .tile:not(.used)', { hasText: ch }).first().tap();
        await p.tap('#l3-submit');
      }
      await p.tap('#l3-next');
    }
    if (!lose) {
      await p.tap('#btn-level4');
      await p.tap('#btn-final');
      o.f = await p.evaluate('l4.rungs.map(r=>[r.clue,...r.answers])');
      await p.tap('#l4-rescue');
      await p.clock.runFor(61000);
    }
    return o;
  };
  const [a, c, e] = await Promise.all([
    phone('2026-12-24T09:00'),
    phone('2026-12-24T22:00'),
    phone('2026-12-25T09:00'),
  ]);

  const [x, y, z] = await Promise.all([run(a, true), run(c, false), run(e, false)]);
  assert.deepEqual(x, y);
  assert.notEqual(x.b, z.b);
  assert.notDeepEqual(x.d, z.d);
  console.log(JSON.stringify(x));
  await a.tap('#btn-share4');
  console.log((await a.evaluate('__s'))[0]);
  await a.tap('#overlay-end4 .btn-home');
  assert(/Fet:/.test(await a.textContent('#daily-text')));
  await a.tap('#btn-daily');
  assert.equal((await a.evaluate('__s')).length, 2);
  assert(await a.isVisible('#overlay-start'));
  // next day streak + lose path
  await a.clock.setSystemTime(new Date('2026-12-25T10:00'));
  await a.reload();
  const n = await run(a, false, true);
  assert(await a.isVisible('#btn-share3'));
  await a.tap('#overlay-end3 .btn-home');
  assert.equal(await a.textContent('#daily-streak'), '2 dies seguits');
  // normal game is not daily; clue; wake lock; back; sound
  await a.tap('#btn-start1');
  assert.equal(await a.evaluate('deal.day'), null);
  assert.equal(await a.evaluate('__w'), 1);
  await a.clock.runFor(100000);
  assert(!(await a.isVisible('#l1-clue')));
  await a.clock.runFor(21000);
  assert.equal((await a.textContent('#l1-clue-word')).slice(0, 2), await a.evaluate('l1.base.slice(0,2)'));
  await a.clock.runFor(31000);
  await a.evaluate(() => history.back());
  await a.waitForSelector('#overlay-pause:visible');
  assert.equal(await a.evaluate('__w'), 0);
  await a.tap('#overlay-pause .btn-sound');
  assert.equal(await a.textContent('#overlay-pause .btn-sound'), 'So: desactivat');
  await a.tap('#btn-resume');
  await a.evaluate(() => history.back());
  await a.waitForSelector('#overlay-pause:visible');
  assert.equal(await a.evaluate("store.get('sound',true)"), false);
  await a.setViewportSize({ width: 320, height: 520 });
  await a.tap('#btn-resume');
  console.log(
    '320',
    JSON.stringify(
      await a.evaluate(() => [
        document.documentElement.scrollWidth,
        $('btn-submit').getBoundingClientRect().bottom,
        document.querySelector('.found').clientHeight,
      ]),
    ),
  );
  await a.evaluate(() => {
    for (const k in sound.notes) {
      sound.on = true;
      sound.play(k);
    }
  });
  assert.equal(await a.evaluate('sound.ctx!==null'), true);
  assert.deepEqual(errs, []);
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
