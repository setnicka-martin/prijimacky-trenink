// Kontrola českých textů úloh: tvar slova a slovesa podle čísla a pevná mezera v tisících.
import assert from 'node:assert/strict';

// Co se v úlohách počítá: tvar pro 1, pro 2 až 4 a pro 5 a více. Víc možných tvarů odděluje lomítko.
const COUNTED = [
  ['balíček', 'balíčky', 'balíčků'],
  ['balonek', 'balonky', 'balonků'],
  ['', 'body', 'bodů'],
  ['částka', 'částky', 'částek'],
  ['číslice', 'číslice', 'číslic'],
  ['čtverec', 'čtverce', 'čtverců'],
  ['čtvereček', 'čtverečky', 'čtverečků'],
  ['čtvrtina', 'čtvrtiny', 'čtvrtin'],
  ['', 'děti', 'dětí'],
  ['', 'dětské vstupenky', 'dětských vstupenek'],
  ['díl', 'díly', 'dílů'],
  ['', '', 'dalších'],
  ['', '', 'dortů'],
  ['dřívko', 'dřívka', 'dřívek'],
  ['', '', 'fixů'],
  ['fotka', 'fotky', 'fotek'],
  ['hodinu', 'hodiny', 'hodin'],
  ['', 'knihy', 'knih'],
  ['', '', 'koláčů'],
  ['', 'kratší strany', 'kratších stran'],
  ['krok', 'kroky', 'kroků'],
  ['krychlička', 'krychličky', 'krychliček'],
  ['', '', 'malých limonád'],
  ['mince/minci', 'mince', 'mincí'],
  ['minutu', 'minuty', 'minut'],
  ['obdélník', 'obdélníky', 'obdélníků'],
  ['pastelka', 'pastelky', 'pastelek'],
  ['pětina', 'pětiny', 'pětin'],
  ['', 'plakáty', 'plakátů'],
  ['polovina', 'poloviny', 'polovin'],
  ['porci', 'porce', 'porcí'],
  ['puntík', 'puntíky', 'puntíků'],
  ['', '', 'rodinných vstupenek'],
  ['rohlík', 'rohlíky', 'rohlíků'],
  ['řada', 'řady', 'řad'],
  ['', 'samolepky', 'samolepek'],
  ['sešit', 'sešity', 'sešitů'],
  ['', 'sklenice', 'sklenic'],
  ['', 'stejné obdélníky', 'stejných obdélníků'],
  ['', 'stejné rovnostranné trojúhelníky', 'stejných rovnostranných trojúhelníků'],
  ['strana', 'strany', 'stran'],
  ['', 'stránky', 'stránek'],
  ['', '', 'středních limonád'],
  ['', '', 'studentských vstupenek'],
  ['', '', 'tmavých puntíků'],
  ['trojúhelník', 'trojúhelníky', 'trojúhelníků'],
  ['třetina', 'třetiny', 'třetin'],
  ['', 'vejce', 'vajec'],
  ['', '', 'velkých limonád'],
  ['', '', 'zákusků'],
  ['způsob', 'způsoby', 'způsobů'],
  ...['jednokorunov', 'dvoukorunov', 'pětikorunov', 'desetikorunov', 'dvacetikorunov', 'padesátikorunov']
    .map(name => [`${name}á mince`, `${name}é mince`, `${name}ých mincí`]),
];
// Slova, která za číslem stojí a tvar podle něj nemění.
const OTHER = 'a aspoň až beze cm do g i je jde jsou kg km Kč m min na nebo nesmí puntících dřívkách skládáme také více za'.split(' ');
// Slovesa a zájmena před číslem: tvar pro 1, pro 2 až 4 a pro 5 a více.
// Správnou větu, kterou test ohlásí („ze 4 krychliček“, „Eva dostane 3 samolepky“), přeformuluj, seznam kvůli ní nerozšiřuj.
// Slovo, které tu chybí, test neohlásí. Nové sloveso, které se podle čísla mění, je nutné doplnit ručně.
const BEFORE = [
  ['zadání splňuje', 'zadání splňují', 'zadání splňuje'],
  ['zbude', 'zbudou', 'zbude'],
  ['zbývá', 'zbývají', 'zbývá'],
  ['dotýká', 'dotýkají', 'dotýká'],
  ['vejde nejvýše', 'vejdou nejvýše', 'vejde nejvýše'],
  ['', 'dostanou', 'dostane'],
  ['', 'každé', 'každých'],
  ['to je', 'to jsou', 'to je'],
  ['je to', 'jsou to', 'je to'],
  ['', 'jsou tedy ještě', 'je tedy ještě'],
  ['', 'prodaly', 'prodalo'],
  ['', 'vešly', 'vešlo'],
  ['střih je', 'střihy jsou', ''],
];

const getForm = number => (number === 1 ? 0 : number >= 2 && number <= 4 ? 1 : 2);
const startsWithWord = (text, word) => word !== '' && text.startsWith(word) && !/^\p{L}/u.test(text.slice(word.length));
const endsWithWord = (text, word) => word !== '' && text.endsWith(word) && !/\p{L}$/u.test(text.slice(0, -word.length));

export function checkCzech(original) {
  // Pevná mezera zůstane jen v tisících, jinde platí totéž co pro obyčejnou.
  const text = original.replace(/(?<!\d)\u00a0|\u00a0(?!\d)/g, ' ');
  assert.doesNotMatch(text, /\d{4}|\d \d{3}(?!\d)/, `Tisíce bez pevné mezery: ${text}`);
  for (const match of text.matchAll(/(?<![\d\u00a0:/])\d+(?:\u00a0\d{3})*(?![\d\u00a0/]|:\d)/g)) {
    const number = Number(match[0].replaceAll('\u00a0', ''));
    const form = getForm(number);
    const before = text.slice(0, match.index).trimEnd().toLowerCase();
    const after = text.slice(match.index + match[0].length);
    if (/^ \p{L}/u.test(after)) {
      const rest = after.slice(1);
      assert.ok(OTHER.some(word => startsWithWord(rest, word))
        || COUNTED.some(forms => forms[form].split('/').some(word => startsWithWord(rest, word))),
      `Slovo za číslem ${match[0]} má chybný tvar, nebo chybí v test/czech-texts.js: ${text}`);
    }
    // Číslo, za kterým pokračuje výpočet, sloveso neurčuje.
    if (/^ [+−·:=]/.test(after)) continue;
    for (const forms of BEFORE) {
      if (forms.some(word => endsWithWord(before, word))) {
        assert.ok(endsWithWord(before, forms[form]), `Slovo před číslem ${match[0]} má chybný tvar: ${text}`);
      }
    }
  }
}
