import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  PARAMETERS_VERSION, addSeen, answerLesson, chooseNext, createLesson, describeLesson, drawParameters, findUnfinished,
  hasFailedRepair, removeUnfinished,
} from '../js/lesson.js';
import { WAIT_DAYS, addDays, applyLesson, canRaise } from '../js/progress.js';
import { randomInt } from '../js/tasks/helpers.js';
import { taskTypes } from '../js/tasks/index.js';
import { createRandom } from './random.js';

const TODAY = '2027-01-10';
const LATER = '2027-01-11';
const TYPE_IDS = taskTypes.map(type => type.id);
const ORDER = [
  'order-of-operations', 'digit-counting', 'column-chart', 'fraction-of-number',
  'grid-area', 'time-word-problem', 'figure-sequence', 'shared-work',
];

function star(color, from = null) {
  return { color, from };
}

// Stejné tři hvězdy pro všechna témata.
function createStars(...typeStars) {
  return Object.fromEntries(TYPE_IDS.map(typeId => [typeId, structuredClone(typeStars)]));
}

const descriptions = [
  ['', 'Splněno 0 ze 3 · zbývají 3 · zodpovězeno 0'],
  ['✓✓✓', 'Splněno 3 ze 3 · zbývá 0 · zodpovězeno 3'],
  ['✗✗✗✓', 'Splněno 1 ze 3 · zbývají 2 · zodpovězeno 4'],
  ['✓✓✗✗', 'Splněno 2 ze 3 · zbývá 1 · zodpovězeno 4'],
  ['✗✓✗✓✓', 'Splněno 3 ze 3 · zbývá 0 · zodpovězeno 5'],
];

for (const [answers, expected] of descriptions) {
  test(`průběžný údaj po odpovědích: ${answers || 'žádná'}`, () => {
    const lesson = [...answers].reduce((current, answer) => answerLesson(current, answer === '✓'), createLesson());
    assert.equal(describeLesson(lesson), expected);
  });
}

test('všechny posloupnosti do 8 odpovědí', () => {
  const walk = (lesson, answers, lastTask) => {
    if (lesson.queue.length === 0) {
      assert.equal(lesson.answered > 3, answers.includes(false));
      return;
    }
    if (answers.length === 8) return;
    const [task] = lesson.queue;
    if (answers.length < 3) assert.equal(task, ['a', 'b', 'c'][answers.length]);
    if (task === lastTask) assert.equal(lesson.queue.length, 1);
    for (const isCorrect of [true, false]) walk(answerLesson(lesson, isCorrect), [...answers, isCorrect], task);
  };
  walk({ ...createLesson(), queue: ['a', 'b', 'c'] }, [], null);
});

test('další lekce: 24 bronzů, pak stříbra a zlata, vždy podle obtížnosti a pořadí témat', () => {
  const stars = {};
  let today = TODAY;
  for (const color of [1, 2, 3]) {
    const chosen = [];
    for (let i = 0; i < 24; i++) {
      const { typeId, level } = chooseNext(stars, TYPE_IDS, today, assert.fail);
      chosen.push(`${level} ${typeId}`);
      // Jen vybraná hvězda, potvrzení lehčích by pořadí zkrátilo.
      stars[typeId] = applyLesson(stars, TYPE_IDS, typeId, level, false, today)
        .map((after, i) => (i === level ? after : stars[typeId]?.[i] ?? star(0)));
      assert.equal(stars[typeId][level].color, color);
    }
    assert.deepEqual(chosen, [0, 1, 2].flatMap(level => ORDER.map(typeId => `${level} ${typeId}`)));
    today = addDays(today, WAIT_DAYS[color] ?? 0);
  }
});

test('další lekce přeskočí stříbro získané ručně dřív a hvězdu před odstupem', () => {
  const stars = createStars(star(1, TODAY), star(1, TODAY), star(1, TODAY));
  stars[ORDER[0]][0] = star(2, addDays(TODAY, 21));
  stars[ORDER[1]][0] = star(1, LATER);
  assert.deepEqual(chooseNext(stars, TYPE_IDS, TODAY, assert.fail), { typeId: ORDER[2], level: 0 });
});

test('když je vše zlaté, další lekce je kterákoli', () => {
  const stars = createStars(star(3), star(3), star(3));
  const random = createRandom(1);
  const chosen = new Set();
  for (let i = 0; i < 500; i++) {
    const { typeId, level } = chooseNext(stars, TYPE_IDS, TODAY, random);
    chosen.add(`${level} ${typeId}`);
  }
  assert.deepEqual([...chosen].sort(), [0, 1, 2].flatMap(level => ORDER.map(typeId => `${level} ${typeId}`)).sort());
});

test('když nejnižší barva čeká na odstup, další lekce nezvýší vyšší barvu', () => {
  const stars = createStars(star(2, TODAY), star(1, LATER), star(1, LATER));
  assert.ok(canRaise(stars, TYPE_IDS, ORDER[0], 0, TODAY));
  const random = createRandom(1);
  for (let i = 0; i < 500; i++) {
    const { typeId, level } = chooseNext(stars, TYPE_IDS, TODAY, random);
    assert.equal(canRaise(stars, TYPE_IDS, typeId, level, TODAY), false);
  }
});

test('téma s 5 úlohami: v každých 5 po sobě jdoucích úlohách je všech 5 různých', () => {
  const type = { drawParameters: (level, random) => ({ number: randomInt(random, 1, 5) }) };
  const random = createRandom(1);
  const keys = [];
  let seen = [];
  for (let i = 0; i < 50; i++) {
    const { key } = drawParameters(type, 0, seen, random);
    seen = addSeen(seen, key);
    keys.push(key);
  }
  for (let i = 5; i <= keys.length; i++) assert.equal(new Set(keys.slice(i - 5, i)).size, 5);
  assert.equal(seen.length, 5);
});

test('úloha s jinými chybnými možnostmi je tatáž úloha', () => {
  const draw = (wrong, number) => drawParameters({ drawParameters: () => ({ number, wrong }) }, 0, [], assert.fail);
  assert.equal(draw([1, 2], 5).key, draw([3, 4], 5).key);
  assert.notEqual(draw([1, 2], 5).key, draw([1, 2], 6).key);
  assert.deepEqual(draw([1, 2], 5).parameters, { number: 5, wrong: [1, 2] });
});

test('úloha s jinými nabídnutými možnostmi je tatáž úloha', () => {
  const draw = (choices, number) => drawParameters({ drawParameters: () => ({ number, choices }) }, 0, [], assert.fail);
  assert.equal(draw([1, 2], 5).key, draw([2, 1], 5).key);
  assert.notEqual(draw([1, 2], 5).key, draw([1, 2], 6).key);
  assert.deepEqual(draw([1, 2], 5).parameters, { number: 5, choices: [1, 2] });
});

const repairs = [
  ['✓✓✗', false], ['✓✓✗✗', true], ['✓✓✗✗✗', true], ['✓✓✗✓', false],
  ['✗✗✓', false], ['✗✗✓✗', false], ['✗✗✓✗✓', true], ['✗✗✓✓✓', false],
  ['✗✗✗✗✗', false], ['✗✗✗✓✓✗', true], ['✗✗✗✓✓✓', false],
];

for (const [answers, expected] of repairs) {
  test(`po odpovědích ${answers} ${expected ? 'zůstala' : 'nezůstala'} chyba po prvním opravném kole`, () => {
    const lesson = [...answers].reduce((current, answer) => answerLesson(current, answer === '✓'), createLesson());
    assert.equal(hasFailedRepair(lesson), expected);
  });
}

test('přeskočené téma se ten den nenabídne v žádné obtížnosti, další den ano', () => {
  const stars = createStars(star(2, LATER), star(2, LATER), star(1, TODAY));
  stars[ORDER[0]][1] = { ...star(1, TODAY), skipped: TODAY };
  assert.deepEqual(chooseNext(stars, TYPE_IDS, TODAY, assert.fail), { typeId: ORDER[1], level: 2 });
  assert.deepEqual(chooseNext(stars, TYPE_IDS, LATER, assert.fail), { typeId: ORDER[0], level: 1 });
});

test('losování vynechá přeskočené téma a zamčenou obtížnost', () => {
  const stars = createStars(star(1, LATER), star(1, LATER), star(1, LATER));
  stars[ORDER[0]] = [{ ...star(0), skipped: TODAY }, star(0), star(0)];
  const random = createRandom(1);
  const chosen = new Set();
  for (let i = 0; i < 500; i++) chosen.add(chooseNext(stars, TYPE_IDS, TODAY, random).typeId);
  assert.deepEqual([...chosen].sort(), ORDER.slice(1).sort());
});

test('s přeskočenou lehkou obtížností se zamčená střední nenabídne', () => {
  const stars = createStars(star(1, LATER), star(0), star(0));
  stars[ORDER[0]] = [{ ...star(0), skipped: TODAY }, star(0), star(0)];
  assert.deepEqual(chooseNext(stars, TYPE_IDS, TODAY, assert.fail), { typeId: ORDER[1], level: 1 });
});

test('se všemi tématy přeskočenými není další lekce, další den ano', () => {
  const stars = createStars({ ...star(0), skipped: TODAY }, star(0), star(0));
  assert.equal(chooseNext(stars, TYPE_IDS, TODAY, () => 0), undefined);
  assert.deepEqual(chooseNext(stars, TYPE_IDS, LATER, assert.fail), { typeId: ORDER[0], level: 0 });
});

test('rozdělaná lekce: hledání a odebrání', () => {
  const create = (typeId, level, day, parametersVersion = PARAMETERS_VERSION) => ({ typeId, level, day, parametersVersion });
  const lessons = [create('a', 0, LATER), create('a', 1, TODAY), create('b', 0, TODAY), create('c', 0, TODAY, PARAMETERS_VERSION + 1)];
  assert.equal(findUnfinished(lessons, 'a', 1, TODAY), lessons[1]);
  assert.equal(findUnfinished(lessons, 'a', 0, TODAY), undefined);
  assert.equal(findUnfinished(lessons, 'c', 0, TODAY), undefined);
  assert.deepEqual(removeUnfinished(lessons, 'a', 1, TODAY), [lessons[2], lessons[3]]);
});
