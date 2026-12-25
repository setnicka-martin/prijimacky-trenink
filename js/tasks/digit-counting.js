import { add, divide, multiply, subtract } from './arithmetic.js';
import { drawUntil, pick, plural, randomInt, shuffle } from './helpers.js';

export const id = 'digit-counting';
export const title = 'Počítání číslic';

// Druhy zadání podle obtížnosti.
const KINDS = [
  {
    ones: { draw: random => ({ digit: randomInt(random, 0, 9), last: 10 * randomInt(random, 3, 10) }), build: buildOnes },
    written: { draw: random => ({ first: 1, last: randomInt(random, 11, 60) }), build: buildWritten },
    digitSum: { draw: random => ({ sum: randomInt(random, 2, 17) }), build: buildDigitSum },
  },
  {
    onesAndTens: {
      draw: random => ({ digit: randomInt(random, 1, 9), last: drawUntil(() => randomInt(random, 50, 99), last => last % 10 !== 0) }),
      build: buildOnesAndTens,
    },
    written: { draw: random => ({ first: randomInt(random, 10, 95), last: randomInt(random, 101, 150) }), build: buildWritten },
    arrange: { draw: drawArrange, build: buildArrange },
  },
  {
    all: { draw: drawAll, build: buildAll },
    pages: { draw: random => ({ pages: randomInt(random, 101, 369) }), build: buildPages },
    containing: { draw: random => ({ digit: randomInt(random, 2, 9), last: 10 * randomInt(random, 10, 19) }), build: buildContaining },
  },
];

export function drawParameters(level, random) {
  const kind = pick(random, Object.keys(KINDS[level]));
  return { kind, ...KINDS[level][kind].draw(random) };
}

export function build(level, { kind, ...parameters }) {
  return KINDS[level][kind].build(parameters);
}

function drawArrange(random) {
  const digits = shuffle(random, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3).sort((a, b) => a - b);
  return { digits, canRepeat: random() < 0.5 };
}

function drawAll(random) {
  const digit = randomInt(random, 1, 9);
  const last = 10 * randomInt(random, 10, 19);
  const { ones, tens, total } = countAll(digit, last);
  // Typické chyby: zapomenuté desítky nebo jednotky, vynechané či přidané číslo.
  const mistakes = [ones, ones + 1, tens, total - 1, total + 1, total - 10, total + 10];
  const wrong = [...new Set(mistakes)].filter(count => count > 0 && count !== total);
  return { digit, last, wrong: shuffle(random, wrong).slice(0, 4) };
}

function buildOnes({ digit, last }) {
  const answer = divide(last, 10);
  return {
    text: `Napíšeme všechna čísla od 1 do ${last}.`,
    questions: [{ label: `Kolik z nich má na místě jednotek číslici ${digit}?`, answer }],
    solution: [
      `Jsou to čísla ${listNumbers(digit === 0 ? 10 : digit, 10, answer)}.`,
      `V každé desítce je jedno: ${last} : 10 = ${answer}.`,
    ],
  };
}

function buildOnesAndTens({ digit, last }) {
  const lastOnes = last % 10;
  const fullTens = divide(subtract(last, lastOnes), 10);
  const ones = lastOnes >= digit ? add(fullTens, 1) : fullTens;
  const tens = countTens(digit, last);
  return {
    text: `Napíšeme všechna čísla od 1 do ${last}.`,
    questions: [
      { label: `Kolik z nich má na místě jednotek číslici ${digit}?`, answer: ones },
      { label: `Kolik z nich má na místě desítek číslici ${digit}?`, answer: tens },
    ],
    solution: [
      `Jednotky: čísla ${listNumbers(digit, 10, ones)}, celkem ${ones}.`,
      `Desítky: ${describeTens(digit, last, tens)}.`,
    ],
  };
}

function buildAll({ digit, last, wrong }) {
  const { ones, tens, hundreds, total } = countAll(digit, last);
  const solution = [
    `Jednotky: čísla ${listNumbers(digit, 10, ones)}, celkem ${ones}.`,
    `Desítky: ${describeTens(digit, last, tens)}.`,
  ];
  if (hundreds === 1) solution.push('Stovky: číslo 100, celkem 1.');
  if (hundreds > 1) solution.push(`Stovky: čísla od 100 do ${last}, celkem ${last} − 99 = ${hundreds}.`);
  solution.push(`Dohromady: ${[ones, tens, ...(hundreds > 0 ? [hundreds] : [])].join(' + ')} = ${total}.`);
  return {
    text: `Napíšeme všechna čísla od 1 do ${last}.`,
    questions: [{
      label: `Kolikrát přitom napíšeme číslici ${digit}?`,
      choices: [total, ...wrong].sort((a, b) => a - b).map(formatTimes),
      answer: formatTimes(total),
    }],
    solution,
  };
}

// Kolik číslic má zápis všech čísel od first do last, zvlášť podle počtu číslic v čísle.
function buildWritten({ first, last }) {
  const groups = [[1, 9, 'Jednociferná'], [10, 99, 'Dvojciferná'], [100, 999, 'Trojciferná']]
    .map(([from, to, name], i) => ({ from: Math.max(from, first), to: Math.min(to, last), name, digits: i + 1 }))
    .filter(({ from, to }) => from <= to)
    .map(group => {
      const count = add(subtract(group.to, group.from), 1);
      return { ...group, count, written: multiply(count, group.digits) };
    });
  const answer = groups.map(group => group.written).reduce(add);
  return {
    text: `Napíšeme všechna čísla od ${first} do ${last}.`,
    questions: [{ label: 'Kolik číslic přitom napíšeme?', answer }],
    solution: [
      ...groups.map(({ from, to, name, digits, count, written }) =>
        `${name} čísla od ${from} do ${to}: je jich ${to} − ${from} + 1 = ${count}, číslic ${count} · ${digits} = ${written}.`),
      `Dohromady: ${groups.map(group => group.written).join(' + ')} = ${answer}.`,
    ],
  };
}

function buildDigitSum({ sum }) {
  const numbers = listTwoDigitNumbers((tens, ones) => tens + ones === sum);
  return {
    text: `Hledáme dvojciferná čísla, která mají součet číslic ${sum}.`,
    questions: [
      { label: 'Kolik jich je?', answer: numbers.length },
      { label: 'Které z nich je největší?', answer: numbers.at(-1) },
    ],
    solution: [
      `Zkoušíme postupně číslice na místě desítek: ${numbers.join(', ')}.`,
      `Počet čísel: ${numbers.length}. Největší je ${numbers.at(-1)}.`,
    ],
  };
}

function buildArrange({ digits, canRepeat }) {
  const numbers = listTwoDigitNumbers((tens, ones) =>
    digits.includes(tens) && digits.includes(ones) && (canRepeat || tens !== ones));
  return {
    text: `Z číslic ${digits.join(', ')} skládáme dvojciferná čísla. ` +
      `Číslice se v čísle ${canRepeat ? 'smí' : 'nesmí'} opakovat.`,
    questions: [
      { label: 'Kolik různých čísel jde složit?', answer: numbers.length },
      { label: 'O kolik je největší z nich větší než nejmenší?', answer: subtract(numbers.at(-1), numbers[0]) },
    ],
    solution: [
      ...(digits.includes(0) ? ['Číslice 0 nesmí být na místě desítek, číslo by nebylo dvojciferné.'] : []),
      `Vypíšeme je podle číslice na místě desítek: ${numbers.join(', ')}. Je jich ${numbers.length}.`,
      `Největší bez nejmenšího: ${numbers.at(-1)} − ${numbers[0]} = ${subtract(numbers.at(-1), numbers[0])}.`,
    ],
  };
}

function listTwoDigitNumbers(isWanted) {
  return Array.from({ length: 90 }, (_, i) => i + 10).filter(number => isWanted(Math.floor(number / 10), number % 10));
}

function buildPages({ pages }) {
  const threeDigit = subtract(pages, 99);
  const rest = multiply(threeDigit, 3);
  const total = add(189, rest);
  return {
    text: `Strany knihy jsou očíslované od 1. Na jejich očíslování bylo potřeba ${total} číslic.`,
    questions: [{ label: 'Kolik stran má kniha?', answer: pages }],
    solution: [
      'Strany 1 až 9: 9 číslic. Strany 10 až 99: 90 · 2 = 180 číslic. Dohromady 9 + 180 = 189.',
      `Na trojciferná čísla zbývá ${total} − 189 = ${rest} číslic, to je ${rest} : 3 = ${threeDigit} ${plural(threeDigit, 'strana', 'strany', 'stran')}.`,
      `Celkem: 99 + ${threeDigit} = ${pages} stran.`,
    ],
  };
}

function buildContaining({ digit, last }) {
  const { ones, tens, total } = countAll(digit, last);
  const both = [multiply(11, digit), add(100, multiply(11, digit))].filter(number => number <= last);
  const answer = subtract(total, both.length);
  return {
    text: `Napíšeme všechna čísla od 1 do ${last}.`,
    questions: [{ label: `Kolik z nich obsahuje číslici ${digit} aspoň jednou?`, answer }],
    solution: [
      `Jednotky: čísla ${listNumbers(digit, 10, ones)}, celkem ${ones}.`,
      `Desítky: ${describeTens(digit, last, tens)}.`,
      `${both.length > 1 ? 'Čísla' : 'Číslo'} ${both.join(' a ')} ${both.length > 1 ? 'jsou' : 'je'} v obou skupinách, ` +
        `počítáme ${both.length > 1 ? 'je' : 'ho'} jen jednou: ${ones} + ${tens} − ${both.length} = ${answer}.`,
    ],
  };
}

function countAll(digit, last) {
  const ones = divide(last, 10);
  const tens = countTens(digit, last);
  const hundreds = digit === 1 ? subtract(last, 99) : 0;
  return { ones, tens, hundreds, total: add(add(ones, tens), hundreds) };
}

// Čísla s danou číslicí na místě desítek jsou v úsecích po deseti: 40-49, 140-149.
function countTens(digit, last) {
  return getTensRanges(digit, last).map(([from, to]) => add(subtract(to, from), 1)).reduce(add, 0);
}

function getTensRanges(digit, last) {
  const start = multiply(digit, 10);
  return [start, add(start, 100)]
    .filter(from => from <= last)
    .map(from => [from, Math.min(from + 9, last)]);
}

function describeTens(digit, last, tens) {
  if (tens === 0) return `číslici ${digit} na místě desítek nemá žádné číslo`;
  const ranges = getTensRanges(digit, last).map(([from, to]) => (from === to ? `číslo ${from}` : `čísla od ${from} do ${to}`));
  return `${ranges.join(' a ')}, celkem ${tens}`;
}

function listNumbers(first, step, count) {
  const numbers = Array.from({ length: count }, (_, i) => first + i * step);
  return count > 4 ? `${numbers.slice(0, 3).join(', ')}, …, ${numbers.at(-1)}` : numbers.join(', ');
}

function formatTimes(count) {
  return `${count}krát`;
}
