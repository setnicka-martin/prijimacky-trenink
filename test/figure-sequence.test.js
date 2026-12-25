import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/figure-sequence.js';
import { createRandom } from './random.js';

test('klíč CERMATu', () => {
  const task = build(2, { pattern: 'square', figure: 5, neighbor: 8, difference: 171 });
  assert.deepEqual(task.questions.map(question => question.answer), [25, 17, 86]);
});

// Počty puntíků postupným přičítáním: první obrazec, první přírůstek a o kolik přírůstek roste.
const GROWTH = {
  corner: [1, 2, 0],
  cross: [5, 4, 0],
  square: [1, 3, 2],
  rectangle: [2, 4, 2],
  triangle: [1, 2, 1],
};

function countFigures(pattern) {
  let [count, added, growth] = GROWTH[pattern];
  const counts = [0, count];
  while (counts.length <= 100) {
    count += added;
    added += growth;
    counts.push(count);
  }
  return counts;
}

for (const level of [0, 1, 2]) {
  test(`obtížnost ${level}: přepočet po jednom obrazci`, () => {
    const random = createRandom(1);
    for (let i = 0; i < 1000; i++) {
      const parameters = drawParameters(level, random);
      const { picture, questions } = build(level, parameters);
      const counts = countFigures(parameters.pattern);
      const message = JSON.stringify(parameters);

      const dots = picture.match(/<circle [^>]+>/g);
      assert.equal(dots.length, counts[1] + counts[2] + counts[3], message);
      assert.equal(new Set(dots).size, dots.length, 'puntíky se nepřekrývají');
      assert.equal(questions[0].answer, counts[parameters.figure ?? 4], message);
      if (level === 2) {
        const { neighbor, difference } = parameters;
        assert.equal(questions[1].answer, counts[neighbor + 1] - counts[neighbor], message);
        assert.equal(questions[2].answer, counts.findIndex((count, n) => n > 1 && count - counts[n - 1] === difference), message);
      }
    }
  });
}
