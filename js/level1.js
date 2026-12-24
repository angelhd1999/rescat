/* Level 1, L'Escalada: form words of every length from the letters of a base word. */

const LEVEL1_MS = 3 * 60 * 1000;
const RUNGS = [3, 4, 5, 6, 7, 8]; // the last rung means "8 or more"
// In the last minute the all-letters word starts to give itself away: [time left, letters shown].
const CLUES = [[30 * 1000, 4], [60 * 1000, 2]];
const MISSED_SHOWN = 14;

/* Points by word length, also used in the duel and online. */
const SCORE_TABLE = { 3: 1, 4: 2, 5: 5, 6: 6, 7: 7, 8: 10, 9: 15, 10: 20 };
/* Prize for at least one word of every length. */
const LADDER_BONUS = 15;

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

/* ─── State ──────────────────────────────────────────────────────────────── */
const l1 = {
  base: '',
  order: [],        // display order: indices into base
  selected: [],     // indices into base, in typing order
  found: new Set(), // tile forms
  rungs: new Map(), // rung -> words found
  score: 0,
  clue: 0,          // letters of the base word given away so far
};

/* ─── Rendering ──────────────────────────────────────────────────────────── */
function renderLadder() {
  $('ladder').replaceChildren(...RUNGS.map(rung => {
    const n = l1.rungs.get(rung) || 0;
    const el = element('div', n ? 'rung done' : 'rung');
    el.append(element('span', 'rung-len', rungLabel(rung)), element('span', 'rung-count', String(n)));
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', T.rungLabel(rungLabel(rung), n));
    return el;
  }));
}

function renderTiles() {
  buildTiles($('tiles'), l1.base, l1.order);
  renderSelection();
}

function renderSelection() {
  syncTiles($('tiles'), $('current'), l1.base, l1.selected);
  $('btn-clear').disabled = l1.selected.length === 0;
  $('btn-submit').disabled = l1.selected.length < 3;
}

function wordChip(text, points) {
  const el = element('li', `word len-${rungOf(normalise(text).length)}`, text);
  if (points !== undefined) el.append(element('span', 'word-points', String(points)));
  return el;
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

function rejection(word) {
  if (word.length < 3) return T.minLetters(3);
  if (l1.found.has(word)) return T.alreadyFound;
  if (!DICTIONARY.has(word)) return T.notInDictionary;
  return null;
}

function submitWord() {
  if (!session.running || l1.selected.length === 0) return;
  const word = l1.selected.map(i => l1.base[i]).join('');

  const error = rejection(word);
  if (error) {
    wrong($('message'), $('current'), error);
    return;
  }

  const points = SCORE_TABLE[word.length];
  const rung = rungOf(word.length);
  l1.found.add(word);
  l1.rungs.set(rung, (l1.rungs.get(rung) || 0) + 1);
  l1.score += points;

  let tone = word.length >= 7 ? 'big' : 'ok';
  let message = `+${points}`;
  if (word === l1.base) $('l1-clue').hidden = true;
  if (word.length === l1.base.length) message = T.usedAll(points);
  if (l1.rungs.size === RUNGS.length && l1.rungs.get(rung) === 1) {
    l1.score += LADDER_BONUS;
    tone = 'big';
    message += T.ladderDone(LADDER_BONUS);
  }

  $('found-empty').hidden = true;
  $('found-list').prepend(wordChip(DICTIONARY.get(word).text, points));
  $('found-list').parentElement.scrollTop = 0;
  $('score').textContent = l1.score;
  renderLadder();
  setSelected([]);
  showMessage($('message'), message, 'ok', tone);
  vibrate(20);
}

/* ─── Game flow ──────────────────────────────────────────────────────────── */
const level1 = {
  id: 'level1',
  name: T.names[0],

  start() {
    l1.base = deal.draw('bag', BASE_WORDS);
    l1.order = [...l1.base].map((_, i) => i);
    do shuffle(l1.order);
    while (l1.order.map(i => l1.base[i]).join('') === l1.base);
    l1.found = new Set();
    l1.rungs = new Map();
    l1.score = 0;

    l1.selected = [];
    session.start(this, LEVEL1_MS);
    this.redraw();
  },

  redraw() {
    $('score').textContent = l1.score;
    $('message').textContent = '';
    $('found-empty').hidden = l1.found.size > 0;
    $('found-list').replaceChildren(...[...l1.found].reverse()
      .map(key => wordChip(DICTIONARY.get(key).text, SCORE_TABLE[key.length])));
    $('l1-clue').hidden = true;
    l1.clue = 0;
    this.onTick();
    renderLadder();
    renderTiles();
  },

  onTick() {
    const shown = CLUES.find(([left]) => session.remaining <= left)?.[1] ?? 0;
    if (shown === l1.clue || l1.found.has(l1.base)) return;
    l1.clue = shown;
    $('l1-clue-word').textContent = l1.base.slice(0, shown) + ' _'.repeat(l1.base.length - shown);
    $('l1-clue').hidden = false;
  },

  end() {
    const best = store.get('best', 0);
    const record = l1.score > best;
    if (record) store.set('best', l1.score);

    const missed = [];
    for (const [key, { text, common }] of DICTIONARY) {
      if (common && key !== l1.base && !l1.found.has(key) && canForm(key, l1.base)) missed.push(text);
    }
    missed.sort((a, b) => b.length - a.length || a.localeCompare(b, LANG));

    $('end-title').textContent = record ? T.newRecord : session.remaining > 0 ? T.roundOver : T.timeUp;
    showPoints('end', l1.score);
    $('end-summary').textContent = T.wordsFound(l1.found.size)
      + (record ? '' : ` · ${T.record(best)}`);
    $('end-base').replaceChildren(wordLink(DICTIONARY.get(l1.base).text));
    $('end-base').classList.toggle('got', l1.found.has(l1.base));
    $('missed').hidden = missed.length === 0;
    $('missed-list').replaceChildren(...missed.slice(0, MISSED_SHOWN).map(text => {
      const chip = wordChip('');
      chip.className = `word len-${rungOf(normalise(text).length)}`;
      chip.append(wordLink(text));
      return chip;
    }));
    progress.mark({ next: 'level2' });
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
$('btn-clear').addEventListener('click', () => setSelected([]));
$('btn-shuffle').addEventListener('click', () => { shuffle(l1.order); renderTiles(); });
$('btn-submit').addEventListener('click', submitWord);
