import { add, divide, multiply, subtract } from './arithmetic.js';
import { drawUntil, randomInt, shuffle } from './helpers.js';

export const id = 'digit-counting';
export const title = 'Počítání číslic';

export function drawParameters(level, random) {
  if (level === 0) return { digit: randomInt(random, 0, 9), last: 10 * randomInt(random, 3, 10) };
  if (level === 2) return drawAll(random);
  const digit = randomInt(random, 1, 9);
  return { digit, last: drawUntil(() => randomInt(random, 50, 99), last => last % 10 !== 0) };
}

export function build(level, parameters) {
  return [buildOnes, buildOnesAndTens, buildAll][level](parameters);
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
