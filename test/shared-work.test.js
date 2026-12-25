import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/shared-work.js';
import { createRandom } from './random.js';

test('klíč CERMATu', () => {
  const task = build(2, { theme: 0, minutes: 10, times: 3, parts: 2, unit: 50, slow: 50, split: 5, count: 12 });
  assert.deepEqual(readRates(task.text), [[30, 900], [10, 250]]);
  assert.match(task.questions[2].label, /360/);
  assert.deepEqual(task.questions.map(question => question.answer), [150, 100, 24]);
});

function forRandomTasks(level, check) {
  const random = createRandom(1);
  for (let i = 0; i < 1000; i++) {
    const parameters = drawParameters(level, random);
    check(build(level, parameters), parameters);
  }
}

// Dvojice [minuty, kusy] ze zobrazeného zadání.
function readRates(text) {
  return [...text.replaceAll('\u00a0', '').matchAll(/za (\d+) minut\S* (\d+)/g)].map(match => [Number(match[1]), Number(match[2])]);
}

function readNumber(text) {
  return Number(text.replaceAll('\u00a0', '').match(/\d+/)[0]);
}

test('jeden stroj: tempo v otázce je stejné jako v zadání', () => {
  forRandomTasks(0, ({ text, questions: [{ label, answer }] }, { ask }) => {
    const [[minutes, pieces]] = readRates(text);
    const [askedMinutes, askedPieces] = ask === 'pieces' ? [readNumber(label), answer] : [answer, readNumber(label)];
    assert.equal(askedPieces * minutes, pieces * askedMinutes, `${text} ${label}`);
  });
});

test('dva stroje: výsledky dají zadaný součet i poměr', () => {
  forRandomTasks(1, ({ text, questions }, { parts }) => {
    const [[minutes, both]] = readRates(text);
    const first = questions[0].answer;
    const longerMinutes = readNumber(questions[1].label);
    const second = questions[1].answer * minutes / longerMinutes;
    assert.equal(first + second, both);
    assert.equal(second - first, first / parts);
  });
});

test('tři stroje: výsledky dají oba zadané součty', () => {
  forRandomTasks(2, ({ text, questions }, { parts }) => {
    const [[longerMinutes, all], [minutes, both]] = readRates(text);
    const [third, first, askedMinutes] = questions.map(question => question.answer);
    const second = readNumber(questions[2].label) * minutes / askedMinutes;
    assert.equal(first + second, both);
    assert.equal(second - first, first / parts);
    assert.equal((first + second) * longerMinutes / minutes + third, all);
    assert.ok(third * minutes / longerMinutes < first);
  });
});
