/*
 * El penjat: a grid of seven words on one topic, from 3 to 9 letters. One minute to buy letters for the
 * whole grid with the points won so far, and one more to solve the words, which pay in euros.
 */

const L2_BUY_MS = 60 * 1000;
const L2_SOLVE_MS = 60 * 1000;
const L2_LENGTHS = [3, 4, 5, 6, 7, 8, 9];
const L2_TOPICS_OFFERED = 4;
const L2_MIN_PURSE = 60; // poor first rounds must still allow buying a few letters
const L2_PRACTICE_PURSE = 120; // when played on its own
const PRICES = [['AEIOU', 30], ['CLNRST', 20], ['BDFGMPV', 15], ['', 10]]; // the last one is for the other letters
const KEY_ROWS = ['QWERTYUIOP', `ASDFGHJKL${T.extraLetters}`, 'ZXCVBNM'];

const l2 = {
  fromLevel1: false,
  phase: 'buy',      // 'buy', 'ready' (clock stopped before solving) or 'solve'
  points: 0,         // left to spend
  purse: 0,          // euros
  topic: '',
  words: [],         // { text, keys, gain }; gain is null until solved
  index: 0,          // the word being solved
  bought: new Set(),
  typed: [],
};

const isVowel = key => 'AEIOU'.includes(key);
const priceOf = key => PRICES.find(([letters]) => !letters || letters.includes(key))[1];
const euroPrize = length => 5 * length; // 15 € for 3 letters, 45 € for 9
const hiddenKeys = word => word.keys.filter(key => !l2.bought.has(key));
const unsolved = () => l2.words.filter(word => word.gain === null);

/* ─── Rendering ──────────────────────────────────────────────────────────── */
function renderBoard() {
  $('l2-board').replaceChildren(...l2.words.map((word, i) => {
    const solved = word.gain !== null;
    const now = l2.phase === 'solve' && i === l2.index && !solved;
    const row = element('div', solved ? 'grid-row solved' : now ? 'grid-row now' : 'grid-row');
    let hidden = 0;
    let spoken = '';
    const letters = [...word.text.toUpperCase()].filter(ch => ch !== '·');
    row.append(...word.keys.map((key, at) => {
      let text = '';
      let className = 'cell';
      if (solved || l2.bought.has(key)) text = letters[at];
      else {
        if (now) {
          text = l2.typed[hidden] ?? '';
          if (text) className += ' typed';
          else if (l2.typed.length === hidden) className += ' cursor';
        }
        hidden++;
      }
      spoken += `${text || T.blank} `;
      return element('span', className, text);
    }), element('span', 'grid-prize', `${euroPrize(word.keys.length)} €`));
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', spoken);
    return row;
  }));
}

/* Updates keys in place: replacing them would drop taps when typing with two thumbs. */
function renderKeys() {
  const buying = l2.phase === 'buy';
  for (const el of document.querySelectorAll('#l2-keys .key')) {
    const { key } = el.dataset;
    const bought = l2.bought.has(key);
    const hit = bought && l2.words.some(word => word.keys.includes(key));
    el.classList.toggle('hit', hit);
    el.classList.toggle('miss', bought && !hit);
    el.lastChild.hidden = !buying;
    el.disabled = bought || (buying && l2.points < priceOf(key)); // bought letters never belong in a gap
  }
}

function renderLevel2() {
  const { phase } = l2;
  $('score').textContent = phase === 'buy' ? l2.points : T.euros(l2.purse);
  $('l2-round').replaceChildren(element('strong', '', l2.topic));
  $('l2-mode').textContent = phase === 'buy' ? T.buyLetters : phase === 'ready' ? T.readyToSolve : T.solveHelp;
  $('l2-keys').hidden = $('l2-message').hidden = phase === 'ready';
  $('l2-solving').hidden = phase !== 'solve';
  $('l2-solve').hidden = phase === 'solve';
  $('l2-solve').classList.toggle('btn-primary', phase === 'ready');
  $('l2-back').disabled = !l2.typed.length;
  $('l2-pass').disabled = unsolved().length < 2;
  renderBoard();
  renderKeys();
}

/* ─── Buying ─────────────────────────────────────────────────────────────── */
function buy(key) {
  const price = priceOf(key);
  if (l2.bought.has(key) || l2.points < price) return;
  l2.points -= price;
  l2.bought.add(key);
  const hits = l2.words.flatMap(word => word.keys).filter(k => k === key).length;
  renderLevel2();
  if (hits) {
    showMessage($('l2-message'), T.hits(key, hits), 'ok');
    vibrate(20);
  } else wrong($('l2-message'), $('l2-board'), T.noLetter(key));
}

/* ─── Solving ────────────────────────────────────────────────────────────── */
function startSolving() {
  l2.phase = 'solve';
  l2.typed = [];
  // Words with every letter in sight are already solved.
  for (const word of l2.words) if (!hiddenKeys(word).length) solveWord(word);
  l2.index = Math.max(0, l2.words.findIndex(word => word.gain === null));
  session.start(level2, L2_SOLVE_MS);
  level2.redraw();
  if (!unsolved().length) session.finish();
}

function solveWord(word) {
  word.gain = euroPrize(word.keys.length);
  l2.purse += word.gain;
}

/* The following word still to solve, going round the grid. */
function nextUnsolved() {
  const n = l2.words.length;
  for (let step = 1; step <= n; step++) {
    const i = (l2.index + step) % n;
    if (l2.words[i].gain === null) { l2.index = i; break; }
  }
  l2.typed = [];
}

/* There is no confirm button: the last letter submits the word. Wrong guesses are free. */
function typeKey(key) {
  if (l2.bought.has(key)) return;
  const word = l2.words[l2.index];
  const hidden = hiddenKeys(word);
  l2.typed.push(key);
  if (l2.typed.length < hidden.length) { renderLevel2(); return; }
  if (hidden.every((k, i) => k === l2.typed[i])) {
    solveWord(word);
    vibrate(20);
    if (!unsolved().length) { renderLevel2(); session.finish(); return; }
    nextUnsolved();
    renderLevel2();
    showMessage($('l2-message'), `${word.text}! ${T.solved(word.gain)}`, 'ok');
    return;
  }
  l2.typed = [];
  renderLevel2();
  wrong($('l2-message'), $('l2-board').children[l2.index], T.notRight);
}

function pressKey(key) {
  if (!session.running) return;
  if (l2.phase === 'buy') buy(key);
  else typeKey(key);
}

function eraseTyped() {
  if (!session.running || l2.phase !== 'solve') return;
  l2.typed.pop();
  renderLevel2();
}

function skipWord() {
  if (!session.running || l2.phase !== 'solve') return;
  nextUnsolved();
  renderLevel2();
}

/* ─── Level flow ─────────────────────────────────────────────────────────── */
const level2 = {
  id: 'level2',
  name: T.names[1],
  urgentMs: 15 * 1000,

  /* points: those of the rounds before, or undefined to play this round on its own. */
  chooseTopic(points) {
    l2.fromLevel1 = points !== undefined;
    l2.points = Math.max(points ?? L2_PRACTICE_PURSE, L2_MIN_PURSE);
    $('topic-purse').textContent = T.topicPurse(l2.points)
      + (points < L2_MIN_PURSE ? T.topicGift(L2_MIN_PURSE - points) : '');
    $('topic-rules').replaceChildren(...[...PRICES.map(([, price]) => `−${price}`), `${euroPrize(3)}–${euroPrize(9)} €`].map((text, i) => {
      const li = element('li', '', T.rules[i]);
      li.append(element('strong', '', text));
      return li;
    }));
    $('topic-list').replaceChildren(...shuffle(Object.keys(TOPICS), deal.random('topics')).slice(0, L2_TOPICS_OFFERED).map(topic => {
      const btn = element('button', 'btn btn-wide', topic);
      btn.addEventListener('click', () => this.start(topic));
      return btn;
    }));
    showOverlay('overlay-topic');
    $('overlay-topic').scrollTop = 0;
  },

  start(topic) {
    this.load(topic, L2_LENGTHS.map(length =>
      deal.draw(`topic.${topic}.${length}`, TOPICS[topic].filter(word => normalise(word).length === length))));
    session.start(this, L2_BUY_MS);
  },

  load(topic, words) {
    Object.assign(l2, { topic, phase: 'buy', purse: 0, index: 0, typed: [], bought: new Set() });
    l2.words = words.map(text => ({ text, keys: [...normalise(text)], gain: null }));
    this.redraw();
  },

  waiting: () => l2.phase === 'ready',

  redraw() {
    $('l2-message').textContent = '';
    renderLevel2();
  },

  /* The end of the first minute leads to the second; quitting (time left) goes to the results. */
  end() {
    if (session.remaining === 0 && l2.phase === 'buy') {
      l2.phase = 'ready';
      renderLevel2();
      $('l2-solve').focus({ preventScroll: true });
      return;
    }
    $('btn-level3').hidden = !l2.fromLevel1;
    $('btn-again2').hidden = l2.fromLevel1;
    $('end2-title').textContent = unsolved().length ? (session.remaining > 0 ? T.roundOver : T.timeUp) : T.gridDone;
    showPoints('end2', l2.purse, true);
    $('end2-summary').textContent = T.wordsSolved(l2.words.length - unsolved().length, l2.words.length)
      + (l2.fromLevel1 ? '' : ` · ${recordSolo('grid', l2.purse)}`);
    $('end2-words').replaceChildren(...l2.words.map(({ text, gain }) => {
      const li = element('li', gain === null ? 'lost' : '');
      li.append(wordLink(text), gain === null ? element('span', '', T.unsolved) : element('strong', '', `+${T.euros(gain)}`));
      return li;
    }));
    progress.mark(l2.fromLevel1 ? { next: 'level3' } : null);
    showOverlay('overlay-end2');
  },

  onKey(e) {
    if (e.key === 'Enter') skipWord();
    else if (e.key === 'Backspace') eraseTyped();
    else {
      const key = normalise(e.key);
      if (/^[A-ZÑ]$/.test(key)) pressKey(key);
    }
  },
};

/* ─── Input ──────────────────────────────────────────────────────────────── */
$('l2-keys').append(...KEY_ROWS.map(row => {
  const rowEl = element('div', 'key-row');
  for (const key of row) {
    const el = element('button', isVowel(key) ? 'key vowel' : 'key', key);
    el.append(element('small', '', priceOf(key)));
    el.dataset.key = key;
    rowEl.append(el);
  }
  return rowEl;
}));
$('l2-keys').addEventListener('click', e => {
  const key = e.target.closest('.key');
  if (key && !key.disabled) pressKey(key.dataset.key);
});
$('l2-solve').addEventListener('click', startSolving);
$('l2-back').addEventListener('click', eraseTyped);
$('l2-pass').addEventListener('click', skipWord);
