/* Textos en català. Les altres llengües han de tenir exactament les mateixes claus (ho comprova tests/languages.cjs). */
const T = {
  extraLetters: '',
  pageTitle: 'Rescat – Anagrames',

  // Capçalera i botons comuns
  points: 'Punts', pause: 'Pausa', exit: 'Surt', clear: 'Esborra', shuffle: 'Barreja', confirm: 'Confirma',
  home: 'Inici', again: 'Torna-hi', newGame: 'Nova partida', shareIt: 'Comparteix', resume: 'Continua',
  yourWord: 'La teva paraula', letters: 'Lletres disponibles', keyboard: 'Teclat',
  tapLetters: 'Toca les lletres', removeLetter: l => `Treu ${l}`,
  nPoints: n => plural(n, 'punt', 'punts'), pointsAfter: n => (n === 1 ? ' punt' : ' punts'),
  nLetters: n => plural(n, 'lletra', 'lletres'),
  record: n => `Rècord: ${n}`, newRecord: 'Nou rècord!', roundOver: 'Fi de la prova', timeUp: 'Temps!',
  minLetters: n => `Mínim ${n} lletres`, notInDictionary: 'No és al diccionari',

  // Inici
  continueWith: 'Continua: ', fullGame: 'Partida completa ', dailyName: 'Repte del dia', oneRound: 'O juga una sola prova',
  playOnline: 'Juga en línia', playOnlineSize: '2 a 4 jugadors', playOnlineText: 'Amb amics, cadascú des del seu mòbil.', backToRoom: code => `Torna a la sala ${code}`,
  names: ["L'Escalada", 'El penjat', 'El duel', "L'anagrama ascendent", 'La lletra inacabada'],
  lengths: ['1 min ', '2 min ', '15 s per pista ', '1 min ', '1 min per vers '],
  about: ['Una paraula de cada longitud, de 3 a 7 lletres.', 'Compra lletres per a set paraules i resol-les.',
    'Cinc pistes amb les lletres desordenades.', 'La final: cinc anagrames, cada cop més llargs.', 'Completa un vers conegut ajuntant síl·labes.'],
  soundOn: 'So: activat', soundOff: 'So: desactivat', language: 'Llengua',
  best: n => `Rècord ${n}`,
  dailyDone: points => `Fet: ${points}. Comparteix-ho.`, dailyHalf: 'A mitges: toca per continuar.',
  dailyText: 'La mateixa partida per a tothom, un sol intent.', streak: n => `${n} dies seguits`,

  // Pausa
  clockStopped: 'El rellotge està aturat.', endRound: 'Acaba la prova',

  // L'Escalada
  ladderLabel: 'Escala: una paraula de cada longitud', originalWord: 'Paraula original: ',
  rungLabel: (len, word) => `${len} lletres: ${word ?? 'buit'}`,
  rungLengths: (min, max) => `Les paraules tenen de ${min} a ${max} lletres`,
  ladderFull: 'Escala plena! Toca una paraula per canviar-la', check: 'Corregeix',
  rightWords: (n, all) => `${n} de ${all} paraules correctes`, notAWord: 'No és al diccionari',
  nextPenjat: 'Següent: El penjat', repeatL1: "Repeteix L'Escalada",

  // La lletra inacabada
  nextVerseRound: 'Següent: La lletra inacabada', tapSyllables: 'Toca les síl·labes', syllables: 'Síl·labes disponibles', popular: 'Popular', solveNow: 'Si la resols ara: ',
  nextVerse: 'Següent vers', verseMissed: 'Aquest se t\'ha escapat', verseWrong: word => `No és «${word}»`,
  versesSolved: (n, all) => `${n} de ${plural(all, 'vers', 'versos')}`,

  // El penjat
  blank: 'buit', pickTopic: 'Tria un tema', solve: 'Resol les paraules', seeResult: 'Mira el resultat',
  buyLetters: 'Compra lletres per a tota la graella', readyToSolve: 'Tens un minut per resoldre les paraules',
  solveHelp: 'Escriu les lletres que falten. Fallar no resta.', notRight: 'No és aquesta', gridDone: 'Graella completa!',
  solved: n => `Resolta! +${n}`, euros: n => `${n} €`,
  hits: (letter, n) => `${letter}: ${plural(n, 'vegada', 'vegades')}`, noLetter: letter => `No hi ha cap ${letter}`,
  topicPurse: n => `Tens ${plural(n, 'punt', 'punts')} per comprar lletres.`,
  topicGift: n => ` (Te n'hem regalat ${n} per començar.)`,
  rules: ['A E I O U', 'C L N R S T', 'B D F G M P V', 'Les altres lletres', 'Cada paraula resolta'],
  wordsSolved: (n, all) => `${n} de ${all} paraules resoltes`, unsolved: 'No resolta', nextDuel: 'Següent: El duel',

  // El duel
  duelRules: ['Surt una pista i les lletres de la resposta, desordenades.', 'Tens 15 segons per a cada pista. Si falles, pots tornar-ho a provar.',
    'Són 5 pistes: cada encert val 20 €.'],
  duelPurse: n => `Portes ${n} €.`, nextClue: 'Següent pista', clueMissed: "S'ha acabat el temps",
  cluesSolved: (n, all) => `${n} de ${all} pistes`, nextFinal: 'Següent: la final',

  // L'anagrama ascendent
  climbLabel: "Escala d'anagrames", anotherWord: 'Una altra paraula amb les lletres de ', rescue: 'Rescat!',
  mustDiffer: 'Ha de ser una paraula diferent', wordWrong: word => `${word} no és correcta`,
  finalRules: ["Et donem una paraula: troba'n una altra amb exactament les mateixes lletres.",
    'Comences amb 3 lletres i puges fins a 7. Tens un minut per a tot.',
    '«Rescat!» deixa un anagrama per a més tard. Si t\'equivoques, s\'ha acabat.'],
  go: 'Som-hi', finalPurse: n => `Tens ${n} €. Si els resols tots, es doblen.`,
  finalAlone: 'Si els resols tots, es doblen els euros.', finalTally: (w, n) => `Has arribat a dalt ${w} de ${plural(n, 'cop', 'cops')}.`,
  reachedTop: 'Rescat aconseguit!', doubled: 'Els has resolt tots: euros doblats',
  anagramsSolved: (n, all) => `${n} de ${all} anagrames`, notSolved: 'No resolt',

  // Compartir
  shareTitle: 'Rescat', shareDaily: day => `Rescat · Repte del ${day}`, shareNames: ['Escalada', 'Penjat', 'Duel', 'Final', 'Lletra'],
  copied: 'Copiat!', cannotShare: "No s'ha pogut compartir",

  // En línia
  onlineLead: "Paraules llargues i paraules inventades: enganya els altres i no et deixis enganyar.",
  yourName: 'El teu nom', createRoom: 'Crea una sala', orJoin: "O entra a la sala d'algú", roomCode: 'Codi de 5 lletres', join: 'Entra',
  privacy: "Els missatges passen per servidors públics gratuïts, xifrats amb el codi de la sala. No hi posis dades personals.",
  needName: 'Escriu el teu nom', badCode: 'El codi té 5 lletres',
  room: 'Sala', invite: 'Convida', inviteText: code => `Vine a jugar a Rescat! Sala ${code}`,
  whatToPlay: 'Què jugarem?', modes: { mix: 'Una mica de tot', word: 'Paraula més llarga', fake: 'Paraula inventada' },
  startMatch: 'Comença', needTwo: 'Calen 2 jugadors com a mínim', hostStarts: name => `Esperant que ${name} comenci`,
  host: 'ha creat la sala', leaveRoom: 'Surt de la sala', leaveAsk: 'Vols sortir de la sala?', leaveHost: 'Has creat la sala: si surts, la partida s\'acaba per a tothom.',
  leaveGuest: 'Podràs tornar-hi amb el mateix codi.', stay: "Queda't",
  connecting: 'Connectant…', noConnection: 'Sense connexió. Ho continuem provant…', waitingHost: 'Esperant resposta de la sala…',
  checkCode: 'No respon ningú. El codi és correcte?',
  roomFull: 'La sala és plena (4 jugadors)', roomStarted: 'La partida ja ha començat', roomClosed: "La sala s'ha tancat", oldVersion: 'Tanqueu el joc i torneu-lo a obrir: hi ha versions diferents',
  byYou: 'tu',
  gone: 'Desconnectat', thinking: 'Pensant…', ready: 'Fet',
  you: 'Tu', withAll: 'Amb totes les lletres: ', mustBeLonger: 'Ha de ser més llarga que la que tens', nextRound: 'Següent ronda',
  onRound: (i, n) => `Ronda ${i} de ${n}`,
  wordHelp: bonus => `La paraula més llarga guanya +${bonus}. Si hi ha empat, la més ràpida.`,
  writeHelp: 'Inventa una paraula que soni real per a aquesta definició', writePlaceholder: 'Paraula inventada', send: 'Envia',
  isReal: "Aquesta és la de veritat! Guarda't el secret i inventa'n una altra", sent: word => `Has enviat «${word}»`,
  lettersOnly: 'Només lletres, mínim 3', voteHelp: 'Quina és la paraula de veritat?', yours: 'La teva', voted: 'Vot enviat',
  waitOthers: 'Esperant els altres…', noWord: 'Cap paraula', longest: 'La més llarga', realWord: 'La de veritat', madeUpBy: names => `Inventada per ${names}`, fromGame: 'Trampa del joc',
  votesOf: names => `Hi han votat: ${names}`, nobody: 'Cap vot', hostNext: name => `Esperant que ${name} continuï`,
  foundReal: n => `Has trobat la de veritat: +${n}`, fooled: (names, n) => `Has enganyat ${names}: +${n}`, noGain: 'Aquesta vegada, cap punt',
  ranking: 'Classificació', winner: name => `Guanya ${name}!`, youWin: 'Has guanyat!', tie: 'Empat!', sameRoom: 'Una altra partida',
};
