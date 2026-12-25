'use strict';

/* Shared by every level: text, saved data, clock, overlays. T holds the texts of the current language. */

const URGENT_MS = 30 * 1000;

const $ = id => document.getElementById(id);

/* ─── Text ───────────────────────────────────────────────────────────────── */
/* Tile form of a word: upper case, no accents, no middle dot; Ñ stays. Same rule as tools/lexicon.mjs. */
function normalise(str) {
  return str.toUpperCase().normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f\u00b7]/g, '').normalize('NFC');
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/*
 * Fills the page: data-t puts the text before what the element holds, data-t-end after it,
 * and the others set an attribute. Keys may point inside a list, as in "names.0".
 */
function translatePage() {
  const text = key => key.split('.').reduce((value, part) => value[part], T);
  for (const el of document.querySelectorAll('[data-t]')) el.prepend(text(el.dataset.t));
  for (const el of document.querySelectorAll('[data-t-end]')) el.append(text(el.dataset.tEnd));
  for (const el of document.querySelectorAll('[data-t-label]')) el.setAttribute('aria-label', text(el.dataset.tLabel));
  for (const el of document.querySelectorAll('[data-t-hint]')) el.placeholder = text(el.dataset.tHint);
  document.title = T.pageTitle;
}
translatePage();

/* ─── Saved data (private mode may block storage; the game still works) ──── */
/* Records and games belong to a language; Catalan came first, so its keys have no prefix. */
const SHARED_KEYS = ['lang', 'sound', 'nick', 'playerId', 'room'];
const storageKey = key => `rescat.${LANG === 'ca' || SHARED_KEYS.includes(key) ? '' : `${LANG}.`}${key}`;
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(storageKey(key))) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(storageKey(key), JSON.stringify(value)); } catch { /* ignore */ }
  },
};

/* Best total, in euros, of a full game (one that began at level 1). Returns whether this beats it. */
function recordTotal(points) {
  const record = points > store.get('bestPot', 0);
  if (record) store.set('bestPot', points);
  return record;
}

/* Best score of a round played on its own. Returns the text for its result screen. */
function recordSolo(id, points) {
  const best = store.get(`solo.${id}`, 0);
  if (points <= best) return T.record(best);
  store.set(`solo.${id}`, points);
  return T.newRecord;
}

/* Wins out of games played, kept per key. */
const tally = {
  add(key, won) {
    const { wins, played } = this.get(key);
    store.set(`tally.${key}`, { wins: wins + (won ? 1 : 0), played: played + 1 });
  },
  get: key => store.get(`tally.${key}`, { wins: 0, played: 0 }),
};

/* ─── Helpers ────────────────────────────────────────────────────────────── */
function shuffle(arr, random = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* Small seeded generator (FNV-1a hash into mulberry32): the same label always gives the same sequence. */
function seeded(label) {
  let h = 2166136261;
  for (const ch of label) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => {
    h = (h + 0x6D2B79F5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Chooses the puzzles. In the daily challenge (day set) everyone must get the same ones. */
const deal = {
  day: null,
  counts: {},

  reset(day = null) {
    this.day = day;
    this.counts = {};
  },

  random(label) {
    return this.day === null ? Math.random : seeded(`${this.day}.${label}`);
  },

  /*
   * Deals every item once before repeating any. In normal games the remainder is saved.
   * perDay: how many a daily challenge can take from this list, so that days do not overlap.
   */
  draw(key, items, perDay = 1) {
    if (this.day !== null) {
      const n = this.counts[key] = (this.counts[key] ?? -1) + 1;
      return shuffle([...items], seeded(key))[(this.day * perDay + n) % items.length];
    }
    let bag = store.get(key, []);
    if (!Array.isArray(bag)) bag = [];
    bag = bag.filter(item => items.includes(item));
    if (bag.length === 0) bag = shuffle([...items]);
    const item = bag.pop();
    store.set(key, bag);
    return item;
  },
};

function vibrate(pattern) {
  navigator.vibrate?.(pattern);
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/* ─── Letter tiles ───────────────────────────────────────────────────────── */
/* order: indices into letters, in display order. */
function buildTiles(tilesEl, letters, order) {
  tilesEl.replaceChildren(...order.map(idx => {
    const el = element('button', 'tile', letters[idx]);
    el.dataset.idx = idx;
    return el;
  }));
}

/* Updates tiles in place so a fast second tap never lands on a replaced element. */
function syncTiles(tilesEl, currentEl, letters, selected) {
  for (const el of tilesEl.children) {
    const used = selected.includes(Number(el.dataset.idx));
    el.classList.toggle('used', used);
    el.setAttribute('aria-pressed', used);
  }
  const chosen = selected.map((idx, pos) => {
    const el = element('button', 'letter', letters[idx]);
    el.dataset.pos = pos;
    el.setAttribute('aria-label', T.removeLetter(letters[idx]));
    return el;
  });
  currentEl.replaceChildren(...(chosen.length ? chosen : [element('span', 'hint', T.tapLetters)]));
}

/* Adds the tile, or takes it back if it was already used. */
const toggled = (selected, idx) =>
  (selected.includes(idx) ? selected.filter(i => i !== idx) : [...selected, idx]);

/* A word on a result screen, linked to its definition. */
function wordLink(text) {
  const a = element('a', 'word-link', text);
  a.href = `https://${LANG}.wiktionary.org/wiki/${encodeURIComponent(text)}`;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

/* The big number of a result screen, with its unit. */
function showPoints(screen, points, euros = false) {
  $(`${screen}-score`).textContent = points;
  $(`${screen}-points`).textContent = euros ? ' €' : T.pointsAfter(points);
}

/* Shows a short result line that clears itself. */
function showMessage(el, text, type, tone = type) {
  sound.play(tone);
  el.textContent = text;
  el.className = `message ${type}`;
  clearTimeout(showMessage.timeout);
  showMessage.timeout = setTimeout(() => { el.textContent = ''; }, 2500);
}

function shake(el) {
  el.classList.remove('shake');
  void el.offsetWidth; // restart the animation on consecutive errors
  el.classList.add('shake');
}

function wrong(messageEl, shakeEl, text) {
  showMessage(messageEl, text, 'err');
  shake(shakeEl);
  vibrate([40, 40, 40]);
}

/* Shows one overlay (or none) and blocks the game behind it. */
function showOverlay(id) {
  for (const el of document.querySelectorAll('.overlay')) el.hidden = el.id !== id;
  $('game').inert = Boolean(id);
  if (id) {
    wakeLock.release();
    $(id).scrollTop = 0;
    $(id).querySelector('.btn-primary:not([hidden]), .btn:not([hidden])')?.focus({ preventScroll: true });
  }
}

/* ─── Session: the running level, its clock and pausing ──────────────────── */
/*
 * A level is { id, name, onKey(event), redraw(), end() }, optionally with onTick(), urgentMs and
 * waiting(), true while an answer is showing and the clock must stay stopped.
 * end() runs when the clock reaches zero or the player quits; session.remaining tells which.
 */
const session = {
  level: null,
  running: false,
  remaining: 0,
  lastTick: 0,
  ticker: 0,
  shownSecs: 0,

  start(level, ms) {
    this.level = level;
    this.remaining = ms;
    this.showLevel();
    this.resume();
    showOverlay(null);
    progress.mark({ play: level.id });
  },

  /* Brings back a saved level, paused. */
  reopen(level, ms) {
    this.stop();
    this.level = level;
    this.remaining = ms;
    this.showLevel();
    level.redraw();
    showOverlay('overlay-pause');
  },

  showLevel() {
    $('level-name').textContent = this.level.name;
    for (const el of document.querySelectorAll('.level')) el.hidden = el.id !== this.level.id;
    this.renderTimer();
  },

  resume() {
    this.running = true;
    this.lastTick = performance.now();
    clearInterval(this.ticker);
    this.ticker = setInterval(() => this.tick(), 200);
    wakeLock.hold();
    // Gives the phone's back gesture something to undo, so it pauses instead of leaving.
    if (history.state !== 'playing') history.pushState('playing', '');
  },

  stop() {
    this.running = false;
    clearInterval(this.ticker);
  },

  tick() {
    const now = performance.now();
    this.remaining = Math.max(0, this.remaining - (now - this.lastTick));
    this.lastTick = now;
    this.renderTimer();
    if (this.remaining === 0) this.finish();
    else this.level.onTick?.();
  },

  pause() {
    if ($('game').inert || online.room) return; // some screen is already on top, or others are playing
    if (this.running) this.tick();
    if (!this.running && !this.level.waiting?.()) return; // that tick ended the level
    this.stop();
    showOverlay('overlay-pause');
  },

  finish() {
    this.stop();
    this.level.end();
  },

  renderTimer() {
    const secs = Math.ceil(this.remaining / 1000);
    if (secs !== this.shownSecs && secs > 0 && secs <= 5) sound.play('tick');
    this.shownSecs = secs;
    $('timer').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    $('btn-pause').classList.toggle('urgent', this.remaining <= (this.level.urgentMs ?? URGENT_MS));
  },
};
