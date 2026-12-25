import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createState, exportState, importState, loadState, saveState } from '../js/state.js';

const STATE = {
  version: 2,
  stars: {
    'neznamy-typ': [
      { color: 2, from: '2027-02-28' },
      { color: 1, from: '2027-01-17' },
      { color: 0, from: null },
    ],
  },
  days: { '2027-01-10': 5 },
  seen: { 'neznamy-typ': [['{"a":1}', '{"a":2}'], ['{"b":[1,2]}'], []] },
};

const STORAGE_KEY = 'prijimacky-trenink-2';
const FIRST_VERSION_KEY = 'prijimacky-trenink';

function createStorage(items = {}) {
  return {
    items,
    getItem(key) { return this.items[key] ?? null; },
    setItem(key, value) { this.items[key] = value; },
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

const firstVersion = {
  'platný záznam': JSON.stringify({
    version: 1, stars: { a: [0, 1, 2].map(() => ({ color: 1, streak: 0, from: null, wrong: false })) }, days: {},
  }),
  'poškozený záznam': '{"version": 1',
};

for (const [name, text] of Object.entries(firstVersion)) {
  test(`${name} první verze se nečte ani nemění`, () => {
    const storage = createStorage({ [FIRST_VERSION_KEY]: text });
    assert.deepEqual(loadState(storage), createState());
    saveState(storage, STATE);
    assert.equal(storage.items[FIRST_VERSION_KEY], text);
  });
}

const invalid = {
  'není JSON': '{"version": 1',
  'null': 'null',
  'pole': '[]',
  'jiná verze': change(state => { state.version = 1; }),
  'chybí hvězdy': change(state => { delete state.stars; }),
  'hvězdy jako pole': change(state => { state.stars = []; }),
  'chybí dny': change(state => { delete state.days; }),
  'dvě hvězdy': change((state, stars) => { stars.pop(); }),
  'hvězda null': change((state, stars) => { stars[0] = null; }),
  'barva 4': change((state, stars) => { stars[0].color = 4; }),
  'barva jako text': change((state, stars) => { stars[0].color = '1'; }),
  'chybí datum': change((state, stars) => { delete stars[0].from; }),
  'neexistující datum': change((state, stars) => { stars[0].from = '2027-02-30'; }),
  'neexistující den': change(state => { state.days = { '2027-13-01': 1 }; }),
  'den v jiném tvaru': change(state => { state.days = { '1. 1. 2027': 1 }; }),
  'nula lekcí': change(state => { state.days = { '2027-01-10': 0 }; }),
  'necelý počet lekcí': change(state => { state.days = { '2027-01-10': 1.5 }; }),
  'chybí historie úloh': change(state => { delete state.seen; }),
  'historie úloh jako pole': change(state => { state.seen = []; }),
  'historie dvou obtížností': change(state => { state.seen['neznamy-typ'].pop(); }),
  'historie obtížnosti není pole': change(state => { state.seen['neznamy-typ'][1] = {}; }),
  'úloha v historii není text': change(state => { state.seen['neznamy-typ'][0][1] = 2; }),
};

for (const [name, text] of Object.entries(invalid)) {
  test(`neplatný postup: ${name}`, () => {
    assert.throws(() => importState(text));
    const storage = createStorage({ [STORAGE_KEY]: text });
    assert.throws(() => loadState(storage));
    assert.deepEqual(storage.items, { [STORAGE_KEY]: text });
  });
}
