// Four phones in a room, talking through a simulated relay (only one of the three relays works).
const { chromium } = require('playwright');
const assert = require('assert');

/* Just enough of an MQTT server, written apart from js/net.js so that each checks the other. */
const clients = new Set();
let dropped = 0;
const open = [];
function relay(ws) {
  const client = { ws, topic: null };
  ws.onMessage(data => {
    const type = data[0];
    let at = 1, length = 0, shift = 0;
    do { length |= (data[at] & 127) << shift; shift += 7; } while (data[at++] & 128);
    assert.equal(data.length, at + length, 'packet length');
    const text = i => data.subarray(i + 2, i + 2 + data.readUInt16BE(i)).toString();
    if (type === 0x10) {
      assert.equal(text(at), 'MQTT');
      ws.send(Buffer.from([0x20, 2, 0, 0]));
    } else if (type === 0x82) {
      client.topic = text(at + 2);
      clients.add(client);
      ws.send(Buffer.from([0x90, 3, data[at], data[at + 1], 0]));
    } else if (type === 0x30) {
      const topic = text(at);
      assert(!data.toString('latin1').includes('Anna'), 'names must travel encrypted');
      if (Math.random() < .15) { dropped++; return; } // messages can get lost
      for (const c of clients) if (c.topic === topic) c.ws.send(data);
    }
  });
  ws.onClose(() => clients.delete(client));
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const phone = async name => {
    const context = await browser.newContext({ viewport: { width: 412, height: 760 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    open.push(page);
    page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
    await page.routeWebSocket(/hivemq/, relay);
    await page.routeWebSocket(/emqx|mosquitto/, ws => ws.close());
    return page;
  };
  const [anna, biel, carla, dani, eva] = await Promise.all(['Anna', 'Biel', 'Carla', 'Dani', 'Eva'].map(phone));
  const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 15000, polling: 100 });
  const phase = (page, name) => until(page, name => online.view?.phase === name && !$('level5').hidden, name);

  // Create the room
  await anna.goto(process.env.GAME_URL);
  await anna.tap('#btn-online');
  await anna.tap('#btn-create');
  assert.equal(await anna.textContent('#online-error'), 'Escriu el teu nom');
  await anna.fill('#nick', 'Anna');
  await anna.tap('#btn-create');
  const code = await anna.textContent('#room-code');
  assert(/^[A-Z]{5}$/.test(code));
  assert(await anna.isDisabled('#btn-match'));

  // Join: by link, by code, and by code from a phone set to another language
  await biel.goto(`${process.env.GAME_URL}#sala=${code}.ca`);
  await biel.fill('#nick', 'Biel');
  await biel.tap('#btn-join');
  await until(anna, () => host.view.players.length === 2); // so that the order is known
  const byCode = async (page, name) => {
    await page.fill('#nick', name);
    await page.fill('#join-code', code.toLowerCase());
    await page.tap('#btn-join');
  };
  await carla.goto(process.env.GAME_URL);
  await carla.tap('#btn-online');
  await byCode(carla, 'Biel'); // same name as another player
  await dani.goto(process.env.GAME_URL);
  await dani.evaluate(() => store.set('lang', 'en'));
  await dani.reload();
  await dani.tap('#btn-online');
  await byCode(dani, 'Dani');
  await until(dani, () => LANG === 'ca' && !$('overlay-online').hidden);
  await dani.tap('#btn-join');
  const all = [anna, biel, carla, dani];
  await Promise.all(all.map(p => until(p, () => document.querySelectorAll('#room-players li').length === 4)));
  const names = await anna.evaluate(() => host.view.players.map(p => p.name));
  assert.equal(new Set(names).size, 4, names.join());

  // A fifth player does not fit
  await eva.goto(`${process.env.GAME_URL}#sala=${code}.ca`);
  await eva.fill('#nick', 'Eva');
  await eva.tap('#btn-join');
  await until(eva, () => $('online-error').textContent.includes('plena'));

  // Round 1: longest word
  await anna.tap('#btn-match');
  await Promise.all(all.map(p => phase(p, 'word')));
  const bases = await Promise.all(all.map(p => p.evaluate(() => online.view.base)));
  assert.equal(new Set(bases).size, 1);
  const play = async (page, length) => {
    const word = await page.evaluate(n => [...DICTIONARY.keys()].find(k => k.length === n && canForm(k, online.view.base)), length);
    for (const ch of word) await page.locator('#on-tiles .tile:not(.used)', { hasText: ch }).first().tap();
    await page.tap('#on-submit');
  };
  await play(anna, 4);
  await play(biel, 6);
  await play(carla, 5);
  await until(anna, () => host.view.players.filter(p => p.length).length === 3);
  await until(dani, () => /6 lletres/.test($('on-players').textContent)); // others see the length only
  assert(!JSON.stringify(await dani.evaluate(() => online.view.players)).includes('word'));
  await anna.evaluate(() => { host.until = Date.now() - 2000; });
  await Promise.all(all.map(p => phase(p, 'result')));
  assert.deepEqual(await anna.evaluate(() => host.view.players.map(p => p.score).sort((a, b) => a - b)), [0, 2, 5, 11]);
  assert(!await biel.isVisible('#on-next'));

  // Round 2: made-up word. Carla knows the real one, Dani copies Biel's idea.
  await anna.tap('#on-next');
  await Promise.all(all.map(p => phase(p, 'write')));
  const real = await anna.evaluate(() => host.secret.real);
  assert(!JSON.stringify(await biel.evaluate(() => online.view)).includes(`"${real}"`), 'the answer must not be sent');
  const write = async (page, word) => {
    await page.fill('#on-input', word);
    await page.tap('#on-write button');
  };
  await write(biel, 'x1');
  assert(/Només lletres/.test(await biel.textContent('#on-message')));
  await write(biel, 'Xiribeca');
  await write(carla, real);
  await until(carla, () => /de veritat/.test($('on-message').textContent) && !$('on-write').hidden);
  await write(carla, 'tramuixa');
  await write(dani, 'xiribeca');
  await anna.fill('#on-input', 'Gorf');
  assert.equal(await anna.textContent('#on-headword'), 'gorf'); // the entry follows what is typed
  await write(anna, 'gorfalina');
  await Promise.all(all.map(p => phase(p, 'vote')));
  const options = await biel.locator('.option').evaluateAll(els => els.map(el => el.firstChild.textContent));
  assert.deepEqual([...options].sort(), [real, 'xiribeca', 'tramuixa', 'gorfalina'].sort());
  assert(await biel.locator('.option', { hasText: 'xiribeca' }).isDisabled());
  const vote = (page, word) => page.locator('.option', { hasText: word }).tap();
  const before = await anna.evaluate(() => host.view.players.map(p => p.score));
  await vote(anna, 'xiribeca');
  await vote(biel, real);
  // Biel's phone is closed and comes back to the same match
  await until(anna, () => host.view.players[1].done);
  await biel.goto(process.env.GAME_URL);
  assert((await biel.textContent('#online-title')).includes(code));
  await biel.tap('#btn-online');
  await phase(biel, 'vote');
  await vote(carla, real);
  await vote(dani, 'gorfalina');
  await Promise.all(all.map(p => phase(p, 'result')));
  const after = await anna.evaluate(() => host.view.players.map(p => p.score));
  const byName = Object.fromEntries((await anna.evaluate(() => host.view.players.map(p => p.name))).map((n, i) => [n, after[i] - before[i]]));
  assert.equal(await dani.textContent('#on-headword'), real);
  assert(/Has trobat la de veritat: \+10\. Has enganyat Anna: \+5/.test(await biel.textContent('#on-help')));
  assert.deepEqual(byName, { Anna: 5, Biel: 15, [names.find(n => /^Biel /.test(n))]: 10, Dani: 5 });

  // The host's phone reloads and the match goes on
  await anna.reload();
  await anna.tap('#btn-online');
  await phase(anna, 'result');
  assert.deepEqual(await anna.evaluate(() => host.view.players.map(p => p.score)), after);

  // One player leaves; the others do not wait for them
  await dani.tap('#btn-pause');
  await dani.tap('#btn-leave-now');
  assert(await dani.isVisible('#overlay-start'));
  await until(anna, () => host.present().length === 3 || host.view.players.some(p => !p.on));

  // To the end, then another match in the same room
  for (let i = 0; i < 40 && await anna.evaluate(() => host.view.phase) !== 'final'; i++) {
    await anna.evaluate(() => {
      if (host.view.phase === 'result') $('on-next').click();
      else host.close();
    });
  }
  await Promise.all([anna, biel, carla].map(p => until(p, () => !$('overlay-podium').hidden)));
  assert.equal(await anna.locator('#podium-list .place-1').count() > 0, true);
  await until(biel, () => document.querySelector('.confetti'));
  await until(biel, () => !document.querySelector('.confetti')); // it cleans up after itself
  await anna.tap('#btn-same-room');
  await Promise.all([anna, biel, carla].map(p => until(p, () => !$('overlay-room').hidden)));

  // The host leaves: the room closes for everyone (repeat the goodbye if the relay lost it)
  await anna.evaluate(() => { const { send } = online.channel; online.channel.send = m => { send(m); send(m); return send(m); }; });
  await anna.tap('#overlay-room .btn-leave');
  await anna.tap('#btn-leave-now');
  await until(biel, () => $('online-error').textContent.includes('tancat'));

  // Single games still work afterwards
  await anna.tap('#btn-start1');
  assert(await anna.evaluate(() => session.running && $('level5').hidden));
  assert.equal(await anna.textContent('#pause-label'), 'Pausa');
  assert.deepEqual(errors, []);
  console.log('messages lost on purpose:', dropped);
  await browser.close();
})().catch(async e => {
  for (const p of open) console.error(await p.evaluate(() => JSON.stringify([$('on-message').textContent, online.answer, online.view, online.room, history.state])).catch(String));
  console.error(e);
  process.exit(1);
});
