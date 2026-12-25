// Word lists and texts of every language (no browser needed).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const load = (file, name) => vm.runInNewContext(
  `const plural = (n, one, many) => n + (n === 1 ? one : many);${fs.readFileSync(path.join(__dirname, '../js/lang', file), 'utf8')};${name}`);

// Same keys, same kind of value and same number of arguments as Catalan.
const shape = value => {
  if (typeof value === 'function') return `function/${value.length}`;
  if (Array.isArray(value)) return `list/${value.length}`;
  if (typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, shape(v)]));
  return typeof value;
};
const catalan = JSON.stringify(shape(load('ca.js', 'T')));

for (const lang of ['ca', 'es', 'en']) {
  assert.equal(JSON.stringify(shape(load(`${lang}.js`, 'T'))), catalan, `${lang}.js does not match ca.js`);

  const size = word => word.normalize('NFD').replace(/[^a-z]/gi, '').length;
  const topics = Object.entries(load(`${lang}-topics.js`, 'TOPICS'));
  assert(topics.length >= 8, `${lang}: only ${topics.length} topics`);
  for (const [topic, words] of topics) {
    const at = `${lang} ${topic}`;
    assert.equal(new Set(words).size, words.length, `${at}: repeated word`);
    for (const word of words) assert(/^[a-zàáèéíïòóúüñç·]+$/i.test(word), `${at}: odd character in "${word}"`);
    for (let n = 3; n <= 9; n++) assert(words.filter(word => size(word) === n).length >= 2, `${at}: few words of ${n} letters`);
  }

  const clues = load(`${lang}-clues.js`, 'CLUES').map(line => line.split('|'));
  assert(clues.length >= 50, `${lang}: only ${clues.length} clues`);
  assert.equal(new Set(clues.map(([, answer]) => answer)).size, clues.length, `${lang}: repeated answer`);
  for (const [clue, answer] of clues) {
    assert(/^\p{L}{4,10}$/u.test(answer), `${lang}: odd answer "${answer}"`);
    assert(clue.length <= 70 && !clue.toLowerCase().includes(answer.toLowerCase()), `${lang}: clue of "${answer}"`);
  }

  const rare = load(`${lang}-rare-words.js`, 'RARE_WORDS');
  assert(rare.length >= 40, `${lang}: only ${rare.length} rare words`);
  assert.equal(new Set(rare.map(([word]) => word)).size, rare.length, `${lang}: repeated rare word`);
  for (const [word, definition] of rare) {
    assert(/^\p{L}{4,20}$/u.test(word), `${lang}: odd rare word "${word}"`);
    assert(definition.length <= 80 && !definition.toLowerCase().includes(word.slice(0, -1)), `${lang}: definition of "${word}"`);
  }
}
