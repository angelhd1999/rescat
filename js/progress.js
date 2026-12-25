/*
 * Keeps an unfinished game in storage, because phones close background pages without warning.
 * The daily challenge has its own slot, so playing something else never discards it.
 * Saved as { where, remaining, deal, l1, lv, l2, l3, l4 }; where is { play: level id } or { next: level id }.
 */
const progress = {
  VERSION: 3, // raise it when saved games of the previous version could not be continued

  /* Call when a level begins ({ play }), ends with another to come ({ next }), or the game is over (null). */
  mark(where) {
    this.where = where;
    if (where) this.save();
    else store.set(this.slot(), null);
  },
  where: null,
  slot: () => (deal.day === null ? 'game' : 'dailyGame'),

  save() {
    const state = { v: this.VERSION, where: this.where, remaining: session.remaining, deal: { day: deal.day, counts: deal.counts }, l1, lv, l2, l3, l4 };
    store.set(this.slot(), JSON.stringify(state, (_, value) => {
      if (value instanceof Set) return { $set: [...value] };
      if (value instanceof Map) return { $map: [...value] };
      return value;
    }));
  },

  /* Leaving the page: only a level in play has changed since the last mark. */
  leave() {
    if (this.where?.play && (!$('game').inert || !$('overlay-pause').hidden)) this.save();
  },

  /* The unfinished game: of the given daily challenge, or the normal one. */
  load(day = null) {
    try {
      const state = JSON.parse(store.get(day === null ? 'game' : 'dailyGame', 'null'), (_, value) => {
        if (value?.$set) return new Set(value.$set);
        if (value?.$map) return new Map(value.$map);
        return value;
      });
      return state?.v === this.VERSION && state.where && state.deal.day === day ? state : null;
    } catch { return null; }
  },

  restore(day = null) {
    const state = this.load(day);
    if (!state) return;
    Object.assign(deal, state.deal);
    Object.assign(l1, state.l1);
    Object.assign(lv, state.lv);
    Object.assign(l2, state.l2);
    Object.assign(l3, state.l3);
    Object.assign(l4, state.l4);
    this.where = state.where;
    if (state.where.next) goToNext(state.where.next);
    else session.reopen({ level1, verse: verseLevel, level2, level3, level4 }[state.where.play], state.remaining);
  },
};
