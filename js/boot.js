'use strict';

/* Picks the language and then loads the game with that language's words. Runs before everything else. */

const LANGUAGES = { ca: 'Català', es: 'Español', en: 'English' };
/* An invitation link ends in #sala=CODE.language: the whole room plays in one language. */
const INVITE = /^#sala=([A-Z]{5})\.(ca|es|en)$/i.exec(location.hash);
const LANG = (() => {
  if (INVITE) return INVITE[2].toLowerCase();
  try {
    const saved = JSON.parse(localStorage.getItem('rescat.lang'));
    return saved in LANGUAGES ? saved : 'ca';
  } catch { return 'ca'; }
})();

document.documentElement.lang = LANG;
for (const src of [
  `lang/${LANG}`, 'core', 'feel',
  `lang/${LANG}-dictionary`, `lang/${LANG}-base-words`, 'level1',
  `lang/${LANG}-verses`, 'verse',
  `lang/${LANG}-topics`, 'level2', `lang/${LANG}-clues`, 'level3',
  `lang/${LANG}-anagrams`, 'level4', 'progress', 'daily',
  `lang/${LANG}-rare-words`, 'net', 'online', 'main',
]) {
  const script = document.createElement('script');
  script.src = `js/${src}.js`;
  script.async = false; // keep this order
  document.head.append(script);
}
