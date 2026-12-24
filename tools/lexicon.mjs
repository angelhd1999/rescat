/* Expands a Hunspell .dic/.aff pair into plain word forms. */
import { readFileSync } from 'node:fs';

/** Upper-case tile form: no accents, no middle dot. Must match normalise() in js/game.js. */
export const normalise = s =>
  s.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f\u00b7]/g, '');

export function parseSuffixes(affPath) {
  const rules = new Map();
  for (const line of readFileSync(affPath, 'utf8').split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p[0] !== 'SFX' || p.length < 5) continue; // the 4-field lines are group headers
    const [, flag, strip, add, cond] = p;
    if (!rules.has(flag)) rules.set(flag, []);
    rules.get(flag).push({
      strip: strip === '0' ? '' : strip,
      add: add.split('/')[0].replace(/^0$/, ''),
      cond: new RegExp(`${cond}$`),
    });
  }
  return rules;
}

/* Lower-case only (drops proper nouns), no clitics (hyphen/apostrophe), at least one vowel. */
const PLAYABLE = /^[a-zàèéíïòóúüç·]+$/;
const VOWEL = /[aeiouàèéíïòóúü]/;

/** Calls visit(form, headword) for every playable form in the dictionary. */
export function eachForm(dicPath, affPath, visit) {
  const rules = parseSuffixes(affPath);
  const emit = (form, head) => {
    if (PLAYABLE.test(form) && VOWEL.test(form)) visit(form, head);
  };
  for (const line of readFileSync(dicPath, 'utf8').split('\n').slice(1)) {
    const [head, flags = ''] = line.trim().split('/');
    if (!head) continue;
    if (flags.includes('ZZ')) continue; // FORBIDDENWORD
    emit(head, head);
    for (const flag of flags.match(/../g) ?? []) {
      for (const { strip, add, cond } of rules.get(flag) ?? []) {
        if (cond.test(head) && head.endsWith(strip)) {
          emit(head.slice(0, head.length - strip.length) + add, head);
        }
      }
    }
  }
}

// Valid answers, but never suggested by the game.
export const NEVER_SUGGEST = /^(puta|putes|puto|merda|merdes|cony|conys|polla|polles|cardar|cardes|carda|follar|folla|folles|collons|collo|teta|tetes|cagar|caga|cagat|cagada|pets?|pixar|pixat|pixa|semen|penis|anal|anus|nazi|nazis|violar|violat|violada|marica|mariques|maricon|porno|orgia|orgasme|mamada|mamar)$/i;

/**
 * Words of 3 to maxLength letters, keyed by tile form. Forms sharing the same tiles (més/mes)
 * collapse into the most frequent spelling. rankOf() is Infinity for words off the frequency list.
 */
export function loadLexicon(dicPath, affPath, freqPath, maxLength) {
  const rank = new Map(readFileSync(freqPath, 'utf8').split('\n').map((l, i) => [l.split(' ')[0], i]));
  const rankOf = w => rank.get(w) ?? Infinity;
  const best = new Map();
  eachForm(dicPath, affPath, form => {
    const key = normalise(form);
    if (key.length < 3 || key.length > maxLength) return;
    const prev = best.get(key);
    if (prev === undefined || rankOf(form) < rankOf(prev)) best.set(key, form);
  });
  return { best, rankOf };
}

/**
 * Forms found in a paper dictionary: infinitives, and nouns and adjectives with their
 * feminine and plural. In this .aff those inflect through the letter-named suffix groups _E to _L.
 */
export function dictionaryForms(dicPath, affPath) {
  const nominal = new Set();
  for (const line of readFileSync(dicPath, 'utf8').split('\n')) {
    const [head, flags = ''] = line.trim().split('/');
    if (/_[E-L]/.test(flags)) nominal.add(head);
  }
  const forms = new Set();
  eachForm(dicPath, affPath, (form, head) => {
    if (nominal.has(head) || (form === head && /.[aei]r$/.test(head))) forms.add(form);
  });
  return forms;
}
