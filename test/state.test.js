import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createState, exportState, importState, loadState, saveState } from '../js/state.js';

const STATE = {
  version: 1,
  stars: {
    'neznamy-typ': [
      { color: 2, streak: 1, from: '2027-02-28', wrong: false },
      { color: 1, streak: 0, from: '2027-01-17', wrong: true },
      { color: 0, streak: 2, from: null, wrong: false },
    ],
  },
  days: { '2027-01-10': 5 },
};

function createStorage(text = null) {
  return {
    text,
    getItem() { return this.text; },
    setItem(key, value) { this.text = value; },
  };
}

function change(edit) {
  const state = structuredClone(STATE);
  edit(state, state.stars['neznamy-typ']);
  return JSON.stringify(state);
}

test('export a import vrátí stejný stav', () => {
  assert.deepEqual(importState(exportState(STATE)), STATE);
  assert.deepEqual(importState(exportState(createState())), createState());
});

test('uložení a načtení vrátí stejný stav', () => {
  const storage = createStorage();
  assert.deepEqual(loadState(storage), createState());
  saveState(storage, STATE);
  assert.deepEqual(loadState(storage), STATE);
});

const invalid = {
  'není JSON': '{"version": 1',
  'null': 'null',
  'pole': '[]',
  'jiná verze': change(state => { state.version = 2; }),
  'chybí hvězdy': change(state => { delete state.stars; }),
  'hvězdy jako pole': change(state => { state.stars = []; }),
  'chybí dny': change(state => { delete state.days; }),
  'dvě hvězdy': change((state, stars) => { stars.pop(); }),
  'hvězda null': change((state, stars) => { stars[0] = null; }),
  'barva 4': change((state, stars) => { stars[0].color = 4; }),
  'barva jako text': change((state, stars) => { stars[0].color = '1'; }),
  'řada 3': change((state, stars) => { stars[0].streak = 3; }),
  'záporná řada': change((state, stars) => { stars[0].streak = -1; }),
  'chybí datum': change((state, stars) => { delete stars[0].from; }),
  'neexistující datum': change((state, stars) => { stars[0].from = '2027-02-30'; }),
  'wrong není boolean': change((state, stars) => { stars[0].wrong = 0; }),
  'neexistující den': change(state => { state.days = { '2027-13-01': 1 }; }),
  'den v jiném tvaru': change(state => { state.days = { '1. 1. 2027': 1 }; }),
  'nula úloh': change(state => { state.days = { '2027-01-10': 0 }; }),
  'necelý počet úloh': change(state => { state.days = { '2027-01-10': 1.5 }; }),
};

for (const [name, text] of Object.entries(invalid)) {
  test(`neplatný postup: ${name}`, () => {
    assert.throws(() => importState(text));
    const storage = createStorage(text);
    assert.throws(() => loadState(storage));
    assert.equal(storage.text, text);
  });
}
