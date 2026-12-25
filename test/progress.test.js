import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays, applyAnswer, createTypeStars, dayStreak, isDue, isUnlocked, masterRank, toDateKey,
} from '../js/progress.js';

if (new Date(2027, 0, 1).getTimezoneOffset() !== -60 || new Date(2027, 6, 1).getTimezoneOffset() !== -120) {
  throw new Error('Testy musí běžet v pásmu Europe/Prague, nastavte proměnnou TZ=Europe/Prague.');
}

const TODAY = '2027-01-10';

function star(color, from = null, streak = 0, wrong = false) {
  return { color, streak, from, wrong };
}

function answerCorrectly(stars, level, today, count = 3) {
  for (let i = 0; i < count; i++) stars = applyAnswer(stars, level, true, today);
  return stars;
}

test('třetí správná v řadě dá bronz a odstup 7 dní', () => {
  const two = answerCorrectly(createTypeStars(), 0, TODAY, 2);
  assert.deepEqual(two[0], star(0, null, 2));
  assert.deepEqual(applyAnswer(two, 0, true, TODAY)[0], star(1, '2027-01-17'));
});

test('správné odpovědi nemusí padnout v jeden den', () => {
  const two = answerCorrectly(createTypeStars(), 0, TODAY, 2);
  assert.equal(applyAnswer(two, 0, true, '2027-01-12')[0].color, 1);
});

test('chyba před bronzem vynuluje řadu a dovolí pokračovat týž den', () => {
  const two = answerCorrectly(createTypeStars(), 0, TODAY, 2);
  const wrong = applyAnswer(two, 0, false, TODAY);
  assert.deepEqual(wrong[0], star(0, null, 0, true));
  assert.deepEqual(applyAnswer(wrong, 0, true, TODAY)[0], star(0, null, 1));
});

test('stříbro nejde 6. den, 7. ano', () => {
  const bronze = answerCorrectly(createTypeStars(), 0, TODAY);
  assert.deepEqual(answerCorrectly(bronze, 0, addDays(TODAY, 6)), bronze);
  assert.deepEqual(answerCorrectly(bronze, 0, addDays(TODAY, 7))[0], star(2, addDays(TODAY, 28)));
});

test('zlato nejde 20. den, 21. ano', () => {
  const silver = [star(2, addDays(TODAY, 21)), star(0), star(0)];
  assert.deepEqual(answerCorrectly(silver, 0, addDays(TODAY, 20)), silver);
  assert.deepEqual(answerCorrectly(silver, 0, addDays(TODAY, 21))[0], star(3));
});

test('chyba při potvrzování nevezme barvu a pustí další pokus až další den', () => {
  const wrong = applyAnswer([star(1, TODAY, 2), star(0), star(0)], 0, false, TODAY);
  assert.deepEqual(wrong[0], star(1, addDays(TODAY, 1), 0, true));
  assert.equal(isDue(wrong[0], TODAY), false);
  assert.equal(isDue(wrong[0], addDays(TODAY, 1)), true);
});

test('odpověď před odstupem a u zlaté hvězdy nic nezmění', () => {
  const stars = [star(3), star(1, addDays(TODAY, 1), 0, true), star(0)];
  for (const level of [0, 1])
    for (const isCorrect of [true, false])
      assert.deepEqual(applyAnswer(stars, level, isCorrect, TODAY), stars);
});

test('potvrzení těžší hvězdy zvýší i lehčí s uplynulým odstupem', () => {
  const stars = [star(2, TODAY, 1), star(1, TODAY), star(1, TODAY)];
  assert.deepEqual(answerCorrectly(stars, 2, TODAY),
    [star(3), star(2, addDays(TODAY, 21)), star(2, addDays(TODAY, 21))]);
});

test('potvrzení těžší hvězdy nezvýší lehčí před odstupem ani zlatou', () => {
  const stars = [star(3), star(1, addDays(TODAY, 1)), star(2, TODAY)];
  assert.deepEqual(answerCorrectly(stars, 2, TODAY), [star(3), star(1, addDays(TODAY, 1)), star(3)]);
});

test('bronz těžší hvězdy lehčí nezmění', () => {
  const stars = [star(1, TODAY), star(0), star(0)];
  assert.deepEqual(answerCorrectly(stars, 1, TODAY)[0], star(1, TODAY));
});

test('potvrzení lehčí hvězdy těžší nezmění', () => {
  const stars = [star(1, TODAY), star(1, TODAY), star(0)];
  assert.deepEqual(answerCorrectly(stars, 0, TODAY)[1], star(1, TODAY));
});

test('vstupní hvězdy se nemění', () => {
  const stars = [star(1, TODAY, 2), star(1, TODAY, 2), star(0)];
  const copy = structuredClone(stars);
  applyAnswer(stars, 1, true, TODAY);
  applyAnswer(stars, 1, false, TODAY);
  assert.deepEqual(stars, copy);
});

test('bronz odemkne vyšší obtížnost', () => {
  assert.deepEqual([0, 1, 2].map(level => isUnlocked(createTypeStars(), level)), [true, false, false]);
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

test('vynechaný den řadu přeruší, dnešek bez tréninku ne', () => {
  assert.equal(dayStreak({ '2027-01-07': 5, '2027-01-09': 5, '2027-01-10': 5 }, TODAY), 2);
  assert.equal(dayStreak({ '2027-01-08': 5, '2027-01-09': 5 }, TODAY), 2);
  assert.equal(dayStreak({ '2027-01-08': 5 }, TODAY), 0);
  assert.equal(dayStreak({}, TODAY), 0);
});

test('den se 2 úlohami se nepočítá, se 3 ano', () => {
  assert.equal(dayStreak({ '2027-01-09': 3, '2027-01-10': 2 }, TODAY), 1);
  assert.equal(dayStreak({ '2027-01-09': 3, '2027-01-10': 3 }, TODAY), 2);
  assert.equal(dayStreak({ '2027-01-08': 3, '2027-01-09': 2, '2027-01-10': 3 }, TODAY), 1);
});
