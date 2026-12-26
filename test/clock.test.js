import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawParameters } from '../js/lesson.js';
import { taskTypes } from '../js/tasks/clock.js';
import { createRandom } from './random.js';

const [handsDigital, digitalWords, handsWords, fractionWords] = taskTypes;

function buildTask(type, hour, minute, isReversed = false) {
  return type.build(2, { hour, minute, isReversed, choices: [{ hour, minute }] });
}

function getWords(hour, minute) {
  return buildTask(digitalWords, hour, minute).questions[0].answer;
}

function getFraction(hour, minute) {
  return buildTask(fractionWords, hour, minute, true).questions[0].answer;
}

const afterSeven = [
  [0, 'sedm hodin', null],
  [5, 'sedm hodin a pět minut', null],
  [10, 'za pět minut čtvrt na osm', 'za 5 minut ¼ na osm'],
  [15, 'čtvrt na osm', '¼ na osm'],
  [20, 'čtvrt na osm a pět minut', '¼ na osm a 5 minut'],
  [25, 'za pět minut půl osmé', 'za 5 minut ½ osmé'],
  [30, 'půl osmé', '½ osmé'],
  [35, 'půl osmé a pět minut', '½ osmé a 5 minut'],
  [40, 'za pět minut tři čtvrtě na osm', 'za 5 minut ¾ na osm'],
  [45, 'tři čtvrtě na osm', '¾ na osm'],
  [50, 'tři čtvrtě na osm a pět minut', '¾ na osm a 5 minut'],
  [55, 'za pět minut osm', null],
];

for (const [minute, words, fraction] of afterSeven) {
  test(`7:${String(minute).padStart(2, '0')} slovy a zlomkem`, () => {
    assert.equal(getWords(7, minute), words);
    assert.equal(getFraction(7, minute), fraction);
  });
}

test('přechod přes dvanáctou', () => {
  assert.equal(getWords(11, 55), 'za pět minut dvanáct');
  assert.equal(getWords(12, 0), 'dvanáct hodin');
  assert.equal(getWords(12, 30), 'půl jedné');
  assert.equal(getWords(12, 45), 'tři čtvrtě na jednu');
  assert.equal(getWords(12, 55), 'za pět minut jedna');
  assert.equal(getWords(1, 0), 'jedna hodina');
  assert.equal(getFraction(12, 30), '½ jedné');
  assert.equal(getFraction(12, 45), '¾ na jednu');
});

test('každý ze 144 časů má jiný slovní tvar', () => {
  const all = Array.from({ length: 144 }, (_, i) => getWords(Math.floor(i / 12) + 1, i % 12 * 5));
  assert.equal(new Set(all).size, 144);
});

test('malá ručička je v 7:30 v polovině mezi 7 a 8', () => {
  // 225° od dvanáctky, délka 17.
  assert.match(buildTask(handsDigital, 7, 30).picture, /x2="-12\.02" y2="12\.02"/);
});

const MINUTES = [[0, 30], [15, 45], [5, 10, 20, 25, 35, 40, 50, 55]];
const FRACTION_MINUTES = [[30], [15, 45], [10, 20, 25, 35, 40, 50]];
const minutesByType = [
  [handsDigital, MINUTES],
  [digitalWords, MINUTES],
  [handsWords, MINUTES],
  [fractionWords, FRACTION_MINUTES],
];

for (const [type, minutes] of minutesByType) {
  for (const level of [0, 1, 2]) {
    test(`${type.id}, obtížnost ${level}: 5000 náhodných úloh`, () => {
      const random = createRandom(388);
      const drawnMinutes = new Set();
      const drawnDirections = new Set();
      for (let i = 0; i < 5000; i++) {
        const parameters = type.drawParameters(level, random);
        drawnMinutes.add(parameters.minute);
        drawnDirections.add(parameters.isReversed);
        checkChoices(type.build(level, parameters).questions[0]);
      }
      assert.deepEqual([...drawnMinutes].sort((a, b) => a - b), minutes[level]);
      assert.equal(drawnDirections.size, 2);
    });
  }
}

function checkChoices({ choices, pictures, answer }) {
  assert.equal(choices.length, pictures ? 4 : 5);
  assert.ok(choices.every(Boolean));
  assert.equal(new Set(choices).size, choices.length);
  assert.ok(choices.includes(answer));
  if (pictures) assert.equal(new Set(pictures).size, 4);
}

for (const type of [handsDigital, digitalWords, handsWords, fractionWords]) {
  test(`${type.id}: stejný čas a směr má stejný klíč i s jinými možnostmi`, () => {
    const random = createRandom(388);
    const drawn = new Map();
    for (let i = 0; i < 2000; i++) {
      const { key, parameters: { hour, minute, isReversed, choices } } = drawParameters(type, 2, [], random);
      const task = `${hour}:${minute} ${isReversed}`;
      const { keys, orders } = drawn.get(task) ?? { keys: new Set(), orders: new Set() };
      drawn.set(task, { keys: keys.add(key), orders: orders.add(JSON.stringify(choices)) });
    }
    for (const { keys, orders } of drawn.values()) {
      assert.equal(keys.size, 1);
      assert.ok(orders.size > 1);
    }
    assert.equal(new Set([...drawn.values()].flatMap(({ keys }) => [...keys])).size, drawn.size);
  });
}
