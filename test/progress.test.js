import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays, applyLesson, canRaise, dayStreak, getStarMoney, getTypeStars, isDue, isUnlocked, masterRank, skipLesson, toDateKey,
} from '../js/progress.js';

if (new Date(2027, 0, 1).getTimezoneOffset() !== -60 || new Date(2027, 6, 1).getTimezoneOffset() !== -120) {
  throw new Error('Testy musí běžet v pásmu Europe/Prague, nastavte proměnnou TZ=Europe/Prague.');
}

const TODAY = '2027-01-10';

const TYPE_IDS = ['a', 'b'];

function star(color, from = null) {
  return { color, from };
}

// Lekce tématu a, druhé téma b má ve všech obtížnostech barvu otherColor.
function finish(typeStars, level, hasMistake, today = TODAY, otherColor = 3) {
  const stars = { a: typeStars, b: [star(otherColor), star(otherColor), star(otherColor)] };
  return applyLesson(stars, TYPE_IDS, 'a', level, hasMistake, today);
}

test('první lekce dá bronz a odstup 7 dní, i s opravenou chybou', () => {
  for (const hasMistake of [false, true]) {
    assert.deepEqual(applyLesson({}, TYPE_IDS, 'a', 0, hasMistake, TODAY), [star(1, '2027-01-17'), star(0), star(0)]);
  }
});

test('bronz: čistá lekce dá stříbro a odstup 21 dní, chyba nechá barvu a pustí další pokus zítra', () => {
  const stars = [star(1, TODAY), star(0), star(0)];
  assert.deepEqual(finish(stars, 0, false, TODAY, 1)[0], star(2, '2027-01-31'));
  const wrong = finish(stars, 0, true, TODAY, 1)[0];
  assert.deepEqual(wrong, star(1, '2027-01-11'));
  assert.equal(isDue(wrong, TODAY), false);
  assert.equal(isDue(wrong, '2027-01-11'), true);
});

test('stříbro: čistá lekce dá zlato, chyba nechá barvu a pustí další pokus zítra', () => {
  const stars = [star(2, TODAY), star(0), star(0)];
  assert.deepEqual(finish(stars, 0, false, TODAY, 2)[0], star(3));
  assert.deepEqual(finish(stars, 0, true, TODAY, 2)[0], star(2, '2027-01-11'));
});

test('stříbro nejde 6. den, 7. ano', () => {
  const bronze = finish(getTypeStars({}, 'a'), 0, false);
  assert.deepEqual(finish(bronze, 0, false, addDays(TODAY, 6)), bronze);
  assert.deepEqual(finish(bronze, 0, false, addDays(TODAY, 7))[0], star(2, addDays(TODAY, 28)));
});

test('zlato nejde 20. den, 21. ano', () => {
  const silver = finish([star(1), star(0), star(0)], 0, false);
  assert.deepEqual(finish(silver, 0, false, addDays(TODAY, 20)), silver);
  assert.deepEqual(finish(silver, 0, false, addDays(TODAY, 21))[0], star(3));
});

test('neúplná obtížnost blokuje stříbro i zlato, bronz ne', () => {
  for (const hasMistake of [false, true]) {
    const bronze = [star(1, TODAY), star(0), star(0)];
    assert.deepEqual(finish(bronze, 0, hasMistake, TODAY, 0), bronze);
    const silver = [star(2, TODAY), star(0), star(0)];
    assert.deepEqual(finish(silver, 0, hasMistake, TODAY, 1), silver);
    assert.deepEqual(finish(bronze, 1, hasMistake, TODAY, 0)[1], star(1, '2027-01-17'));
  }
});

test('lekce před odstupem, u zlaté hvězdy a v zamčené obtížnosti nic nezmění', () => {
  const cases = [
    [[star(3), star(1, addDays(TODAY, 1)), star(0)], 0],
    [[star(3), star(1, addDays(TODAY, 1)), star(0)], 1],
    [[star(1, TODAY), star(0), star(0)], 2],
  ];
  for (const [stars, level] of cases)
    for (const hasMistake of [false, true])
      assert.deepEqual(finish(stars, level, hasMistake), stars);
});

test('stříbro těžší hvězdy zvýší i lehčí, které jde zvýšit', () => {
  const stars = [star(2, TODAY), star(1, TODAY), star(1, TODAY)];
  assert.deepEqual(finish(stars, 2, false), [star(3), star(2, '2027-01-31'), star(2, '2027-01-31')]);
});

test('zlato těžší hvězdy nezvýší lehčí před odstupem ani zlatou', () => {
  const stars = [star(3), star(1, addDays(TODAY, 1)), star(2, TODAY)];
  assert.deepEqual(finish(stars, 2, false), [star(3), star(1, addDays(TODAY, 1)), star(3)]);
});

test('potvrzení těžší hvězdy nezvýší lehčí při neúplné obtížnosti', () => {
  const stars = {
    a: [star(2, TODAY), star(1, TODAY), star(1, TODAY)],
    b: [star(1, TODAY), star(1, TODAY), star(1, TODAY)],
  };
  assert.deepEqual(applyLesson(stars, TYPE_IDS, 'a', 2, false, TODAY),
    [star(2, TODAY), star(2, '2027-01-31'), star(2, '2027-01-31')]);
});

test('lekce s chybou lehčí hvězdy nezvýší', () => {
  const stars = [star(1, TODAY), star(1, TODAY), star(0)];
  assert.deepEqual(finish(stars, 1, true), [star(1, TODAY), star(1, '2027-01-11'), star(0)]);
});

test('bronz těžší hvězdy lehčí nezmění', () => {
  const stars = [star(1, TODAY), star(0), star(0)];
  assert.deepEqual(finish(stars, 1, false)[0], star(1, TODAY));
});

test('zvýšení lehčí hvězdy těžší nezmění', () => {
  const stars = [star(1, TODAY), star(1, TODAY), star(0)];
  assert.deepEqual(finish(stars, 0, false)[1], star(1, TODAY));
});

test('vstupní hvězdy se nemění', () => {
  const stars = { a: [star(1, TODAY), star(1, TODAY), star(0)], b: [star(1), star(1), star(0)] };
  const copy = structuredClone(stars);
  applyLesson(stars, TYPE_IDS, 'a', 1, false, TODAY);
  applyLesson(stars, TYPE_IDS, 'a', 1, true, TODAY);
  assert.deepEqual(stars, copy);
});

test('zvýšit jde jen odemčená nezlatá hvězda po odstupu v úplné obtížnosti', () => {
  const stars = {
    a: [star(1, TODAY), star(1, addDays(TODAY, 1)), star(0)],
    b: [star(1, TODAY), star(0), star(0)],
    c: [star(3), star(2, TODAY), star(0)],
  };
  const getRaisable = typeIds => typeIds.flatMap(typeId =>
    [0, 1, 2].filter(level => canRaise(stars, typeIds, typeId, level, TODAY)).map(level => `${typeId}${level}`));
  assert.deepEqual(getRaisable(['a', 'b', 'c']), ['a0', 'a2', 'b0', 'b1', 'c2']);
  assert.deepEqual(getRaisable(['a', 'b', 'c', 'd']), ['a2', 'b1', 'c2', 'd0']);
});

test('bronz odemkne vyšší obtížnost', () => {
  assert.deepEqual([0, 1, 2].map(level => isUnlocked(getTypeStars({}, 'a'), level)), [true, false, false]);
  assert.deepEqual([0, 1, 2].map(level => isUnlocked([star(1), star(0), star(0)], level)), [true, true, false]);
});

test('mistr, stříbrný a zlatý mistr', () => {
  assert.equal(masterRank([star(3), star(3), star(0)]), 0);
  assert.equal(masterRank([star(3), star(1), star(2)]), 1);
  assert.equal(masterRank([star(3), star(2), star(2)]), 2);
  assert.equal(masterRank([star(3), star(3), star(3)]), 3);
});

test('datum je v místním čase, i v 0:30', () => {
  assert.equal(toDateKey(new Date(2027, 0, 10, 0, 30)), '2027-01-10');
  assert.equal(toDateKey(new Date(2027, 6, 10, 0, 30)), '2027-07-10');
  assert.equal(toDateKey(new Date(2027, 0, 10, 23, 59)), '2027-01-10');
});

test('přičítání dní přes měsíc, rok a letní čas', () => {
  assert.equal(addDays('2027-01-31', 1), '2027-02-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(addDays('2027-03-27', 1), '2027-03-28');
  assert.equal(addDays('2027-03-28', 1), '2027-03-29');
});

test('řada přes konec měsíce a letní čas', () => {
  assert.equal(dayStreak({ '2027-01-31': 3, '2027-02-01': 4 }, '2027-02-01'), 2);
  assert.equal(dayStreak({ '2027-03-27': 3, '2027-03-28': 3, '2027-03-29': 3 }, '2027-03-29'), 3);
});

test('vynechaný den řadu přeruší, dnešek bez lekce ne', () => {
  assert.equal(dayStreak({ '2027-01-07': 5, '2027-01-09': 5, '2027-01-10': 5 }, TODAY), 2);
  assert.equal(dayStreak({ '2027-01-08': 5, '2027-01-09': 5 }, TODAY), 2);
  assert.equal(dayStreak({ '2027-01-08': 5 }, TODAY), 0);
  assert.equal(dayStreak({}, TODAY), 0);
});

test('na den stačí jedna lekce', () => {
  assert.equal(dayStreak({ '2027-01-09': 1, '2027-01-10': 1 }, TODAY), 2);
});

// Přeskočení lekce tématu a, druhé téma b má ve všech obtížnostech barvu otherColor.
function skip(typeStars, level, hasMistake, otherColor = 3) {
  const stars = { a: typeStars, b: [star(otherColor), star(otherColor), star(otherColor)] };
  return skipLesson(stars, TYPE_IDS, 'a', level, hasMistake, TODAY);
}

test('přeskočení bez chyby zapíše jen datum', () => {
  const stars = [star(1, TODAY), star(0), star(0)];
  assert.deepEqual(skip(stars, 0, false), [{ ...star(1, TODAY), skipped: TODAY }, star(0), star(0)]);
  assert.deepEqual(stars, [star(1, TODAY), star(0), star(0)]);
});

test('přeskočení s chybou posune na zítřek jen vyšší barvu, kterou šlo právě teď získat', () => {
  const skipped = { skipped: TODAY };
  assert.deepEqual(skip([star(1, TODAY), star(0), star(0)], 0, true)[0], { ...star(1, '2027-01-11'), ...skipped });
  assert.deepEqual(skip([star(0), star(0), star(0)], 0, true)[0], { ...star(0), ...skipped });
  assert.deepEqual(skip([star(1, '2027-01-17'), star(0), star(0)], 0, true)[0], { ...star(1, '2027-01-17'), ...skipped });
  assert.deepEqual(skip([star(1, TODAY), star(0), star(0)], 0, true, 0)[0], { ...star(1, TODAY), ...skipped });
  assert.deepEqual(skip([star(3), star(0), star(0)], 0, true)[0], { ...star(3), ...skipped });
});

test('splněná lekce smaže datum přeskočení, i když se barva nezvýší', () => {
  for (const [color, from] of [[0, null], [1, '2027-01-17'], [3, null]]) {
    const [after] = finish([{ ...star(color, from), skipped: TODAY }, star(0), star(0)], 0, false);
    assert.equal('skipped' in after, false);
  }
});

test('potvrzení těžší hvězdy datum přeskočení lehčí nesmaže', () => {
  const stars = [{ ...star(1, TODAY), skipped: TODAY }, star(1, TODAY), star(0)];
  assert.deepEqual(finish(stars, 1, false)[0], { ...star(2, '2027-01-31'), skipped: TODAY });
});

test('mince vynese jen nová barva hvězdy cvičené obtížnosti', () => {
  for (const [color, money] of [[0, 10], [1, 20], [2, 30]]) {
    const before = [star(color, color > 0 ? TODAY : null), star(0), star(0)];
    assert.equal(getStarMoney(before, finish(before, 0, false), 0), money);
  }
  const silver = [star(2, TODAY), star(2, TODAY), star(2, TODAY)];
  const gold = finish(silver, 2, false);
  assert.deepEqual(gold, [star(3), star(3), star(3)]);
  assert.equal(getStarMoney(silver, gold, 2), 30);
});

test('bez nové barvy hvězda mince nevynese', () => {
  const bronze = [star(1, TODAY), star(0), star(0)];
  assert.equal(getStarMoney(bronze, finish(bronze, 0, true), 0), 0);
  const gold = [star(3), star(0), star(0)];
  assert.equal(getStarMoney(gold, finish(gold, 0, false), 0), 0);
});
