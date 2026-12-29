import { add, multiply, subtract } from './arithmetic.js';
import { createGenerator, drawUntil, pick, plural, randomInt, shuffle } from './helpers.js';

export const id = 'cube-solids';
export const title = 'Tělesa z krychliček';
export const streakLevels = [0, 1, 2];

// Krychlička je [x, y, z]: x doprava, y dozadu, z nahoru. Na obrázku se y kreslí šikmo doprava nahoru.
const DEPTH = 0.45;
// Obrazec je schodiště opřené o roh corner: [je vpravo, je nahoře].
const VIEWS = {
  top: { name: 'shora', project: ([x, y]) => [x, y], corner: [false, true] },
  front: { name: 'zepředu', project: ([x, , z]) => [x, z], corner: [false, false] },
  right: { name: 'zprava', project: ([, y, z]) => [y, z], corner: [true, false] },
};
const SQUARES = [0, 1, 2].flatMap(a => [0, 1, 2].map(b => [a, b]));
const DIRECTIONS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// Otočení o čtvrt kruhu kolem svislé osy a kolem osy x, jejich skládáním vznikne všech 24 poloh.
const TURNS = [([x, y, z]) => [-y, x, z], ([x, y, z]) => [x, -z, y]];

export const { drawParameters, build } = createGenerator([
  {
    count: { draw: random => ({ heights: drawHeights(random, 3, 2, 3) }), build: buildCount },
    view: { draw: random => drawView(random, ['top', 'front']), build: buildView },
  },
  {
    missing: { draw: drawMissing, build: buildMissing },
    view: { draw: random => drawView(random, ['front', 'right']), build: buildView },
  },
  {
    odd: { draw: random => drawGlued(random, 4, 1), build: buildOdd },
    same: { draw: random => drawGlued(random, 1, 3), build: buildSame },
  },
]);

// ---------- Stavby na podložce: výšky sloupců po řadách odpředu dozadu ----------

// Sloupec není nižší než žádný před ním ani vpravo od něj, žádný proto není schovaný.
function drawHeights(random, width, depth, height) {
  return drawUntil(
    () => Array.from({ length: depth }, () => Array.from({ length: width }, () => randomInt(random, 0, height))),
    rows => rows.every((row, y) => row.every((value, x) =>
      value >= (row[x + 1] ?? 0) && value >= (y > 0 ? rows[y - 1][x] : 0)))
      && rows.flat().reduce(add) >= 5 && rows[0][0] > 0 && new Set(rows.flat()).size > 1);
}

function toCubes(heights) {
  return heights.flatMap((row, y) => row.flatMap((height, x) => Array.from({ length: height }, (_, z) => [x, y, z])));
}

function drawMissing(random) {
  return drawUntil(() => ({ heights: drawHeights(random, 3, 3, 3) }), ({ heights }) => {
    const cubes = toCubes(heights);
    return cubes.length <= 20 && multiply(...getBox(cubes).slice(0, 2)) * getBox(cubes)[2] - cubes.length >= 4;
  });
}

// Nabídka: správný obrazec, jiný pohled nebo zrcadlový obraz a oba ještě jednou se stejným čtverečkem navíc nebo bez něj.
// Každá možnost se tak ostatním podobá stejně a správnou neprozradí.
function drawView(random, names) {
  const isAdded = random() < 0.5;
  return drawUntil(() => {
    const heights = drawHeights(random, 3, 3, 3);
    const view = pick(random, names);
    const cubes = toCubes(heights);
    const answer = project(cubes, view);
    const { corner: [isRight, isTop] } = VIEWS[view];
    const others = [
      ...Object.keys(VIEWS).filter(name => name !== view).map(name => [project(cubes, name), VIEWS[name].corner]),
      [normalize(answer.map(([a, b]) => [-a, b])), [!isRight, isTop]],
    ];
    const offers = others.flatMap(([other, corner]) => SQUARES.map(square => [
      answer, other, changeSquare(answer, square, isAdded, VIEWS[view].corner), changeSquare(other, square, isAdded, corner),
    ])).filter(choices => choices.every(Boolean) && new Set(choices.map(String)).size === 4);
    return { heights, view, choices: offers.length > 0 ? shuffle(random, pick(random, offers)) : null };
  }, ({ choices }) => choices !== null);
}

// Přidá nebo ubere čtvereček, null, když to nejde nebo obrazec přestane být schodištěm.
function changeSquare(squares, square, isAdded, corner) {
  const rest = squares.filter(other => String(other) !== String(square));
  if ((rest.length === squares.length) !== isAdded) return null;
  const changed = isAdded ? [...rest, square] : rest;
  return isStaircase(changed, corner) ? normalize(changed) : null;
}

// Vede od každého čtverečku k rohu plná řada i plný sloupec? Obrazec musí začínat na nule, jinak by se v nabídce posunul.
function isStaircase(squares, corner) {
  const used = new Set(squares.map(String));
  return [0, 1].every(axis => {
    const values = squares.map(square => square[axis]);
    const edge = corner[axis] ? Math.max(...values) : 0;
    return Math.min(...values) === 0 && squares.every(square =>
      square[axis] === edge || used.has(String(square.with(axis, square[axis] + (corner[axis] ? 1 : -1)))));
  });
}

function buildCount({ heights }) {
  const rows = heights.map(row => row.reduce(add)).filter(count => count > 0);
  const answer = rows.reduce(add);
  return {
    text: 'Stavba je z krychliček, které stojí na podložce nebo na jiné krychličce. Žádný sloupec není schovaný za jiným.',
    picture: drawSolid(toCubes(heights)),
    questions: [{ label: 'Kolik krychliček má stavba?', answer }],
    solution: [
      ...heights.map((row, y) => [row.filter(height => height > 0), y]).filter(([row]) => row.length > 0)
        .map(([row, y]) => `${y + 1}. řada zepředu, sloupce zleva: ${row.length > 1 ? `${row.join(' + ')} = ` : ''}${row.reduce(add)}.`),
      ...(rows.length > 1 ? [`Dohromady: ${rows.join(' + ')} = ${answer}.`] : []),
    ],
  };
}

function buildMissing({ heights }) {
  const cubes = toCubes(heights);
  const [width, depth, height] = getBox(cubes);
  const layer = multiply(width, depth);
  const whole = multiply(layer, height);
  const layers = Array.from({ length: height }, (_, z) => cubes.filter(cube => cube[2] === z).length);
  return {
    text: 'Stavba je z krychliček, které stojí na podložce nebo na jiné krychličce. Žádný sloupec není schovaný za jiným. ' +
      'Krychličky chceme doplnit tak, aby vznikl co nejmenší plný kvádr nebo krychle.',
    picture: drawSolid(cubes),
    questions: [
      { label: 'Kolik krychliček má stavba teď?', answer: cubes.length },
      { label: 'Kolik krychliček musíme přidat?', answer: subtract(whole, cubes.length) },
    ],
    solution: [
      `Krychličky po patrech odspodu: ${layers.length > 1 ? `${layers.join(' + ')} = ` : ''}${layers.reduce(add)}.`,
      `Doplněné těleso má v jednom patře ${width} · ${depth} = ${layer} a pater je ${height}: ${layer} · ${height} = ${whole}.`,
      `Přidáme ${whole} − ${cubes.length} = ${subtract(whole, cubes.length)}.`,
    ],
  };
}

function buildView({ heights, view, choices }) {
  const cubes = toCubes(heights);
  const answer = JSON.stringify(project(cubes, view));
  const { name } = VIEWS[view];
  const columns = Object.entries(Object.groupBy(JSON.parse(answer), ([column]) => column)).map(([, squares]) => squares.length);
  return {
    text: 'Stavba je z krychliček. Žádný sloupec není schovaný za jiným.',
    picture: drawSolid(cubes),
    questions: [{
      label: `Co uvidíme při pohledu ${name}?`,
      choices: choices.map(squares => JSON.stringify(squares)),
      pictures: drawAlike(choices, drawSquares),
      answer,
    }],
    solution: [
      {
        top: 'Shora je vidět jeden čtvereček za každý sloupec, na výšce nezáleží. Přední řada je dole.',
        front: 'Při pohledu zepředu určí výšku každého sloupce obrazce nejvyšší sloupec stavby v řadě zepředu dozadu.',
        right: 'Při pohledu zprava určí výšku každého sloupce obrazce nejvyšší sloupec stavby v řadě zleva doprava. Přední řada je vlevo.',
      }[view],
      `Počty čtverečků ve sloupcích obrazce zleva: ${columns.join(', ')}.`,
    ],
  };
}

// ---------- Slepená tělesa: návod a jeho otočené kopie ----------

// rights je počet těles podle návodu, wrongs počet ostatních.
function drawGlued(random, rights, wrongs) {
  return drawUntil(() => {
    const cubes = drawConnected(random, randomInt(random, 5, 7));
    const [guide, ...copies] = shuffle(random, listPositions(cubes).filter(isWholeVisible)).slice(0, rights + 1);
    if (copies.length < rights) return null;
    const others = [];
    for (let i = 0; i < 40 && others.length < wrongs; i++) {
      const other = moveCube(random, cubes);
      if (!other || describe(other) === describe(cubes)) continue;
      // Stejný obrázek nesmí být v nabídce dvakrát.
      const visible = listPositions(other).filter(position => isWholeVisible(position)
        && !others.some(used => String(used) === String(position)));
      if (visible.length > 0) others.push(pick(random, visible));
    }
    return others.length === wrongs ? { guide, choices: shuffle(random, [...copies, ...others]) } : null;
  }, Boolean);
}

function drawConnected(random, count) {
  const cubes = [[0, 0, 0]];
  while (cubes.length < count) {
    const next = pick(random, listFree(cubes));
    cubes.push(next);
  }
  return cubes;
}

// Přesune jednu krychličku jinam, null, když se tím těleso rozpadne.
function moveCube(random, cubes) {
  const removed = randomInt(random, 0, cubes.length - 1);
  const rest = cubes.filter((_, i) => i !== removed);
  if (!isConnected(rest)) return null;
  return [...rest, pick(random, listFree(rest).filter(cube => String(cube) !== String(cubes[removed])))];
}

function listFree(cubes) {
  const used = new Set(cubes.map(String));
  return cubes.flatMap(listNeighbors).filter(cube => !used.has(String(cube)));
}

function listNeighbors([x, y, z]) {
  return DIRECTIONS.map(([dx, dy, dz]) => [x + dx, y + dy, z + dz]);
}

function isConnected(cubes) {
  const left = new Set(cubes.map(String));
  const queue = [cubes[0]];
  left.delete(String(cubes[0]));
  while (queue.length > 0) {
    for (const cube of listNeighbors(queue.pop())) if (left.delete(String(cube))) queue.push(cube);
  }
  return left.size === 0;
}

function listPositions(cubes) {
  const found = new Map();
  const queue = [normalize(cubes)];
  while (queue.length > 0) {
    const position = queue.pop();
    if (found.has(String(position))) continue;
    found.set(String(position), position);
    queue.push(...TURNS.map(turn => normalize(position.map(turn))));
  }
  return [...found.values()];
}

// Čím se tělesa liší bez ohledu na otočení: nejdelší řada a počet krychliček s jedinou sousední.
function measure(cubes) {
  const used = new Set(cubes.map(String));
  const lengths = cubes.flatMap(([x, y, z]) => [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([dx, dy, dz]) => {
    let length = 1;
    while (used.has(String([x + dx * length, y + dy * length, z + dz * length]))) length++;
    return length;
  }));
  const ends = cubes.filter(cube => listNeighbors(cube).filter(neighbor => used.has(String(neighbor))).length === 1).length;
  return { longest: Math.max(...lengths), ends };
}

function describe(cubes) {
  const { longest, ends } = measure(cubes);
  return `nejdelší řada má ${longest} ${plural(longest, 'krychličku', 'krychličky', 'krychliček')}, ` +
    `jen jedné další se ${plural(ends, 'dotýká', 'dotýkají', 'dotýká')} ${ends} ${plural(ends, 'krychlička', 'krychličky', 'krychliček')}`;
}

function buildOdd({ guide, choices }) {
  return buildGlued(guide, choices, 'Právě jedno z těles není slepené podle návodu. Které?', cubes => describe(cubes) !== describe(guide));
}

function buildSame({ guide, choices }) {
  return buildGlued(guide, choices, 'Právě jedno z těles je slepené podle návodu. Které?', cubes => describe(cubes) === describe(guide));
}

function buildGlued(guide, choices, label, isAnswer) {
  return {
    text: `Podle návodu na obrázku slepíme těleso z ${guide.length} krychliček. Hotové těleso jde libovolně otočit. ` +
      'Na každém obrázku jsou vidět všechny krychličky.',
    picture: drawSolid(guide),
    questions: [{
      label,
      choices: choices.map(cubes => JSON.stringify(cubes)),
      pictures: drawAlike(choices, drawSolid),
      answer: JSON.stringify(choices.find(isAnswer)),
    }],
    solution: [
      'Porovnáme nejdelší rovnou řadu a krychličky, které se stěnou dotýkají jen jedné další.',
      `Návod: ${describe(guide)}.`,
      ...choices.map((cubes, i) => `${'ABCDE'[i]}) ${describe(cubes) === describe(guide) ? 'stejně jako návod' : describe(cubes)}.`),
    ],
  };
}

// ---------- Společné výpočty a kreslení ----------

// Posune útvar k nule a seřadí, stejné útvary tak mají stejný zápis.
function normalize(points) {
  const lowest = points[0].map((_, axis) => Math.min(...points.map(point => point[axis])));
  return points.map(point => point.map((value, axis) => value - lowest[axis]))
    .sort((a, b) => a.map((value, axis) => value - b[axis]).find(difference => difference !== 0) ?? 0);
}

function getBox(cubes) {
  return [0, 1, 2].map(axis => 1 + Math.max(...cubes.map(cube => cube[axis])));
}

function project(cubes, view) {
  const squares = cubes.map(VIEWS[view].project);
  return normalize([...new Map(squares.map(square => [String(square), square])).values()]);
}

// Je z každé krychličky vidět aspoň polovina některé stěny? Zkouší se 10 × 10 bodů na stěnu.
function isWholeVisible(cubes) {
  const points = Array.from({ length: 100 }, (_, i) => [(i % 10 + 0.5) / 10, (Math.floor(i / 10) + 0.5) / 10]);
  const faces = [([x, y, z], a, b) => [x + a, y, z + b], ([x, y, z], a, b) => [x + 1, y + a, z + b], ([x, y, z], a, b) => [x + a, y + b, z + 1]];
  return cubes.every(cube => faces.some(getPoint =>
    points.filter(([a, b]) => !isHidden(getPoint(cube, a, b), cubes)).length >= 50));
}

// Stojí mezi bodem a pozorovatelem jiná krychlička? Směr k pozorovateli je [DEPTH, -1, DEPTH].
function isHidden([px, py, pz], cubes) {
  return cubes.some(([x, y, z]) => {
    // Úsek paprsku, který prochází krychličkou.
    const enter = Math.max((x - px) / DEPTH, py - y - 1, (z - pz) / DEPTH, 0);
    const leave = Math.min((x + 1 - px) / DEPTH, py - y, (z + 1 - pz) / DEPTH);
    return leave - enter > 1e-9;
  });
}

// Obrázky možností ve stejně velkých čtvercích, krychličky tak mají všude stejnou velikost.
function drawAlike(choices, draw) {
  const size = Math.max(...choices.flatMap(getPictureSize));
  return choices.map(points => draw(points, size));
}

// Šířka a výška obrázku tělesa nebo obrazce ze čtverečků.
function getPictureSize(points) {
  const sizes = points[0].map((_, axis) => 1 + Math.max(...points.map(point => point[axis])));
  if (sizes.length === 2) return sizes;
  const [width, depth, height] = sizes;
  return [width + DEPTH * depth, height + DEPTH * depth];
}

function drawSolid(cubes, size) {
  const toPoint = ([x, y, z]) => [x + DEPTH * y, -(z + DEPTH * y)].map(value => Math.round(value * 100) / 100);
  const drawFace = (corners, color) => `<polygon points="${corners.map(toPoint).join(' ')}" fill="${color}"/>`;
  // Odzadu dopředu, zleva doprava a zdola nahoru, bližší krychlička tak překryje vzdálenější.
  const faces = cubes.toSorted((a, b) => b[1] - a[1] || a[0] - b[0] || a[2] - b[2]).flatMap(([x, y, z]) => [
    drawFace([[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]], '#dbe4fb'),
    drawFace([[x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x + 1, y, z + 1]], '#7d9be8'),
    drawFace([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], '#ffffff'),
  ]);
  return createPicture('Těleso z krychliček', getPictureSize(cubes), faces, size);
}

function drawSquares(squares, size) {
  return createPicture('Pohled na stavbu', getPictureSize(squares),
    squares.map(([x, y]) => `<rect x="${x}" y="${-y - 1}" width="1" height="1" fill="#dbe4fb"/>`), size);
}

// Obsah stojí na ose y = 0 a začíná na x = 0. Se zadanou size je obrázek čtverec a obsah je uprostřed.
function createPicture(label, [width, height], content, size) {
  const [boxWidth, boxHeight] = [size ?? width, size ?? height].map(value => value + 0.1);
  const box = [(width - boxWidth) / 2, -(height + boxHeight) / 2, boxWidth, boxHeight].map(value => Math.round(value * 1000) / 1000);
  return `<svg role="img" aria-label="${label}" width="${Math.round(boxWidth * 44)}" height="${Math.round(boxHeight * 44)}" ` +
    `viewBox="${box.join(' ')}" stroke="#1d2440" stroke-width="0.05" stroke-linejoin="round">${content.join('')}</svg>`;
}
