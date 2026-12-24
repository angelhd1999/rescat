/* Level 3, L'anagrama ascendent: one minute to solve five anagrams, from 3 to 7 letters. */

const LEVEL3_MS = 60 * 1000;
const L3_POINTS = { 3: 5, 4: 10, 5: 15, 6: 20, 7: 25 };
const L3_LENGTHS = Object.keys(L3_POINTS).map(Number);

const l3 = {
  fromLevel1: false,
  purse: 0,
  rungs: [],      // { clue, answers, accepted, solution, gain }; gain stays null until climbed
  index: 0,
  letters: '',    // the clue in tile form
  order: [],
  selected: [],
  rescued: false, // the wildcard has been spent
};

/* Entry format: "common words|rarer accepted words" (see js/anagrams.js). */
function makeRung(length) {
  const [common, rare = ''] = draw(`anagrams.${length}`, ANAGRAMS[length]).split('|');
  const [clue, ...answers] = shuffle(common.split(' '));
  const accepted = new Map([...answers, ...rare.split(' ').filter(Boolean)].map(w => [normalise(w), w]));
  return { clue, answers, accepted, solution: '', gain: null };
}

/* ─── Rendering ──────────────────────────────────────────────────────────── */
function renderClimb() {
  $('l3-climb').replaceChildren(...l3.rungs.map((rung, i) => {
    const climbed = rung.gain !== null;
    const el = element('li', climbed ? (rung.gain ? 'done' : 'rescued') : i === l3.index ? 'now' : '');
    el.style.setProperty('--step', i);
    el.append(
      element('span', '', climbed ? `${rung.clue} → ${rung.solution}` : `${L3_LENGTHS[i]} lletres`),
      element('span', 'climb-points', climbed && !rung.gain ? 'Rescat' : `+${L3_POINTS[L3_LENGTHS[i]]}`),
    );
    return el;
  }));
  $('score').textContent = l3.purse;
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

function loadRung() {
  const { clue } = l3.rungs[l3.index];
  l3.letters = normalise(clue);
  l3.order = [...l3.letters].map((_, i) => i);
  l3.selected = [];
  $('l3-clue').textContent = clue;
  shuffleL3();
  renderClimb();
}

/* ─── Playing ────────────────────────────────────────────────────────────── */
function climb(solution, gain) {
  Object.assign(l3.rungs[l3.index], { solution, gain });
  l3.purse += gain;
  l3.index++;
  vibrate(20);
  if (l3.index === l3.rungs.length) { session.finish(); return; }
  loadRung();
  showMessage($('l3-message'), gain ? `${solution}! +${gain}` : `Rescatada: ${solution}`, 'ok');
}

/* There is no confirm button: using the last letter submits the word. */
function tapL3(idx) {
  if (!session.running) return;
  selectL3(toggled(l3.selected, idx));
  if (l3.selected.length < l3.letters.length) return;

  const word = l3.selected.map(i => l3.letters[i]).join('');
  const solution = l3.rungs[l3.index].accepted.get(word);
  if (solution) { climb(solution, L3_POINTS[word.length]); return; }
  wrong($('l3-message'), $('l3-current'),
    word === l3.letters ? 'Ha de ser una paraula diferent' : `${word} no és correcta`);
  selectL3([]);
}

function rescue() {
  if (!session.running || l3.rescued) return;
  l3.rescued = true;
  $('l3-rescue').disabled = true;
  climb(l3.rungs[l3.index].answers[0], 0);
}

/* ─── Level flow ─────────────────────────────────────────────────────────── */
const level3 = {
  id: 'level3',
  name: "L'anagrama ascendent",

  /* Without arguments, plays the final on its own from zero points. */
  intro(purse = 0, fromLevel1 = false) {
    l3.purse = purse;
    l3.fromLevel1 = fromLevel1;
    $('final-purse').textContent = purse > 0
      ? `Tens ${plural(purse, 'punt', 'punts')}. Si arribes a dalt, es doblen.`
      : 'Si arribes a dalt, els punts es doblen.';
    showOverlay('overlay-final');
  },

  start() {
    l3.rungs = L3_LENGTHS.map(makeRung);
    l3.index = 0;
    l3.rescued = false;
    $('l3-rescue').disabled = false;
    $('l3-message').textContent = '';
    loadRung();
    session.start(this, LEVEL3_MS);
  },

  end() {
    const top = l3.index === l3.rungs.length;
    if (top) l3.purse *= 2;
    const record = l3.fromLevel1 && recordTotal(l3.purse);

    $('end3-title').textContent = top ? 'Rescat aconseguit!' : session.remaining > 0 ? 'Final' : 'Temps!';
    $('end3-score').textContent = l3.purse;
    $('end3-summary').textContent = [
      top ? 'Has arribat a dalt: punts doblats' : `${l3.index} de ${l3.rungs.length} anagrames`,
      record ? 'Nou rècord!' : l3.fromLevel1 ? `Rècord: ${store.get('bestTotal', 0)}` : '',
    ].filter(Boolean).join(' · ');
    $('end3-words').replaceChildren(...l3.rungs.map(({ clue, answers, solution, gain }) => {
      const li = element('li', gain === null ? 'lost' : '', `${clue} → ${solution || answers.join(', ')}`);
      li.append(gain ? element('strong', '', `+${gain}`) : element('span', '', gain === 0 ? 'Rescat' : 'No resolt'));
      return li;
    }));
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
$('l3-rescue').addEventListener('click', rescue);
