import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createState, exportState, getMoney, importState, loadModuleId, loadState, saveModuleId, saveState,
} from '../js/state.js';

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

const LESSON = {
  typeId: 'neznamy-typ', level: 0, isNext: true, day: '2027-01-10', parametersVersion: 1,
  queue: [{ parameters: { a: 1 }, key: '{"a":1}' }, null], answered: 4, repairEnd: 5,
};

const STORAGE_KEY = 'prijimacky-trenink-2';
const CLOCK_KEY = 'prijimacky-trenink-hodiny';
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
  assert.deepEqual(importState(exportState(STATE), 'exams'), STATE);
  assert.deepEqual(importState(exportState(createState('exams')), 'exams'), createState('exams'));
});

test('export a import zachová přeskočení a rozdělané lekce', () => {
  const state = structuredClone(STATE);
  state.stars['neznamy-typ'][0].skipped = '2027-01-10';
  const { repairEnd, ...withoutRepair } = LESSON;
  state.lessons = [LESSON, withoutRepair];
  assert.deepEqual(importState(exportState(state), 'exams'), state);
  state.lessons = [];
  assert.deepEqual(importState(exportState(state), 'exams'), state);
});

const WARDROBE = { figure: 'girl', hairColor: 'red', owned: ['cap', 'jeans'], worn: { head: 'cap' } };

test('export a import zachová mince a šatník', () => {
  const state = { ...structuredClone(STATE), money: 130, wardrobe: WARDROBE };
  assert.deepEqual(importState(exportState(state), 'exams'), state);
  assert.equal(getMoney(state), 130);
});

test('export a import zachová koupený a vybraný účes', () => {
  const wardrobe = { ...WARDROBE, owned: ['cap', 'mohawk'], worn: { head: 'cap', hair: 'mohawk' } };
  const state = { ...structuredClone(STATE), wardrobe };
  assert.deepEqual(importState(exportState(state), 'exams'), state);
});

test('postup bez mincí a šatníku projde a má 0 mincí', () => {
  const state = importState(JSON.stringify(STATE), 'exams');
  assert.equal('money' in state, false);
  assert.equal('wardrobe' in state, false);
  assert.equal(getMoney(state), 0);
});

test('export a import zachová první pokusy a počty splněných lekcí', () => {
  const state = {
    ...structuredClone(STATE),
    firstAttempts: { 'neznamy-typ': [[true, false], [], Array(12).fill(false)] },
    finishedLessons: { 'neznamy-typ': [110, 1, 0] },
  };
  assert.deepEqual(importState(exportState(state), 'exams'), state);
});

test('postup bez prvních pokusů a počtů lekcí projde a nic se do něj nedoplní', () => {
  const state = importState(JSON.stringify(STATE), 'exams');
  assert.equal('firstAttempts' in state, false);
  assert.equal('finishedLessons' in state, false);
});

test('neznámá věc v šatníku projde', () => {
  const state = { ...structuredClone(STATE), wardrobe: { ...WARDROBE, owned: ['neznama-vec'], worn: { neznamy: 'neznama-vec' } } };
  assert.deepEqual(importState(exportState(state), 'exams'), state);
});

test('uložení a načtení vrátí stejný stav', () => {
  const storage = createStorage();
  assert.deepEqual(loadState(storage, 'exams'), createState('exams'));
  saveState(storage, STATE);
  assert.deepEqual(loadState(storage, 'exams'), STATE);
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
    assert.deepEqual(loadState(storage, 'exams'), createState('exams'));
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
  'přeskočení není datum': change((state, stars) => { stars[0].skipped = true; }),
  'rozdělané lekce nejsou pole': change(state => { state.lessons = {}; }),
  'záporné mince': change(state => { state.money = -1; }),
  'necelé mince': change(state => { state.money = 1.5; }),
  'mince jako text': change(state => { state.money = '10'; }),
  'první pokusy jako pole': change(state => { state.firstAttempts = []; }),
  'počty lekcí jako pole': change(state => { state.finishedLessons = []; }),
  ...Object.fromEntries(Object.entries({
    'dvě obtížnosti': [[], []],
    'hodnota 1': [[1], [], []],
    '13 výsledků': [Array(13).fill(true), [], []],
  }).map(([name, value]) => [`první pokusy: ${name}`, change(state => { state.firstAttempts = { 'neznamy-typ': value }; })])),
  ...Object.fromEntries(Object.entries({
    'dva počty': [1, 0],
    'záporný počet': [-1, 0, 0],
    'necelý počet': [1.5, 0, 0],
    'počet jako text': ['1', 0, 0],
  }).map(([name, value]) => [`počty lekcí: ${name}`, change(state => { state.finishedLessons = { 'neznamy-typ': value }; })])),
  ...Object.fromEntries(Object.entries({
    'cizí postava': { figure: 'cat' },
    'cizí barva vlasů': { hairColor: 'green' },
    'chybí koupené věci': { owned: undefined },
    'oblečené věci jako pole': { worn: ['cap'] },
  }).map(([name, edit]) => [`šatník: ${name}`, change(state => { state.wardrobe = { ...WARDROBE, ...edit }; })])),
  ...Object.fromEntries(Object.entries({
    'bez tématu': { typeId: undefined },
    'obtížnost 3': { level: 3 },
    'bez verze parametrů': { parametersVersion: undefined },
    'isNext není ano/ne': { isNext: 1 },
    'bez odpovědi': { answered: 0 },
    'konec opravného kola jako text': { repairEnd: '5' },
    'neexistující den': { day: '2027-02-30' },
    'prázdná fronta': { queue: [] },
    'čtyři úlohy': { queue: [null, null, null, null] },
    'úloha bez parametrů': { queue: [{ key: 'x' }] },
    'úloha bez klíče': { queue: [{ parameters: {} }] },
  }).map(([name, edit]) => [`rozdělaná lekce: ${name}`, change(state => { state.lessons = [{ ...LESSON, ...edit }]; })])),
};

for (const [name, text] of Object.entries(invalid)) {
  test(`neplatný postup: ${name}`, () => {
    assert.throws(() => importState(text, 'exams'));
    const storage = createStorage({ [STORAGE_KEY]: text });
    assert.throws(() => loadState(storage, 'exams'));
    assert.deepEqual(storage.items, { [STORAGE_KEY]: text });
  });
}

const saved = [
  ['přijímaček', createState('exams'), STORAGE_KEY, CLOCK_KEY],
  ['hodin', createState('clock'), CLOCK_KEY, STORAGE_KEY],
  ['bez modulu', STATE, STORAGE_KEY, CLOCK_KEY],
];

for (const [name, state, key, otherKey] of saved) {
  test(`postup ${name} se uloží pod svůj klíč a druhý nezmění`, () => {
    const storage = createStorage({ [otherKey]: 'beze změny' });
    saveState(storage, state);
    assert.deepEqual(storage.items, { [otherKey]: 'beze změny', [key]: exportState(state) });
  });
}

test('postup bez modulu patří přijímačkám a modul se mu nedoplní', () => {
  assert.equal('module' in importState(JSON.stringify(STATE), 'exams'), false);
  assert.throws(() => importState(JSON.stringify(STATE), 'clock'), { isOtherModule: true });
});

for (const [moduleId, otherId] of [['exams', 'clock'], ['clock', 'exams']]) {
  test(`postup modulu ${otherId} se v modulu ${moduleId} odmítne`, () => {
    const text = exportState(createState(otherId));
    assert.throws(() => importState(text, moduleId), { message: 'Postup jiného modulu', isOtherModule: true });
  });
}

test('poškozený postup jiného modulu je neplatný, ne z jiného modulu', () => {
  const text = change(state => {
    state.module = 'clock';
    delete state.seen;
  });
  assert.throws(() => importState(text, 'exams'), error => {
    assert.equal(error.message, 'Neplatný postup');
    assert.equal(error.isOtherModule, undefined);
    return true;
  });
});

test('vybraný modul: uložený výběr, jinak přijímačky podle dosavadního postupu', () => {
  assert.equal(loadModuleId(createStorage()), null);
  assert.equal(loadModuleId(createStorage({ [STORAGE_KEY]: exportState(STATE) })), 'exams');
  assert.equal(loadModuleId(createStorage({ [STORAGE_KEY]: 'poškozeno' })), 'exams');
  const storage = createStorage({ [STORAGE_KEY]: exportState(STATE) });
  saveModuleId(storage, 'clock');
  assert.equal(loadModuleId(storage), 'clock');
});
