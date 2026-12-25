/* Level 4, L'anagrama ascendent: one minute to solve five anagrams, from 3 to 7 letters. A mistake ends it. */

const LEVEL4_MS = 60 * 1000;
const L4_POINTS = { 3: 5, 4: 10, 5: 15, 6: 20, 7: 25 };
const L4_LENGTHS = Object.keys(L4_POINTS).map(Number);

const l4 = {
  fromLevel1: false,
  purse: 0,
  summary: '',    // text to share
  rungs: [],      // { clue, answers, accepted, solution, gain }; gain stays null until solved
  index: 0,
  letters: '',    // the clue in tile form
  order: [],
  selected: [],
  failed: '',     // the wrong word that ended the round
};

/* Entry format: "common words|rarer accepted words" (see js/lang/ca-anagrams.js). */
function makeRung(length) {
  const [common, rare = ''] = deal.draw(`anagrams.${length}`, ANAGRAMS[length]).split('|');
  const [clue, ...answers] = shuffle(common.split(' '), deal.random(`clue.${length}`));
  const accepted = new Map([...answers, ...rare.split(' ').filter(Boolean)].map(w => [normalise(w), w]));
  return { clue, answers, accepted, solution: '', gain: null };
}

/* ─── Rendering ──────────────────────────────────────────────────────────── */
function renderClimb() {
  $('l4-climb').replaceChildren(...l4.rungs.map((rung, i) => {
    const climbed = rung.gain !== null;
    const el = element('li', climbed ? 'done' : i === l4.index ? 'now' : '');
    el.style.setProperty('--step', i);
    el.append(
      element('span', '', climbed ? `${rung.clue} → ${rung.solution}` : T.nLetters(L4_LENGTHS[i])),
      element('span', 'climb-points', `+${T.euros(L4_POINTS[L4_LENGTHS[i]])}`),
    );
    return el;
  }));
  $('score').textContent = T.euros(l4.purse);
  $('l4-rescue').disabled = l4.rungs.filter(rung => rung.gain === null).length < 2;
}

function selectL4(selected) {
  l4.selected = selected;
  syncTiles($('l4-tiles'), $('l4-current'), l4.letters, selected);
  $('l4-clear').disabled = selected.length === 0;
}

function shuffleL4() {
  shuffle(l4.order);
  buildTiles($('l4-tiles'), l4.letters, l4.order);
  selectL4(l4.selected);
}

function loadRung() {
  const { clue } = l4.rungs[l4.index];
  l4.letters = normalise(clue);
  l4.order = [...l4.letters].map((_, i) => i);
  l4.selected = [];
  $('l4-clue').textContent = clue;
  shuffleL4();
  renderClimb();
}

/* ─── Playing ────────────────────────────────────────────────────────────── */
/* Moves to the following anagram still to solve, going round. Returns false when none is left. */
function nextRung() {
  const n = l4.rungs.length;
  for (let step = 1; step <= n; step++) {
    const i = (l4.index + step) % n;
    if (l4.rungs[i].gain === null) { l4.index = i; loadRung(); return true; }
  }
  return false;
}

function climb(solution, gain) {
  Object.assign(l4.rungs[l4.index], { solution, gain });
  l4.purse += gain;
  vibrate(20);
  if (!nextRung()) { session.finish(); return; }
  showMessage($('l4-message'), `${solution}! +${T.euros(gain)}`, 'ok');
}

/* There is no confirm button: using the last letter submits the word. */
function tapL4(idx) {
  if (!session.running) return;
  selectL4(toggled(l4.selected, idx));
  if (l4.selected.length < l4.letters.length) return;

  const word = l4.selected.map(i => l4.letters[i]).join('');
  const solution = l4.rungs[l4.index].accepted.get(word);
  if (solution) { climb(solution, L4_POINTS[word.length]); return; }
  selectL4([]);
  if (word === l4.letters) { wrong($('l4-message'), $('l4-current'), T.mustDiffer); return; } // a slip, not an answer
  l4.failed = word;
  session.finish();
}

/* "Rescat!" leaves this anagram for later. */
function rescue() {
  if (session.running) nextRung();
}

/* ─── Level flow ─────────────────────────────────────────────────────────── */
const level4 = {
  id: 'level4',
  name: T.names[3],

  /* Without arguments, plays the final on its own from zero points. */
  intro(purse = 0, fromLevel1 = false) {
    l4.purse = purse;
    l4.fromLevel1 = fromLevel1;
    $('final-purse').textContent = purse > 0
      ? T.finalPurse(purse)
      : T.finalAlone;
    const { wins, played } = tally.get('final');
    $('final-tally').textContent = played ? T.finalTally(wins, played) : '';
    showOverlay('overlay-final');
  },

  start() {
    l4.rungs = L4_LENGTHS.map(makeRung);
    l4.index = 0;
    l4.failed = '';
    l4.selected = [];
    session.start(this, LEVEL4_MS);
    this.redraw();
  },

  redraw() {
    $('l4-message').textContent = '';
    loadRung();
  },

  end() {
    const solved = l4.rungs.filter(rung => rung.gain !== null).length;
    const top = solved === l4.rungs.length;
    tally.add('final', top);
    if (top) l4.purse *= 2;
    const record = l4.fromLevel1 && recordTotal(l4.purse);

    $('end4-title').textContent = top ? T.reachedTop : l4.failed ? T.wordWrong(l4.failed) : session.remaining > 0 ? T.roundOver : T.timeUp;
    showPoints('end4', l4.purse, true);
    $('end4-summary').textContent = [
      top ? T.doubled : T.anagramsSolved(solved, l4.rungs.length),
      record ? T.newRecord : l4.fromLevel1 ? T.record(store.get('bestPot', 0)) : recordSolo('level4', l4.purse),
    ].join(' · ');
    $('end4-words').replaceChildren(...l4.rungs.map(({ clue, answers, solution, gain }) => {
      const pair = element('span');
      pair.append(wordLink(clue), ' → ');
      (solution ? [solution] : answers).forEach((word, i) => pair.append(i ? ', ' : '', wordLink(word)));
      const li = element('li', gain === null ? 'lost' : '');
      li.append(pair);
      li.append(gain ? element('strong', '', `+${T.euros(gain)}`) : element('span', '', T.notSolved));
      return li;
    }));
    progress.mark(null);
    if (l4.fromLevel1) l4.summary = finishGame(l4.purse);
    $('btn-new').hidden = !l4.fromLevel1;
    $('btn-again4').hidden = l4.fromLevel1;
    $('btn-share4').hidden = !l4.fromLevel1;
    sound.play(top ? 'win' : 'lose');
    if (top) celebrate();
    showOverlay('overlay-end4');
  },

  onKey(e) {
    if (e.key === 'Backspace') selectL4(l4.selected.slice(0, -1));
    else if (e.key === 'Escape') selectL4([]);
    else {
      const key = normalise(e.key);
      const idx = l4.order.find(i => l4.letters[i] === key && !l4.selected.includes(i));
      if (idx !== undefined) tapL4(idx);
    }
  },
};

/* ─── Input ──────────────────────────────────────────────────────────────── */
$('l4-tiles').addEventListener('click', e => {
  const tile = e.target.closest('.tile');
  if (tile) tapL4(Number(tile.dataset.idx));
});
$('l4-current').addEventListener('click', e => {
  const letter = e.target.closest('.letter');
  if (letter) selectL4(l4.selected.filter((_, pos) => pos !== Number(letter.dataset.pos)));
});
$('l4-clear').addEventListener('click', () => selectL4([]));
$('l4-shuffle').addEventListener('click', shuffleL4);
$('btn-share4').addEventListener('click', e => share(l4.summary, e.currentTarget));
$('l4-rescue').addEventListener('click', rescue);
