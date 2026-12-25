import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/fraction-of-number.js';
import { createRandom } from './random.js';

test('klíč CERMATu', () => {
  const task = build(2, {
    byPart: { change: 'less', parts: 3, result: 18 },
    toPart: { parts: 4, subtract: 3, result: 4 },
    equation: { times: 3, parts: 2, add: 30 },
  });
  assert.deepEqual(task.questions.map(question => question.answer), [27, 28, 12]);
});

function forRandomTasks(level, check) {
  const random = createRandom(1);
  for (let i = 0; i < 1000; i++) {
    const parameters = drawParameters(level, random);
    const task = build(level, parameters);
    check(task, parameters);
  }
}

test('část z čísla', () => {
  forRandomTasks(0, ({ text, questions }) => {
    const [part, parts, number] = text.match(/\d+/g).map(Number);
    assert.ok(part < parts && number <= 100);
    assert.equal(questions[0].answer * parts, number * part, text);
  });
});

test('číslo z jeho části', () => {
  forRandomTasks(1, ({ text, questions }) => {
    const [part, parts, value] = text.match(/\d+/g).map(Number);
    assert.ok(part < parts);
    assert.equal(questions[0].answer * part, value * parts, text);
  });
});

test('úroveň zkoušky: výsledek splní podmínku ze zadání', () => {
  forRandomTasks(2, ({ questions }, { byPart, toPart, equation }) => {
    const [first, second, third] = questions.map(question => question.answer);

    assert.equal(first % byPart.parts, 0);
    const part = first / byPart.parts;
    assert.equal(byPart.change === 'less' ? first - part : first + part, byPart.result);
    assert.match(questions[0].label, byPart.change === 'less' ? /zmenšíme o/ : /zvětšíme o/);

    assert.equal(second / toPart.parts - toPart.subtract, toPart.result);

    assert.equal(third * equation.times, third / equation.parts + equation.add);
  });
});
