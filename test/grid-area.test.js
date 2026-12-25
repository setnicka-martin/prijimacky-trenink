import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/grid-area.js';
import { createRandom } from './random.js';

test('klíč CERMATu', () => {
  const task = build(2, {
    unit: 'cm²', squareArea: 4, width: 6, height: 5, left: 4, right: 1, split: 2, mirrored: false,
  });
  assert.match(task.text, /obsah 60 cm²/);
  assert.deepEqual(task.questions.map(question => question.answer), [4, 44]);
});

// Obsahy obrazců v obrázku ve čtverečcích, l'Huilierův vzorec ze souřadnic vrcholů.
function measurePicture(picture) {
  return [...picture.matchAll(/<polygon points="([^"]+)"/g)].map(match => {
    const points = match[1].split(' ').map(point => point.split(',').map(Number));
    assert.ok(points.flat().every(Number.isInteger), 'vrcholy leží v mřížových bodech');
    const doubled = points.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = points[(i + 1) % points.length];
      return sum + x * nextY - nextX * y;
    }, 0);
    return Math.abs(doubled) / 2;
  });
}

for (const level of [0, 1]) {
  test(`obtížnost ${level}: obsah šedého obrazce z obrázku`, () => {
    const random = createRandom(1);
    for (let i = 0; i < 1000; i++) {
      const parameters = drawParameters(level, random);
      const { picture, questions } = build(level, parameters);
      const [grey] = measurePicture(picture);
      assert.equal(questions[0].answer, grey * parameters.squareArea, JSON.stringify(parameters));
      assert.equal(questions[0].unit, parameters.unit);
    }
  });
}

test('úroveň zkoušky: obsahy z obrázku', () => {
  const random = createRandom(1);
  for (let i = 0; i < 1000; i++) {
    const parameters = drawParameters(2, random);
    const { text, picture, questions } = build(2, parameters);
    const [white, black, grey] = measurePicture(picture);
    const whiteArea = Number(text.replaceAll('\u00a0', '').match(/obsah (\d+)/)[1]);
    const [squareArea, greyArea] = questions.map(question => question.answer);
    assert.equal(squareArea * white, whiteArea, JSON.stringify(parameters));
    assert.equal(greyArea, squareArea * grey, JSON.stringify(parameters));
    assert.equal(white + black + grey, parameters.width * parameters.height);
  }
});
