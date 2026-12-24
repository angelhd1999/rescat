// With the phone on its side every round must show both the state of play and the controls.
const { chromium } = require('playwright');
const assert = require('assert');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.env.GAME_URL);

  const rounds = [
    ["level1.start(); l1.base = 'PERSONATGE'; l1.order = [...Array(10).keys()]; renderTiles(); submitTest()", '.found', '#btn-submit'],
    ["level2.chooseTopic(); level2.start('Natura'); l2.words = ['arc de Sant Martí']; loadWord()", '.board', '#l2-solve'],
    ["level3.intro(); level3.start(RIVALS[0])", '.side:last-child', '#l3-submit'],
    ["level4.intro(); level4.start()", '.climb li:last-child', '#l4-rescue'],
  ];
  await page.evaluate(() => {
    window.submitTest = () => { setSelected([3, 4, 5]); l1.found.add('SON'); level1.redraw(); };
  });
  for (const [width, height] of [[640, 300], [780, 320], [915, 412]]) {
    await page.setViewportSize({ width, height });
    for (const [start, info, control] of rounds) {
      await page.evaluate(start);
      const problem = await page.evaluate(([info, control]) => {
        const level = document.querySelector('.level:not([hidden])');
        const box = el => el.getBoundingClientRect();
        const a = box(level.querySelector(info));
        const b = box(level.querySelector(control));
        const head = box(document.querySelector('.header'));
        const play = box(level.querySelector('.play'));
        if (a.height < 24) return `info is ${a.height}px high`;
        if (a.bottom > innerHeight || a.top < head.bottom - 1) return `info at ${a.top}-${a.bottom}`;
        if (b.bottom > innerHeight) return `controls end at ${b.bottom}`;
        if (play.top < head.bottom - 1) return `letters start at ${play.top}, header ends at ${head.bottom}`;
        if (a.right > play.left) return 'columns overlap';
        return null;
      }, [info, control]);
      assert.equal(problem, null, `${info} at ${width}x${height}: ${problem}`);
    }
  }

  // Results against each rival are remembered
  await page.evaluate(() => { level3.intro(); level3.start(RIVALS[0]); session.finish(); level3.intro(); });
  assert(/L'has guanyat 0 de 1 cop/.test(await page.textContent('#duel-rivals .btn')));

  assert.deepEqual(errors, []);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
