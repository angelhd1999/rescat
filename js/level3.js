/* Level 3, El duel: race the computer to the longest word. First to three rounds wins. */

const L3_ROUND_MS = 30 * 1000;
const L3_TO_WIN = 3;
const L3_MIN_LENGTH = 4;

/*
 * Each step is a word the computer finds: its length, the time window in seconds, and how likely it is.
 * Windows must not overlap, so its words only get longer. The first step always happens, so a round
 * always has a winner.
 */
const RIVALS = [
  { name: 'Aprenent', bonus: 10, steps: [[4, 8, 13, 1], [5, 17, 27, .6]] },
  { name: 'Expert', bonus: 20, steps: [[5, 7, 12, 1], [6, 15, 25, .7]] },
  { name: 'Campió', bonus: 40, steps: [[5, 4, 7, 1], [6, 9, 14, .9], [7, 16, 23, .6], [8, 24, 29, .25]] },
];

const l3 = {
  fromLevel1: false,
  purse: 0,
  rival: RIVALS[0],
  base: '',
  order: [],
  selected: [],
  plan: [],         // computer's words still to come: { word, at }, at = ms into the round
  you: null,        // best word so far: { word, at }
  cpu: null,
  revealed: false,
  summary: '',      // text to share when the game ends here
  rounds: [],       // { base, you, cpu, won, gain }
};

const roundsWon = won => l3.rounds.filter(r => r.won === won).length;
const elapsedL3 = () => L3_ROUND_MS - session.remaining;
const spelling = key => DICTIONARY.get(key).text;

/* Longer wins; between equal lengths, the earlier one. */
function beats(a, b) {
  if (!a || !b) return Boolean(a);
  return a.word.length > b.word.length || (a.word.length === b.word.length && a.at < b.at);
}

/* The computer only plays everyday words, the same ones level 1 may suggest. */
function planRival(base, steps, random = Math.random) {
  const byLength = new Map();
  for (const [key, { common }] of DICTIONARY) {
    if (!common || !canForm(key, base)) continue;
    if (!byLength.has(key.length)) byLength.set(key.length, []);
    byLength.get(key.length).push(key);
  }
  const plan = [];
  for (const [length, from, to, chance] of steps) {
    const words = byLength.get(length);
    if (!words || random() >= chance) continue;
    plan.push({
      word: words[Math.floor(random() * words.length)],
      at: (from + random() * (to - from)) * 1000,
    });
  }
  return plan;
}

/* ─── Rendering ──────────────────────────────────────────────────────────── */
function sideRow(name, best, wins, leading, masked) {
  const row = element('div', leading ? 'side leading' : 'side');
  const who = element('div');
  const pips = element('div', 'pips');
  pips.setAttribute('role', 'img');
  pips.setAttribute('aria-label', plural(wins, 'ronda guanyada', 'rondes guanyades'));
  for (let i = 0; i < L3_TO_WIN; i++) pips.append(element('span', i < wins ? 'pip won' : 'pip'));
  who.append(element('div', 'side-name', name), pips);

  const word = element('div', 'side-word');
  if (best && masked) {
    const blocks = element('span', 'masked');
    blocks.append(...[...best.word].map(() => element('i')));
    word.append(blocks);
  } else if (best) word.append(spelling(best.word));
  word.append(element('small', '', best ? `${best.word.length} lletres` : 'Encara res'));
  row.append(who, word);
  return row;
}

function renderDuel() {
  $('score').textContent = l3.purse;
  const youLead = beats(l3.you, l3.cpu);
  $('l3-duel').replaceChildren(
    sideRow('Tu', l3.you, roundsWon(true), youLead, false),
    sideRow(l3.rival.name, l3.cpu, roundsWon(false), Boolean(l3.cpu) && !youLead, !l3.revealed),
  );
  for (const id of ['l3-current', 'l3-tiles', 'l3-controls']) $(id).hidden = l3.revealed;
  for (const id of ['l3-reveal', 'l3-next']) $(id).hidden = !l3.revealed;
}

function selectL3(selected) {
  l3.selected = selected;
  syncTiles($('l3-tiles'), $('l3-current'), l3.base, selected);
  $('l3-clear').disabled = selected.length === 0;
  $('l3-submit').disabled = selected.length < L3_MIN_LENGTH;
}

function shuffleL3() {
  shuffle(l3.order);
  buildTiles($('l3-tiles'), l3.base, l3.order);
  selectL3(l3.selected);
}

/* ─── Playing a round ────────────────────────────────────────────────────── */
function startRound() {
  // Letters already seen in level 1 of this game would be an unfair head start.
  do l3.base = deal.draw('duel', BASE_WORDS, 2 * L3_TO_WIN); while (l3.fromLevel1 && l3.base === l1.base);
  l3.order = [...l3.base].map((_, i) => i);
  l3.selected = [];
  l3.plan = planRival(l3.base, l3.rival.steps, deal.random(`rival.${l3.rounds.length}`));
  l3.you = null;
  l3.cpu = null;
  l3.revealed = false;
  session.start(level3, L3_ROUND_MS);
  level3.redraw();
}

function submitL3() {
  if (!session.running || l3.selected.length === 0) return;
  session.tick(); // settle the computer's words up to this instant
  if (!session.running) return;
  const word = l3.selected.map(i => l3.base[i]).join('');
  let error = null;
  if (word.length < L3_MIN_LENGTH) error = `Mínim ${L3_MIN_LENGTH} lletres`;
  else if (!DICTIONARY.has(word)) error = 'No és al diccionari';
  else if (l3.you && word.length <= l3.you.word.length) error = 'Ha de ser més llarga que la que tens';
  if (error) {
    wrong($('l3-message'), $('l3-current'), error);
    return;
  }
  l3.you = { word, at: elapsedL3() };
  vibrate(20);
  selectL3([]);
  if (word.length === l3.base.length) { closeRound(); return; }
  renderDuel();
  showMessage($('l3-message'), beats(l3.you, l3.cpu) ? 'Vas al davant!' : 'Encara et guanya', 'ok');
}

function renderRoundLabels() {
  const number = l3.rounds.length + (l3.revealed ? 0 : 1);
  $('l3-round').textContent = `Ronda ${number} · ${L3_TO_WIN} guanyades per passar`;
  $('l3-base').textContent = spelling(l3.base);
  const over = Math.max(roundsWon(true), roundsWon(false)) === L3_TO_WIN;
  $('l3-next').textContent = over ? 'Mira el resultat' : 'Següent ronda';
}

function closeRound() {
  session.stop();
  const { base, you, cpu } = l3;
  const won = beats(you, cpu);
  const gain = won ? SCORE_TABLE[you.word.length] : 0;
  l3.rounds.push({ base, you, cpu, won, gain });
  l3.purse += gain;
  l3.revealed = true;
  renderRoundLabels();
  renderDuel();
  $('l3-next').focus({ preventScroll: true });
  if (won) showMessage($('l3-message'), `Ronda per a tu! +${gain}`, 'ok', 'big');
  else showMessage($('l3-message'), `Ronda per a l'ordinador`, 'err');
}

/* ─── Level flow ─────────────────────────────────────────────────────────── */
const level3 = {
  id: 'level3',
  name: 'El duel',
  urgentMs: 10 * 1000,

  /* Without arguments, plays the duel on its own from zero points. */
  intro(purse = 0, fromLevel1 = false) {
    l3.fromLevel1 = fromLevel1;
    l3.purse = purse;
    $('duel-purse').textContent = fromLevel1
      ? `Portes ${plural(purse, 'punt', 'punts')}. Si perds, la partida s'acaba aquí.`
      : 'Fes la paraula més llarga.';
    $('duel-rivals').replaceChildren(...RIVALS.map(rival => {
      const btn = element('button', 'btn round-btn');
      const title = element('strong', '', rival.name);
      title.append(element('span', '', `+${rival.bonus} si guanyes`));
      const { wins, played } = tally.get(rival.name);
      btn.append(title, played ? `L'has guanyat ${wins} de ${plural(played, 'cop', 'cops')}` : 'Encara no hi has jugat');
      btn.addEventListener('click', () => this.start(rival));
      return btn;
    }));
    showOverlay('overlay-duel');
  },

  start(rival) {
    l3.rival = rival;
    l3.rounds = [];
    startRound();
  },

  waiting: () => l3.revealed,

  redraw() {
    renderRoundLabels();
    $('l3-message').textContent = '';
    shuffleL3();
    renderDuel();
  },

  onTick() {
    let found = false;
    while (l3.plan.length && l3.plan[0].at <= elapsedL3()) {
      l3.cpu = l3.plan.shift();
      found = true;
    }
    if (!found) return;
    if (l3.cpu.word.length === l3.base.length) { closeRound(); return; }
    sound.play('rival');
    renderDuel();
  },

  /* Time up closes the round; quitting (time left) concedes the duel. */
  end() {
    if (session.remaining === 0 && !l3.revealed) { closeRound(); return; }
    this.showResult();
  },

  showResult() {
    const won = roundsWon(true) === L3_TO_WIN;
    tally.add(l3.rival.name, won);
    if (won) l3.purse += l3.rival.bonus;
    const record = l3.fromLevel1 && recordTotal(l3.purse);

    $('end3-title').textContent = !won ? 'Has perdut el duel' : l3.fromLevel1 ? 'Passes a la final!' : 'Has guanyat el duel!';
    $('end3-score').textContent = l3.purse;
    $('end3-summary').textContent = [
      `${roundsWon(true)} a ${roundsWon(false)} contra ${l3.rival.name}`,
      won ? `+${l3.rival.bonus} per guanyar` : '',
      l3.fromLevel1 ? (record ? 'Nou rècord!' : '') : recordSolo('level3', l3.purse),
    ].filter(Boolean).join(' · ');
    $('end3-rounds').replaceChildren(...l3.rounds.map(r => {
      const word = best => (best ? wordLink(spelling(best.word)) : '—');
      const pair = element('span');
      pair.append(word(r.you), ' contra ', word(r.cpu));
      const li = element('li', r.won ? '' : 'lost');
      li.append(pair);
      li.append(r.won ? element('strong', '', `+${r.gain}`) : element('span', '', 'Perduda'));
      return li;
    }));
    const over = l3.fromLevel1 && !won;
    if (over) l3.summary = finishGame(l3.purse, false);
    progress.mark(won && l3.fromLevel1 ? { next: 'level4' } : null);
    $('btn-share3').hidden = !over;
    sound.play(won ? 'big' : 'lose');
    $('btn-level4').hidden = !won || !l3.fromLevel1;
    $('btn-lost').hidden = won || !l3.fromLevel1;
    $('btn-rematch').hidden = l3.fromLevel1;
    showOverlay('overlay-end3');
  },

  onKey(e) {
    if (e.key === 'Enter') submitL3();
    else if (e.key === 'Backspace') selectL3(l3.selected.slice(0, -1));
    else if (e.key === 'Escape') selectL3([]);
    else {
      const key = normalise(e.key);
      const idx = l3.order.find(i => l3.base[i] === key && !l3.selected.includes(i));
      if (idx !== undefined) selectL3(toggled(l3.selected, idx));
    }
  },
};

/* ─── Input ──────────────────────────────────────────────────────────────── */
$('l3-tiles').addEventListener('click', e => {
  const tile = e.target.closest('.tile');
  if (tile && session.running) selectL3(toggled(l3.selected, Number(tile.dataset.idx)));
});
$('l3-current').addEventListener('click', e => {
  const letter = e.target.closest('.letter');
  if (letter) selectL3(l3.selected.filter((_, pos) => pos !== Number(letter.dataset.pos)));
});
$('l3-clear').addEventListener('click', () => selectL3([]));
$('l3-shuffle').addEventListener('click', shuffleL3);
$('l3-submit').addEventListener('click', submitL3);
$('btn-share3').addEventListener('click', e => share(l3.summary, e.currentTarget));
$('l3-next').addEventListener('click', () => {
  if (Math.max(roundsWon(true), roundsWon(false)) === L3_TO_WIN) level3.showResult();
  else startRound();
});
