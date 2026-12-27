import { add, divide, multiply, subtract } from './arithmetic.js';
import { createGenerator, drawUntil, pick, plural, randomInt } from './helpers.js';

export const id = 'perimeter';
export const title = 'Obvody';

const REGULAR = {
  3: { name: 'Rovnostranný trojúhelník', explain: 'má tři stejně dlouhé strany' },
  4: { name: 'Čtverec', explain: 'má čtyři stejně dlouhé strany' },
  5: { name: 'Pětiúhelník se stejně dlouhými stranami', explain: 'má pět stejně dlouhých stran' },
  6: { name: 'Šestiúhelník se stejně dlouhými stranami', explain: 'má šest stejně dlouhých stran' },
};
const TRIANGLE_HEIGHT = Math.sqrt(3) / 2;

export const { drawParameters, build } = createGenerator([
  {
    rectangle: { draw: drawRectangle, build: buildRectangle },
    regular: { draw: random => ({ sides: randomInt(random, 3, 6), side: randomInt(random, 3, 20) }), build: buildRegular },
  },
  {
    side: { draw: drawRectangle, build: buildSide },
    notch: { draw: drawNotch, build: buildNotch },
  },
  {
    teeth: { draw: random => ({ parts: randomInt(random, 2, 5), side: randomInt(random, 2, 15) }), build: buildTeeth },
    strips: { draw: random => ({ parts: randomInt(random, 2, 5), side: randomInt(random, 2, 15) }), build: buildStrips },
  },
]);

function drawRectangle(random) {
  return drawUntil(
    () => ({ width: randomInt(random, 5, 25), height: randomInt(random, 3, 15) }),
    ({ width, height }) => width > height && width <= 3 * height);
}

function drawNotch(random) {
  return drawUntil(() => ({
    width: randomInt(random, 8, 20),
    height: randomInt(random, 6, 14),
    cutWidth: randomInt(random, 2, 12),
    cutHeight: randomInt(random, 2, 10),
    place: pick(random, ['corner', 'side']),
  }), ({ width, height, cutWidth, cutHeight }) =>
    width > height && width <= 2 * height && cutWidth <= width - 5 && cutHeight <= height - 3 && cutWidth !== cutHeight);
}

function buildRectangle({ width, height }) {
  const sum = add(width, height);
  const answer = multiply(2, sum);
  return {
    text: `Obdélník má strany dlouhé ${width} cm a ${height} cm.`,
    picture: drawRectanglePicture(width, height, `${height} cm`),
    questions: [{ label: 'Jaký má obvod?', unit: 'cm', answer }],
    solution: [
      `Dvě sousední strany: ${width} + ${height} = ${sum} cm.`,
      `Obvod jsou dvě takové dvojice: 2 · ${sum} = ${answer} cm.`,
    ],
  };
}

function buildRegular({ sides, side }) {
  const { name, explain } = REGULAR[sides];
  const total = multiply(sides, side);
  return {
    text: `${name} má obvod ${total} cm.`,
    picture: drawRegularPicture(sides),
    questions: [{ label: 'Jak dlouhá je jedna strana?', unit: 'cm', answer: divide(total, sides) }],
    solution: [`${name} ${explain}: ${total} : ${sides} = ${side} cm.`],
  };
}

function buildSide({ width, height }) {
  const half = add(width, height);
  const total = multiply(2, half);
  return {
    text: `Obdélník má obvod ${total} cm. Jedna jeho strana je dlouhá ${width} cm.`,
    picture: drawRectanglePicture(width, height, '?'),
    questions: [{ label: 'Jak dlouhá je druhá strana?', unit: 'cm', answer: subtract(half, width) }],
    solution: [
      `Dvě sousední strany jsou polovina obvodu: ${total} : 2 = ${divide(total, 2)} cm.`,
      `Druhá strana: ${half} − ${width} = ${height} cm.`,
    ],
  };
}

function buildNotch({ width, height, cutWidth, cutHeight, place }) {
  const isCorner = place === 'corner';
  const whole = multiply(2, add(width, height));
  const extra = multiply(2, cutHeight);
  const answer = isCorner ? whole : add(whole, extra);
  const left = isCorner ? width - cutWidth : (width - cutWidth) / 2;
  const right = left + cutWidth;
  const top = height - cutHeight;
  const outline = [[0, 0], [0, height], [left, height], [left, top], [right, top], ...(isCorner ? [] : [[right, height], [width, height]]), [width, 0]];
  const scale = 14;
  return {
    text: `Z obdélníku se stranami ${width} cm a ${height} cm vystřihneme ${isCorner ? 'v rohu' : 'uprostřed horní strany'} ` +
      `menší obdélník široký ${cutWidth} cm a vysoký ${cutHeight} cm.`,
    picture: createPicture(width * scale + 90, height * scale + 36, [
      drawPolygon(outline.map(([x, y]) => [60 + x * scale, 6 + (height - y) * scale])),
      drawLabel(60 + width * scale / 2, height * scale + 26, `${width} cm`),
      drawLabel(30, 12 + height * scale / 2, `${height} cm`),
    ]),
    questions: [{ label: 'Jaký obvod má obrazec, který zbyl?', unit: 'cm', answer }],
    solution: [
      `Obvod celého obdélníku: 2 · (${width} + ${height}) = 2 · ${add(width, height)} = ${whole} cm.`,
      ...(isCorner ? [
        'Výřez v rohu obvod nezmění: dvě strany ubraly, dvě stejně dlouhé přibyly.',
        `Obvod obrazce: ${answer} cm.`,
      ] : [
        `Vodorovný kus výřezu nahradí kus horní strany, navíc jsou jen dvě svislé strany: 2 · ${cutHeight} = ${extra} cm.`,
        `Obvod obrazce: ${whole} + ${extra} = ${answer} cm.`,
      ]),
    ],
  };
}

// Zuby z rovnostranných trojúhelníků vystřižené u dolní strany a pak přilepené na horní.
function buildTeeth({ parts, side }) {
  const extra = multiply(parts, side);
  const squareSide = multiply(parts, side);
  const square = multiply(4, squareSide);
  const doubled = multiply(2, extra);
  return {
    text: `Podél celé dolní strany čtverce vystřihneme vedle sebe ${parts} ` +
      `${plural(parts, '', 'stejné rovnostranné trojúhelníky', 'stejných rovnostranných trojúhelníků')}. ` +
      'Vznikne 2. obrazec. Vystřižené trojúhelníky pak přilepíme zvenku podél celé horní strany a vznikne 3. obrazec. ' +
      `Obvod 2. obrazce je o ${extra} cm větší než obvod čtverce.`,
    picture: drawTeethPicture(parts),
    questions: [
      { label: 'Jak dlouhá je strana jednoho trojúhelníku?', unit: 'cm', answer: divide(extra, parts) },
      { label: 'Jaký obvod má čtverec?', unit: 'cm', answer: square },
      { label: 'O kolik centimetrů je obvod 3. obrazce větší než obvod čtverce?', unit: 'cm', answer: doubled },
    ],
    solution: [
      'Každý trojúhelník nahradí jeden díl dolní strany dvěma stejně dlouhými, obvod tedy zvětší o jednu svou stranu.',
      `Strana trojúhelníku: ${extra} : ${parts} = ${side} cm.`,
      `Strana čtverce: ${parts} · ${side} = ${squareSide} cm, jeho obvod: 4 · ${squareSide} = ${square} cm.`,
      `Ve 3. obrazci jsou zuby dole i nahoře, obvod je tedy větší o dvakrát ${extra} cm: 2 · ${extra} = ${doubled} cm.`,
    ],
  };
}

function buildStrips({ parts, side }) {
  const long = multiply(parts, side);
  const strip = multiply(2, add(long, side));
  const square = multiply(4, long);
  const cuts = subtract(parts, 1);
  const added = multiply(2, long);
  const half = divide(strip, 2);
  return {
    text: `Čtverec rozstřihneme na ${parts} ${plural(parts, '', 'stejné obdélníky', 'stejných obdélníků')}. ` +
      `Obvod jednoho obdélníku je ${strip} cm.`,
    picture: createPicture(172, 172, [
      drawPolygon([[6, 6], [166, 6], [166, 166], [6, 166]]),
      ...Array.from({ length: cuts }, (_, i) => `<path d="M${6 + 160 / parts * (i + 1)} 6V166" stroke="#1d2440" stroke-width="2"/>`),
    ]),
    questions: [
      { label: 'Jak dlouhá je kratší strana obdélníku?', unit: 'cm', answer: divide(half, add(parts, 1)) },
      { label: 'Jaký obvod má čtverec?', unit: 'cm', answer: square },
      { label: 'O kolik centimetrů je součet obvodů všech obdélníků větší než obvod čtverce?', unit: 'cm', answer: multiply(cuts, added) },
    ],
    solution: [
      `Delší strana obdélníku je ${parts}krát delší než kratší. Obě dohromady jsou polovina obvodu: ${strip} : 2 = ${half} cm.`,
      `${plural(add(parts, 1), '', 'To jsou', 'To je')} ${add(parts, 1)} ${plural(add(parts, 1), '', 'kratší strany', 'kratších stran')}: ${half} : ${add(parts, 1)} = ${side} cm.`,
      `Strana čtverce: ${parts} · ${side} = ${long} cm, jeho obvod: 4 · ${long} = ${square} cm.`,
      `Každý střih přidá dvě strany čtverce, 2 · ${long} = ${added} cm. ${cuts === 1 ? 'Střih je' : 'Střihy jsou'} ${cuts}: ${cuts} · ${added} = ${multiply(cuts, added)} cm.`,
    ],
  };
}

function drawRectanglePicture(width, height, heightLabel) {
  const scale = 200 / width;
  return createPicture(290, height * scale + 36, [
    drawPolygon([[60, 6], [260, 6], [260, 6 + height * scale], [60, 6 + height * scale]]),
    drawLabel(160, height * scale + 26, `${width} cm`),
    drawLabel(30, 12 + height * scale / 2, heightLabel),
  ]);
}

function drawRegularPicture(sides) {
  // Pootočení, při kterém je dolní strana vodorovná.
  const points = Array.from({ length: sides }, (_, i) => {
    const angle = Math.PI / 2 + Math.PI / sides + 2 * Math.PI * i / sides;
    return [80 + 70 * Math.cos(angle), 80 + 70 * Math.sin(angle)].map(value => Math.round(value * 10) / 10);
  });
  return createPicture(160, 160, [drawPolygon(points)]);
}

function drawTeethPicture(parts) {
  const size = 90;
  const step = size / parts;
  const height = step * TRIANGLE_HEIGHT;
  const top = 50;
  const bottom = top + size;
  // Lomená čára zubů zleva doprava, základna je na dané výšce a vrcholy nad ní.
  const drawTeeth = (left, base) => Array.from({ length: 2 * parts + 1 }, (_, i) =>
    [left + i * step / 2, i % 2 === 0 ? base : base - height].map(value => Math.round(value * 10) / 10));
  const [first, second, third] = [4, 114, 224];
  return createPicture(320, bottom + 30, [
    drawPolygon([[first, top], [first + size, top], [first + size, bottom], [first, bottom]]),
    `<polyline points="${drawTeeth(first, bottom).join(' ')}" fill="none" stroke="#1d2440" stroke-width="2"/>`,
    drawPolygon([[second + size, top], [second, top], ...drawTeeth(second, bottom)]),
    drawPolygon([...drawTeeth(third, top).toReversed(), ...drawTeeth(third, bottom)]),
    ...[first, second, third].map((left, i) => drawLabel(left + size / 2, bottom + 22, ['čtverec', '2. obrazec', '3. obrazec'][i])),
  ]);
}

function drawPolygon(points) {
  return `<polygon points="${points.map(point => point.join(',')).join(' ')}" fill="#dbe4fb" stroke="#1d2440" stroke-width="2"/>`;
}

function drawLabel(x, y, text) {
  return `<text x="${x}" y="${y}" text-anchor="middle">${text}</text>`;
}

function createPicture(width, height, content) {
  return `<svg role="img" aria-label="Obrazec k úloze" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" ` +
    `font-size="16" fill="#1d2440">${content.join('')}</svg>`;
}
