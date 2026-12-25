/*
 * La lletra inacabada: a well-known verse lacks a word, to be put together from ten syllables.
 * The sooner the better, as on TV: 60, 45, 30 or 15 points, and at each step a wrong syllable goes away.
 */

const VERSE_MS = 60 * 1000;
const VERSE_STEPS = [[45 * 1000, 60], [30 * 1000, 45], [15 * 1000, 30], [0, 15]]; // [time left, points while above it]
const SYLLABLES = 10;
const VERSES_ALONE = 3; // a full game has one, like each contestant on TV

const lv = {
  fromLevel1: false,
  purse: 0,       // points of the full game, this round's included
  count: 1,
  results: [],    // { verse, gain }; gain is null when not solved
  verse: null,    // see parseVerse
  syllables: [],  // on the tiles, upper case
  order: [],
  fades: [],      // indices of the wrong syllables to take away, in turn
  selected: [],
  revealed: false,
};

/* "Line / line with a [miss-ing] word|Author|Title" (see js/lang/ca-verses.js). */
function parseVerse(entry) {
  const [text, author, title] = entry.split('|');
  const [before, gap, after] = text.split(/[[\]]/);
  const syllables = gap.split('-');
  return { before, after, syllables, word: syllables.join(''), author, title };
}

const verseStep = () => VERSE_STEPS.findIndex(([left]) => session.remaining > left);
const versePoints = () => VERSE_STEPS[verseStep()]?.[1] ?? 0;
const fadedSyllables = () => lv.fades.slice(0, Math.max(0, verseStep()));

/* ─── Rendering ──────────────────────────────────────────────────────────── */
/* The verse, one line under the other, with its gap or its word. */
function verseText({ before, word, after }, gap) {
  const el = element('span');
  const add = text => text.split(' / ').forEach((line, i) => el.append(...(i ? [element('br'), line] : [line])));
  add(before);
  el.append(gap ? element('span', 'gap') : element('strong', '', word));
  add(after);
  return el;
}

function renderVerse() {
  const { verse, revealed, results, count } = lv;
  $('score').textContent = lv.purse;
  $('lv-round').textContent = count > 1 ? T.onRound(results.length + (revealed ? 0 : 1), count) : '';
  $('lv-verse').replaceChildren(verseText(verse, !revealed));
  $('lv-source').textContent = revealed ? sourceOf(verse) : '';
  $('lv-prize').hidden = revealed;
  $('lv-letters').hidden = revealed;
  $('lv-next').hidden = !revealed;
  $('lv-next').textContent = results.length < count ? T.nextVerse : T.seeResult;
  renderVersePoints();
}

const sourceOf = ({ author, title }) => `${title} · ${author === 'Popular' ? T.popular : author}`;

function renderVersePoints() {
  $('lv-points').textContent = `+${versePoints()}`;
  const faded = fadedSyllables();
  for (const el of $('lv-tiles').children) el.disabled = faded.includes(Number(el.dataset.idx));
}

function selectSyllables(selected) {
  lv.selected = selected;
  syncTiles($('lv-tiles'), $('lv-current'), lv.syllables, selected);
  if (!selected.length) $('lv-current').firstChild.textContent = T.tapSyllables;
  $('lv-clear').disabled = $('lv-submit').disabled = selected.length === 0;
}

/* ─── Playing a verse ────────────────────────────────────────────────────── */
function startVerse() {
  const n = lv.results.length;
  lv.verse = parseVerse(deal.draw('verses', VERSES, VERSES_ALONE));
  const right = lv.verse.syllables.map(s => s.toUpperCase());
  // The wrong ones come from the words missing in other verses, so that they also make words.
  const random = deal.random(`syllables.${n}`);
  const others = shuffle(VERSES.map(entry => parseVerse(entry).syllables), random).flat().map(s => s.toUpperCase());
  const wrong = [...new Set(others)].filter(s => !right.includes(s)).slice(0, SYLLABLES - right.length);
  lv.syllables = [...right, ...wrong];
  lv.order = lv.syllables.map((_, i) => i).sort((a, b) => lv.syllables[a].localeCompare(lv.syllables[b], LANG));
  lv.fades = shuffle(wrong.map((_, i) => right.length + i), random).slice(0, VERSE_STEPS.length - 1);
  lv.selected = [];
  lv.revealed = false;
  session.start(verseLevel, VERSE_MS);
  verseLevel.redraw();
}

function closeVerse(gain) {
  session.stop();
  lv.results.push({ verse: lv.verse, gain });
  lv.purse += gain ?? 0;
  lv.revealed = true;
  renderVerse();
  $('lv-next').focus({ preventScroll: true });
  if (gain === null) showMessage($('lv-message'), T.verseMissed, 'err');
  else showMessage($('lv-message'), T.solved(gain), 'ok', 'big');
}

function submitVerse() {
  if (!session.running || !lv.selected.length) return;
  session.tick(); // the points are those of this very instant
  if (!session.running) return;
  const word = lv.selected.map(i => lv.syllables[i]).join('');
  if (word === lv.verse.word.toUpperCase()) {
    vibrate(20);
    closeVerse(versePoints());
    return;
  }
  wrong($('lv-message'), $('lv-current'), T.verseWrong(word.toLowerCase()));
  selectSyllables([]);
}

function nextVerse() {
  if (!lv.revealed) return;
  if (lv.results.length < lv.count) startVerse();
  else session.finish();
}

/* ─── Level flow ─────────────────────────────────────────────────────────── */
const verseLevel = {
  id: 'verse',
  name: T.names[4],
  urgentMs: 15 * 1000,

  /* purse: points so far in a full game, or undefined to play this round on its own. */
  start(purse) {
    lv.fromLevel1 = purse !== undefined;
    lv.purse = purse ?? 0;
    lv.count = lv.fromLevel1 ? 1 : VERSES_ALONE;
    lv.results = [];
    startVerse();
  },

  waiting: () => lv.revealed,

  redraw() {
    $('lv-message').textContent = '';
    buildTiles($('lv-tiles'), lv.syllables, lv.order);
    selectSyllables(lv.selected);
    renderVerse();
  },

  onTick() {
    const faded = fadedSyllables();
    if (lv.selected.some(i => faded.includes(i))) selectSyllables(lv.selected.filter(i => !faded.includes(i)));
    renderVersePoints();
  },

  /* Time up shows the answer; quitting (time left) goes to the results. */
  end() {
    if (session.remaining === 0 && !lv.revealed) { closeVerse(null); return; }
    if (!lv.revealed) lv.results.push({ verse: lv.verse, gain: null });
    const gained = lv.results.reduce((sum, r) => sum + (r.gain ?? 0), 0);
    const solved = lv.results.filter(r => r.gain !== null).length;
    $('end5-title').textContent = T.roundOver;
    showPoints('end5', gained);
    $('end5-summary').textContent = T.versesSolved(solved, lv.count) + (lv.fromLevel1 ? '' : ` · ${recordSolo('verse', gained)}`);
    $('end5-verses').replaceChildren(...lv.results.map(({ verse, gain }) => {
      const li = element('li', gain === null ? 'lost' : '');
      const what = verseText(verse, false);
      what.append(element('small', '', sourceOf(verse)));
      li.append(what, gain === null ? element('span', '', '0') : element('strong', '', `+${gain}`));
      return li;
    }));
    $('btn-level2').hidden = !lv.fromLevel1;
    $('btn-again5').hidden = lv.fromLevel1;
    progress.mark(lv.fromLevel1 ? { next: 'level2' } : null);
    showOverlay('overlay-end5');
  },

  onKey(e) {
    if (lv.revealed) return;
    if (e.key === 'Enter') submitVerse();
    else if (e.key === 'Backspace') selectSyllables(lv.selected.slice(0, -1));
    else if (e.key === 'Escape') selectSyllables([]);
  },
};

/* ─── Input ──────────────────────────────────────────────────────────────── */
$('lv-tiles').addEventListener('click', e => {
  const tile = e.target.closest('.tile');
  if (tile && !tile.disabled && session.running) selectSyllables(toggled(lv.selected, Number(tile.dataset.idx)));
});
$('lv-current').addEventListener('click', e => {
  const letter = e.target.closest('.letter');
  if (letter) selectSyllables(lv.selected.filter((_, pos) => pos !== Number(letter.dataset.pos)));
});
$('lv-clear').addEventListener('click', () => selectSyllables([]));
$('lv-submit').addEventListener('click', submitVerse);
$('lv-next').addEventListener('click', nextVerse);
