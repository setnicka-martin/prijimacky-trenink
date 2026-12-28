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
  tee: {
    getDots: n => [...range(2 * n + 1).map(i => [i, 0]), ...range(n).map(i => [n, i + 1])],
    count: n => add(multiply(3, n), 1),
    explain: (n, count) => `tři ramena po ${n} puntících a jeden společný: 3 · ${n} + 1 = ${count}`,
  },
  frame: {
    getDots: n => range(n).flatMap(i => [[i, 0], [n, i], [n - i, n], [0, n - i]]),
    count: n => multiply(4, n),
    explain: (n, count) => `strana má ${n + 1} ${plural(n + 1, 'puntík', 'puntíky', 'puntíků')}, bez jednoho rohu ${n}: 4 · ${n} = ${count}`,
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

// Vzory, ve kterých přibývá pořád stejný počet puntíků.
const LINEAR_PATTERNS = ['corner', 'cross', 'tee', 'frame'];
// Vzory, ze kterých se na šířku mobilu čitelně vejdou čtyři obrazce.
const NARROW_PATTERNS = ['corner', 'frame', 'square', 'rectangle', 'triangle'];
const STICK_SHAPES = { 3: 'trojúhelníků', 4: 'čtverců' };
const DOTS_TEXT = 'Obrazce z puntíků se zvětšují pořád podle stejného pravidla.';
const FIRST_THREE = 'Na obrázku jsou první tři.';

// Druhy zadání podle obtížnosti.
const KINDS = [
  {
    count: { draw: random => ({ pattern: drawPattern(random), figure: randomInt(random, 4, 7) }), build: buildCount },
    added: { draw: random => ({ pattern: drawPattern(random), figure: randomInt(random, 4, 7) }), build: buildAdded },
    missing: { draw: random => ({ pattern: pick(random, NARROW_PATTERNS), figure: randomInt(random, 2, 3) }), build: buildMissing },
  },
  {
    count: { draw: random => ({ pattern: drawPattern(random), figure: randomInt(random, 10, 30) }), build: buildCount },
    find: { draw: random => ({ pattern: pick(random, LINEAR_PATTERNS), figure: randomInt(random, 10, 30) }), build: buildFind },
    rest: { draw: drawRest, build: buildRest },
  },
  {
    growth: { draw: drawGrowth, build: buildGrowth },
    border: {
      draw: random => ({ light: randomInt(random, 5, 9), dark: randomInt(random, 10, 40), wanted: randomInt(random, 20, 99) }),
      build: buildBorder,
    },
    sticks: { draw: drawSticks, build: buildSticks },
  },
];

export function drawParameters(level, random) {
  const kind = pick(random, Object.keys(KINDS[level]));
  return { kind, ...KINDS[level][kind].draw(random) };
}

export function build(level, { kind, ...parameters }) {
  return KINDS[level][kind].build(parameters);
}

function drawPattern(random) {
  return pick(random, Object.keys(PATTERNS));
}

function drawRest(random) {
  const pattern = pick(random, LINEAR_PATTERNS);
  const { count } = PATTERNS[pattern];
  return { pattern, figure: randomInt(random, 6, 20), rest: randomInt(random, 1, count(2) - count(1) - 1) };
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

function drawSticks(random) {
  const smaller = randomInt(random, 10, 30);
  return {
    sides: randomInt(random, 3, 4),
    figure: randomInt(random, 10, 30),
    wanted: randomInt(random, 20, 60),
    smaller,
    larger: smaller + randomInt(random, 3, 20),
  };
}

function buildCount({ pattern, figure }) {
  const { count, explain } = PATTERNS[pattern];
  const answer = count(figure);
  return {
    text: `${DOTS_TEXT} ${FIRST_THREE}`,
    picture: drawFigures(PATTERNS[pattern]),
    questions: [{ label: `Kolik puntíků má ${figure}. obrazec?`, answer }],
    solution: [`${figure}. obrazec: ${explain(figure, answer)}.`],
  };
}

function buildAdded({ pattern, figure }) {
  const { count, explain } = PATTERNS[pattern];
  const previous = subtract(figure, 1);
  const [smaller, larger] = [count(previous), count(figure)];
  const answer = subtract(larger, smaller);
  return {
    text: `${DOTS_TEXT} ${FIRST_THREE}`,
    picture: drawFigures(PATTERNS[pattern]),
    questions: [{ label: `O kolik puntíků má ${figure}. obrazec více než ${previous}. obrazec?`, answer }],
    solution: [
      `${previous}. obrazec: ${explain(previous, smaller)}.`,
      `${figure}. obrazec: ${explain(figure, larger)}.`,
      `Rozdíl: ${larger} − ${smaller} = ${answer}.`,
    ],
  };
}

function buildMissing({ pattern, figure }) {
  const { count, explain } = PATTERNS[pattern];
  const answer = count(figure);
  return {
    text: `${DOTS_TEXT} Na obrázku jsou první čtyři, ale ${figure}. obrazec chybí.`,
    picture: drawFigures(PATTERNS[pattern], [1, 2, 3, 4], figure),
    questions: [{ label: 'Kolik puntíků má chybějící obrazec?', answer }],
    solution: [`${figure}. obrazec: ${explain(figure, answer)}.`],
  };
}

function buildFind({ pattern, figure }) {
  const { count } = PATTERNS[pattern];
  const total = count(figure);
  return {
    text: `${DOTS_TEXT} ${FIRST_THREE}`,
    picture: drawFigures(PATTERNS[pattern]),
    questions: [{ label: `Kolikátý obrazec má ${total} puntíků?`, answer: figure }],
    solution: explainFind(count, total, 0, ['puntík', 'puntíky', 'puntíků']),
  };
}

function buildRest({ pattern, figure, rest }) {
  const { count } = PATTERNS[pattern];
  const total = add(count(figure), rest);
  return {
    text: `${DOTS_TEXT} ${FIRST_THREE} Máme ${total} puntíků a složíme z nich jeden co největší obrazec.`,
    picture: drawFigures(PATTERNS[pattern]),
    questions: [
      { label: 'Kolikátý obrazec to bude?', answer: figure },
      { label: 'Kolik puntíků zbude?', answer: rest },
    ],
    solution: explainFind(count, total, rest, ['puntík', 'puntíky', 'puntíků']),
  };
}

// Pořadí obrazce z počtu dílků, když jich přibývá pořád stejně.
function explainFind(count, total, rest, items) {
  const first = count(1);
  const step = subtract(count(2), first);
  const added = subtract(total, first);
  const steps = divide(subtract(added, rest), step);
  return [
    `1. obrazec má ${first} ${plural(first, ...items)}, každý další o ${step} více.`,
    `Bez prvního obrazce zbývá ${total} − ${first} = ${added}.`,
    `${added} : ${step} = ${steps}${rest > 0 ? ` a ${plural(rest, 'zbude', 'zbudou', 'zbude')} ${rest}` : ''}, za prvním obrazcem je tedy ještě ${steps} dalších.`,
    `Pořadí obrazce: ${steps} + 1 = ${add(steps, 1)}.`,
  ];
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
    text: `${DOTS_TEXT} ${FIRST_THREE}`,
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

// Čtverec světlých puntíků s tmavým okrajem. Strana okraje je o 2 delší než pořadí obrazce, bez jednoho rohu o 1.
function buildBorder({ light, dark, wanted }) {
  const lightCount = multiply(light, light);
  const darkPart = add(dark, 1);
  const darkCount = multiply(4, darkPart);
  const wantedPart = add(wanted, 1);
  const wantedCount = multiply(4, wantedPart);
  return {
    text: `Obrazce ze světlých a tmavých puntíků se zvětšují pořád podle stejného pravidla. ${FIRST_THREE}`,
    picture: drawFigures({
      getDots: n => range(n + 2).flatMap(x => range(n + 2).map(y => [x, y, x > 0 && x <= n && y > 0 && y <= n])),
    }),
    questions: [
      { label: `Kolik světlých puntíků má ${light}. obrazec?`, answer: lightCount },
      { label: `Kolik tmavých puntíků má ${dark}. obrazec?`, answer: darkCount },
      { label: `Kolikátý obrazec má ${wantedCount} tmavých puntíků?`, answer: wanted },
    ],
    solution: [
      `Světlé puntíky v ${light}. obrazci: ${light} · ${light} = ${lightCount}.`,
      `Strana tmavého okraje má v ${dark}. obrazci ${add(dark, 2)} puntíků, bez jednoho rohu ${darkPart}: 4 · ${darkPart} = ${darkCount}.`,
      `Strana okraje hledaného obrazce bez jednoho rohu: ${wantedCount} : 4 = ${wantedPart}. To je o 1 více než pořadí obrazce: ${wantedPart} − 1 = ${wanted}.`,
    ],
  };
}

function buildSticks({ sides, figure, wanted, smaller, larger }) {
  const shapes = STICK_SHAPES[sides];
  const step = subtract(sides, 1);
  const count = n => add(multiply(step, n), 1);
  const total = count(wanted);
  const figures = subtract(larger, smaller);
  const difference = multiply(figures, step);
  return {
    text: `Z dřívek skládáme řady ${shapes}. Sousední mají společné dřívko. Na obrázku jsou první tři obrazce.`,
    picture: drawSticksPicture(sides),
    questions: [
      { label: `Kolik dřívek má ${figure}. obrazec?`, answer: count(figure) },
      { label: `Kolikátý obrazec má ${total} dřívek?`, answer: wanted },
      { label: `O kolik dřívek má ${larger}. obrazec více než ${smaller}. obrazec?`, answer: difference },
    ],
    solution: [
      `Každý další obrazec přidá ${step} dřívka. ${figure}. obrazec: jedno dřívko na začátku a ${figure}krát ${step} dřívka: ` +
        `${step} · ${figure} + 1 = ${count(figure)}.`,
      ...explainFind(count, total, 0, ['dřívko', 'dřívka', 'dřívek']),
      `Od ${smaller}. k ${larger}. obrazci je to ${larger} − ${smaller} = ${figures} ${plural(figures, 'krok', 'kroky', 'kroků')} po ${step} dřívkách: ` +
        `${figures} · ${step} = ${difference}.`,
    ],
  };
}

function formatRows(count) {
  return `${count} ${plural(count, 'řada', 'řady', 'řad')}`;
}

// Obrazec s pořadím hidden se nenakreslí, místo něj je otazník.
function drawFigures({ getDots }, shown = [1, 2, 3], hidden = null) {
  let left = 0;
  const figures = shown.map(n => {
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
    (n === hidden
      ? `<text x="${x0 + size / 2}" y="${height - own / 2 + 0.5}" text-anchor="middle" font-size="1.6">?</text>`
      : dots.map(([x, y, isLight]) => `<circle cx="${x0 + x + 0.5}" cy="${height - own + y + 0.5}" r="0.38" ` +
        `${isLight ? 'fill="#ffffff" stroke="#2f4bb8" stroke-width="0.08"' : 'fill="#2f4bb8"'}/>`).join('')) +
    `<text x="${x0 + size / 2}" y="${height + 1}" text-anchor="middle">${n}.</text>`);
  return createPicture(width, height, content);
}

// První tři řady trojúhelníků nebo čtverců ze dřívek.
function drawSticksPicture(sides) {
  let left = 0;
  const content = [1, 2, 3].map(n => {
    const nodes = sides === 4
      ? range(n + 1).flatMap(i => [[2 * i, 0], [2 * i, 2]])
      : range(n + 2).map(i => [i, i % 2 === 0 ? 2 : 0]);
    // Dřívko spojuje každý uzel s dalším a s dalším po něm, u čtverců jen ob jeden a svisle.
    const pairs = nodes.flatMap((_, i) => [[i, i + 1], [i, i + 2]])
      .filter(([from, to]) => to < nodes.length && (sides === 3 || to - from === 2 || from % 2 === 0));
    const lines = pairs.map(([from, to]) =>
      `<path d="M${left + nodes[from][0]} ${nodes[from][1]}L${left + nodes[to][0]} ${nodes[to][1]}"/>`);
    const size = nodes.at(-1)[0];
    const label = `<text x="${left + size / 2}" y="3.2" text-anchor="middle">${n}.</text>`;
    left += size + 1.5;
    return `<g stroke="#2f4bb8" stroke-width="0.14" stroke-linecap="round">${lines.join('')}</g>${label}`;
  });
  return createPicture(left - 1.5, 2.2, content);
}

function createPicture(width, height, content) {
  return `<svg role="img" aria-label="Začátek posloupnosti obrazců" width="${(width + 0.2) * 26}" height="${(height + 1.4) * 26}" ` +
    `viewBox="-0.1 -0.1 ${width + 0.2} ${height + 1.4}" font-size="0.8" fill="#1d2440">${content.join('')}</svg>`;
}
