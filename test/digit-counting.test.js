import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/digit-counting.js';
import { createRandom } from './random.js';

test('klíč CERMATu', () => {
  const [question] = build(2, { kind: 'all', digit: 4, last: 100, wrong: [10, 11, 19, 21] }).questions;
  assert.equal(question.answer, '20krát');
  assert.deepEqual(question.choices, ['10krát', '11krát', '19krát', '20krát', '21krát']);
});

test('postup popíše jediné číslo bez rozsahu', () => {
  const getSteps = last => build(2, { kind: 'all', digit: 1, last, wrong: [] }).solution;
  assert.ok(getSteps(100).includes('Stovky: číslo 100, celkem 1.'));
  assert.ok(getSteps(110).includes('Stovky: čísla od 100 do 110, celkem 110 − 99 = 11.'));
  forRandomTasks(2, 'all', (questions, parameters) => {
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

function forRandomTasks(level, kind, check) {
  const random = createRandom(1);
  let count = 0;
  for (let i = 0; i < 3000; i++) {
    const parameters = drawParameters(level, random);
    if (parameters.kind !== kind) continue;
    count++;
    const { text, questions } = build(level, parameters);
    check(questions, parameters, text);
  }
  assert.ok(count > 500);
}

function listNumbers(first, last) {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

test('číslice na místě jednotek', () => {
  forRandomTasks(0, 'ones', ([question], { digit, last }) => {
    assert.equal(question.answer, countDigit(digit, last, place => place === 0), `${digit} do ${last}`);
  });
});

test('jednotky a desítky zvlášť', () => {
  forRandomTasks(1, 'onesAndTens', ([ones, tens], { digit, last }) => {
    assert.equal(ones.answer, countDigit(digit, last, place => place === 0), `${digit} do ${last}`);
    assert.equal(tens.answer, countDigit(digit, last, place => place === 1), `${digit} do ${last}`);
  });
});

test('všechny výskyty číslice', () => {
  const positions = new Set();
  forRandomTasks(2, 'all', ([question], { digit, last }) => {
    assert.equal(question.answer, `${countDigit(digit, last, () => true)}krát`, `${digit} do ${last}`);
    assert.equal(question.choices.length, 5);
    positions.add(question.choices.indexOf(question.answer));
  });
  assert.ok(positions.size > 1, 'správná možnost není pořád na stejném místě');
});

for (const level of [0, 1]) {
  test(`obtížnost ${level}: počet napsaných číslic`, () => {
    forRandomTasks(level, 'written', ([question], { first, last }) => {
      assert.equal(question.answer, listNumbers(first, last).join('').length, `${first} až ${last}`);
    });
  });
}

test('součet číslic', () => {
  forRandomTasks(0, 'digitSum', ([count, largest], { sum }) => {
    const numbers = listNumbers(10, 99).filter(number => Number(String(number)[0]) + Number(String(number)[1]) === sum);
    assert.deepEqual([count.answer, largest.answer], [numbers.length, Math.max(...numbers)], `součet ${sum}`);
  });
});

test('skládání čísel z číslic', () => {
  forRandomTasks(1, 'arrange', ([count, difference], { digits, canRepeat }) => {
    const numbers = digits.flatMap((tens, i) => digits
      .filter((ones, j) => tens !== 0 && (canRepeat || i !== j))
      .map(ones => Number(`${tens}${ones}`)));
    assert.equal(new Set(digits).size, 3);
    assert.equal(count.answer, numbers.length, `${digits}`);
    assert.equal(difference.answer, Math.max(...numbers) - Math.min(...numbers), `${digits}`);
  });
});

test('počet stran z počtu číslic', () => {
  forRandomTasks(2, 'pages', ([question], parameters, text) => {
    for (const step of build(2, parameters).solution) assert.doesNotMatch(step, /(?<!\d)[1-4] stran(?!\p{L})/u);
    const written = Number(text.match(/potřeba (\d+) číslic/)[1]);
    assert.equal(listNumbers(1, question.answer).join('').length, written);
  });
});

test('čísla, která číslici obsahují', () => {
  forRandomTasks(2, 'containing', ([question], { digit, last }) => {
    const numbers = listNumbers(1, last).filter(number => String(number).includes(digit));
    assert.equal(question.answer, numbers.length, `${digit} do ${last}`);
  });
});
