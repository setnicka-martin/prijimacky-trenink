import { add, divide, multiply, subtract } from './arithmetic.js';
import { pick, plural, randomInt } from './helpers.js';

export const id = 'figure-sequence';
export const title = 'Posloupnost obrazců';

const range = count => Array.from({ length: count }, (_, i) => i);

// getDots vrací souřadnice puntíků n-tého obrazce, count jejich počet a explain jeho výpočet.
const PATTERNS = {
  corner: {
    getDots: n => [...range(n).map(i => [0, i]), ...range(n - 1).map(i => [i + 1, n - 1])],
    count: n => subtract(multiply(2, n), 1),
    explain: (n, count) => `dvě ramena po ${n} puntících, rohový je společný: 2 · ${n} − 1 = ${count}`,
  },
  cross: {
    getDots: n => [[n, n], ...range(n).flatMap(i => [[i, n], [n + 1 + i, n], [n, i], [n, n + 1 + i]])],
    count: n => add(multiply(4, n), 1),
    explain: (n, count) => `čtyři ramena po ${n} puntících a jeden uprostřed: 4 · ${n} + 1 = ${count}`,
  },
  square: {
    getDots: n => range(n).flatMap(x => range(n).map(y => [x, y])),
    count: n => multiply(n, n),
    explain: (n, count) => `${formatRows(n)} po ${n} puntících: ${n} · ${n} = ${count}`,
  },
  rectangle: {
    getDots: n => range(n + 1).flatMap(x => range(n).map(y => [x, y])),
    count: n => multiply(n, add(n, 1)),
    explain: (n, count) => `${formatRows(n)} po ${n + 1} puntících: ${n} · ${n + 1} = ${count}`,
  },
  triangle: {
    getDots: n => range(n).flatMap(y => range(y + 1).map(x => [x, y])),
    count: n => divide(multiply(n, add(n, 1)), 2),
    explain: (n, count) => `dva takové trojúhelníky složí obdélník ${n} · ${n + 1} = ${multiply(n, n + 1)}, ` +
      `jeden je polovina: ${multiply(n, n + 1)} : 2 = ${count}`,
  },
};

// Přírůstek n-tého obrazce proti předchozímu a zpětné určení pořadí z přírůstku.
const GROWTH = {
  square: {
    rule: 'tolik puntíků, kolik je dvojnásobek jeho pořadí zmenšený o 1',
    getDifference: n => subtract(multiply(2, n), 1),
    findFigure: difference => divide(add(difference, 1), 2),
    explain: (difference, figure) => `(${difference} + 1) : 2 = ${figure}`,
  },
  rectangle: {
    rule: 'tolik puntíků, kolik je dvojnásobek jeho pořadí',
    getDifference: n => multiply(2, n),
    findFigure: difference => divide(difference, 2),
    explain: (difference, figure) => `${difference} : 2 = ${figure}`,
  },
  triangle: {
    rule: 'tolik puntíků, kolik je jeho pořadí',
    getDifference: n => n,
    findFigure: difference => difference,
    explain: (difference, figure) => `pořadí je ${figure}`,
  },
};

export function drawParameters(level, random) {
  if (level === 2) return drawGrowth(random);
  const pattern = pick(random, Object.keys(PATTERNS));
  return level === 0 ? { pattern } : { pattern, figure: randomInt(random, 10, 30) };
}

export function build(level, parameters) {
  return level === 2 ? buildGrowth(parameters) : buildCount(parameters);
}

function drawGrowth(random) {
  const pattern = pick(random, Object.keys(GROWTH));
  return {
    pattern,
    figure: randomInt(random, 5, 9),
    neighbor: randomInt(random, 6, 15),
    difference: GROWTH[pattern].getDifference(randomInt(random, 20, 99)),
  };
}

function buildCount({ pattern, figure = 4 }) {
  const { count, explain } = PATTERNS[pattern];
  const answer = count(figure);
  return {
    text: 'Obrazce z puntíků se zvětšují pořád podle stejného pravidla. Na obrázku jsou první tři.',
    picture: drawFigures(PATTERNS[pattern]),
    questions: [{ label: `Kolik puntíků má ${figure}. obrazec?`, answer }],
    solution: [`${figure}. obrazec: ${explain(figure, answer)}.`],
  };
}

function buildGrowth({ pattern, figure, neighbor, difference }) {
  const { count, explain } = PATTERNS[pattern];
  const answer = count(figure);
  const growth = GROWTH[pattern];
  const next = add(neighbor, 1);
  const [smaller, larger] = [count(neighbor), count(next)];
  const neighborDifference = subtract(larger, smaller);
  const found = growth.findFigure(difference);
  const examples = [2, 3, 4].map(n => {
    const added = subtract(count(n), count(n - 1));
    return `${n}. obrazec o ${added}`;
  });
  return {
    text: 'Obrazce z puntíků se zvětšují pořád podle stejného pravidla. Na obrázku jsou první tři.',
    picture: drawFigures(PATTERNS[pattern]),
    questions: [
      { label: `Kolik puntíků má ${figure}. obrazec?`, answer },
      { label: `O kolik puntíků se liší ${neighbor}. a ${next}. obrazec?`, answer: neighborDifference },
      { label: `V kolikátém obrazci je o ${difference} ${plural(difference, 'puntík', 'puntíky', 'puntíků')} více než v předchozím?`, answer: found },
    ],
    solution: [
      `${figure}. obrazec: ${explain(figure, answer)}.`,
      `${next}. obrazec má ${larger} a ${neighbor}. obrazec ${smaller} puntíků: ${larger} − ${smaller} = ${neighborDifference}.`,
      `Proti předchozímu přibývá: ${examples.join(', ')}. Každý obrazec tedy přidá ${growth.rule}.`,
      `Hledaný obrazec: ${growth.explain(difference, found)}.`,
    ],
  };
}

function formatRows(count) {
  return `${count} ${plural(count, 'řada', 'řady', 'řad')}`;
}

function drawFigures({ getDots }) {
  let left = 0;
  const figures = [1, 2, 3].map(n => {
    const dots = getDots(n);
    const size = 1 + Math.max(...dots.map(([x]) => x));
    const height = 1 + Math.max(...dots.map(([, y]) => y));
    const figure = { dots, left, size, height, n };
    left += size + 1.5;
    return figure;
  });
  const width = left - 1.5;
  const height = Math.max(...figures.map(figure => figure.height));
  const content = figures.map(({ dots, left: x0, size, height: own, n }) =>
    dots.map(([x, y]) => `<circle cx="${x0 + x + 0.5}" cy="${height - own + y + 0.5}" r="0.38" fill="#2f4bb8"/>`).join('') +
    `<text x="${x0 + size / 2}" y="${height + 1}" text-anchor="middle">${n}.</text>`);
  return createPicture(width, height, content);
}

function createPicture(width, height, content) {
  return `<svg role="img" aria-label="První tři obrazce" width="${width * 26}" height="${(height + 1.4) * 26}" ` +
    `viewBox="0 0 ${width} ${height + 1.4}" font-size="0.8" fill="#1d2440">${content.join('')}</svg>`;
}
