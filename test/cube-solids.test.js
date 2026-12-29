import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/cube-solids.js';
import { createRandom } from './random.js';

const getAnswers = task => task.questions.map(question => question.answer);

// Shodnost těles jinou cestou než generátor: všech 24 otočení jako permutace os se znaménky a determinantem 1.
const ROTATIONS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].flatMap((axes, i) =>
  [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]]
    .filter(signs => signs[0] * signs[1] * signs[2] === ([0, 3, 4].includes(i) ? 1 : -1))
    .map(signs => cube => axes.map((axis, j) => signs[j] * cube[axis])));
function normalize(body) {
  const low = [0, 1, 2].map(axis => Math.min(...body.map(cube => cube[axis])));
  return body.map(cube => cube.map((value, axis) => value - low[axis]).join()).sort().join(';');
}
const isSame = (a, b) => ROTATIONS.some(rotate => normalize(a.map(rotate)) === normalize(b));

// Body přední, pravé a horní stěny krychličky.
const FACES = [
  ([x, y, z], a, b) => [x + a, y, z + b],
  ([x, y, z], a, b) => [x + 1, y + a, z + b],
  ([x, y, z], a, b) => [x + a, y + b, z + 1],
];
// Tělesa mají nejvýš 7 krychliček, souřadnice se proto vejdou do jedné číslice.
const getCode = (x, y, z) => Math.floor(x) + 10 * Math.floor(y) + 100 * Math.floor(z);

// Kolik ze 100 bodů stěny je na obrázku vidět. Od bodu se jde po malých krocích k pozorovateli,
// bod je zakrytý, když některý krok skončí uvnitř krychličky. Generátor to počítá z průsečíků.
function countVisible(body, cube, getPoint) {
  const used = new Set(body.map(other => getCode(...other)));
  let visible = 0;
  for (let i = 0; i < 100; i++) {
    const [x, y, z] = getPoint(cube, (i % 10 + 0.5) / 10, (Math.floor(i / 10) + 0.5) / 10);
    let isCovered = false;
    // Začátek mimo násobky kroku, bod tak nikdy neleží přesně na hraně. Před y = 0 už nic nestojí.
    for (let step = 0.0137; step < y && !isCovered; step += 0.03) {
      isCovered = used.has(getCode(x + 0.45 * step, y - step, z + 0.45 * step));
    }
    if (!isCovered) visible++;
  }
  return visible;
}

const checkGlued = isRight => ({ guide, choices }) => {
  for (const body of [guide, ...choices]) {
    for (const cube of body) {
      assert.ok(FACES.some(face => countVisible(body, cube, face) >= 50), `není dost vidět: ${JSON.stringify([body, cube])}`);
    }
  }
  const right = choices.filter(body => isRight(isSame(guide, body)));
  assert.equal(right.length, 1);
  assert.equal(new Set([guide, ...choices].map(normalize)).size, choices.length + 1, 'obrázky se neopakují');
  assert.ok(choices.every(body => body.length === guide.length));
  return [JSON.stringify(right[0])];
};

const VIEW_STARTS = {
  top: 'Shora je vidět jeden čtvereček za každý sloupec',
  front: 'Při pohledu zepředu určí výšku každého sloupce',
  right: 'Při pohledu zprava určí výšku každého sloupce',
};
const countDifferent = (a, b) => a.filter(square => !b.some(other => String(other) === String(square))).length;
const countCubes = picture => picture.match(/<polygon /g).length / 3;

const CHECKS = {
  count: (_, { picture }) => [countCubes(picture)],
  missing: ({ heights }, { picture }) => {
    const width = Math.max(...heights.map(row => row.filter(Boolean).length));
    const depth = heights.filter(row => row.some(Boolean)).length;
    return [countCubes(picture), width * depth * Math.max(...heights.flat()) - countCubes(picture)];
  },
  view: ({ heights, view, choices }, { questions, solution }) => {
    assert.ok(solution[0].startsWith(VIEW_STARTS[view]), solution[0]);
    const { answer } = questions[0];
    const squares = JSON.parse(answer);
    // Každá možnost se ostatním podobá stejně: součet rozdílných čtverečků je u všech stejný.
    const sums = choices.map(a => choices.reduce((sum, b) => sum + countDifferent(a, b) + countDifferent(b, a), 0));
    assert.equal(new Set(sums).size, 1, JSON.stringify(choices));
    if (view === 'top') {
      assert.equal(squares.length, heights.flat().filter(Boolean).length);
    } else {
      const columns = heights[0].map((_, x) => heights.map(row => row[x]));
      const expected = (view === 'front' ? columns : heights).map(line => Math.max(...line));
      assert.deepEqual(expected.map((_, x) => squares.filter(square => square[0] === x).length), expected);
    }
    return [answer];
  },
  odd: checkGlued(same => !same),
  same: checkGlued(same => same),
};

for (const level of [0, 1, 2]) {
  test(`obtížnost ${level}: odpovědi podle nezávislého přepočtu, vylosují se oba druhy`, () => {
    const random = createRandom(1);
    const kinds = new Set();
    for (let i = 0; i < 300; i++) {
      const parameters = drawParameters(level, random);
      const task = build(level, parameters);
      kinds.add(parameters.kind);
      assert.deepEqual(getAnswers(task), CHECKS[parameters.kind](parameters, task), JSON.stringify(parameters));
    }
    assert.equal(kinds.size, 2);
  });
}

test('obrázky těles a pohledů nepřesahují výřez a v nabídce mají stejné měřítko', () => {
  const random = createRandom(2);
  for (const level of [0, 1, 2]) {
    for (let i = 0; i < 200; i++) {
      const task = build(level, drawParameters(level, random));
      const pictures = task.questions[0].pictures ?? [];
      for (const svg of [task.picture, ...pictures]) {
        const [left, top, width, height] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
        const points = [
          ...[...svg.matchAll(/points="([^"]+)"/g)].flatMap(match => match[1].split(' ').map(point => point.split(',').map(Number))),
          ...[...svg.matchAll(/<rect x="([^"]+)" y="([^"]+)"/g)].flatMap(([, x, y]) => [[+x, +y], [+x + 1, +y + 1]]),
        ];
        assert.ok(points.every(([x, y]) => x >= left && y >= top && x <= left + width && y <= top + height), svg);
      }
      assert.ok(new Set(pictures.map(svg => svg.match(/viewBox="\S+ \S+ ([^"]+)"/)[1])).size <= 1);
    }
  }
});
