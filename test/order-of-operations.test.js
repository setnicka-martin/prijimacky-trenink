import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/order-of-operations.js';
import { createRandom } from './random.js';

test('klíč CERMATu', () => {
  const task = build(2, {
    expressions: [
      [45, '−', 15, ':', 5, '+', 42, ':', [10, '−', 4]],
      [50, '·', 1600, '−', 1600, ':', 40, '+', 40],
    ],
  });
  assert.deepEqual(task.questions.map(question => question.answer), [49, 80_000]);
});

for (const [level, operations, count] of [[0, 2, 1], [1, 3, 1], [2, 4, 2]]) {
  test(`obtížnost ${level}: přepočet ze zobrazeného výrazu`, () => {
    const random = createRandom(1);
    for (let i = 0; i < 1000; i++) {
      const task = build(level, drawParameters(level, random));
      assert.equal(task.questions.length, count);
      for (const { label, answer } of task.questions) {
        assert.ok(label.match(/[+−·:]/g).length >= operations, label);
        assert.equal(evaluate(label.replace(/[\s=]/g, '')), answer, label);
      }
    }
  });
}

// Zjednodušuje text výrazu po jedné operaci: závorka, násobení a dělení, sčítání a odčítání.
function evaluate(text) {
  const rules = [/\((\d+)([+−])(\d+)\)/, /(\d+)([·:])(\d+)/, /(\d+)([+−])(\d+)/];
  while (!/^\d+$/.test(text)) {
    const rule = rules.find(candidate => candidate.test(text));
    assert.ok(rule, `Nečitelný výraz ${text}`);
    text = text.replace(rule, (match, a, sign, b) => calculate(Number(a), sign, Number(b)));
  }
  return Number(text);
}

function calculate(a, sign, b) {
  if (sign === ':') assert.ok([1, 10, 100, 1000].some(unit => b % unit === 0 && b / unit >= 1 && b / unit <= 9), `${a} : ${b}`);
  const result = { '+': a + b, '−': a - b, '·': a * b, ':': a / b }[sign];
  assert.ok(Number.isInteger(result) && result >= 0 && result <= 1_000_000, `${a} ${sign} ${b}`);
  return result;
}
