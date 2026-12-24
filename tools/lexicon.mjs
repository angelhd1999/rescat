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
