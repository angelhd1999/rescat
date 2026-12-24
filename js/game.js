'use strict';

const GAME_MS = 3 * 60 * 1000;
const URGENT_MS = 30 * 1000;
const RUNGS = [3, 4, 5, 6, 7, 8]; // the last rung means "8 or more"
const MISSED_SHOWN = 14;

const $ = id => document.getElementById(id);

/* ─── Text ───────────────────────────────────────────────────────────────── */
/* Tile form of a word: upper case, no accents, no middle dot. Same rule as tools/lexicon.mjs. */
function normalise(str) {
  return str.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f\u00b7]/g, '');
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const rungOf = length => Math.min(length, RUNGS.at(-1));
const rungLabel = rung => (rung === RUNGS.at(-1) ? `${rung}+` : String(rung));

/* ─── Dictionary ─────────────────────────────────────────────────────────── */
/* key (tile form) -> { text: correct spelling, common: may be shown as missed } */
const DICTIONARY = new Map();
for (const [words, common] of [[DICTIONARY_COMMON, true], [DICTIONARY_RARE, false]]) {
  for (const text of words.split(' ')) DICTIONARY.set(normalise(text), { text, common });
}

function canForm(word, base) {
  const counts = {};
  for (const ch of base) counts[ch] = (counts[ch] || 0) + 1;
  for (const ch of word) {
    if (!counts[ch]) return false;
    counts[ch]--;
  }
  return true;
}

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

/* ─── State ──────────────────────────────────────────────────────────────── */
const state = {
  phase: 'start',   // start | playing | paused | ended
  base: '',
  order: [],        // display order: indices into base
  selected: [],     // indices into base, in typing order
  found: new Set(), // tile forms
  rungs: new Map(), // rung -> words found
  score: 0,
  remaining: GAME_MS,
  lastTick: 0,
  ticker: 0,
};

/* ─── Helpers ────────────────────────────────────────────────────────────── */
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* Deals every base word once before repeating any. */
function nextBase() {
  let bag = store.get('bag', []);
  if (!Array.isArray(bag)) bag = [];
  bag = bag.filter(word => BASE_WORDS.includes(word));
  if (bag.length === 0) bag = shuffle([...BASE_WORDS]);
  const base = bag.pop();
  store.set('bag', bag);
  return base;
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

/* ─── Rendering ──────────────────────────────────────────────────────────── */
function renderTimer() {
  const secs = Math.ceil(state.remaining / 1000);
  $('timer').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  $('btn-pause').classList.toggle('urgent', state.remaining <= URGENT_MS);
}

function renderLadder() {
  $('ladder').replaceChildren(...RUNGS.map(rung => {
    const n = state.rungs.get(rung) || 0;
    const el = element('div', n ? 'rung done' : 'rung');
    el.append(element('span', 'rung-len', rungLabel(rung)), element('span', 'rung-count', String(n)));
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `${rungLabel(rung)} lletres: ${plural(n, 'paraula', 'paraules')}`);
    return el;
  }));
}

function renderTiles() {
  $('tiles').replaceChildren(...state.order.map(idx => {
    const used = state.selected.includes(idx);
    const el = element('button', used ? 'tile used' : 'tile', state.base[idx]);
    el.dataset.idx = idx;
    el.setAttribute('aria-pressed', used);
    return el;
  }));
}

/* Updates tiles in place so a fast second tap never lands on a replaced element. */
function renderSelection() {
  for (const el of $('tiles').children) {
    const used = state.selected.includes(Number(el.dataset.idx));
    el.classList.toggle('used', used);
    el.setAttribute('aria-pressed', used);
  }
  const letters = state.selected.map((idx, pos) => {
    const el = element('button', 'letter', state.base[idx]);
    el.dataset.pos = pos;
    el.setAttribute('aria-label', `Treu ${state.base[idx]}`);
    return el;
  });
  $('current').replaceChildren(...(letters.length ? letters : [element('span', 'hint', 'Toca les lletres')]));
  $('btn-clear').disabled = letters.length === 0;
  $('btn-submit').disabled = letters.length < 3;
}

function wordChip(text, points) {
  const el = element('li', `word len-${rungOf(normalise(text).length)}`, text);
  if (points !== undefined) el.append(element('span', 'word-points', String(points)));
  return el;
}

function showMessage(text, type) {
  const el = $('message');
  el.textContent = text;
  el.className = `message ${type}`;
  clearTimeout(showMessage.timeout);
  showMessage.timeout = setTimeout(() => { el.textContent = ''; }, 2500);
}

function shake() {
  const el = $('current');
  el.classList.remove('shake');
  void el.offsetWidth; // restart the animation on consecutive errors
  el.classList.add('shake');
}

/* ─── Building a word ────────────────────────────────────────────────────── */
function setSelected(selected) {
  state.selected = selected;
  renderSelection();
}

function toggleTile(idx) {
  if (state.phase !== 'playing') return;
  setSelected(state.selected.includes(idx)
    ? state.selected.filter(i => i !== idx)
    : [...state.selected, idx]);
}

function rejection(word) {
  if (word.length < 3) return 'Mínim 3 lletres';
  if (state.found.has(word)) return 'Ja la tens!';
  if (!DICTIONARY.has(word)) return 'No és al diccionari';
  return null;
}

function submitWord() {
  if (state.phase !== 'playing' || state.selected.length === 0) return;
  const word = state.selected.map(i => state.base[i]).join('');

  const error = rejection(word);
  if (error) {
    showMessage(error, 'err');
    shake();
    vibrate([40, 40, 40]);
    return;
  }

  const points = SCORE_TABLE[word.length];
  const rung = rungOf(word.length);
  state.found.add(word);
  state.rungs.set(rung, (state.rungs.get(rung) || 0) + 1);
  state.score += points;

  let message = `+${points}`;
  if (word.length === state.base.length) message = `Totes les lletres! +${points}`;
  if (state.rungs.size === RUNGS.length && state.rungs.get(rung) === 1) {
    state.score += LADDER_BONUS;
    message += ` · Escala completa! +${LADDER_BONUS}`;
  }

  $('found-empty').hidden = true;
  $('found-list').prepend(wordChip(DICTIONARY.get(word).text, points));
  $('found-list').parentElement.scrollTop = 0;
  $('score').textContent = state.score;
  renderLadder();
  setSelected([]);
  showMessage(message, 'ok');
  vibrate(20);
}

/* ─── Game flow ──────────────────────────────────────────────────────────── */
/* Shows one overlay (or none) and blocks the game behind it. */
function showOverlay(id) {
  for (const el of document.querySelectorAll('.overlay')) el.hidden = el.id !== id;
  $('game').inert = Boolean(id);
  if (id) $(id).querySelector('.btn-primary').focus({ preventScroll: true });
}

function runClock() {
  state.phase = 'playing';
  state.lastTick = performance.now();
  clearInterval(state.ticker);
  state.ticker = setInterval(tick, 200);
  showOverlay(null);
}

function tick() {
  const now = performance.now();
  state.remaining = Math.max(0, state.remaining - (now - state.lastTick));
  state.lastTick = now;
  renderTimer();
  if (state.remaining === 0) endGame();
}

function startGame() {
  state.base = nextBase();
  do shuffle(state.order = [...state.base].map((_, i) => i));
  while (state.order.map(i => state.base[i]).join('') === state.base);
  state.found = new Set();
  state.rungs = new Map();
  state.score = 0;
  state.remaining = GAME_MS;

  $('score').textContent = '0';
  $('found-list').replaceChildren();
  $('found-empty').hidden = false;
  $('message').textContent = '';
  renderTimer();
  renderLadder();
  renderTiles();
  setSelected([]);
  runClock();
}

function pauseGame() {
  if (state.phase !== 'playing') return;
  tick();
  if (state.phase !== 'playing') return; // that tick ended the game
  clearInterval(state.ticker);
  state.phase = 'paused';
  showOverlay('overlay-pause');
}

function endGame() {
  clearInterval(state.ticker);
  state.phase = 'ended';

  const best = store.get('best', 0);
  const record = state.score > best;
  if (record) store.set('best', state.score);

  const missed = [];
  for (const [key, { text, common }] of DICTIONARY) {
    if (common && key !== state.base && !state.found.has(key) && canForm(key, state.base)) missed.push(text);
  }
  missed.sort((a, b) => b.length - a.length || a.localeCompare(b, 'ca'));

  $('end-title').textContent = record ? 'Nou rècord!' : state.remaining > 0 ? 'Final' : 'Temps!';
  $('end-score').textContent = state.score;
  $('end-summary').textContent = plural(state.found.size, 'paraula trobada', 'paraules trobades')
    + (record ? '' : ` · Rècord: ${best}`);
  $('end-base').textContent = DICTIONARY.get(state.base).text;
  $('end-base').classList.toggle('got', state.found.has(state.base));
  $('missed').hidden = missed.length === 0;
  $('missed-list').replaceChildren(...missed.slice(0, MISSED_SHOWN).map(text => wordChip(text)));
  showOverlay('overlay-end');
  $('overlay-end').scrollTop = 0;
}

/* ─── Input ──────────────────────────────────────────────────────────────── */
$('tiles').addEventListener('click', e => {
  const tile = e.target.closest('.tile');
  if (tile) toggleTile(Number(tile.dataset.idx));
});
$('current').addEventListener('click', e => {
  const letter = e.target.closest('.letter');
  if (letter) setSelected(state.selected.filter((_, pos) => pos !== Number(letter.dataset.pos)));
});
$('btn-clear').addEventListener('click', () => setSelected([]));
$('btn-shuffle').addEventListener('click', () => { shuffle(state.order); renderTiles(); });
$('btn-submit').addEventListener('click', submitWord);
$('btn-pause').addEventListener('click', pauseGame);
$('btn-resume').addEventListener('click', runClock);
$('btn-end').addEventListener('click', endGame);
$('btn-start').addEventListener('click', startGame);
$('btn-again').addEventListener('click', startGame);

document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

document.addEventListener('keydown', e => {
  if (state.phase !== 'playing' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Enter') {
    // Keyboard users activate a focused button with Enter; only submit when a letter or nothing has focus.
    if (document.activeElement?.closest('.btn, .stat-time')) return;
    e.preventDefault();
    submitWord();
  } else if (e.key === 'Backspace') {
    setSelected(state.selected.slice(0, -1));
  } else if (e.key === 'Escape') {
    setSelected([]);
  } else {
    const ch = normalise(e.key);
    const idx = state.order.find(i => state.base[i] === ch && !state.selected.includes(i));
    if (idx !== undefined) toggleTile(idx);
  }
});

/* ─── Start screen ───────────────────────────────────────────────────────── */
$('score-table').append(...[['Lletres', len => len], ['Punts', len => SCORE_TABLE[len]]].map(([label, cell]) => {
  const row = element('tr');
  row.append(element('th', '', label), ...Object.keys(SCORE_TABLE).map(len => element('td', '', String(cell(len)))));
  return row;
}));
$('ladder-note').textContent = `Troba'n una de cada longitud, de 3 a 8+, i guanyes ${LADDER_BONUS} punts extra.`;
if (store.get('best', 0) > 0) $('start-best').textContent = `El teu rècord: ${store.get('best', 0)} punts`;
renderLadder();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
