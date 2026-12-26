import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_SCHEDULE, parseSchedule } from '../js/schedule.js';
import { createState, exportState, importState } from '../js/state.js';
import { taskTypes } from '../js/tasks/clock.js';
import { createRandom } from './random.js';

const [, , , , activityDigital, activityHands, afternoon, timeShift] = taskTypes;
const parse = lines => parseSchedule(lines.join('\n'));

test('vzorový rozvrh stačí na obě témata', () => {
  const events = parseSchedule(DEFAULT_SCHEDULE);
  for (const type of [activityDigital, activityHands]) assert.equal(type.isAvailable(events), true);
});

test('BOM, konce řádků z Windows, prázdné řádky a mezery', () => {
  assert.deepEqual(parseSchedule('\ufeff6:30 vstávání\r\n\r\n  07:05\tcesta  domů  \r\n'),
    [{ hour: 6, minute: 30, name: 'vstávání' }, { hour: 7, minute: 5, name: 'cesta domů' }]);
  assert.deepEqual(parseSchedule(''), []);
});

for (const line of ['vstávání', '6:30', '6.30 vstávání', '24:00 spaní', '6:60 x', '6:32 x', '6:3 x', '6:30vstávání', '9:00 OBĚD DOMA', '9:00 oběd  doma']) {
  test(`chybný řádek „${line}“ se ohlásí svým číslem`, () => {
    assert.throws(() => parse(['12:00 oběd doma', '', line]), /^Error: Řádek 3: /);
  });
}

test('postup s rozvrhem projde beze změny, s chybným ne', () => {
  const state = { ...createState('clock'), schedule: '6:30 vstávání\n' };
  assert.deepEqual(importState(exportState(state), 'clock'), state);
  for (const schedule of ['nesmysl', 5, null, []]) {
    assert.throws(() => importState(JSON.stringify({ ...state, schedule }), 'clock'), /Neplatný postup/);
  }
});

test('aspoň 5 různých časů, u ručiček na ciferníku', () => {
  const available = lines => [activityDigital, activityHands].map(type => type.isAvailable(parse(lines)));
  const four = ['7:00 a', '8:00 b', '9:00 c', '10:00 d'];
  assert.deepEqual(available([...four, '10:00 e']), [false, false]);
  assert.deepEqual(available([...four, '19:00 e']), [true, false]);
  assert.deepEqual(available([...four, '11:00 e']), [true, true]);
});

const tricky = parse(['7:00 a', '7:00 b', '8:00 c', '8:00 d', '19:00 e', '9:00 f', '10:00 g', '20:00 h', '11:15 i', '23:15 j']);
for (const [type, period] of [[activityDigital, 1440], [activityHands, 720]]) {
  for (const level of [0, 1, 2]) {
    test(`${type.id}, obtížnost ${level}: žádné dva stejné časy v jedné otázce`, () => {
      const random = createRandom(390);
      for (let i = 0; i < 5000; i++) {
        const { choices, name, hour, minute, isReversed } = type.drawParameters(level, random, tricky);
        assert.equal(new Set(choices.map(c => (c.hour * 60 + c.minute) % period)).size, choices.length);
        assert.equal(choices.length, period === 720 && !isReversed ? 4 : 5);
        assert.ok(choices.some(c => c.name === name && c.hour === hour && c.minute === minute));
      }
    });
  }
}

test('odpoledne: 12 hodin rozdíl a část dne', () => {
  const get = (hour, minute) => afternoon.build(0, { hour, minute, isReversed: false, choices: [{ hour, minute }] }).questions[0].answer;
  assert.equal(get(15, 10), '3:10 odpoledne');
  assert.equal(get(17, 55), '5:55 odpoledne');
  assert.equal(get(18, 0), '6:00 večer');
  assert.equal(get(13, 0), '1:00 odpoledne');
});

test('kolik bude: výsledek i postup pro všechny časy', () => {
  const shifts = [[60, 120, 180], [15, 30, 45], [5, 10, 20, 25, 35, 40, 50, 55]];
  for (const [level, list] of shifts.entries()) for (const shift of list)
    for (let start = 480; start < 1140; start += 5) for (const isReversed of [false, true]) {
      const [hour, minute] = [Math.floor(start / 60), start % 60];
      const end = start + (isReversed ? -shift : shift);
      const expected = `${Math.floor(end / 60)}:${String(end % 60).padStart(2, '0')}`;
      const { questions, solution } = timeShift.build(level, { hour, minute, shift, isReversed, choices: [] });
      assert.equal(questions[0].answer, expected);
      const text = solution.join(' ');
      assert.ok(text.includes(expected), `${hour}:${minute} ${shift} ${isReversed}: ${text}`);
      for (const [, a, sign, b, c] of text.matchAll(/(\d+) ([+−]) (\d+) = (\d+)/g)) assert.equal(sign === '+' ? +a + +b : a - b, +c);
      for (const [, c] of text.matchAll(/= (\d+)/g)) assert.ok(+c < 60);
    }
});

const MINUTES = [[0, 30], [15, 45], [5, 10, 20, 25, 35, 40, 50, 55]];
const QUARTERS = [0, 15, 30, 45];
const ALL_MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
for (const [type, minutes, firstHour, lastHour] of [
  [afternoon, MINUTES, 13, 23],
  [timeShift, [QUARTERS, QUARTERS, ALL_MINUTES], 8, 18],
]) {
  test(`${type.id}: 5000 úloh má 5 různých možností v jednom dni a minuty podle obtížnosti`, () => {
    const random = createRandom(390);
    for (const level of [0, 1, 2]) {
      const drawn = new Set();
      for (let i = 0; i < 5000; i++) {
        const { hour, minute, choices } = type.drawParameters(level, random);
        drawn.add(minute);
        assert.ok(hour >= firstHour && hour <= lastHour);
        assert.equal(new Set(choices.map(c => c.hour * 60 + c.minute)).size, 5);
        if (type === timeShift) assert.ok(!choices.some(c => c.hour === hour && c.minute === minute));
        assert.ok(choices.every(c => c.hour >= 0 && c.hour < 24 && ALL_MINUTES.includes(c.minute)));
      }
      assert.deepEqual([...drawn].sort((a, b) => a - b), minutes[level]);
    }
  });
}

for (const type of [activityDigital, activityHands]) {
  test(`${type.id}: střední obtížnost nabízí u každé události víc činností než těžká`, () => {
    const events = parseSchedule(DEFAULT_SCHEDULE);
    const random = createRandom(390);
    const [medium, hard] = [1, 2].map(level => {
      const offered = new Map(events.map(({ name }) => [name, new Set()]));
      for (let i = 0; i < 20_000; i++) {
        const { name, choices } = type.drawParameters(level, random, events);
        for (const choice of choices) offered.get(name).add(choice.name);
      }
      return offered;
    });
    for (const { name } of events) assert.ok(medium.get(name).size > hard.get(name).size, name);
  });
}

function solve(type, hour, minute, name) {
  const time = { hour, minute, name };
  return type.build(0, { ...time, isReversed: false, choices: [time] }).solution;
}

test('činnosti: postup řešení začíná rozvrhem a u ručiček vysvětlí ciferník', () => {
  assert.deepEqual(solve(activityDigital, 19, 15, 'koupání'), ['V rozvrhu je 19:15 koupání.']);
  assert.deepEqual(solve(activityHands, 19, 15, 'koupání'), [
    'V rozvrhu je 19:15 koupání.',
    '19:15 ukazují ručičky stejně jako 7:15.',
    'Malá ručička je mezi 7 a 8, hodina je tedy 7.',
    'Velká ručička je na 3, to je 3 · 5 = 15 minut.',
  ]);
  assert.deepEqual(solve(activityHands, 10, 0, 'svačina'), [
    'V rozvrhu je 10:00 svačina.',
    'Malá ručička je přesně na 10, velká na 12.',
  ]);
  assert.equal(solve(activityHands, 0, 30, 'spaní')[1], '0:30 ukazují ručičky stejně jako 12:30.');
});

test('odpoledne: postup řešení', () => {
  assert.deepEqual(solve(afternoon, 15, 10), ['Po dvanácté se hodiny počítají dál: 15 − 12 = 3.', '15:10 je 3:10 odpoledne.']);
  assert.match(solve(afternoon, 18, 0).at(-1), /6:00 večer\.$/);
});

for (const [hour, minute, shift, isReversed, ...solution] of [
  [18, 0, 180, false, 'Minuty zůstanou, hodiny: 18 + 3 = 21. Vyjde 21:00.'],
  [18, 0, 180, true, 'Minuty zůstanou, hodiny: 18 − 3 = 15. Vyjde 15:00.'],
  [11, 0, 45, false, 'Minuty: 0 + 45 = 45. Vyjde 11:45.'],
  [11, 45, 15, true, 'Minuty: 45 − 15 = 30. Vyjde 11:30.'],
  [16, 40, 35, false, 'Do 17:00 je to 20 minut.', 'Zbývá 35 − 20 = 15 minut. Vyjde 17:15.'],
  [14, 10, 40, true, 'Zpátky do 14:00 je to 10 minut.', 'Zbývá 40 − 10 = 30 minut. Vyjde 13:30.'],
  [16, 40, 20, false, 'Do 17:00 je to 20 minut.'],
  [14, 10, 10, true, 'Zpátky do 14:00 je to 10 minut.'],
  [13, 0, 30, true, '13:00 je 12 hodin a 60 minut.', 'Minuty: 60 − 30 = 30. Vyjde 12:30.'],
]) {
  test(`kolik bude: postup pro ${hour}:${minute} a ${shift} minut${isReversed ? ' dřív' : ''}`, () => {
    const level = shift % 60 === 0 ? 0 : shift % 15 === 0 ? 1 : 2;
    assert.deepEqual(timeShift.build(level, { hour, minute, shift, isReversed, choices: [] }).solution, solution);
  });
}
