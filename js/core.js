'use strict';

/* Shared by every level: text, saved data, clock, overlays. */

const URGENT_MS = 30 * 1000;

const $ = id => document.getElementById(id);

/* ─── Text ───────────────────────────────────────────────────────────────── */
/* Tile form of a word: upper case, no accents, no middle dot. Same rule as tools/lexicon.mjs. */
function normalise(str) {
  return str.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f\u00b7]/g, '');
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ─── Saved data (private mode may block storage; the game still works) ──── */
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(`rescat.${key}`)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`rescat.${key}`, JSON.stringify(value)); } catch { /* ignore */ }
  },
};

/* ─── Helpers ────────────────────────────────────────────────────────────── */
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* Deals every item once before repeating any. The remainder is saved between games. */
function draw(key, items) {
  let bag = store.get(key, []);
  if (!Array.isArray(bag)) bag = [];
  bag = bag.filter(item => items.includes(item));
  if (bag.length === 0) bag = shuffle([...items]);
  const item = bag.pop();
  store.set(key, bag);
  return item;
}

function vibrate(pattern) {
  navigator.vibrate?.(pattern);
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/* Shows a short result line that clears itself. */
function showMessage(el, text, type) {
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
    $(id).scrollTop = 0;
    $(id).querySelector('.btn-primary, .btn')?.focus({ preventScroll: true });
  }
}

/* ─── Session: the running level, its clock and pausing ──────────────────── */
/* A level is { id, name, onKey(event), end() }. end() must be safe to call once per run. */
const session = {
  level: null,
  running: false,
  remaining: 0,
  lastTick: 0,
  ticker: 0,

  start(level, ms) {
    this.level = level;
    this.remaining = ms;
    $('level-name').textContent = level.name;
    for (const el of document.querySelectorAll('.level')) el.hidden = el.id !== level.id;
    this.renderTimer();
    this.resume();
    showOverlay(null);
  },

  resume() {
    this.running = true;
    this.lastTick = performance.now();
    clearInterval(this.ticker);
    this.ticker = setInterval(() => this.tick(), 200);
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
  },

  pause() {
    if (!this.running) return;
    this.tick();
    if (!this.running) return; // that tick ended the level
    this.stop();
    showOverlay('overlay-pause');
  },

  finish() {
    this.stop();
    this.level.end();
  },

  renderTimer() {
    const secs = Math.ceil(this.remaining / 1000);
    $('timer').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    $('btn-pause').classList.toggle('urgent', this.remaining <= URGENT_MS);
  },
};
