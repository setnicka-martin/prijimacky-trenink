import { add, divide, divideMentally, multiply, subtract } from './arithmetic.js';
import { drawUntil, formatNumber, pick, plural, randomInt } from './helpers.js';

export const id = 'grid-area';
export const title = 'Obsah ve čtvercové síti';

const UNITS = ['cm²', 'm²', 'km²'];
const WHITE = '#ffffff';
const GREY = '#a9b1c4';
const BLACK = '#1d2440';

export function drawParameters(level, random) {
  const unit = pick(random, UNITS);
  if (level === 0) {
    const count = randomInt(random, 3, 6);
    return {
      unit,
      squareArea: randomInt(random, 2, 9),
      heights: drawUntil(
        () => Array.from({ length: count }, () => randomInt(random, 1, 5)),
        heights => new Set(heights).size > 1),
    };
  }
  if (level === 1) {
    return { unit, squareArea: randomInt(random, 2, 9), outline: drawOutline(random) };
  }
  return drawUntil(() => {
    const width = randomInt(random, 4, 10);
    return {
      unit,
      squareArea: pick(random, [4, 9, 16, 25]),
      width,
      height: randomInt(random, 4, 8),
      left: randomInt(random, 2, 7),
      right: randomInt(random, 1, 6),
      split: randomInt(random, 1, width - 1),
      mirrored: random() < 0.5,
    };
  }, isExamValid);
}

function drawOutline(random) {
  const count = randomInt(random, 2, 3);
  return drawUntil(() => {
    const outline = [[0, randomInt(random, 0, 5)]];
    for (let i = 1; i <= count; i++) {
      outline.push([outline[i - 1][0] + randomInt(random, 1, 4), randomInt(random, i === count ? 0 : 1, 5)]);
    }
    return outline;
  }, outline => {
    const bands = getBands(outline);
    return outline.at(-1)[0] <= 8
      && bands.some(({ difference }) => difference > 0)
      && bands.every(({ width, difference }) => width * difference % 2 === 0);
  });
}

function isExamValid({ squareArea, width, height, left, right, split }) {
  if (right >= left || left >= height || (left - right) * split % width !== 0) return false;
  const middle = left - (left - right) * split / width;
  if ([split * middle, (width - split) * (middle - right), width * (left - right)].some(area => area % 2 !== 0)) return false;
  const whiteSquares = width * (height - left) + width * (left - right) / 2;
  try {
    divideMentally(whiteSquares * squareArea, whiteSquares);
    return true;
  } catch {
    return false;
  }
}

export function build(level, parameters) {
  return [buildColumns, buildOutline, buildExam][level](parameters);
}

function buildColumns({ unit, squareArea, heights }) {
  const count = heights.reduce(add);
  const outline = heights.flatMap((height, i) => [[i, height], [i + 1, height]]);
  return buildGreyFigure(unit, squareArea, outline, count, [
    `Čtverečky po sloupcích: ${heights.join(' + ')} = ${count}.`,
  ]);
}

function buildOutline({ unit, squareArea, outline }) {
  const steps = [];
  const areas = getBands(outline).map(({ width, low, difference }, i) => {
    const { area, description } = measureBand(width, low, difference);
    steps.push(`${i + 1}. část zleva: ${description}.`);
    return area;
  });
  const count = areas.reduce(add);
  return buildGreyFigure(unit, squareArea, outline, count, [
    'Obrazec rozdělíme svislými čarami na části. Trojúhelník je polovina obdélníku.',
    ...steps,
    `Dohromady: ${areas.join(' + ')} = ${formatSquares(count)}.`,
  ]);
}

function buildGreyFigure(unit, squareArea, outline, count, steps) {
  const width = outline.at(-1)[0];
  const answer = multiply(count, squareArea);
  return {
    text: `Jeden čtvereček sítě má obsah ${squareArea} ${unit}.`,
    picture: drawGrid({ left: -1, bottom: -1, right: width + 1, top: Math.max(...outline.map(([, y]) => y)) + 1 },
      [{ color: GREY, points: [[0, 0], ...outline, [width, 0]] }]),
    questions: [{ label: 'Jaký obsah má šedý obrazec?', unit, answer }],
    solution: [...steps, `Obsah: ${count} · ${squareArea} = ${answer} ${unit}.`],
  };
}

function buildExam({ unit, squareArea, width, height, left, right, split, mirrored }) {
  const middle = subtract(left, divideExactly(multiply(subtract(left, right), split), width));
  const white = measureBand(width, subtract(height, left), subtract(left, right));
  const underBlack = measureBand(split, 0, middle);
  const rest = measureBand(subtract(width, split), right, subtract(middle, right));
  const grey = add(underBlack.area, rest.area);
  const whiteArea = multiply(white.area, squareArea);
  const answer = divideMentally(whiteArea, white.area);
  const greyArea = multiply(grey, answer);

  const place = points => points.map(([x, y]) => [mirrored ? width - x : x, y]);
  return {
    text: `Obdélník ve čtvercové síti je rozdělený na bílý, černý a šedý obrazec. Bílý obrazec má obsah ${formatNumber(whiteArea)} ${unit}.`,
    picture: drawGrid({ left: 0, bottom: 0, right: width, top: height }, [
      { color: WHITE, points: place([[0, left], [0, height], [width, height], [width, right]]) },
      { color: BLACK, points: place([[0, 0], [0, left], [split, middle]]) },
      { color: GREY, points: place([[0, 0], [split, middle], [width, right], [width, 0]]) },
    ]),
    questions: [
      { label: 'Jaký obsah má jeden čtvereček sítě?', unit, answer },
      { label: 'Jaký obsah má šedý obrazec?', unit, answer: greyArea },
    ],
    solution: [
      'Obrazce rozdělíme na obdélníky a trojúhelníky. Trojúhelník je polovina obdélníku.',
      `Bílý obrazec: ${white.description}.`,
      `Jeden čtvereček: ${formatNumber(whiteArea)} : ${white.area} = ${answer} ${unit}.`,
      `Šedý obrazec pod černým: ${underBlack.description}.`,
      `Zbytek šedého obrazce: ${rest.description}.`,
      `Šedý obrazec: ${underBlack.area} + ${rest.area} = ${formatSquares(grey)}, obsah ${grey} · ${answer} = ${formatNumber(greyArea)} ${unit}.`,
    ],
  };
}

// Výška mřížového bodu se v postupu neukazuje, je vidět v obrázku.
function divideExactly(a, b) {
  if (a % b !== 0) throw new Error('Přímka neprochází mřížovým bodem');
  return a / b;
}

function getBands(outline) {
  return outline.slice(1).map(([x, y], i) => {
    const [previousX, previousY] = outline[i];
    return { width: x - previousX, low: Math.min(y, previousY), difference: Math.abs(y - previousY) };
  });
}

// Pás je obdélník o výšce low a nad ním trojúhelník o výšce difference.
function measureBand(width, low, difference) {
  const rectangle = multiply(width, low);
  const doubled = multiply(width, difference);
  const triangle = divide(doubled, 2);
  const area = add(rectangle, triangle);
  const parts = [];
  if (rectangle > 0) parts.push(`obdélník ${width} · ${low} = ${rectangle}`);
  if (triangle > 0) parts.push(`trojúhelník ${width} · ${difference} : 2 = ${triangle}`);
  const sum = parts.length > 1 ? `, dohromady ${rectangle} + ${triangle} = ${area}` : '';
  return { area, description: `${parts.join(' a ')}${sum}` };
}

function formatSquares(count) {
  return `${count} ${plural(count, 'čtvereček', 'čtverečky', 'čtverečků')}`;
}

// Souřadnice v obrázku jsou ve čtverečcích sítě, osa y míří dolů.
function drawGrid({ left, bottom, right, top }, figures) {
  const [width, height] = [right - left, top - bottom];
  const polygons = figures.map(({ color, points }) =>
    `<polygon points="${points.map(([x, y]) => `${x},${-y}`).join(' ')}" fill="${color}"/>`);
  const lines = [
    ...Array.from({ length: width + 1 }, (_, i) => `M${left + i} ${-top}v${height}`),
    ...Array.from({ length: height + 1 }, (_, i) => `M${left} ${-top + i}h${width}`),
  ];
  return `<svg role="img" aria-label="Obrazec ve čtvercové síti" width="${width * 36}" height="${height * 36}" ` +
    `viewBox="${left - 0.05} ${-top - 0.05} ${width + 0.1} ${height + 0.1}">` +
    `<rect x="${left}" y="${-top}" width="${width}" height="${height}" fill="${WHITE}"/>${polygons.join('')}` +
    `<path d="${lines.join('')}" stroke="#6f7892" stroke-width="0.04" fill="none"/></svg>`;
}
