/* Word sources for each language, reduced to plain word forms. */
import { readFileSync } from 'node:fs';

/** Tile form: upper case, no accents, no middle dot; Ñ stays. Must match normalise() in js/core.js. */
export const normalise = s =>
  s.toUpperCase().normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f\u00b7]/g, '').normalize('NFC');

/* Lower-case only (drops proper nouns), no clitics (hyphen/apostrophe), at least one vowel. */
const PLAYABLE = /^[a-zàáèéíïòóúüñç·]+$/;
const VOWEL = /[aeiouyàáèéíïòóúü]/;
const playable = word => PLAYABLE.test(word) && VOWEL.test(word);

/** Expands a Hunspell .dic/.aff pair. Calls visit(form, headword, flags) for every playable form. */
function eachHunspellForm(dicPath, affPath, visit) {
  const aff = readFileSync(affPath, 'utf8');
  const longFlags = /^FLAG long/m.test(aff);
  const split = flags => (longFlags ? flags.match(/../g) ?? [] : [...flags]);
  const rules = { SFX: new Map(), PFX: new Map() };
  for (const line of aff.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (!rules[p[0]] || p.length < 5) continue; // the 4-field lines are group headers
    const [kind, flag, strip, add, cond] = p;
    if (!rules[kind].has(flag)) rules[kind].set(flag, []);
    const [text, more = ''] = add.split('/');
    rules[kind].get(flag).push({
      strip: strip === '0' ? '' : strip,
      add: text === '0' ? '' : text,
      more: split(more),
      cond: new RegExp(kind === 'SFX' ? `${cond}$` : `^${cond}`),
    });
  }
  const suffixed = (word, flags) => flags.flatMap(flag => (rules.SFX.get(flag) ?? [])
    .filter(r => r.cond.test(word) && word.endsWith(r.strip))
    .map(r => ({ form: word.slice(0, word.length - r.strip.length) + r.add, more: r.more })));

  for (const line of readFileSync(dicPath, 'utf8').split('\n').slice(1)) {
    const [head, flagText = ''] = line.trim().split(/[/\s]/);
    if (!head) continue;
    const flags = split(flagText);
    if (longFlags && flags.includes('ZZ')) continue; // FORBIDDENWORD in the Catalan file
    const forms = new Set([head]);
    for (const { form, more } of suffixed(head, flags)) {
      forms.add(form);
      for (const second of suffixed(form, more)) forms.add(second.form);
    }
    // Catalan prefixes are only apostrophes (l', d'), which never pass the filter.
    if (!longFlags) {
      for (const flag of flags) {
        for (const r of rules.PFX.get(flag) ?? []) {
          for (const form of [...forms]) {
            if (r.cond.test(form) && form.startsWith(r.strip)) forms.add(r.add + form.slice(r.strip.length));
          }
        }
      }
    }
    for (const form of forms) if (playable(form)) visit(form, head, flags);
  }
}

/*
 * Each language: forms(files, visit) lists its words, and lookedUp(files) returns the ones a paper
 * dictionary has as entries (or their plurals), to keep conjugations out of the anagram clues.
 */
const LANGUAGES = {
  ca: {
    credit: 'Corrector ortogràfic català (Softcatalà), (C) Jaume Ortolà, Joan Moratinos. GPL-2.0+ / LGPL-2.1+',
    forms: ([dic, aff], visit) => eachHunspellForm(dic, aff, visit),
    lookedUp([dic, aff]) {
      const forms = new Set();
      // Nouns and adjectives inflect through the suffix groups _E to _L.
      eachHunspellForm(dic, aff, (form, head, flags) => {
        if (flags.some(f => /^_[E-L]$/.test(f)) || (form === head && /.[aei]r$/.test(head))) forms.add(form);
      });
      return forms;
    },
  },
  es: {
    credit: 'Diccionario de español de LibreOffice (RLA-ES), (C) Santiago Bosio and others. GPL-3 / LGPL-3 / MPL-1.1',
    forms: ([dic, aff], visit) => eachHunspellForm(dic, aff, visit),
    lookedUp([dic, aff]) {
      const heads = new Set();
      eachHunspellForm(dic, aff, (form, head) => { if (form === head) heads.add(head); });
      const forms = new Set(heads);
      eachHunspellForm(dic, aff, (form, head) => {
        const plain = normalise(form), base = normalise(head).replace(/[OE]$/, '');
        if (!/[aeií]r$/.test(head) && plain.startsWith(base) && /^(A|AS|OS|ES|S)$/.test(plain.slice(base.length))) forms.add(form);
      });
      return forms;
    },
  },
  en: {
    credit: 'ENABLE word list. Public domain',
    forms([list], visit) {
      for (const word of readFileSync(list, 'utf8').split(/\s+/)) if (playable(word)) visit(word, word, []);
    },
    lookedUp: () => ({ has: () => true }),
  },
};

/**
 * files: the word source(s) of the language followed by its frequency list.
 * best: words of 3 to maxLength letters keyed by tile form; forms sharing the same tiles (més/mes)
 * collapse into the most frequent spelling. rankOf() is Infinity for words off the frequency list.
 */
export function loadLexicon(lang, files, maxLength = 10) {
  const { credit, forms, lookedUp } = LANGUAGES[lang];
  const sources = files.slice(0, -1);
  const rank = new Map(readFileSync(files.at(-1), 'utf8').split('\n').map((l, i) => [l.split(' ')[0], i]));
  const rankOf = w => rank.get(w) ?? Infinity;
  const best = new Map();
  forms(sources, form => {
    const key = normalise(form);
    if (key.length < 3 || key.length > maxLength) return;
    const prev = best.get(key);
    if (prev === undefined || rankOf(form) < rankOf(prev)) best.set(key, form);
  });
  // Valid answers that the game itself must never bring up.
  const hidden = new Set(readFileSync(new URL(`not-suggested/${lang}.txt`, import.meta.url), 'utf8')
    .split('\n').filter(line => !line.startsWith('#')).join(' ').split(/\s+/).filter(Boolean));
  return { best, rankOf, hidden, lookedUp: lookedUp(sources), credit };
}
