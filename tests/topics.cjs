// Word list rules for El penjat (no browser needed).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const TOPICS = vm.runInNewContext(`${fs.readFileSync(path.join(__dirname, '../js/topics.js'), 'utf8')};TOPICS`);
for (const [topic, words] of Object.entries(TOPICS)) {
  assert(words.length >= 50, `${topic}: only ${words.length} words`);
  assert.equal(new Set(words).size, words.length, `${topic}: repeated word`);
  for (const word of words) {
    assert(/^[a-zàèéíïòóúüç·' -]+$/i.test(word), `${topic}: odd character in "${word}"`);
    assert(word.normalize('NFD').replace(/[^a-z]/gi, '').length >= 5, `${topic}: "${word}" is too short`);
    assert(word.split(' ').every(part => [...part].length <= 12), `${topic}: "${word}" does not fit on a line`);
  }
}
