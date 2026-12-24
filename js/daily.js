/* Repte del dia (the same full game for everyone on a given date) and sharing results. */

const daily = {
  today() {
    const d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; // local calendar day
  },

  label(day) {
    return new Date(day * 864e5).toLocaleDateString('ca', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  },

  /* { day, points, text, streak } of the last finished challenge. */
  result: () => store.get('daily', null),

  finish(points, text) {
    const prev = this.result();
    if (deal.day === null || prev?.day === deal.day) return;
    const streak = prev?.day === deal.day - 1 ? prev.streak + 1 : 1;
    store.set('daily', { day: deal.day, points, text, streak });
  },
};

const squares = flags => flags.map(f => (f ? '🟧' : '⬜')).join('');

/* Spoiler-free summary of a full game. */
function gameSummary(points, final) {
  const lines = [
    deal.day === null ? 'Rescat' : `Rescat · Repte del ${daily.label(deal.day)}`,
    plural(points, 'punt', 'punts'),
    `Escalada ${squares(RUNGS.map(r => l1.rungs.has(r)))}`,
    `Penjat ${squares(l2.results.map(r => r.gain !== null))}`,
    `Duel ${squares(l3.rounds.map(r => r.won))} (${l3.rival.name})`,
  ];
  if (final) lines.push(`Final ${l4.rungs.map(r => (r.gain === null ? '⬜' : r.gain ? '🟧' : '🛟')).join('')}`);
  return lines.join('\n');
}

/* Called once, when a full game is over: after a lost duel or after the final. */
function finishGame(points, final) {
  const text = gameSummary(points, final);
  daily.finish(points, text);
  return text;
}

async function share(text, button) {
  const label = button.textContent;
  const full = `${text}\n${location.origin}${location.pathname}`;
  try {
    if (navigator.share) { await navigator.share({ text: full }); return; }
    await navigator.clipboard.writeText(full);
    button.textContent = 'Copiat!';
  } catch (err) {
    if (err.name === 'AbortError') return; // closed the share sheet
    button.textContent = 'No s\'ha pogut compartir';
  }
  setTimeout(() => { button.textContent = label; }, 2000);
}
