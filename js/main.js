/* Start screen, navigation between levels, and events shared by all levels. */

function showStart() {
  const best = [['L\'Escalada', store.get('best', 0)], ['Partida completa', store.get('bestTotal', 0)]]
    .filter(([, points]) => points > 0);
  $('start-best').textContent = best.length
    ? `Rècords: ${best.map(([label, points]) => `${label} ${points}`).join(' · ')}` : '';
  showOverlay('overlay-start');
}

$('btn-start').addEventListener('click', () => level1.start());
$('btn-start1').addEventListener('click', () => level1.start());
$('btn-start2').addEventListener('click', () => level2.chooseTopic());
$('btn-again').addEventListener('click', () => level1.start());
$('btn-level2').addEventListener('click', () => level2.chooseTopic(l1.score));
$('btn-start3').addEventListener('click', () => level3.intro());
$('btn-start4').addEventListener('click', () => level4.intro());
$('btn-level3').addEventListener('click', () => level3.intro(l2.purse, l2.fromLevel1));
$('btn-level4').addEventListener('click', () => level4.intro(l3.purse, l3.fromLevel1));
$('btn-lost').addEventListener('click', () => level1.start());
$('btn-rematch').addEventListener('click', () => level3.intro());
$('btn-final').addEventListener('click', () => level4.start());
$('btn-new').addEventListener('click', () => level1.start());
for (const el of document.querySelectorAll('.btn-home')) el.addEventListener('click', showStart);

$('btn-pause').addEventListener('click', () => session.pause());
$('btn-resume').addEventListener('click', () => { session.resume(); showOverlay(null); });
$('btn-end').addEventListener('click', () => session.finish());
document.addEventListener('visibilitychange', () => { if (document.hidden) session.pause(); });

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
showStart();
document.activeElement?.blur(); // no focus ring before the first interaction

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
