/* Start screen, navigation between levels, and events shared by all levels. */

const LEVEL_NAMES = Object.fromEntries([level1, verseLevel, level2, level3, level4].map(level => [level.id, level.name]));

let updateReady = false; // a newer version is installed; load it when no game is on screen

function showStart() {
  if (updateReady) { location.reload(); return; }
  online.renderButton();
  for (const [id, key] of Object.entries({
    'best-total': 'bestPot', 'best-1': 'escalada', 'best-2': 'solo.grid', 'best-3': 'solo.clues', 'best-4': 'solo.level4', 'best-5': 'solo.verse',
  })) {
    const points = store.get(key, 0);
    $(id).textContent = points > 0 ? T.best(points) : '';
  }

  const today = daily.today();
  const result = daily.result();
  const done = result?.day === today;
  const streak = result && result.day >= today - 1 ? result.streak : 0;
  $('daily-date').textContent = daily.label(today);
  $('daily-text').textContent = done
    ? T.dailyDone(T.euros(result.points))
    : progress.load(today) ? T.dailyHalf
    : T.dailyText;
  $('daily-streak').textContent = streak > 1 ? T.streak(streak) : '';
  const saved = progress.load();
  $('btn-continue').hidden = !saved;
  if (saved) $('continue-text').textContent = LEVEL_NAMES[saved.where.play ?? saved.where.next];
  // One primary button at a time: an unfinished game comes first.
  $('btn-start').classList.toggle('btn-primary', !saved);
  showOverlay('overlay-start');
}

/* Opens the introduction of the level that follows the one just finished. */
function goToNext(id) {
  if (id === 'verse') verseLevel.start(l1.score);
  else if (id === 'level2') level2.chooseTopic(lv.purse);
  else if (id === 'level3') level3.intro(l2.purse, l2.fromLevel1);
  else level4.intro(l3.purse, l3.fromLevel1);
}

function renderSound() {
  for (const el of document.querySelectorAll('.btn-sound')) {
    el.textContent = sound.on ? T.soundOn : T.soundOff;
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
  'btn-start5': () => verseLevel.start(),
  'btn-again5': () => verseLevel.start(),
  'btn-again': () => level1.start(),
  'btn-rematch': () => level3.intro(),
  'btn-again2': () => level2.chooseTopic(),
  'btn-again4': () => level4.intro(),
  'btn-new': () => level1.start(),
})) $(id).addEventListener('click', () => { deal.reset(); begin(); });

/* Buttons that carry the current game on to its next round. */
for (const id of ['verse', 'level2', 'level3', 'level4']) $(`btn-${id}`).addEventListener('click', () => goToNext(id));
$('btn-continue').addEventListener('click', () => progress.restore());
$('btn-duel').addEventListener('click', () => level3.start());
$('btn-final').addEventListener('click', () => level4.start());

$('btn-daily').addEventListener('click', () => {
  const today = daily.today();
  const result = daily.result();
  if (result?.day === today) { share(result.text, $('daily-text')); return; }
  if (progress.load(today)) { progress.restore(today); return; } // a single try
  deal.reset(today);
  level1.start();
});
for (const el of document.querySelectorAll('.btn-home')) el.addEventListener('click', showStart);
for (const el of document.querySelectorAll('.btn-sound')) {
  el.addEventListener('click', () => { sound.toggle(); renderSound(); });
}

$('btn-pause').addEventListener('click', () => { if (online.playing()) online.askLeave(); else session.pause(); });
$('btn-resume').addEventListener('click', () => {
  if (!session.level.waiting?.()) session.resume();
  showOverlay(null);
});
$('btn-end').addEventListener('click', () => session.finish());
window.addEventListener('popstate', () => { if (online.room) online.askLeave(); else session.pause(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    if (online.playing()) wakeLock.hold();
    return;
  }
  session.pause();
  progress.leave();
});
window.addEventListener('pagehide', () => progress.leave());

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const level = online.wordInPlay() ? online : session.running ? session.level : null;
  if (!level) return;
  // Enter on a focused button must press that button, not submit.
  if (e.key === 'Enter') {
    if (document.activeElement?.closest('.btn, .stat-time')) return;
    e.preventDefault();
  }
  level.onKey(e);
});

$('languages').append(...Object.entries(LANGUAGES).map(([lang, name]) => {
  const btn = element('button', 'btn', name);
  btn.lang = lang;
  btn.setAttribute('aria-pressed', lang === LANG);
  btn.addEventListener('click', () => {
    if (lang === LANG) return;
    store.set('lang', lang);
    location.reload();
  });
  return btn;
}));
renderSound();
showStart();
if (INVITE) online.openInvite(INVITE[1].toUpperCase());
document.activeElement?.blur(); // no focus ring before the first interaction

if ('serviceWorker' in navigator) {
  const isUpdate = Boolean(navigator.serviceWorker.controller); // false on the very first visit
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!isUpdate) return;
    updateReady = true;
    if (!$('overlay-start').hidden) showStart();
  });
  navigator.serviceWorker.register('sw.js').then(registration => {
    // An installed app can stay open for days: look for a new version whenever it comes back.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) registration.update().catch(() => {});
    });
  }).catch(() => {});
}
