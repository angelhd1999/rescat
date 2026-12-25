/*
 * Online rooms, 2 to 4 players. The phone that creates the room runs the match (host, below) and
 * keeps sending everyone the same view of it; each player keeps sending their current answer.
 * Both are repeated every couple of seconds, so a lost message or a reconnection fixes itself.
 */

/* Longer wins; between equal lengths, the earlier one. */
function beats(a, b) {
  if (!a || !b) return Boolean(a);
  return a.word.length > b.word.length || (a.word.length === b.word.length && a.at < b.at);
}

const PROTOCOL = 1; // raise it when old and new versions could not play together
const MAX_PLAYERS = 4;
const MATCH_ROUNDS = 6;
const ON_MIN_WORD = 3;
const LONGEST_BONUS = 5;
const FOUND_REAL = 10; // for voting for the real word
const FOOLED = 5;      // for each vote your made-up word gets
const MIN_OPTIONS = 4;
const REPEAT_MS = 2000;
const GONE_MS = 10000;
const ROOM_KEPT_MS = 60 * 60 * 1000;
const PHASE_MS = { word: 45000, write: 75000, vote: 40000 };
const GRACE_MS = 1200; // for answers on their way when the clock runs out
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, easily mistaken for digits

const playerId = (() => {
  let id = store.get('playerId', '');
  if (!id) store.set('playerId', id = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(36)).join(''));
  return id;
})();

/* Made-up words are shown like the real one: lower case, letters only. */
const cleanFake = text => String(text ?? '').trim().toLowerCase().slice(0, 20);
const validFake = text => /^\p{L}[\p{L}·'-]{2,}$/u.test(text);

/* ─── Host: runs the match ───────────────────────────────────────────────── */
/*
 * view is what everybody receives, so it must never hold what players should not see yet;
 * that stays in secret. inputs has the last answer of each player for the current phase.
 */
const host = {
  view: null,
  secret: null,
  inputs: {},
  seen: {},
  until: 0,

  create(code) {
    this.view = {
      protocol: PROTOCOL, code, lang: LANG, host: playerId, mode: 'mix', phase: 'lobby', step: 0, round: 0, rounds: MATCH_ROUNDS, players: [],
    };
    this.secret = { kinds: [] };
    this.inputs = {};
    this.seen = {};
  },

  player(id) { return this.view.players.find(p => p.id === id); },
  present() { return this.view.players.filter(p => p.on); },

  /* message: { id, name, step, answer } from a player, the host included. */
  receive({ id, name, step, answer, bye }) {
    const { view } = this;
    this.seen[id] = Date.now();
    let player = this.player(id);
    if (bye) {
      if (view.phase === 'lobby') view.players = view.players.filter(p => p !== player);
      else if (player) player.on = false;
      this.changed();
      return;
    }
    if (!player) {
      if (view.phase !== 'lobby' || view.players.length >= MAX_PLAYERS) return;
      view.players.push(player = { id, name: '', score: 0, on: true, done: false });
      this.changed();
    }
    const clean = String(name ?? '').trim().slice(0, 12) || '?';
    // Two players with the same name would be impossible to tell apart.
    const taken = view.players.some(p => p !== player && p.name === clean);
    const shown = taken ? `${clean.slice(0, 10)} ${view.players.indexOf(player) + 1}` : clean;
    if (player.name !== shown || !player.on) {
      player.name = shown;
      player.on = true;
      this.changed();
    }
    if (step === view.step && answer) this.take(player, answer);
  },

  take(player, answer) {
    const { view, secret, inputs } = this;
    const before = inputs[player.id];
    if (view.phase === 'word') {
      const word = String(answer.word ?? '');
      if (word.length < ON_MIN_WORD || !canForm(word, view.base) || !DICTIONARY.has(word)) return;
      if (before && word.length <= before.word.length) return;
      inputs[player.id] = { word, at: Number(answer.at) || 0 };
      player.length = word.length;
      player.done = word.length === view.base.length;
    } else if (view.phase === 'write') {
      const fake = cleanFake(answer.fake);
      if (!validFake(fake) || before?.fake === fake) return;
      // Someone who knows the real word is told so, and keeps the advantage for the vote.
      player.again = normalise(fake) === normalise(secret.real) ? fake : null;
      if (!player.again) inputs[player.id] = { fake };
      player.done = !player.again;
    } else if (view.phase === 'vote') {
      const option = secret.options[answer.vote];
      if (!option || before || option.by.includes(player.id)) return;
      inputs[player.id] = { vote: answer.vote };
      player.done = true;
    } else return;
    this.changed();
  },

  /* Sends the new state, moving on first if everybody has answered. */
  changed() {
    const { view } = this;
    if (view.phase in PHASE_MS && this.present().length && this.present().every(p => p.done)) this.close();
    else this.publish();
  },

  publish() {
    this.view.left = Math.max(0, this.until - Date.now());
    online.saveRoom();
    online.show(structuredClone(this.view));
    online.channel?.send({ view: this.view });
  },

  /* Called every REPEAT_MS / 4. */
  tick() {
    let gone = false;
    for (const p of this.view.players) {
      if (p.on && p.id !== playerId && Date.now() - (this.seen[p.id] ?? 0) > GONE_MS) {
        p.on = false;
        gone = true;
      }
    }
    if (gone && this.view.phase === 'lobby') this.view.players = this.view.players.filter(p => p.on);
    if (gone) this.changed();
    if (this.view.phase in PHASE_MS && Date.now() > this.until + GRACE_MS) this.close();
  },

  enter(phase, extra = {}) {
    const { view } = this;
    Object.assign(view, { phase, step: view.step + 1 }, extra);
    for (const p of view.players) Object.assign(p, { done: false, length: 0, again: null });
    this.inputs = {};
    this.until = Date.now() + (PHASE_MS[phase] ?? 0);
    this.publish();
  },

  start() {
    const { view } = this;
    const kinds = { mix: ['word', 'fake'], word: ['word'], fake: ['fake'] }[view.mode];
    this.secret.kinds = Array.from({ length: MATCH_ROUNDS }, (_, i) => kinds[i % kinds.length]);
    view.round = 0;
    for (const p of view.players) p.score = 0;
    deal.reset();
    this.nextRound();
  },

  nextRound() {
    const { view, secret } = this;
    if (view.round === view.rounds) { this.enter('final', { outcome: null }); return; }
    const kind = secret.kinds[view.round];
    const shared = { round: view.round + 1, kind, outcome: null, options: null, definition: '', base: '' };
    if (kind === 'word') { this.enter('word', { ...shared, base: deal.draw('duel', BASE_WORDS) }); return; }
    const real = deal.draw('rare', RARE_WORDS.map(([word]) => word));
    secret.real = real;
    this.enter('write', { ...shared, definition: RARE_WORDS.find(([word]) => word === real)[1] });
  },

  /* The current phase is over: vote after writing, results after the rest. */
  close() {
    const { view, secret, inputs } = this;
    if (view.phase === 'write') {
      const options = [{ word: secret.real, by: [], real: true }];
      for (const [id, { fake }] of Object.entries(inputs)) {
        const same = options.find(o => normalise(o.word) === normalise(fake));
        if (same) same.by.push(id); // two players with the same idea share its votes
        else options.push({ word: fake, by: [id] });
      }
      // With few players the game adds decoys: real words that mean something else.
      for (const [word] of shuffle([...RARE_WORDS])) {
        if (options.length >= MIN_OPTIONS) break;
        if (!options.some(o => normalise(o.word) === normalise(word))) options.push({ word, by: [] });
      }
      secret.options = shuffle(options);
      this.enter('vote', { options: options.map(o => o.word) });
      return;
    }
    const outcome = view.phase === 'word' ? this.scoreWords() : this.scoreVotes();
    for (const p of view.players) p.score += outcome.gains[p.id] ?? 0;
    this.enter('result', { outcome });
  },

  scoreWords() {
    const entries = Object.entries(this.inputs);
    let best = null;
    for (const [id, input] of entries) if (!best || beats(input, this.inputs[best])) best = id;
    const gains = {}, words = {};
    for (const [id, { word }] of entries) {
      words[id] = word;
      gains[id] = SCORE_TABLE[word.length] + (id === best ? LONGEST_BONUS : 0);
    }
    return { gains, words, best };
  },

  scoreVotes() {
    const gains = {};
    const options = this.secret.options.map((option, i) => {
      const votes = Object.keys(this.inputs).filter(id => this.inputs[id].vote === i);
      if (option.real) for (const id of votes) gains[id] = (gains[id] ?? 0) + FOUND_REAL;
      for (const id of option.by) gains[id] = (gains[id] ?? 0) + FOOLED * votes.length;
      return { word: option.word, real: Boolean(option.real), by: option.by, votes };
    });
    return { gains, options };
  },
};

/* ─── Every player, host included ────────────────────────────────────────── */
const online = {
  room: null,       // { code, host: whether this phone runs it }
  channel: null,
  view: null,       // last state received
  answer: null,     // what this player keeps sending: { word, at } | { fake } | { vote }
  lastFake: '',     // to keep players from voting for their own word
  heard: 0,
  opened: 0,
  until: 0,
  order: [],
  selected: [],
  ticker: 0,
  repeater: 0,

  /* ── Entering and leaving ── */
  renderButton() {
    const saved = this.savedRoom();
    $('online-title').textContent = saved ? T.backToRoom(saved.code) : T.playOnline;
  },

  savedRoom() {
    const saved = store.get('room', null);
    return saved && saved.lang === LANG && Date.now() - saved.time < ROOM_KEPT_MS ? saved : null;
  },

  saveRoom() {
    const { view, secret, inputs, until } = host;
    store.set('room', {
      ...this.room, lang: LANG, time: Date.now(), lastFake: this.lastFake, state: this.room.host ? { view, secret, inputs, until } : null,
    });
  },

  menu(error = '') {
    $('nick').value ||= store.get('nick', '');
    $('online-error').textContent = error;
    showOverlay('overlay-online');
  },

  openInvite(code) {
    $('join-code').value = code;
    if (this.savedRoom()?.code === code) this.enter(this.savedRoom());
    else this.menu();
  },

  /* Reads the name; returns whether it is there. */
  takeName() {
    const nick = $('nick').value.trim();
    if (nick) store.set('nick', nick);
    else {
      $('online-error').textContent = T.needName;
      $('nick').focus();
    }
    return Boolean(nick);
  },

  /* room: { code, host, state?, lastFake? }; state brings back a match this phone was running. */
  async enter(room) {
    this.room = { code: room.code, host: room.host };
    this.view = null;
    this.answer = null;
    this.lastFake = room.lastFake ?? '';
    this.heard = 0;
    this.opened = Date.now();
    progress.where = null; // whatever was being played is already saved
    if (room.host) {
      host.create(room.code);
      if (room.state) Object.assign(host, room.state);
      for (const p of host.view.players) host.seen[p.id] = Date.now();
    }
    $('room-code').replaceChildren(...[...room.code].map(letter => element('i', '', letter)));
    this.saveRoom();
    this.renderLobby();
    showOverlay('overlay-room');
    if (history.state !== 'playing') history.pushState('playing', '');
    clearInterval(this.ticker);
    clearInterval(this.repeater);
    this.ticker = setInterval(() => this.tick(), 250);
    this.repeater = setInterval(() => this.repeat(), REPEAT_MS);
    if (room.host) this.send();

    const channel = await openChannel(room.code, playerId, message => this.receive(message), () => {
      this.renderStatus();
      if (this.channel?.up) this.repeat();
    });
    if (this.room?.code !== room.code) { channel.close(); return; } // left meanwhile
    this.channel = channel;
    this.repeat();
  },

  /* Leaves the room for good; error is shown on the way out. */
  leave(error = '') {
    const { channel } = this;
    if (this.room.host) host.view.phase = 'closed';
    // Closing at once would drop the goodbye.
    channel?.send(this.room.host ? { view: host.view } : { bye: true }).then(() => setTimeout(() => channel.close(), 500));
    this.room = null;
    this.channel = null;
    this.view = null;
    clearInterval(this.ticker);
    clearInterval(this.repeater);
    store.set('room', null);
    wakeLock.release();
    $('pause-label').textContent = T.pause;
    $('pause-icon').hidden = false;
    $('level5').hidden = true;
    if (location.hash) history.replaceState(null, '', location.pathname);
    if (error) this.menu(error);
    else showStart();
  },

  askLeave() {
    if (!$('overlay-leave').hidden) return;
    $('leave-text').textContent = this.room.host ? T.leaveHost : T.leaveGuest;
    showOverlay('overlay-leave');
    if (history.state !== 'playing') history.pushState('playing', ''); // the back gesture used it up
  },

  playing() { return Boolean(this.room && this.view && !['lobby', 'final'].includes(this.view.phase)); },
  wordInPlay() { return this.view?.phase === 'word' && !$('game').inert && this.left() > 0; },
  left() { return Math.max(0, this.until - Date.now()); },
  me() { return this.view?.players.find(p => p.id === playerId); },
  nameOf(id) { return id === playerId ? T.you : this.view.players.find(p => p.id === id)?.name ?? '?'; },
  hostName() { return this.view?.players.find(p => p.id === this.view.host)?.name ?? ''; },

  /* ── Messages ── */
  send() {
    const mine = { name: store.get('nick', ''), step: this.view?.step, answer: this.answer };
    if (this.room.host) host.receive({ ...mine, id: playerId });
    else this.channel?.send({ hello: mine });
  },

  repeat() {
    if (!this.room) return;
    if (this.room.host) host.publish();
    else this.send();
  },

  receive(message) {
    if (!this.room) return;
    if (this.room.host) {
      if (message.hello) host.receive({ ...message.hello, id: message.from });
      else if (message.bye) host.receive({ id: message.from, bye: true });
      return;
    }
    const { view } = message;
    if (!view || view.host !== message.from) return;
    if (view.protocol !== PROTOCOL) { this.leave(T.oldVersion); return; }
    if (view.lang !== LANG && view.lang in LANGUAGES) { // the room plays in another language
      store.set('room', null);
      location.hash = `sala=${view.code}.${view.lang}`;
      location.reload();
      return;
    }
    if (view.phase === 'closed') { this.leave(T.roomClosed); return; }
    this.heard = Date.now();
    this.show(view);
  },

  /* ── Drawing ── */
  show(view) {
    const isNew = view.step !== this.view?.step || view.phase !== this.view?.phase;
    this.view = view;
    const inside = this.me();
    if (!inside) {
      if (view.phase !== 'lobby') { this.leave(T.roomStarted); return; }
      if (view.players.length >= MAX_PLAYERS) { this.leave(T.roomFull); return; }
    }
    const until = Date.now() + view.left;
    if (isNew || Math.abs(until - this.until) > 700) this.until = until; // ignore small network delays
    if (isNew) {
      this.answer = null;
      this.enterPhase();
    }
    this.renderStatus();
    if (view.phase === 'lobby') this.renderLobby();
    else if (view.phase !== 'final') this.renderTable();
  },

  /* Runs once when a phase begins. */
  enterPhase() {
    const { phase, step } = this.view;
    if (phase === 'lobby') { showOverlay('overlay-room'); return; }
    if (phase === 'final') { this.renderPodium(); return; }
    for (const el of document.querySelectorAll('.level')) el.hidden = el.id !== 'level5';
    $('level-name').textContent = T.modes[this.view.kind];
    $('pause-label').textContent = T.exit;
    $('pause-icon').hidden = true;
    $('on-message').textContent = '';
    $('level5').dataset.phase = phase;
    $('on-stage').scrollTop = 0;
    if (phase === 'word') {
      this.order = [...this.view.base].map((_, i) => i);
      this.shuffle();
      this.select([]);
    }
    if (phase === 'write') {
      $('on-input').value = '';
      this.lastFake = '';
    }
    this.saveRoom();
    if ($('overlay-leave').hidden) showOverlay(null);
    wakeLock.hold();
    if (phase === 'result') {
      const gain = this.view.outcome.gains[playerId] ?? 0;
      if (gain) showMessage($('on-message'), `+${gain}`, 'ok', gain >= FOUND_REAL ? 'big' : 'ok');
      else sound.play('rival');
    } else if (step > 1) sound.play('ok');
  },

  renderLobby() {
    const players = this.view?.players ?? [];
    $('room-players').replaceChildren(...players.map((p, i) => {
      const li = element('li', `seat seat-${i + 1}`, p.name);
      if (p.id === this.view.host) li.append(element('small', '', T.host));
      return li;
    }));
    $('room-host').hidden = !this.room.host;
    $('btn-match').disabled = players.length < 2;
    for (const btn of $('room-modes').children) btn.setAttribute('aria-pressed', btn.dataset.mode === host.view?.mode);
    this.renderStatus();
  },

  statusText() {
    const lost = !this.channel?.up;
    if (lost) return Date.now() - this.opened > 8000 ? T.noConnection : T.connecting;
    if (!this.room.host && Date.now() - this.heard > GONE_MS * .8) {
      return !this.heard && Date.now() - this.opened > GONE_MS ? T.checkCode : T.waitingHost;
    }
    return '';
  },

  renderStatus() {
    if (!this.room) return;
    const trouble = this.statusText();
    const alone = (this.view?.players.length ?? 0) < 2;
    $('room-status').textContent = trouble || (this.room.host ? (alone ? T.needTwo : '') : T.hostStarts(this.hostName()));
    if (!this.playing()) return;
    $('on-round').textContent = trouble || T.onRound(this.view.round, this.view.rounds);
    $('on-round').classList.toggle('trouble', Boolean(trouble));
  },

  /* Players, clock and whatever the current phase shows. */
  renderTable() {
    const { view } = this;
    const { phase, players, outcome } = view;
    $('on-players').replaceChildren(...players.map((p, i) => {
      const li = element('li', `seat seat-${i + 1}${p.on ? '' : ' away'}`);
      let state = '';
      if (!p.on) state = T.gone;
      else if (phase === 'result') state = `+${outcome.gains[p.id] ?? 0}`;
      else if (p.length) state = T.nLetters(p.length);
      else state = p.done ? T.ready : T.thinking;
      li.append(element('span', 'seat-name', p.id === playerId ? T.you : p.name), element('strong', '', p.score), element('small', '', state));
      li.classList.toggle('done', p.done && p.on);
      return li;
    }));
    $('score').textContent = this.me().score;

    const mine = this.answer;
    const again = this.me().again;
    if (phase === 'write' && again && mine?.fake === again) {
      this.answer = null;
      $('on-input').value = '';
      wrong($('on-message'), $('on-write'), T.isReal);
    }
    const sent = phase === 'write' && this.answer;
    $('on-entry').hidden = !view.definition;
    $('on-definition').textContent = view.definition;
    $('on-help').textContent = {
      word: T.wordHelp(LONGEST_BONUS), write: T.writeHelp, vote: T.voteHelp, result: '',
    }[phase];
    $('level5').classList.toggle('sent', Boolean(sent));
    this.renderHeadword();
    $('on-write').hidden = phase !== 'write' || Boolean(sent);
    $('on-letters').hidden = phase !== 'word';
    $('on-options').hidden = phase !== 'vote';
    $('on-results').hidden = phase !== 'result';
    $('on-next').hidden = phase !== 'result' || !this.room.host;
    $('on-next').textContent = view.round === view.rounds ? T.seeResult : T.nextRound;

    if (phase === 'vote') this.renderOptions();
    if (phase === 'result') {
      this.renderOutcome();
      if (view.kind === 'fake') $('on-help').textContent = this.gainText();
    }
    $('on-wait').textContent = phase === 'result' && !this.room.host ? T.hostNext(this.hostName()) : '';
    if (phase === 'write' && sent) $('on-help').textContent = `${T.sent(sent.fake)}. ${T.waitOthers}`;
    if (phase === 'vote' && (mine || this.me().done)) $('on-help').textContent = `${T.voted}. ${T.waitOthers}`;
    this.renderClock();
  },

  /* The dictionary entry gets its word: the one being typed, the one voted for or, at last, the real one. */
  renderHeadword() {
    const { phase, options, outcome } = this.view;
    let word = '';
    if (phase === 'write') word = this.answer?.fake ?? cleanFake($('on-input').value);
    else if (phase === 'vote') word = options[this.answer?.vote] ?? '';
    else if (phase === 'result') word = outcome.options?.find(o => o.real).word ?? '';
    const el = $('on-headword');
    if (el.textContent !== (word || '?')) el.textContent = word || '?';
    el.classList.toggle('unknown', !word);
    el.classList.toggle('long', word.length > 13);
  },

  /* Where this player's points of a made-up word round come from. */
  gainText() {
    const { options } = this.view.outcome;
    const lines = [];
    if (options.some(o => o.real && o.votes.includes(playerId))) lines.push(T.foundReal(FOUND_REAL));
    const fooled = options.filter(o => o.by.includes(playerId)).flatMap(o => o.votes);
    if (fooled.length) lines.push(T.fooled(fooled.map(id => this.nameOf(id)).join(', '), FOOLED * fooled.length));
    return lines.join('. ') || T.noGain;
  },

  seatOf(id) { return `seat-${this.view.players.findIndex(p => p.id === id) + 1}`; },

  renderOptions() {
    const box = $('on-options');
    const { options, step } = this.view;
    if (box.dataset.step !== String(step)) { // built once, so a tap never lands on a replaced button
      box.dataset.step = step;
      box.replaceChildren(...options.map((word, i) => {
        const btn = element('button', 'btn option', word);
        btn.dataset.vote = i;
        return btn;
      }));
    }
    for (const btn of box.children) {
      const mine = this.lastFake && normalise(btn.firstChild.textContent) === normalise(this.lastFake);
      if (mine && !btn.querySelector('small')) btn.append(element('small', '', T.yours));
      const chosen = this.answer?.vote === Number(btn.dataset.vote);
      btn.setAttribute('aria-pressed', chosen);
      btn.disabled = Boolean(mine) || ((Boolean(this.answer) || this.me().done) && !chosen);
    }
  },

  renderOutcome() {
    const { outcome, players, base, kind, step } = this.view;
    if ($('on-results').dataset.step === String(step)) return; // drawing it again would restart its animation
    $('on-results').dataset.step = step;
    const names = (ids, you) => ids.map(id => (id === playerId ? you : this.nameOf(id))).join(', ');
    if (kind === 'word') {
      const rows = [...players].sort((a, b) => (outcome.gains[b.id] ?? 0) - (outcome.gains[a.id] ?? 0)).map(p => {
        const li = element('li', outcome.words[p.id] ? '' : 'lost');
        const what = element('span', '');
        what.append(outcome.words[p.id] ? wordLink(spelling(outcome.words[p.id])) : T.noWord,
          element('small', '', `${this.nameOf(p.id)}${p.id === outcome.best ? ` · ${T.longest}` : ''}`));
        li.append(what, element('strong', '', `+${outcome.gains[p.id] ?? 0}`));
        return li;
      });
      const all = element('li', 'all-letters', T.withAll);
      all.append(wordLink(spelling(base)));
      $('on-results').replaceChildren(...rows, all);
      return;
    }
    $('on-results').replaceChildren(...[...outcome.options].sort((a, b) => b.real - a.real || b.votes.length - a.votes.length).map(o => {
      const li = element('li', `answer ${o.real ? 'real' : o.by.length ? this.seatOf(o.by[0]) : ''}`);
      const what = element('span', '');
      what.append(o.real ? wordLink(o.word) : o.word,
        element('small', '', o.real ? T.realWord : o.by.length ? T.madeUpBy(names(o.by, T.byYou)) : T.fromGame));
      const votes = element('span', 'votes', o.votes.length ? undefined : T.nobody);
      for (const id of o.votes) votes.append(element('b', this.seatOf(id), this.nameOf(id)));
      if (o.votes.length) {
        votes.setAttribute('role', 'img');
        votes.setAttribute('aria-label', T.votesOf(names(o.votes, T.you.toLowerCase())));
      }
      li.append(what, votes);
      return li;
    }));
  },

  renderPodium() {
    const ranking = [...this.view.players].sort((a, b) => b.score - a.score);
    const top = ranking.filter(p => p.score === ranking[0].score);
    const won = top.some(p => p.id === playerId);
    $('podium-title').textContent = top.length > 1 ? T.tie : won ? T.youWin : T.winner(top[0].name);
    $('podium-list').replaceChildren(...ranking.map(p => {
      const place = ranking.findIndex(q => q.score === p.score) + 1;
      const li = element('li', `seat ${this.seatOf(p.id)} place-${place}`);
      const step = element('span', 'podium-step');
      step.append(element('b', '', String(place)));
      li.append(element('span', 'seat-name', this.nameOf(p.id)), element('strong', '', T.nPoints(p.score)), step);
      return li;
    }));
    $('btn-same-room').hidden = !this.room.host;
    $('podium-wait').textContent = this.room.host ? '' : T.hostNext(this.hostName());
    showOverlay('overlay-podium');
    sound.play(won ? 'win' : 'big');
    // Everybody gets confetti; for the others it is in the winner's colour.
    const colour = getComputedStyle($('podium-list').firstChild).getPropertyValue('--seat').trim();
    celebrate(won ? undefined : [colour, '#f4f1ea']);
  },

  renderClock() {
    const timed = this.view.phase in PHASE_MS;
    const secs = Math.ceil(this.left() / 1000);
    if (timed && secs !== this.secs && secs > 0 && secs <= 5) sound.play('tick');
    this.secs = secs;
    $('timer').textContent = timed ? `0:${String(secs % 60).padStart(2, '0')}`.replace(/^0/, String(Math.floor(secs / 60))) : '';
    $('btn-pause').classList.toggle('urgent', timed && secs <= 10);
  },

  tick() {
    if (!this.room) return;
    if (this.room.host) host.tick();
    if (this.room) this.renderStatus();
    if (this.playing()) this.renderClock();
  },

  /* ── Building a word ── */
  select(selected) {
    this.selected = selected;
    syncTiles($('on-tiles'), $('on-current'), this.view.base, selected);
    $('on-clear').disabled = selected.length === 0;
    $('on-submit').disabled = selected.length < ON_MIN_WORD;
  },

  tap(idx) { if (this.wordInPlay()) this.select(toggled(this.selected, idx)); },

  shuffle() {
    shuffle(this.order);
    buildTiles($('on-tiles'), this.view.base, this.order);
    this.select(this.selected.filter(i => i < this.view.base.length));
  },

  submitWord() {
    if (!this.wordInPlay() || !this.selected.length) return;
    const word = this.selected.map(i => this.view.base[i]).join('');
    let error = null;
    if (word.length < ON_MIN_WORD) error = T.minLetters(ON_MIN_WORD);
    else if (!DICTIONARY.has(word)) error = T.notInDictionary;
    else if (this.answer && word.length <= this.answer.word.length) error = T.mustBeLonger;
    if (error) { wrong($('on-message'), $('on-current'), error); return; }
    this.answer = { word, at: PHASE_MS.word - this.left() };
    this.select([]);
    vibrate(20);
    showMessage($('on-message'), `${spelling(word)} · ${T.nLetters(word.length)}`, 'ok');
    this.send();
  },

  onKey(e) {
    if (e.key === 'Enter') this.submitWord();
    else if (e.key === 'Backspace') this.select(this.selected.slice(0, -1));
    else if (e.key === 'Escape') this.select([]);
    else {
      const key = normalise(e.key);
      const idx = this.order.find(i => this.view.base[i] === key && !this.selected.includes(i));
      if (idx !== undefined) this.tap(idx);
    }
  },

  submitFake() {
    if (this.view?.phase !== 'write') return;
    const fake = cleanFake($('on-input').value);
    if (!validFake(fake)) { wrong($('on-message'), $('on-write'), T.lettersOnly); return; }
    this.answer = { fake };
    this.lastFake = fake;
    this.saveRoom();
    $('on-input').blur(); // puts the phone's keyboard away
    this.send();
    if (this.playing()) this.renderTable();
  },

  vote(i) {
    if (this.view?.phase !== 'vote' || this.answer) return;
    this.answer = { vote: i };
    vibrate(20);
    this.send();
    if (this.playing()) this.renderTable();
  },
};

/* ─── Input ──────────────────────────────────────────────────────────────── */
$('btn-online').addEventListener('click', () => {
  const saved = online.savedRoom();
  if (saved) online.enter(saved);
  else online.menu();
});
$('btn-create').addEventListener('click', () => {
  if (!online.takeName()) return;
  const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), b => CODE_LETTERS[b % CODE_LETTERS.length]).join('');
  online.enter({ code, host: true });
});
$('join-form').addEventListener('submit', e => {
  e.preventDefault();
  if (!online.takeName()) return;
  const code = $('join-code').value.trim().toUpperCase();
  if (!/^[A-Z]{5}$/.test(code)) { $('online-error').textContent = T.badCode; return; }
  online.enter({ code, host: false });
});
$('btn-invite').addEventListener('click', e => {
  const { code } = online.room;
  share(T.inviteText(code), e.currentTarget, `${location.origin}${location.pathname}#sala=${code}.${LANG}`);
});
$('room-modes').append(...Object.entries(T.modes).map(([mode, name]) => {
  const btn = element('button', 'btn', name);
  btn.dataset.mode = mode;
  btn.addEventListener('click', () => {
    host.view.mode = mode;
    host.changed();
  });
  return btn;
}));
$('btn-match').addEventListener('click', () => { if (host.present().length >= 2) host.start(); });
$('on-next').addEventListener('click', () => { if (host.view.phase === 'result') host.nextRound(); });
$('btn-same-room').addEventListener('click', () => {
  for (const p of host.view.players) p.score = 0;
  host.view.players = host.present();
  host.enter('lobby', { round: 0 });
});
for (const el of document.querySelectorAll('.btn-leave')) el.addEventListener('click', () => online.askLeave());
$('btn-leave-now').addEventListener('click', () => online.leave());
$('btn-stay').addEventListener('click', () => {
  if (!online.view || online.view.phase === 'lobby') showOverlay('overlay-room');
  else if (online.view.phase === 'final') showOverlay('overlay-podium');
  else {
    showOverlay(null);
    wakeLock.hold();
  }
});
$('on-tiles').addEventListener('click', e => {
  const tile = e.target.closest('.tile');
  if (tile) online.tap(Number(tile.dataset.idx));
});
$('on-current').addEventListener('click', e => {
  const letter = e.target.closest('.letter');
  if (letter) online.select(online.selected.filter((_, pos) => pos !== Number(letter.dataset.pos)));
});
$('on-clear').addEventListener('click', () => online.select([]));
$('on-shuffle').addEventListener('click', () => online.shuffle());
$('on-submit').addEventListener('click', () => online.submitWord());
$('on-write').addEventListener('submit', e => {
  e.preventDefault();
  online.submitFake();
});
$('on-input').addEventListener('input', () => online.renderHeadword());
$('on-options').addEventListener('click', e => {
  const option = e.target.closest('.option');
  if (option && !option.disabled) online.vote(Number(option.dataset.vote));
});
