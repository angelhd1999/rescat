/*
 * Keeps an unfinished game in storage, because phones close background pages without warning.
 * Saved as { where, remaining, deal, l1..l4 }; where is { play: level id } or { next: level id }.
 */
const progress = {
  VERSION: 1,

  /* Call when a level begins ({ play }), ends with another to come ({ next }), or the game is over (null). */
  mark(where) {
    this.where = where;
    if (where) this.save();
    else store.set('game', null);
  },
  where: null,

  save() {
    const state = { v: this.VERSION, where: this.where, remaining: session.remaining, deal: { day: deal.day, counts: deal.counts }, l1, l2, l3, l4 };
    store.set('game', JSON.stringify(state, (_, value) => {
      if (value instanceof Set) return { $set: [...value] };
      if (value instanceof Map) return { $map: [...value] };
      return value;
    }));
  },

  /* Leaving the page: only a level in play has changed since the last mark. */
  leave() {
    if (this.where?.play && (!$('game').inert || !$('overlay-pause').hidden)) this.save();
  },

  load() {
    try {
      const state = JSON.parse(store.get('game', 'null'), (_, value) => {
        if (value?.$set) return new Set(value.$set);
        if (value?.$map) return new Map(value.$map);
        return value;
      });
      return state?.v === this.VERSION && state.where ? state : null;
    } catch { return null; }
  },

  restore() {
    const state = this.load();
    if (!state) return;
    Object.assign(deal, state.deal);
    Object.assign(l1, state.l1);
    Object.assign(l2, state.l2);
    Object.assign(l3, state.l3);
    Object.assign(l4, state.l4);
    this.where = state.where;
    if (state.where.next) goToNext(state.where.next);
    else session.reopen({ level1, level2, level3, level4 }[state.where.play], state.remaining);
  },
};
