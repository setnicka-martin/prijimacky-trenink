import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/perimeter.js';
import { createRandom } from './random.js';

const getAnswers = task => task.questions.map(question => question.answer);
const isFew = count => count >= 2 && count <= 4;

test('klíč CERMATu', () => {
  const task = build(2, { kind: 'teeth', parts: 3, side: 6 });
  assert.deepEqual(getAnswers(task), [6, 72, 36]);
});

function getPoints(polygon) {
  return polygon.match(/points="([^"]+)"/)[1].split(' ').map(point => point.split(',').map(Number));
}
// Obvody mnohoúhelníků ze souřadnic v obrázku.
function measure(polygon) {
  const points = getPoints(polygon);
  return points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    return sum + Math.hypot(nextX - x, nextY - y);
  }, 0);
}
const getPolygons = picture => picture.match(/<polygon [^>]+>/g).map(measure);

const CHECKS = {
  rectangle: ({ width, height }) => [2 * width + 2 * height],
  side: ({ height }) => [height],
  regular: ({ side }) => [side],
  notch: ({ cutWidth, cutHeight, place }, { picture }) => {
    assert.notEqual(cutWidth, cutHeight, 'zadání píše o obdélníku, výřez nesmí být čtverec');
    if (place === 'side') {
      const [outerLeft, , cutLeft, , , cutRight, outerRight] = getPoints(picture).map(([x]) => x);
      assert.equal(cutLeft - outerLeft, outerRight - cutRight, 'výřez má být uprostřed');
    }
    return [Math.round(getPolygons(picture)[0] / 14)];
  },
  teeth: ({ parts, side }, { picture, solution }) => {
    const extra = parts * side;
    assert.ok(solution.at(-1).includes(`obvod je tedy větší o dvakrát ${extra} cm: `), solution.at(-1));
    const [square, second, third] = getPolygons(picture).map(length => length * extra / 90);
    assert.ok(Math.abs(second - square - extra) < 1);
    return [side, Math.round(square), Math.round(third - square)];
  },
  strips: ({ parts, side }, { solution }) => {
    const count = parts + 1;
    assert.ok(solution[1].startsWith(isFew(count) ? `To jsou ${count} kratší strany: ` : `To je ${count} kratších stran: `), solution[1]);
    const square = 4 * parts * side;
    return [side, square, parts * 2 * (side + parts * side) - square];
  },
};

for (const level of [0, 1, 2]) {
  test(`obtížnost ${level}: odpovědi podle nezávislého přepočtu, vylosují se oba druhy`, () => {
    const random = createRandom(1);
    const kinds = new Set();
    for (let i = 0; i < 1000; i++) {
      const parameters = drawParameters(level, random);
      const task = build(level, parameters);
      kinds.add(parameters.kind);
      assert.deepEqual(getAnswers(task), CHECKS[parameters.kind](parameters, task), JSON.stringify(parameters));
    }
    assert.equal(kinds.size, 2);
  });
}
