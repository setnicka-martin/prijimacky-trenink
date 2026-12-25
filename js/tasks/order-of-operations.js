import { add, divide, multiply, subtract } from './arithmetic.js';
import { drawUntil, formatNumber, pick, randomInt } from './helpers.js';

export const id = 'order-of-operations';
export const title = 'Pořadí operací';

const OPERATIONS = { '+': add, '−': subtract, '·': multiply, ':': divide };

// Výraz je pole čísel a znamének, závorka je vnořené pole.
export function drawParameters(level, random) {
  const number = () => randomInt(random, 2, 100);
  const factor = () => randomInt(random, 2, 9);
  const multipleOf = divisor => divisor * randomInt(random, 2, Math.floor(100 / divisor));
  const small = () => randomInt(random, 2, 30);
  const bracketDifference = result => {
    const subtracted = randomInt(random, 2, 20);
    return [result + subtracted, '−', subtracted];
  };
  const bracketSum = result => {
    const first = randomInt(random, 1, result - 1);
    return [first, '+', result - first];
  };
  const thousands = () => 100 * randomInt(random, 10, 90);
  const roundDivisor = () => randomInt(random, 2, 9) * pick(random, [10, 100]);
  const thousandsMultipleOf = divisor =>
    drawUntil(thousands, value => value % divisor === 0);

  const easy = [
    () => [number(), '+', factor(), '·', factor()],
    () => [number(), '−', factor(), '·', factor()],
    () => { const c = factor(); return [number(), '+', multipleOf(c), ':', c]; },
    () => { const c = factor(); return [number(), '−', multipleOf(c), ':', c]; },
  ];
  const medium = [
    () => [[small(), '+', small()], '·', factor(), '−', number()],
    () => [number(), '−', bracketDifference(factor()), '·', factor()],
    () => { const c = factor(); return [multipleOf(c), ':', bracketDifference(c), '+', number()]; },
    () => { const c = factor(); return [number(), '+', multipleOf(c), ':', bracketDifference(c)]; },
  ];
  const exam = [
    () => {
      const [c, f] = [factor(), factor()];
      return [number(), '−', multipleOf(c), ':', c, '+', multipleOf(f), ':', bracketDifference(f)];
    },
    () => {
      const e = factor();
      return [bracketDifference(small()), '·', factor(), '+', multipleOf(e), ':', e, '−', number()];
    },
    () => {
      const f = factor();
      return [number(), '+', factor(), '·', factor(), '−', multipleOf(f), ':', bracketSum(f)];
    },
  ];
  const examThousands = [
    () => {
      const d = roundDivisor();
      return [10 * factor(), '·', thousands(), '−', thousandsMultipleOf(d), ':', d, '+', number()];
    },
    () => {
      const b = roundDivisor();
      return [thousandsMultipleOf(b), ':', b, '+', thousands(), '·', factor(), '−', number()];
    },
  ];

  const templates = [[easy], [medium], [exam, examThousands]][level];
  return { expressions: templates.map(list => drawUntil(pick(random, list), isComputable)) };
}

export function build(level, { expressions }) {
  return {
    text: expressions.length === 1 ? 'Vypočítej:' : 'Vypočítej oba příklady:',
    questions: expressions.map(expression => ({
      label: `${format(expression)} =`,
      answer: solve(expression).result,
    })),
    solution: expressions.flatMap(expression => [
      `Příklad ${format(expression)}`,
      ...solve(expression).steps,
    ]),
  };
}

function solve(expression) {
  const steps = [];
  let rest = expression;
  if (rest.some(Array.isArray)) {
    rest = rest.map(item => (Array.isArray(item) ? compute(item, '+−')[0] : item));
    steps.push(`Nejdřív závorka: ${format(rest)}`);
  }
  rest = compute(rest, '·:');
  steps.push(`${steps.length ? 'Pak' : 'Nejdřív'} násobení a dělení: ${format(rest)}`);
  rest = compute(rest, '+−');
  steps.push(`Nakonec sčítání a odčítání zleva: ${format(rest)}`);
  return { result: rest[0], steps };
}

// Provede zleva jen zadané operace, ostatní ve výrazu nechá.
function compute(expression, signs) {
  const result = [expression[0]];
  for (let i = 1; i < expression.length; i += 2) {
    const [sign, value] = [expression[i], expression[i + 1]];
    if (signs.includes(sign)) result.push(OPERATIONS[sign](result.pop(), value));
    else result.push(sign, value);
  }
  return result;
}

function isComputable(expression) {
  try {
    solve(expression);
    return true;
  } catch {
    return false;
  }
}

function format(expression) {
  return expression
    .map(item => (Array.isArray(item) ? `(${format(item)})` : typeof item === 'number' ? formatNumber(item) : item))
    .join(' ');
}
