/* Repte del dia (the same full game for everyone on a given date) and sharing results. */

const daily = {
  today() {
    const d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; // local calendar day
  },

  label(day) {
    return new Date(day * 864e5).toLocaleDateString(LANG, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  },

  /* { day, points, text, streak } of the last finished challenge. */
  result: () => store.get('daily', null),

  finish(points, text) {
    const prev = this.result();
    if (deal.day === null || prev?.day >= deal.day) return;
    const streak = prev?.day === deal.day - 1 ? prev.streak + 1 : 1;
    store.set('daily', { day: deal.day, points, text, streak });
  },
};

const squares = flags => flags.map(f => (f ? '🟧' : '⬜')).join('');

/* Spoiler-free summary of a full game. */
function gameSummary(points) {
  const [escalada, penjat, duel, last, verse] = T.shareNames;
  const lines = [
    deal.day === null ? T.shareTitle : T.shareDaily(daily.label(deal.day)),
    T.euros(points),
    `${escalada} ${squares(RUNGS.map(rungRight))}`,
    `${verse} ${squares(lv.results.map(r => r.gain !== null))}`,
    `${penjat} ${squares(l2.words.map(w => w.gain !== null))}`,
    `${duel} ${squares(l3.results.map(r => r.gain !== null))}`,
    `${last} ${squares(l4.rungs.map(r => r.gain !== null))}`,
  ];
  return lines.join('\n');
}

/* Called once, when a full game is over. */
function finishGame(points) {
  const text = gameSummary(points);
  daily.finish(points, text);
  return text;
}

async function share(text, button, url = location.origin + location.pathname) {
  const label = button.textContent;
  const full = `${text}\n${url}`;
  try {
    if (navigator.share) { await navigator.share({ text: full }); return; }
    await navigator.clipboard.writeText(full);
    button.textContent = T.copied;
  } catch (err) {
    if (err.name === 'AbortError') return; // closed the share sheet
    button.textContent = T.cannotShare;
  }
  setTimeout(() => { button.textContent = label; }, 2000);
}
