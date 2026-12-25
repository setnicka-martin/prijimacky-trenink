import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseNext } from '../js/training.js';
import { createRandom } from './random.js';

const TODAY = '2027-01-10';
const LATER = '2027-01-11';

function star(color, from = null, wrong = false) {
  return { color, streak: 0, from, wrong };
}

function createState(stars) {
  return { version: 1, stars, days: {} };
}

// Všechny dvojice, které může losování vrátit.
function drawAll(state, typeIds, lastTypeId = null) {
  const random = createRandom(1);
  const drawn = new Set();
  for (let i = 0; i < 500; i++) {
    const { typeId, level } = chooseNext(state, typeIds, TODAY, lastTypeId, random);
    drawn.add(`${typeId}${level}`);
  }
  return [...drawn].sort();
}

test('vybírá jen hvězdy odemčené, nezlaté a s uplynulým odstupem', () => {
  const state = createState({
    a: [star(3), star(1, LATER), star(0)],
    b: [star(1, TODAY), star(0), star(0)],
  });
  assert.deepEqual(drawAll(state, ['a', 'b', 'c']), ['a2', 'b0', 'b1', 'c0']);
});

test('typ mimo seznam se nevybere', () => {
  assert.deepEqual(drawAll(createState({ old: [star(0), star(0), star(0)] }), ['a']), ['a0']);
});

test('stejný typ nepřijde dvakrát po sobě, je-li jiný', () => {
  assert.deepEqual(drawAll(createState({}), ['a', 'b', 'c'], 'a'), ['b0', 'c0']);
  assert.deepEqual(drawAll(createState({}), ['a'], 'a'), ['a0']);
});

test('když nic nezbývá, losuje ze všech odemčených', () => {
  const state = createState({
    a: [star(3), star(3), star(3)],
    b: [star(1, LATER), star(1, LATER), star(1, LATER)],
  });
  assert.deepEqual(drawAll(state, ['a', 'b']), ['a0', 'a1', 'a2', 'b0', 'b1', 'b2']);
});

test('hvězda s chybou má trojnásobnou váhu', () => {
  const state = createState({ b: [star(0, null, true), star(0), star(0)] });
  const choose = value => chooseNext(state, ['a', 'b', 'c'], TODAY, null, () => value).typeId;
  // Váhy 1 : 3 : 1, hranice intervalů jsou 0,2 a 0,8.
  assert.equal(choose(0), 'a');
  assert.equal(choose(0.199), 'a');
  assert.equal(choose(0.201), 'b');
  assert.equal(choose(0.799), 'b');
  assert.equal(choose(0.801), 'c');
  assert.equal(choose(0.999), 'c');
});
