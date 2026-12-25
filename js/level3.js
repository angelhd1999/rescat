/*
 * El duel: five clues, each with the letters of its answer out of order. On TV two contestants take turns
 * and have ten seconds to say it; alone you get all five, and some more time because you must tap the letters.
 */

const L3_CLUE_MS = 15 * 1000;
const L3_CLUES = 5;
const L3_GAIN = 20; // euros

const l3 = {
  fromLevel1: false,
  purse: 0,
  clue: '',
  answer: '',
  letters: '',      // the answer in tile form
  order: [],
  selected: [],
  revealed: false,
  results: [],      // { clue, answer, gain }; gain is null when missed
};

/* ─── Rendering ──────────────────────────────────────────────────────────── */
function renderClue() {
  const { revealed, results } = l3;
  $('score').textContent = T.euros(l3.purse);
  $('l3-round').textContent = T.onRound(results.length + (revealed ? 0 : 1), L3_CLUES);
  $('l3-clue').textContent = l3.clue;
  $('l3-answer').textContent = revealed ? l3.answer : '';
  $('l3-letters').hidden = revealed;
  $('l3-next').hidden = !revealed;
  $('l3-next').textContent = results.length < L3_CLUES ? T.nextClue : T.seeResult;
}

function selectL3(selected) {
  l3.selected = selected;
  syncTiles($('l3-tiles'), $('l3-current'), l3.letters, selected);
  $('l3-clear').disabled = selected.length === 0;
}

function shuffleL3() {
  shuffle(l3.order);
  buildTiles($('l3-tiles'), l3.letters, l3.order);
  selectL3(l3.selected);
}

/* ─── Playing ────────────────────────────────────────────────────────────── */
function startClue() {
  [l3.clue, l3.answer] = deal.draw('clues', CLUES, L3_CLUES).split('|');
  l3.letters = normalise(l3.answer);
  l3.order = [...l3.letters].map((_, i) => i);
  l3.selected = [];
  l3.revealed = false;
  session.start(level3, L3_CLUE_MS);
  level3.redraw();
}

function closeClue(gain) {
  session.stop();
  l3.results.push({ clue: l3.clue, answer: l3.answer, gain });
  l3.purse += gain ?? 0;
  l3.revealed = true;
  renderClue();
  $('l3-next').focus({ preventScroll: true });
  if (gain === null) showMessage($('l3-message'), T.clueMissed, 'err');
  else showMessage($('l3-message'), T.solved(gain), 'ok', 'big');
}

/* There is no confirm button: using the last letter submits the answer. */
function tapL3(idx) {
  if (!session.running) return;
  selectL3(toggled(l3.selected, idx));
  if (l3.selected.length < l3.letters.length) return;
  const word = l3.selected.map(i => l3.letters[i]).join('');
  if (word === l3.letters) { vibrate(20); closeClue(L3_GAIN); return; }
  wrong($('l3-message'), $('l3-current'), T.wordWrong(word));
  selectL3([]);
}

/* ─── Level flow ─────────────────────────────────────────────────────────── */
const level3 = {
  id: 'level3',
  name: T.names[2],
  urgentMs: 5 * 1000,

  /* Without arguments, plays the duel on its own from zero. */
  intro(purse = 0, fromLevel1 = false) {
    l3.fromLevel1 = fromLevel1;
    l3.purse = purse;
    $('duel-purse').textContent = fromLevel1 ? T.duelPurse(purse) : '';
    showOverlay('overlay-duel');
  },

  start() {
    l3.results = [];
    startClue();
  },

  waiting: () => l3.revealed,

  redraw() {
    $('l3-message').textContent = '';
    shuffleL3();
    renderClue();
  },

  /* Time up shows the answer; quitting (time left) goes to the results. */
  end() {
    if (session.remaining === 0 && !l3.revealed) { closeClue(null); return; }
    if (!l3.revealed) l3.results.push({ clue: l3.clue, answer: l3.answer, gain: null });
    const right = l3.results.filter(r => r.gain !== null).length;
    $('end3-title').textContent = T.roundOver;
    showPoints('end3', l3.purse, true);
    $('end3-summary').textContent = T.cluesSolved(right, L3_CLUES) + (l3.fromLevel1 ? '' : ` · ${recordSolo('clues', l3.purse)}`);
    $('end3-rounds').replaceChildren(...l3.results.map(({ clue, answer, gain }) => {
      const li = element('li', gain === null ? 'lost' : '');
      const what = element('span');
      what.append(wordLink(answer), element('small', '', clue));
      li.append(what, gain === null ? element('span', '', T.unsolved) : element('strong', '', `+${T.euros(gain)}`));
      return li;
    }));
    $('btn-level4').hidden = !l3.fromLevel1;
    $('btn-rematch').hidden = l3.fromLevel1;
    progress.mark(l3.fromLevel1 ? { next: 'level4' } : null);
    showOverlay('overlay-end3');
  },

  onKey(e) {
    if (e.key === 'Backspace') selectL3(l3.selected.slice(0, -1));
    else if (e.key === 'Escape') selectL3([]);
    else {
      const key = normalise(e.key);
      const idx = l3.order.find(i => l3.letters[i] === key && !l3.selected.includes(i));
      if (idx !== undefined) tapL3(idx);
    }
  },
};

/* ─── Input ──────────────────────────────────────────────────────────────── */
$('l3-tiles').addEventListener('click', e => {
  const tile = e.target.closest('.tile');
  if (tile) tapL3(Number(tile.dataset.idx));
});
$('l3-current').addEventListener('click', e => {
  const letter = e.target.closest('.letter');
  if (letter) selectL3(l3.selected.filter((_, pos) => pos !== Number(letter.dataset.pos)));
});
$('l3-clear').addEventListener('click', () => selectL3([]));
$('l3-shuffle').addEventListener('click', shuffleL3);
$('l3-next').addEventListener('click', () => {
  if (!l3.revealed) return;
  if (l3.results.length < L3_CLUES) startClue();
  else session.finish();
});
