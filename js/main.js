/* Start screen, navigation between levels, and events shared by all levels. */

const LEVEL_NAMES = Object.fromEntries([level1, level2, level3, level4].map(level => [level.id, level.name]));

function showStart() {
  const best = [['L\'Escalada', store.get('best', 0)], ['Partida completa', store.get('bestTotal', 0)]]
    .filter(([, points]) => points > 0);
  $('start-best').textContent = best.length
    ? `Rècords: ${best.map(([label, points]) => `${label} ${points}`).join(' · ')}` : '';

  const today = daily.today();
  const result = daily.result();
  const done = result?.day === today;
  const streak = result && result.day >= today - 1 ? result.streak : 0;
  $('daily-date').textContent = daily.label(today);
  $('daily-text').textContent = done
    ? `Fet: ${plural(result.points, 'punt', 'punts')}. Comparteix-ho.`
    : 'La mateixa partida per a tothom, un sol intent.';
  $('daily-streak').textContent = streak > 1 ? `${streak} dies seguits` : '';
  const saved = progress.load();
  $('btn-continue').hidden = !saved;
  if (saved) $('continue-text').textContent = LEVEL_NAMES[saved.where.play ?? saved.where.next];
  // One primary button at a time: an unfinished game comes first.
  $('btn-start').classList.toggle('btn-primary', !saved);
  showOverlay('overlay-start');
}

/* Opens the introduction of the level that follows the one just finished. */
function goToNext(id) {
  if (id === 'level2') level2.chooseTopic(l1.score);
  else if (id === 'level3') level3.intro(l2.purse, l2.fromLevel1);
  else level4.intro(l3.purse, l3.fromLevel1);
}

function renderSound() {
  for (const el of document.querySelectorAll('.btn-sound')) {
    el.textContent = sound.on ? 'So: activat' : 'So: desactivat';
    el.setAttribute('aria-pressed', sound.on);
  }
}

/* Buttons that begin a new game with random puzzles. */
for (const [id, begin] of Object.entries({
  'btn-start': () => level1.start(),
  'btn-start1': () => level1.start(),
  'btn-start2': () => level2.chooseTopic(),
  'btn-start3': () => level3.intro(),
  'btn-start4': () => level4.intro(),
  'btn-again': () => level1.start(),
  'btn-lost': () => level1.start(),
  'btn-rematch': () => level3.intro(),
  'btn-new': () => level1.start(),
})) $(id).addEventListener('click', () => { deal.reset(); begin(); });

/* Buttons that carry the current game on to its next round. */
for (const id of ['level2', 'level3', 'level4']) $(`btn-${id}`).addEventListener('click', () => goToNext(id));
$('btn-continue').addEventListener('click', () => progress.restore());
$('btn-final').addEventListener('click', () => level4.start());

$('btn-daily').addEventListener('click', () => {
  const today = daily.today();
  const result = daily.result();
  if (result?.day === today) { share(result.text, $('daily-text')); return; }
  if (progress.load()?.deal.day === today) { progress.restore(); return; } // a single try
  deal.reset(today);
  level1.start();
});
for (const el of document.querySelectorAll('.btn-home')) el.addEventListener('click', showStart);
for (const el of document.querySelectorAll('.btn-sound')) {
  el.addEventListener('click', () => { sound.toggle(); renderSound(); });
}

$('btn-pause').addEventListener('click', () => session.pause());
$('btn-resume').addEventListener('click', () => {
  if (!session.level.waiting?.()) session.resume();
  showOverlay(null);
});
$('btn-end').addEventListener('click', () => session.finish());
window.addEventListener('popstate', () => session.pause());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  session.pause();
  progress.leave();
});
window.addEventListener('pagehide', () => progress.leave());

document.addEventListener('keydown', e => {
  if (!session.running || e.ctrlKey || e.metaKey || e.altKey) return;
  // Enter on a focused button must press that button, not submit.
  if (e.key === 'Enter') {
    if (document.activeElement?.closest('.btn, .stat-time')) return;
    e.preventDefault();
  }
  session.level.onKey(e);
});

$('score-table').append(...[['Lletres', len => len], ['Punts', len => SCORE_TABLE[len]]].map(([label, cell]) => {
  const row = element('tr');
  row.append(element('th', '', label), ...Object.keys(SCORE_TABLE).map(len => element('td', '', String(cell(len)))));
  return row;
}));
$('ladder-note').textContent = `Troba'n una de cada longitud, de 3 a 8+, i guanyes ${LADDER_BONUS} punts extra.`;
renderSound();
showStart();
document.activeElement?.blur(); // no focus ring before the first interaction

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
