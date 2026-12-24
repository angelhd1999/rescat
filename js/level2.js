/* Level 2, El penjat: choose a topic and spend points on letters to solve five words. */

const LEVEL2_MS = 4 * 60 * 1000;
const L2_WORDS = 5;
const L2_TOPICS_OFFERED = 3;
const L2_MIN_PURSE = 20; // a poor level 1 must still allow buying a few letters
const L2_PRACTICE_PURSE = 40; // when played without level 1
const PRICE = { consonant: 2, vowel: 3 };
// Tuned so that buying about half the letters still pays for almost every word.
const SOLVE_BASE = 15;
const SOLVE_PER_HIDDEN = 3;
const WRONG_COST = 5;
const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

const l2 = {
  fromLevel1: false,
  purse: 0,
  topic: '',
  words: [],
  index: 0,
  cells: [],         // { text, key }; key is '' for spaces, hyphens and middle dots
  bought: new Set(),
  typed: null,       // null while buying; array of letters while solving
  revealed: false,   // the answer is showing, waiting for "next"
  results: [],       // { text, gain }; gain is null when not solved
};

const isVowel = key => 'AEIOU'.includes(key);
const priceOf = key => (isVowel(key) ? PRICE.vowel : PRICE.consonant);
const hiddenCells = () => l2.cells.filter(c => c.key && !l2.bought.has(c.key));
const prize = () => SOLVE_BASE + SOLVE_PER_HIDDEN * hiddenCells().length;

/* ─── Rendering ──────────────────────────────────────────────────────────── */
function renderBoard() {
  const hidden = hiddenCells();
  const groups = [element('span', 'board-word')];
  let spoken = '';
  for (const cell of l2.cells) {
    if (cell.text === ' ') {
      groups.push(element('span', 'board-word'));
      spoken += ', espai, ';
      continue;
    }
    const pos = hidden.indexOf(cell);
    let text = cell.text;
    let className = cell.key ? 'cell' : 'cell fixed';
    if (pos >= 0 && !l2.revealed) {
      text = l2.typed?.[pos] ?? '';
      if (text) className += ' typed';
      else if (l2.typed?.length === pos) className += ' cursor';
    }
    groups.at(-1).append(element('span', className, text));
    spoken += `${text || 'buit'} `;
  }
  const board = $('l2-board');
  board.replaceChildren(...groups);
  board.style.setProperty('--n', Math.max(...groups.map(g => g.children.length)));
  board.setAttribute('aria-label', spoken);
  board.classList.toggle('solved', l2.revealed && l2.results.at(-1).gain !== null);
  board.classList.toggle('missed', l2.revealed && l2.results.at(-1).gain === null);
}

/* Updates keys in place: replacing them would drop taps when typing with two thumbs. */
function renderKeys() {
  const solving = l2.typed !== null;
  const full = solving && l2.typed.length === hiddenCells().length;
  for (const el of document.querySelectorAll('#l2-keys .key')) {
    const { key } = el.dataset;
    const bought = l2.bought.has(key);
    const hit = bought && l2.cells.some(c => c.key === key);
    el.classList.toggle('hit', hit);
    el.classList.toggle('miss', bought && !hit);
    // Bought letters are already placed (or absent), so they never belong in a gap.
    el.disabled = bought || (solving ? full : l2.purse < priceOf(key));
  }
}

function renderLevel2() {
  const solving = l2.typed !== null;
  $('score').textContent = l2.purse;
  $('l2-round').replaceChildren(element('strong', '', l2.topic), ` · Paraula ${l2.index + 1} de ${L2_WORDS}`);
  $('l2-prize').replaceChildren(...(l2.revealed ? [] : ['Si la resols ara: ', element('strong', '', `+${prize()}`)]));
  $('l2-mode').textContent = solving
    ? `Escriu les lletres que falten. Si falles, −${WRONG_COST}.`
    : `Compra lletres: consonant ${PRICE.consonant}, vocal ${PRICE.vowel}`;
  $('l2-mode').hidden = l2.revealed;
  $('l2-keys').hidden = l2.revealed;
  $('l2-buy').hidden = solving || l2.revealed;
  $('l2-solving').hidden = !solving || l2.revealed;
  $('l2-back').disabled = !l2.typed?.length;
  $('l2-submit').disabled = l2.typed?.length !== hiddenCells().length;
  $('l2-next').hidden = !l2.revealed;
  $('l2-next').textContent = l2.index + 1 < L2_WORDS ? 'Següent paraula' : 'Mira el resultat';
  renderBoard();
  renderKeys();
}

/* ─── Playing a word ─────────────────────────────────────────────────────── */
function loadWord() {
  l2.cells = [...l2.words[l2.index].toUpperCase()].map(text => {
    const key = normalise(text);
    return { text, key: /^[A-Z]$/.test(key) ? key : '' };
  });
  l2.bought = new Set();
  l2.typed = null;
  l2.revealed = false;
  $('l2-message').textContent = '';
  renderLevel2();
}

/* Shows the answer and stops the clock until the player moves on. */
function closeWord(gain) {
  l2.results.push({ text: l2.words[l2.index], gain });
  if (gain !== null) l2.purse += gain;
  l2.typed = null;
  l2.revealed = true;
  session.stop();
  renderLevel2();
  $('l2-next').focus({ preventScroll: true });
  if (gain === null) showMessage($('l2-message'), 'Aquesta se t\'ha escapat', 'err');
  else showMessage($('l2-message'), `Resolta! +${gain}`, 'ok', 'big');
}

function nextWord() {
  if (!l2.revealed) return;
  if (l2.index + 1 >= L2_WORDS) { session.finish(); return; }
  l2.index++;
  loadWord();
  session.resume();
}

function pressKey(key) {
  if (!session.running || l2.bought.has(key)) return;
  if (l2.typed) {
    if (l2.typed.length < hiddenCells().length) l2.typed.push(key);
    renderLevel2();
    return;
  }
  const price = priceOf(key);
  if (l2.purse < price) return;
  l2.purse -= price;
  l2.bought.add(key);
  const hits = l2.cells.filter(c => c.key === key).length;
  if (hiddenCells().length === 0) { closeWord(prize()); return; }
  renderLevel2();
  if (hits) {
    showMessage($('l2-message'), `${key}: ${plural(hits, 'vegada', 'vegades')}`, 'ok');
    vibrate(20);
  } else {
    wrong($('l2-message'), $('l2-board'), `No hi ha cap ${key}`);
  }
}

function setSolving(on) {
  if (!session.running) return;
  l2.typed = on ? [] : null;
  renderLevel2();
}

function eraseTyped() {
  if (!session.running || !l2.typed) return;
  l2.typed.pop();
  renderLevel2();
}

function submitSolution() {
  const hidden = hiddenCells();
  if (!session.running || l2.typed?.length !== hidden.length) return;
  if (hidden.every((cell, i) => cell.key === l2.typed[i])) {
    vibrate(20);
    closeWord(prize());
    return;
  }
  l2.purse = Math.max(0, l2.purse - WRONG_COST);
  l2.typed = [];
  renderLevel2();
  wrong($('l2-message'), $('l2-board'), `No és correcta. −${WRONG_COST}`);
}

/* ─── Level flow ─────────────────────────────────────────────────────────── */
const level2 = {
  id: 'level2',
  name: 'El penjat',

  /* purse: points from level 1, or undefined to play this level on its own. */
  chooseTopic(purse) {
    l2.fromLevel1 = purse !== undefined;
    l2.purse = Math.max(purse ?? L2_PRACTICE_PURSE, L2_MIN_PURSE);
    $('topic-purse').textContent = `Tens ${plural(l2.purse, 'punt', 'punts')} per resoldre ${L2_WORDS} paraules en ${LEVEL2_MS / 60000} minuts.`
      + (purse < L2_MIN_PURSE ? ` (Te n'hem regalat ${L2_MIN_PURSE - purse} per començar.)` : '');
    $('topic-rules').replaceChildren(...[
      ['Comprar una consonant', `−${PRICE.consonant}`],
      ['Comprar una vocal', `−${PRICE.vowel}`],
      ['Resoldre la paraula', `+${SOLVE_BASE}`],
      ['Per cada lletra encara amagada', `+${SOLVE_PER_HIDDEN}`],
      ['Resposta equivocada', `−${WRONG_COST}`],
    ].map(([label, points]) => {
      const li = element('li', '', label);
      li.append(element('strong', '', points));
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
    l2.topic = topic;
    l2.words = [];
    // A bag that refills mid-game could deal the same word twice.
    while (l2.words.length < L2_WORDS) {
      const word = deal.draw(`topic.${topic}`, TOPICS[topic], L2_WORDS);
      if (!l2.words.includes(word)) l2.words.push(word);
    }
    l2.index = 0;
    l2.results = [];
    loadWord();
    session.start(this, LEVEL2_MS);
  },

  waiting: () => l2.revealed,

  redraw() {
    $('l2-message').textContent = '';
    renderLevel2();
  },

  end() {
    for (const text of l2.words.slice(l2.results.length)) l2.results.push({ text, gain: null });
    const solved = l2.results.filter(r => r.gain !== null).length;
    // Practice games start with free points, so only full games set the record.
    if (l2.fromLevel1) recordTotal(l2.purse);
    $('btn-level3').hidden = !l2.fromLevel1;
    $('btn-again2').hidden = l2.fromLevel1;

    $('end2-title').textContent = session.remaining > 0 ? 'Fi de la prova' : 'Temps!';
    $('end2-score').textContent = l2.purse;
    $('end2-summary').textContent = `${solved} de ${L2_WORDS} paraules resoltes`
      + (l2.fromLevel1 ? '' : ` · ${recordSolo('level2', l2.purse)}`);
    $('end2-words').replaceChildren(...l2.results.map(({ text, gain }) => {
      const li = element('li', gain === null ? 'lost' : '');
      li.append(text.includes(' ') ? text : wordLink(text)); // phrases rarely have an entry
      li.append(gain === null ? element('span', '', 'No resolta') : element('strong', '', `+${gain}`));
      return li;
    }));
    progress.mark(l2.fromLevel1 ? { next: 'level3' } : null);
    showOverlay('overlay-end2');
  },

  onKey(e) {
    if (e.key === 'Enter') { if (l2.typed) submitSolution(); else setSolving(true); }
    else if (e.key === 'Backspace') eraseTyped();
    else if (e.key === 'Escape') setSolving(false);
    else {
      const key = normalise(e.key);
      if (/^[A-Z]$/.test(key)) pressKey(key);
    }
  },
};

/* ─── Input ──────────────────────────────────────────────────────────────── */
$('l2-keys').append(...KEY_ROWS.map(row => {
  const rowEl = element('div', 'key-row');
  for (const key of row) {
    const el = element('button', isVowel(key) ? 'key vowel' : 'key', key);
    el.dataset.key = key;
    rowEl.append(el);
  }
  return rowEl;
}));
$('l2-keys').addEventListener('click', e => {
  const key = e.target.closest('.key');
  if (key && !key.disabled) pressKey(key.dataset.key);
});
$('l2-solve').addEventListener('click', () => setSolving(true));
$('l2-cancel').addEventListener('click', () => setSolving(false));
$('l2-back').addEventListener('click', eraseTyped);
$('l2-submit').addEventListener('click', submitSolution);
$('l2-pass').addEventListener('click', () => { if (session.running) closeWord(null); });
$('l2-next').addEventListener('click', nextWord);
