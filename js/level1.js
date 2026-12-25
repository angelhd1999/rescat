/*
 * Level 1, L'Escalada, as on TV: one minute to write one word of each length, from 3 to 7 letters,
 * with the letters of the original word. Nothing is checked until the end.
 */

const LEVEL1_MS = 60 * 1000;
const RUNGS = [3, 4, 5, 6, 7];
const RUNG_POINTS = 20;
const SUGGESTED = 2; // words shown for each rung left empty or wrong

/* Points by word length in the duel and online. */
const SCORE_TABLE = { 3: 1, 4: 2, 5: 5, 6: 6, 7: 7, 8: 10, 9: 15, 10: 20 };

/* ─── Dictionary ─────────────────────────────────────────────────────────── */
/* key (tile form) -> { text: correct spelling, common: may be shown as missed } */
const DICTIONARY = new Map();
for (const [words, common] of [[DICTIONARY_COMMON, true], [DICTIONARY_RARE, false]]) {
  for (const text of words.split(' ')) DICTIONARY.set(normalise(text), { text, common });
}

const spelling = key => DICTIONARY.get(key).text;

function canForm(word, base) {
  const counts = {};
  for (const ch of base) counts[ch] = (counts[ch] || 0) + 1;
  for (const ch of word) {
    if (!counts[ch]) return false;
    counts[ch]--;
  }
  return true;
}

/* ─── State ──────────────────────────────────────────────────────────────── */
const l1 = {
  base: '',
  order: [],    // display order: indices into base
  selected: [], // indices into base, in typing order
  words: {},    // length -> tile form written on that rung, right or wrong
  score: 0,     // stays at 0 until the words are checked
};

const ladderFull = () => RUNGS.every(len => l1.words[len]);
const rungRight = len => DICTIONARY.has(l1.words[len]);

/* ─── Rendering ──────────────────────────────────────────────────────────── */
function renderLadder() {
  $('ladder').replaceChildren(...[...RUNGS].reverse().map(len => {
    const word = l1.words[len];
    const next = l1.selected.length === len;
    const row = element(word ? 'button' : 'div', `rung${word ? ' filled' : ''}${next ? ' next' : ''}`);
    row.dataset.len = len;
    row.append(...Array.from({ length: len }, (_, i) => element('span', 'rung-cell', word?.[i] ?? '')));
    row.setAttribute('aria-label', T.rungLabel(len, word));
    if (!word) row.setAttribute('role', 'img');
    return row;
  }));
}

function renderTiles() {
  buildTiles($('tiles'), l1.base, l1.order);
  renderSelection();
}

function renderSelection() {
  const { selected } = l1;
  syncTiles($('tiles'), $('current'), l1.base, selected);
  $('btn-clear').disabled = selected.length === 0;
  const checking = ladderFull() && selected.length === 0;
  $('btn-submit').textContent = checking ? T.check : T.confirm;
  $('btn-submit').disabled = !checking && !RUNGS.includes(selected.length);
  renderLadder();
}

/* ─── Building a word ────────────────────────────────────────────────────── */
function setSelected(selected) {
  l1.selected = selected;
  renderSelection();
}

function toggleTile(idx) {
  if (!session.running) return;
  setSelected(toggled(l1.selected, idx));
}

/* Writes the word on the rung of its length, over whatever was there. */
function submitWord() {
  if (!session.running) return;
  const word = l1.selected.map(i => l1.base[i]).join('');
  if (!word && ladderFull()) { session.finish(); return; }
  if (!RUNGS.includes(word.length)) {
    if (word) wrong($('message'), $('current'), T.rungLengths(RUNGS[0], RUNGS.at(-1)));
    return;
  }
  l1.words[word.length] = word;
  setSelected([]);
  showMessage($('message'), ladderFull() ? T.ladderFull : '', 'ok');
  vibrate(20);
}

/* Picks a written word up again, to change it. */
function takeBack(len) {
  if (!session.running) return;
  const selected = [];
  for (const ch of l1.words[len]) selected.push([...l1.base].findIndex((c, i) => c === ch && !selected.includes(i)));
  delete l1.words[len];
  setSelected(selected);
}

/* ─── Game flow ──────────────────────────────────────────────────────────── */
/* A few everyday words that would have been right on a rung. */
function suggestions(len) {
  const words = [...DICTIONARY].filter(([key, { common }]) => common && key.length === len && canForm(key, l1.base));
  return shuffle(words.map(([, { text }]) => text), deal.random(`suggest.${len}`)).slice(0, SUGGESTED);
}

const level1 = {
  id: 'level1',
  name: T.names[0],

  start() {
    l1.base = deal.draw('bag', BASE_WORDS);
    l1.order = [...l1.base].map((_, i) => i); // the original word is shown as it is
    l1.words = {};
    l1.selected = [];
    l1.score = 0;
    session.start(this, LEVEL1_MS);
    this.redraw();
  },

  redraw() {
    $('score').textContent = l1.score;
    $('message').textContent = '';
    $('l1-base').textContent = spelling(l1.base);
    renderTiles();
  },

  end() {
    const right = RUNGS.filter(rungRight);
    l1.score = right.length * RUNG_POINTS;
    const best = store.get('escalada', 0);
    const record = l1.score > best;
    if (record) store.set('escalada', l1.score);

    $('end-title').textContent = record ? T.newRecord : session.remaining > 0 ? T.roundOver : T.timeUp;
    showPoints('end', l1.score);
    $('end-summary').textContent = T.rightWords(right.length, RUNGS.length) + (record ? '' : ` · ${T.record(best)}`);
    $('end-base').replaceChildren(wordLink(spelling(l1.base)));
    $('end-words').replaceChildren(...RUNGS.map(len => {
      const word = l1.words[len];
      const li = element('li', rungRight(len) ? '' : 'lost');
      const what = element('span');
      if (rungRight(len)) what.append(wordLink(spelling(word)));
      else {
        if (word) what.append(element('s', '', word.toLowerCase()), ' ');
        what.append(`${T.nLetters(len)}: `);
        suggestions(len).forEach((text, i) => what.append(i ? ', ' : '', wordLink(text)));
      }
      li.append(what, rungRight(len) ? element('strong', '', `+${RUNG_POINTS}`) : element('span', '', word ? T.notAWord : '0'));
      return li;
    }));
    sound.play(right.length === RUNGS.length ? 'win' : right.length ? 'big' : 'lose');
    progress.mark({ next: 'verse' });
    $('btn-again').hidden = deal.day !== null; // the daily challenge is a single try
    showOverlay('overlay-end');
  },

  onKey(e) {
    if (e.key === 'Enter') submitWord();
    else if (e.key === 'Backspace') setSelected(l1.selected.slice(0, -1));
    else if (e.key === 'Escape') setSelected([]);
    else {
      const ch = normalise(e.key);
      const idx = l1.order.find(i => l1.base[i] === ch && !l1.selected.includes(i));
      if (idx !== undefined) toggleTile(idx);
    }
  },
};

/* ─── Input ──────────────────────────────────────────────────────────────── */
$('tiles').addEventListener('click', e => {
  const tile = e.target.closest('.tile');
  if (tile) toggleTile(Number(tile.dataset.idx));
});
$('current').addEventListener('click', e => {
  const letter = e.target.closest('.letter');
  if (letter) setSelected(l1.selected.filter((_, pos) => pos !== Number(letter.dataset.pos)));
});
$('ladder').addEventListener('click', e => {
  const row = e.target.closest('.rung.filled');
  if (row) takeBack(Number(row.dataset.len));
});
$('btn-clear').addEventListener('click', () => setSelected([]));
$('btn-shuffle').addEventListener('click', () => { shuffle(l1.order); renderTiles(); });
$('btn-submit').addEventListener('click', submitWord);
