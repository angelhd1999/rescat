// Word lists and texts of every language (no browser needed).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const load = (file, name) => vm.runInNewContext(
  `const plural = (n, one, many) => n + (n === 1 ? one : many);${fs.readFileSync(path.join(__dirname, '../js/lang', file), 'utf8')};${name}`);
const least = { ca: 50, es: 45, en: 45 };

// Same keys, same kind of value and same number of arguments as Catalan.
const shape = value => {
  if (typeof value === 'function') return `function/${value.length}`;
  if (Array.isArray(value)) return `list/${value.length}`;
  if (typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]));
  return typeof value;
};
const catalan = JSON.stringify(shape(load('ca.js', 'T')));

for (const lang of ['ca', 'es', 'en']) {
  assert.equal(JSON.stringify(shape(load(`${lang}.js`, 'T'))), catalan, `${lang}.js does not match ca.js`);

  const topics = load(`${lang}-topics.js`, 'TOPICS');
  for (const [topic, words] of Object.entries(topics)) {
    const at = `${lang} ${topic}`;
    assert(words.length >= least[lang], `${at}: only ${words.length} words`);
    assert.equal(new Set(words).size, words.length, `${at}: repeated word`);
    for (const word of words) {
      assert(/^[a-zàáèéíïòóúüñç·' -]+$/i.test(word), `${at}: odd character in "${word}"`);
      assert(word.normalize('NFD').replace(/[^a-z]/gi, '').length >= 5, `${at}: "${word}" is too short`);
      assert(word.split(' ').every(part => [...part].length <= 12), `${at}: "${word}" does not fit on a line`);
    }
  }

  const rare = load(`${lang}-rare-words.js`, 'RARE_WORDS');
  assert(rare.length >= 40, `${lang}: only ${rare.length} rare words`);
  assert.equal(new Set(rare.map(([word]) => word)).size, rare.length, `${lang}: repeated rare word`);
  for (const [word, definition] of rare) {
    assert(/^\p{L}{4,20}$/u.test(word), `${lang}: odd rare word "${word}"`);
    assert(definition.length <= 80 && !definition.toLowerCase().includes(word.slice(0, -1)), `${lang}: definition of "${word}"`);
  }
}
