import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays, applyLesson, canRaise, dayStreak, getLowestColor, getReward, getStarMoney, getTypeStars, isDue, isUnlocked, masterRank, skipLesson, toDateKey,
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
function finish(typeStars, level, today = TODAY, otherColor = 3) {
  const stars = { a: typeStars, b: [star(otherColor), star(otherColor), star(otherColor)] };
  return applyLesson(stars, TYPE_IDS, 'a', level, today);
}

test('dokončená lekce dá bronz s odstupem 7 dní, stříbro s odstupem 21 dní a zlato', () => {
  assert.deepEqual(applyLesson({}, TYPE_IDS, 'a', 0, TODAY), [star(1, '2027-01-17'), star(0), star(0)]);
  assert.deepEqual(finish([star(1, TODAY), star(3), star(3)], 0)[0], star(2, '2027-01-31'));
  assert.deepEqual(finish([star(2, TODAY), star(3), star(3)], 0)[0], star(3));
});

test('stříbro nejde 6. den, 7. ano', () => {
  const bronze = finish([star(0), star(3), star(3)], 0);
  assert.deepEqual(finish(bronze, 0, addDays(TODAY, 6)), bronze);
  assert.deepEqual(finish(bronze, 0, addDays(TODAY, 7))[0], star(2, addDays(TODAY, 28)));
});

test('zlato nejde 20. den, 21. ano', () => {
  const silver = finish([star(1), star(3), star(3)], 0);
  assert.deepEqual(finish(silver, 0, addDays(TODAY, 20)), silver);
  assert.deepEqual(finish(silver, 0, addDays(TODAY, 21))[0], star(3));
});

test('nižší barva kdekoli blokuje stříbro i zlato, i když čeká na odstup, bronz ne', () => {
  // Nižší barva v jiné obtížnosti téhož tématu.
  const bronze = [star(1, TODAY), star(0), star(0)];
  assert.deepEqual(finish(bronze, 0), bronze);
  const silver = [star(2, TODAY), star(3), star(1, addDays(TODAY, 1))];
  assert.deepEqual(finish(silver, 0), silver);
  // Nižší barva jen v jiném tématu.
  const complete = [star(2, TODAY), star(3), star(3)];
  assert.deepEqual(finish(complete, 0, TODAY, 1), complete);
  assert.deepEqual(finish(bronze, 1, TODAY, 0)[1], star(1, '2027-01-17'));
});

test('téma, které se s rozvrhem už nenabízí, bronz dostane', () => {
  const stars = { b: [star(1), star(1), star(1)] };
  assert.deepEqual(applyLesson(stars, ['b'], 'a', 0, TODAY)[0], star(1, '2027-01-17'));
});

test('lekce před odstupem, u zlaté hvězdy a v zamčené obtížnosti nic nezmění', () => {
  const cases = [
    [[star(3), star(1, addDays(TODAY, 1)), star(0)], 0],
    [[star(3), star(1, addDays(TODAY, 1)), star(0)], 1],
    [[star(1, TODAY), star(0), star(0)], 2],
  ];
  for (const [stars, level] of cases) assert.deepEqual(finish(stars, level), stars);
});

test('stříbro těžší hvězdy zvýší i lehčí, které jde zvýšit', () => {
  const stars = [star(1, TODAY), star(1, TODAY), star(1, TODAY)];
  assert.deepEqual(finish(stars, 2), [star(2, '2027-01-31'), star(2, '2027-01-31'), star(2, '2027-01-31')]);
});

test('těžší hvězda nezvýší lehčí před odstupem, zlatou ani vyšší barvy', () => {
  const waiting = star(2, addDays(TODAY, 1));
  assert.deepEqual(finish([star(3), waiting, star(2, TODAY)], 2), [star(3), waiting, star(3)]);
  assert.deepEqual(finish([star(2, TODAY), star(1, TODAY), star(1, TODAY)], 2),
    [star(2, TODAY), star(2, '2027-01-31'), star(2, '2027-01-31')]);
});

test('bronz těžší hvězdy lehčí nezmění', () => {
  const stars = [star(1, TODAY), star(0), star(0)];
  assert.deepEqual(finish(stars, 1)[0], star(1, TODAY));
});

test('zvýšení lehčí hvězdy těžší nezmění', () => {
  const stars = [star(1, TODAY), star(1, TODAY), star(3)];
  assert.deepEqual(finish(stars, 0), [star(2, '2027-01-31'), star(1, TODAY), star(3)]);
});

test('vstupní hvězdy se nemění', () => {
  const stars = { a: [star(1, TODAY), star(1, TODAY), star(3)], b: [star(1), star(1), star(3)] };
  const copy = structuredClone(stars);
  applyLesson(stars, TYPE_IDS, 'a', 1, TODAY);
  skipLesson(stars, 'a', 1, TODAY);
  assert.deepEqual(stars, copy);
});

test('zvýšit jde jen odemčená hvězda nejnižší barvy po odstupu', () => {
  const stars = {
    a: [star(1, TODAY), star(1, addDays(TODAY, 1)), star(1, TODAY)],
    b: [star(1, TODAY), star(2, TODAY), star(3)],
    c: [star(3), star(2, TODAY), star(1, TODAY)],
  };
  const getRaisable = typeIds => typeIds.flatMap(typeId =>
    [0, 1, 2].filter(level => canRaise(stars, typeIds, typeId, level, TODAY)).map(level => `${typeId}${level}`));
  assert.deepEqual([getLowestColor(stars, ['a', 'b', 'c']), getLowestColor(stars, ['a', 'd'])], [1, 0]);
  assert.deepEqual(getRaisable(['a', 'b', 'c']), ['a0', 'a2', 'b0', 'c2']);
  // Téma d nemá žádnou hvězdu: jde získat jen jeho lehký bronz.
  assert.deepEqual(getRaisable(['a', 'b', 'c', 'd']), ['d0']);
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

test('přeskočení zapíše jen datum, u jakékoli barvy', () => {
  for (const skipped of [star(0), star(1, TODAY), star(3)]) {
    assert.deepEqual(skipLesson({ a: [skipped, star(0), star(0)] }, 'a', 0, TODAY), [{ ...skipped, skipped: TODAY }, star(0), star(0)]);
  }
  assert.deepEqual(skipLesson({}, 'a', 0, TODAY), [{ ...star(0), skipped: TODAY }, star(0), star(0)]);
});

test('splněná lekce smaže datum přeskočení, i když se barva nezvýší', () => {
  for (const [color, from] of [[0, null], [1, '2027-01-17'], [3, null]]) {
    const [after] = finish([{ ...star(color, from), skipped: TODAY }, star(0), star(0)], 0);
    assert.equal('skipped' in after, false);
  }
});

test('potvrzení těžší hvězdy datum přeskočení lehčí nesmaže', () => {
  const stars = [{ ...star(1, TODAY), skipped: TODAY }, star(1, TODAY), star(3)];
  assert.deepEqual(finish(stars, 1)[0], { ...star(2, '2027-01-31'), skipped: TODAY });
});

test('mince za hvězdy: za cvičenou i za lehčí, které lekce potvrdí', () => {
  const getMoney = (typeStars, level) => getStarMoney(typeStars, finish(typeStars, level));
  for (const [color, money] of [[0, 10], [1, 20], [2, 30]]) {
    const from = color > 0 ? TODAY : null;
    assert.equal(getMoney([star(color, from), star(3), star(3)], 0), money);
  }
  const silver = [star(1, TODAY), star(1, TODAY), star(1, TODAY)];
  assert.deepEqual([0, 1, 2].map(level => getMoney(silver, level)), [20, 40, 60]);
  assert.equal(getMoney([star(2, TODAY), star(2, TODAY), star(2, TODAY)], 2), 90);
  // Lehčí čeká na odstup, cvičená čeká na odstup, zlatá, zamčená.
  assert.equal(getMoney([star(1, addDays(TODAY, 1)), star(1, TODAY), star(3)], 1), 20);
  assert.equal(getMoney([star(1, TODAY), star(1, addDays(TODAY, 1)), star(3)], 1), 0);
  assert.equal(getMoney([star(3), star(3), star(3)], 2), 0);
  assert.equal(getMoney([star(0), star(0), star(0)], 1), 0);
});

test('mince za hvězdy v tématu vyjdou v každém pořadí obtížností stejně', () => {
  for (const [color, total] of [[1, 60], [2, 90]]) {
    for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      let typeStars = Array(3).fill(star(color, TODAY));
      let sum = 0;
      for (const level of order) {
        const after = finish(typeStars, level);
        sum += getStarMoney(typeStars, after);
        typeStars = after;
      }
      assert.equal(sum, total);
    }
  }
});

test('výzva vynese 10 a mince za hvězdy, lekce bez hvězdy 5', () => {
  assert.deepEqual(getReward(0), { lessonMoney: 5, total: 5 });
  assert.deepEqual([10, 20, 30, 60, 90].map(starMoney => getReward(starMoney).total), [20, 30, 40, 70, 100]);
  assert.equal(getReward(10).lessonMoney, 10);
});
