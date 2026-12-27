import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/direct-proportion.js';
import { createRandom } from './random.js';

const getAnswers = task => task.questions.map(question => question.answer);

test('klíč CERMATu', () => {
  const task = build(2, { kind: 'shop', goods: 0, hundred: 18, hundreds: 2, bought: 3 });
  assert.deepEqual(getAnswers(task), [36, 300]);
});

const getNumbers = text => [...text.replaceAll('\u00a0', '').matchAll(/\d+/g)].map(match => Number(match[0]));

// Trojčlenka z čísel v textu: a a b jsou v zadání, c a d v otázkách.
const FORMULAS = {
  price: (a, b, c) => [c * b / a],
  amount: (a, b, c) => [c * a / b],
  recipe: (a, b, c, d) => [c * b / a, d * a / b],
  weight: (a, b, c) => [c * b / 1000],
  shop: (a, b, c, d) => [c * b / 1000, d * 1000 / b],
  pack: (a, b, c, d) => [1000 * b / a, d * a / b],
};
const CHECKS = Object.fromEntries(Object.entries(FORMULAS).map(([kind, solve]) => [kind, (_, { text, questions }) => {
  const [a, b] = getNumbers(text);
  return solve(a, b, ...questions.map(({ label }) => getNumbers(label)[0]));
}]));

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
