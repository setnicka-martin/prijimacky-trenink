import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/time-word-problem.js';
import { createRandom } from './random.js';

test('klíč CERMATu', () => {
  const [question] = build(2, {
    theme: 0, repeat: 3, minutes: 45, inWords: 15, extra: 15, difference: 15, ask: 'shorter', wrong: [90, 80, 95, 105],
  }).questions;
  assert.equal(question.answer, '75 minut');
  assert.deepEqual(question.choices, ['75 minut', '80 minut', '90 minut', '95 minut', '105 minut']);
});

// Celkový čas ze zobrazeného zadání, postupným přičítáním.
function readTotal(text) {
  const words = { 'čtvrt hodiny': 15, 'půl hodiny': 30, 'tři čtvrtě hodiny': 45, 'hodinu': 60 };
  const [, repeat, minutes, inWords, extra] = text.match(
    /(dvakrát|třikrát|čtyřikrát) .*pokaždé (\d+) minut\. Pak ještě (tři čtvrtě hodiny|čtvrt hodiny|půl hodiny|hodinu) .* a (\d+) minut /);
  let total = words[inWords] + Number(extra);
  for (let i = 0; i < ['dvakrát', 'třikrát', 'čtyřikrát'].indexOf(repeat) + 2; i++) total += Number(minutes);
  return total;
}

function forRandomTasks(level, check) {
  const random = createRandom(1);
  for (let i = 0; i < 1000; i++) {
    const parameters = drawParameters(level, random);
    check(build(level, parameters), parameters);
  }
}

test('celkový čas', () => {
  forRandomTasks(0, ({ text, questions }) => assert.equal(questions[0].answer, readTotal(text), text));
});

test('druhá osoba má celkový čas první osoby', () => {
  for (const level of [1, 2]) {
    forRandomTasks(level, ({ text }) => {
      const [firstPerson] = text.split(' ');
      assert.ok(text.includes(` celkem stejně dlouhou dobu jako ${firstPerson}: `), text);
    });
  }
});

test('dvě stejné části', () => {
  forRandomTasks(1, ({ text, questions }) => {
    const { answer } = questions[0];
    assert.equal(answer + answer, readTotal(text.split('.').slice(0, 2).join('.')), text);
  });
});

test('dvě části s daným rozdílem, úvaha o polovině nechá dvě možnosti a nabídka správnou neprozradí', () => {
  const positions = [0, 0, 0, 0, 0];
  forRandomTasks(2, ({ text, questions: [question] }, { ask }) => {
    const answer = Number.parseInt(question.answer, 10);
    const total = readTotal(text.split('.').slice(0, 2).join('.'));
    const difference = Number(text.match(/o (\d+) minut déle/)[1]);
    const other = total - answer;
    assert.equal(ask === 'shorter' ? other - answer : answer - other, difference, text);
    assert.ok(Math.min(answer, other) >= 40);
    const choices = question.choices.map(choice => Number.parseInt(choice, 10));
    assert.equal(new Set(choices).size, 5);
    assert.ok(choices.every(minutes => minutes > 0));
    assert.equal(choices.filter(minutes => (ask === 'shorter' ? minutes < total / 2 : minutes > total / 2)).length, 2, text);
    assert.ok(choices.filter(minutes => choices.includes(minutes + difference)).length >= 2, text);
    positions[choices.indexOf(answer)]++;
  });
  for (const position of [0, 1, 3, 4]) assert.ok(positions[position] > 200 && positions[position] < 300, `${positions}`);
});
