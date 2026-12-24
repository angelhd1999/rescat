/* Level 4, L'anagrama ascendent: one minute to solve five anagrams, from 3 to 7 letters. */

const LEVEL4_MS = 60 * 1000;
const L4_POINTS = { 3: 5, 4: 10, 5: 15, 6: 20, 7: 25 };
const L4_LENGTHS = Object.keys(L4_POINTS).map(Number);

const l4 = {
  fromLevel1: false,
  purse: 0,
  summary: '',    // text to share
  rungs: [],      // { clue, answers, accepted, solution, gain }; gain stays null until climbed
  index: 0,
  letters: '',    // the clue in tile form
  order: [],
  selected: [],
  rescued: false, // the wildcard has been spent
};

/* Entry format: "common words|rarer accepted words" (see js/anagrams.js). */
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
    const el = element('li', climbed ? (rung.gain ? 'done' : 'rescued') : i === l4.index ? 'now' : '');
    el.style.setProperty('--step', i);
    el.append(
      element('span', '', climbed ? `${rung.clue} → ${rung.solution}` : `${L4_LENGTHS[i]} lletres`),
      element('span', 'climb-points', climbed && !rung.gain ? 'Rescat' : `+${L4_POINTS[L4_LENGTHS[i]]}`),
    );
    return el;
  }));
  $('score').textContent = l4.purse;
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
function climb(solution, gain) {
  Object.assign(l4.rungs[l4.index], { solution, gain });
  l4.purse += gain;
  l4.index++;
  vibrate(20);
  if (l4.index === l4.rungs.length) { session.finish(); return; }
  loadRung();
  showMessage($('l4-message'), gain ? `${solution}! +${gain}` : `Rescatada: ${solution}`, 'ok');
}

/* There is no confirm button: using the last letter submits the word. */
function tapL4(idx) {
  if (!session.running) return;
  selectL4(toggled(l4.selected, idx));
  if (l4.selected.length < l4.letters.length) return;

  const word = l4.selected.map(i => l4.letters[i]).join('');
  const solution = l4.rungs[l4.index].accepted.get(word);
  if (solution) { climb(solution, L4_POINTS[word.length]); return; }
  wrong($('l4-message'), $('l4-current'),
    word === l4.letters ? 'Ha de ser una paraula diferent' : `${word} no és correcta`);
  selectL4([]);
}

function rescue() {
  if (!session.running || l4.rescued) return;
  l4.rescued = true;
  $('l4-rescue').disabled = true;
  climb(l4.rungs[l4.index].answers[0], 0);
}

/* ─── Level flow ─────────────────────────────────────────────────────────── */
const level4 = {
  id: 'level4',
  name: "L'anagrama ascendent",

  /* Without arguments, plays the final on its own from zero points. */
  intro(purse = 0, fromLevel1 = false) {
    l4.purse = purse;
    l4.fromLevel1 = fromLevel1;
    $('final-purse').textContent = purse > 0
      ? `Tens ${plural(purse, 'punt', 'punts')}. Si arribes a dalt, es doblen.`
      : 'Si arribes a dalt, els punts es doblen.';
    const { wins, played } = tally.get('final');
    $('final-tally').textContent = played ? `Has arribat a dalt ${wins} de ${plural(played, 'cop', 'cops')}.` : '';
    showOverlay('overlay-final');
  },

  start() {
    l4.rungs = L4_LENGTHS.map(makeRung);
    l4.index = 0;
    l4.rescued = false;
    l4.selected = [];
    session.start(this, LEVEL4_MS);
    this.redraw();
  },

  redraw() {
    $('l4-rescue').disabled = l4.rescued;
    $('l4-message').textContent = '';
    loadRung();
  },

  end() {
    const top = l4.index === l4.rungs.length;
    tally.add('final', top);
    if (top) l4.purse *= 2;
    const record = l4.fromLevel1 && recordTotal(l4.purse);

    $('end4-title').textContent = top ? 'Rescat aconseguit!' : session.remaining > 0 ? 'Fi de la prova' : 'Temps!';
    $('end4-score').textContent = l4.purse;
    $('end4-summary').textContent = [
      top ? 'Has arribat a dalt: punts doblats' : `${l4.index} de ${l4.rungs.length} anagrames`,
      record ? 'Nou rècord!' : l4.fromLevel1 ? `Rècord: ${store.get('bestTotal', 0)}` : recordSolo('level4', l4.purse),
    ].join(' · ');
    $('end4-words').replaceChildren(...l4.rungs.map(({ clue, answers, solution, gain }) => {
      const pair = element('span');
      pair.append(wordLink(clue), ' → ');
      (solution ? [solution] : answers).forEach((word, i) => pair.append(i ? ', ' : '', wordLink(word)));
      const li = element('li', gain === null ? 'lost' : '');
      li.append(pair);
      li.append(gain ? element('strong', '', `+${gain}`) : element('span', '', gain === 0 ? 'Rescat' : 'No resolt'));
      return li;
    }));
    progress.mark(null);
    if (l4.fromLevel1) l4.summary = finishGame(l4.purse, true);
    $('btn-new').hidden = !l4.fromLevel1;
    $('btn-again4').hidden = l4.fromLevel1;
    $('btn-share4').hidden = !l4.fromLevel1;
    sound.play(top ? 'big' : 'lose');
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
