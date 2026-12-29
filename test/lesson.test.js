import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FIRST_ATTEMPTS_KEPT, PARAMETERS_VERSION, addFinishedLesson, addFirstAttempt, addSeen, answerLesson, chooseNext, createLesson,
  describeLesson, drawParameters, findUnfinished, removeUnfinished,
} from '../js/lesson.js';
import { WAIT_DAYS, addDays, applyLesson } from '../js/progress.js';
import { randomInt } from '../js/tasks/helpers.js';
import { taskTypes } from '../js/tasks/index.js';
import { createRandom } from './random.js';

const TODAY = '2027-01-10';
const LATER = '2027-01-11';
const TYPE_IDS = taskTypes.map(type => type.id);
const ORDER = [
  'order-of-operations', 'digit-counting', 'column-chart', 'fraction-of-number',
  'grid-area', 'time-word-problem', 'figure-sequence', 'shared-work',
  'coin-sums', 'direct-proportion', 'perimeter', 'smallest-number', 'cube-solids', 'construction',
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

test('lekce s řadou končí až třemi správnými po sobě, chyba začne od tří nových úloh', () => {
  const walk = (lesson, answers) => {
    const last = answers.slice(answers.lastIndexOf(false) + 1);
    assert.equal(lesson.queue.length, 3 - last.length);
    assert.equal(lesson.answered, answers.length);
    if (answers.at(-1) === false) assert.deepEqual(lesson.queue, [null, null, null]);
    if (lesson.queue.length === 0 || answers.length === 8) return;
    for (const isCorrect of [true, false]) walk(answerLesson(lesson, isCorrect, answers.length % 2 === 0, true), [...answers, isCorrect]);
  };
  walk({ ...createLesson(), queue: ['a', 'b', 'c'] }, []);
  assert.equal(describeLesson({ queue: [null], answered: 5 }, true), 'Správně v řadě 2 ze 3 · zbývá 1 · zodpovězeno 5');
});

test('s bronzem přijde místo chybné úlohy na konec nová', () => {
  const lesson = { ...createLesson(), queue: ['a', 'b', 'c'] };
  assert.deepEqual(answerLesson(lesson, false, true), { queue: ['b', 'c', null], answered: 1 });
  assert.deepEqual(answerLesson(lesson, false, false), { queue: ['b', 'c', 'a'], answered: 1 });
  assert.deepEqual(answerLesson(lesson, true, true), { queue: ['b', 'c'], answered: 1 });
});

test('další lekce: 42 bronzů, pak stříbra a zlata, vždy podle obtížnosti a pořadí témat', () => {
  const stars = {};
  let today = TODAY;
  for (const color of [1, 2, 3]) {
    const chosen = [];
    for (let i = 0; i < 42; i++) {
      const { typeId, level } = chooseNext(stars, {}, TYPE_IDS, today, assert.fail);
      chosen.push(`${level} ${typeId}`);
      // Jen vybraná hvězda, potvrzení lehčích by pořadí zkrátilo.
      stars[typeId] = applyLesson(stars, TYPE_IDS, typeId, level, today)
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
  assert.deepEqual(chooseNext(stars, {}, TYPE_IDS, TODAY, assert.fail), { typeId: ORDER[2], level: 0 });
});

test('zbylé téma je přeskočené nebo čeká: na řadě je další obtížnost téže barvy, nikdy vyšší barva', () => {
  const choose = (stars, today = TODAY) => chooseNext(stars, {}, TYPE_IDS, today, assert.fail);
  const skipped = createStars(star(1, TODAY), star(0), star(0));
  skipped[ORDER[3]][0] = star(0);
  assert.deepEqual(choose(skipped), { typeId: ORDER[3], level: 0 });
  skipped[ORDER[3]][0].skipped = TODAY;
  assert.deepEqual(choose(skipped), { typeId: ORDER[0], level: 1 });
  assert.deepEqual(choose(skipped, LATER), { typeId: ORDER[3], level: 0 });
  const waiting = createStars(star(2, TODAY), star(1, LATER), star(1, TODAY));
  assert.deepEqual(choose(waiting), { typeId: ORDER[0], level: 2 });
});

test('když je vše zlaté, další lekce je kterákoli', () => {
  const stars = createStars(star(3), star(3), star(3));
  const random = createRandom(1);
  const chosen = new Set();
  for (let i = 0; i < 500; i++) {
    const { typeId, level } = chooseNext(stars, {}, TYPE_IDS, TODAY, random);
    chosen.add(`${level} ${typeId}`);
  }
  assert.deepEqual([...chosen].sort(), [0, 1, 2].flatMap(level => ORDER.map(typeId => `${level} ${typeId}`)).sort());
});

test('když nejnižší barva čeká na odstup, další lekce nezvýší vyšší barvu', () => {
  const stars = createStars(star(2, TODAY), star(1, LATER), star(1, LATER));
  const random = createRandom(1);
  for (let i = 0; i < 500; i++) {
    const { typeId, level } = chooseNext(stars, {}, TYPE_IDS, TODAY, random);
    assert.deepEqual(applyLesson(stars, TYPE_IDS, typeId, level, TODAY), stars[typeId]);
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

test('přeskočené téma se ten den nenabídne v žádné obtížnosti, další den ano', () => {
  const stars = createStars(star(2, LATER), star(2, LATER), star(1, TODAY));
  stars[ORDER[0]][1] = { ...star(1, TODAY), skipped: TODAY };
  assert.deepEqual(chooseNext(stars, {}, TYPE_IDS, TODAY, assert.fail), { typeId: ORDER[1], level: 2 });
  assert.deepEqual(chooseNext(stars, {}, TYPE_IDS, LATER, assert.fail), { typeId: ORDER[0], level: 1 });
});

test('losování vynechá přeskočené téma a zamčenou obtížnost', () => {
  const stars = createStars(star(1, LATER), star(1, LATER), star(1, LATER));
  stars[ORDER[0]] = [{ ...star(0), skipped: TODAY }, star(0), star(0)];
  const random = createRandom(1);
  const chosen = new Set();
  for (let i = 0; i < 500; i++) chosen.add(chooseNext(stars, {}, TYPE_IDS, TODAY, random).typeId);
  assert.deepEqual([...chosen].sort(), ORDER.slice(1).sort());
});

test('s přeskočenou lehkou obtížností se zamčená střední nenabídne', () => {
  const stars = createStars(star(1, LATER), star(0), star(0));
  stars[ORDER[0]] = [{ ...star(0), skipped: TODAY }, star(0), star(0)];
  assert.deepEqual(chooseNext(stars, {}, TYPE_IDS, TODAY, assert.fail), { typeId: ORDER[1], level: 1 });
});

test('se všemi tématy přeskočenými není další lekce, další den ano', () => {
  const stars = createStars({ ...star(0), skipped: TODAY }, star(0), star(0));
  assert.equal(chooseNext(stars, {}, TYPE_IDS, TODAY, () => 0), undefined);
  assert.deepEqual(chooseNext(stars, {}, TYPE_IDS, LATER, assert.fail), { typeId: ORDER[0], level: 0 });
});

// Stejné výsledky prvních pokusů pro všechny lekce.
function createFirstAttempts(results) {
  return Object.fromEntries(TYPE_IDS.map(typeId => [typeId, [results, results, results]]));
}

const FLAWLESS = Array(FIRST_ATTEMPTS_KEPT).fill(true);
const FAILED = Array(FIRST_ATTEMPTS_KEPT).fill(false);

for (const [name, results, share] of [
  ['s 11 chybami', [true, ...FAILED.slice(1)], 12 / 53],
  ['bez výsledků', [], 4 / 45],
]) {
  test(`když je vše zlaté, lekce ${name} se losuje podle své váhy a ostatní se střídají`, () => {
    const stars = createStars(star(3), star(3), star(3));
    const firstAttempts = createFirstAttempts(FLAWLESS);
    firstAttempts[ORDER[2]] = [FLAWLESS, results, FLAWLESS];
    const random = createRandom(1);
    const counts = {};
    for (let i = 0; i < 2400; i++) {
      const { typeId, level } = chooseNext(stars, firstAttempts, TYPE_IDS, TODAY, random);
      counts[`${level} ${typeId}`] = (counts[`${level} ${typeId}`] ?? 0) + 1;
    }
    assert.equal(Object.keys(counts).length, 42);
    const actual = counts[`1 ${ORDER[2]}`] / 2400;
    assert.ok(Math.abs(actual - share) < 0.04, `podíl ${actual}, očekávaný ${share}`);
  });
}

test('losování nevybere přeskočené téma, ani když má nejvíc chyb', () => {
  const stars = createStars(star(1, LATER), star(1, LATER), star(1, LATER));
  stars[ORDER[0]] = [{ ...star(0), skipped: TODAY }, star(0), star(0)];
  const firstAttempts = createFirstAttempts(FLAWLESS);
  firstAttempts[ORDER[0]] = [FAILED, FAILED, FAILED];
  const random = createRandom(1);
  for (let i = 0; i < 500; i++) assert.notEqual(chooseNext(stars, firstAttempts, TYPE_IDS, TODAY, random).typeId, ORDER[0]);
});

test('první pokus se připíše na konec své obtížnosti a vstup se nezmění', () => {
  const firstAttempts = { a: [[true], [false], []], b: [[], [], [true]] };
  const before = structuredClone(firstAttempts);
  assert.deepEqual(addFirstAttempt(firstAttempts, 'a', 1, true), { ...before, a: [[true], [false, true], []] });
  assert.deepEqual(addFirstAttempt(firstAttempts, 'c', 2, false), { ...before, c: [[], [], [false]] });
  assert.deepEqual(firstAttempts, before);
});

test('z prvních pokusů zůstane posledních 12', () => {
  assert.equal(FIRST_ATTEMPTS_KEPT, 12);
  let firstAttempts = addFirstAttempt({}, 'a', 0, false);
  for (let i = 0; i < 11; i++) firstAttempts = addFirstAttempt(firstAttempts, 'a', 0, true);
  assert.deepEqual(firstAttempts.a[0], [false, ...Array(11).fill(true)]);
  assert.deepEqual(addFirstAttempt(firstAttempts, 'a', 0, true).a[0], Array(12).fill(true));
});

test('splněná lekce přidá 1 jen své obtížnosti a vstup se nezmění', () => {
  const finishedLessons = { a: [10, 1, 0], b: [2, 0, 0] };
  const before = structuredClone(finishedLessons);
  assert.deepEqual(addFinishedLesson(finishedLessons, 'a', 1), { ...before, a: [10, 2, 0] });
  assert.deepEqual(addFinishedLesson(finishedLessons, 'c', 2), { ...before, c: [0, 0, 1] });
  assert.deepEqual(finishedLessons, before);
});

test('rozdělaná lekce: hledání a odebrání', () => {
  const create = (typeId, level, day, parametersVersion = PARAMETERS_VERSION) => ({ typeId, level, day, parametersVersion });
  const lessons = [create('a', 0, LATER), create('a', 1, TODAY), create('b', 0, TODAY), create('c', 0, TODAY, PARAMETERS_VERSION + 1)];
  assert.equal(findUnfinished(lessons, 'a', 1, TODAY), lessons[1]);
  assert.equal(findUnfinished(lessons, 'a', 0, TODAY), undefined);
  assert.equal(findUnfinished(lessons, 'c', 0, TODAY), undefined);
  assert.deepEqual(removeUnfinished(lessons, 'a', 1, TODAY), [lessons[2], lessons[3]]);
});
