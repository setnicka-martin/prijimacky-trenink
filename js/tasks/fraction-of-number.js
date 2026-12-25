import { add, divide, multiply, subtract } from './arithmetic.js';
import { pick, plural, randomInt } from './helpers.js';

export const id = 'fraction-of-number';
export const title = 'Zlomek z čísla';

const PART_NAMES = {
  2: { one: 'polovina', accusative: 'polovinu', few: 'poloviny', many: 'polovin' },
  3: { one: 'třetina', accusative: 'třetinu', few: 'třetiny', many: 'třetin' },
  4: { one: 'čtvrtina', accusative: 'čtvrtinu', few: 'čtvrtiny', many: 'čtvrtin' },
  5: { one: 'pětina', accusative: 'pětinu', few: 'pětiny', many: 'pětin' },
};
const TIMES_NAMES = { 2: 'Dvojnásobek', 3: 'Trojnásobek', 4: 'Čtyřnásobek', 5: 'Pětinásobek' };
// Dvojice (násobek, počet částí), u kterých se dělí jednociferným číslem.
const EQUATIONS = [[2, 2], [2, 3], [2, 4], [3, 2], [3, 3], [4, 2], [5, 2]];

export function drawParameters(level, random) {
  if (level === 2) {
    const change = pick(random, ['less', 'more']);
    const parts = randomInt(random, 2, 5);
    const [times, equationParts] = pick(random, EQUATIONS);
    return {
      byPart: { change, parts, result: randomInt(random, 2, 20) * (change === 'less' ? parts - 1 : parts + 1) },
      toPart: { parts: randomInt(random, 2, 5), subtract: randomInt(random, 2, 20), result: randomInt(random, 2, 20) },
      equation: { times, parts: equationParts, add: randomInt(random, 2, 12) * (times * equationParts - 1) },
    };
  }
  const parts = randomInt(random, 2, 9);
  const part = randomInt(random, 1, parts - 1);
  return level === 0
    ? { part, parts, number: parts * randomInt(random, 2, Math.floor(100 / parts)) }
    : { part, parts, value: part * randomInt(random, 2, 20) };
}

export function build(level, parameters) {
  return [buildPart, buildWhole, buildExam][level](parameters);
}

function buildPart({ part, parts, number }) {
  const onePart = divide(number, parts);
  const answer = multiply(onePart, part);
  const solution = [`1/${parts} z čísla ${number} je ${number} : ${parts} = ${onePart}.`];
  if (part > 1) solution.push(`${part}/${parts} ${verb(part)} ${onePart} · ${part} = ${answer}.`);
  return {
    text: `Kolik ${verb(part)} ${part}/${parts} z čísla ${number}?`,
    questions: [{ label: 'Výsledek', answer }],
    solution,
  };
}

function buildWhole({ part, parts, value }) {
  const onePart = divide(value, part);
  const answer = multiply(onePart, parts);
  const solution = [];
  if (part > 1) solution.push(`1/${parts} hledaného čísla je ${value} : ${part} = ${onePart}.`);
  solution.push(`Celé číslo má ${parts}/${parts}, je to ${onePart} · ${parts} = ${answer}.`);
  return {
    text: `${part}/${parts} hledaného čísla ${verb(part)} ${value}. Které je to číslo?`,
    questions: [{ label: 'Hledané číslo', answer }],
    solution,
  };
}

function buildExam({ byPart, toPart, equation }) {
  const questions = [solveByPart(byPart), solveToPart(toPart), solveEquation(equation)];
  return {
    text: 'Najdi tři hledaná čísla.',
    questions: questions.map(({ label, answer }) => ({ label, answer })),
    solution: questions.map(({ steps }, index) => `${index + 1}. číslo: ${steps}`),
  };
}

function solveByPart({ change, parts, result }) {
  const isLess = change === 'less';
  const names = PART_NAMES[parts];
  const count = isLess ? subtract(parts, 1) : add(parts, 1);
  const onePart = divide(result, count);
  const answer = multiply(onePart, parts);
  return {
    label: `Když číslo ${isLess ? 'zmenšíme' : 'zvětšíme'} o jeho ${names.accusative}, dostaneme ${result}. Které je to číslo?`,
    answer,
    steps: `${result} ${verb(count)} ${countParts(count, parts)} hledaného čísla. ` +
      (count > 1 ? `Jedna ${names.one} je ${result} : ${count} = ${onePart}. ` : '') +
      `Celé číslo je ${onePart} · ${parts} = ${answer}.`,
  };
}

function solveToPart({ parts, subtract: subtracted, result }) {
  const names = PART_NAMES[parts];
  const onePart = add(result, subtracted);
  const answer = multiply(onePart, parts);
  return {
    label: `Když číslo zmenšíme na ${names.accusative} a pak odečteme ${subtracted}, dostaneme ${result}. Které je to číslo?`,
    answer,
    steps: `Před odečtením to bylo ${result} + ${subtracted} = ${onePart}, to je ${names.one} hledaného čísla. ` +
      `Celé číslo je ${onePart} · ${parts} = ${answer}.`,
  };
}

function solveEquation({ times, parts, add: added }) {
  const names = PART_NAMES[parts];
  const allParts = multiply(times, parts);
  const extraParts = subtract(allParts, 1);
  const onePart = divide(added, extraParts);
  const answer = multiply(onePart, parts);
  return {
    label: `${TIMES_NAMES[times]} čísla je stejný jako jeho ${names.one} zvětšená o ${added}. Které je to číslo?`,
    answer,
    steps: `${TIMES_NAMES[times]} čísla je ${times} · ${parts} = ${countParts(allParts, parts)}. ` +
      `To je o ${countParts(extraParts, parts)} více než jedna ${names.one}, takže ${countParts(extraParts, parts)} ${verb(extraParts)} ${added}. ` +
      `Jedna ${names.one} je ${added} : ${extraParts} = ${onePart}. ` +
      `Celé číslo je ${onePart} · ${parts} = ${answer}.`,
  };
}

function countParts(count, parts) {
  const names = PART_NAMES[parts];
  return `${count} ${plural(count, names.one, names.few, names.many)}`;
}

function verb(count) {
  return plural(count, 'je', 'jsou', 'je');
}
