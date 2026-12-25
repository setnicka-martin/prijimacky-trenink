import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/digit-counting.js';
import { createRandom } from './random.js';

test('klíč CERMATu', () => {
  const [question] = build(2, { digit: 4, last: 100, wrong: [10, 11, 19, 21] }).questions;
  assert.equal(question.answer, '20krát');
  assert.deepEqual(question.choices, ['10krát', '11krát', '19krát', '20krát', '21krát']);
});

test('postup popíše jediné číslo bez rozsahu', () => {
  const getSteps = last => build(2, { digit: 1, last, wrong: [] }).solution;
  assert.ok(getSteps(100).includes('Stovky: číslo 100, celkem 1.'));
  assert.ok(getSteps(110).includes('Stovky: čísla od 100 do 110, celkem 110 − 99 = 11.'));
  forRandomTasks(2, (questions, parameters) => {
    for (const step of build(2, parameters).solution) assert.doesNotMatch(step, /od (\d+) do \1(?!\d)/);
  });
});

function countDigit(digit, last, isCounted) {
  let count = 0;
  for (let number = 1; number <= last; number++) {
    const digits = [...String(number)].reverse();
    count += digits.filter((value, place) => value === String(digit) && isCounted(place)).length;
  }
  return count;
}

function forRandomTasks(level, check) {
  const random = createRandom(1);
  for (let i = 0; i < 1000; i++) {
    const parameters = drawParameters(level, random);
    check(build(level, parameters).questions, parameters);
  }
}

test('číslice na místě jednotek', () => {
  forRandomTasks(0, ([question], { digit, last }) => {
    assert.equal(question.answer, countDigit(digit, last, place => place === 0), `${digit} do ${last}`);
  });
});

test('jednotky a desítky zvlášť', () => {
  forRandomTasks(1, ([ones, tens], { digit, last }) => {
    assert.equal(ones.answer, countDigit(digit, last, place => place === 0), `${digit} do ${last}`);
    assert.equal(tens.answer, countDigit(digit, last, place => place === 1), `${digit} do ${last}`);
  });
});

test('všechny výskyty číslice', () => {
  const positions = new Set();
  forRandomTasks(2, ([question], { digit, last }) => {
    assert.equal(question.answer, `${countDigit(digit, last, () => true)}krát`, `${digit} do ${last}`);
    assert.equal(question.choices.length, 5);
    positions.add(question.choices.indexOf(question.answer));
  });
  assert.ok(positions.size > 1, 'správná možnost není pořád na stejném místě');
});
