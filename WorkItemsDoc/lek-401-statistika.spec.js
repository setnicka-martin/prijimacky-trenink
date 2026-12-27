import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { taskTypes as clockTypes } from '../js/tasks/clock.js';
import {
  answer, answerClock, backToOverview, chooseFile, completeLesson, openTask, openWithProgress, readProgress, saveScreenshot, star, usePracticeTypes,
} from '../e2e/helpers.js';

const EMPTY = { version: 2, stars: {}, days: {}, seen: {} };
const TYPE_IDS = [1, 2, 3, 4, 5, 6, 7, 8].map(number => `practice-${number}`);
const SKIP = 'Toto téma nezvládám, pokračovat na jiných tématech';
const saved = async (page, moduleId) => JSON.parse(await readProgress(page, moduleId));
const card = (page, number) => page.getByRole('button', { name: `Cvičný typ ${number}` });
const level = (page, name) => page.getByRole('button', { name: new RegExp(`^${name}`) });
const note = (scope, text) => scope.getByText(text, { exact: true });
const press = (page, name) => page.getByRole('button', { name }).click();
const everywhere = (...colors) => Object.fromEntries(TYPE_IDS.map(id => [id, colors.map(color => star(color))]));
const install = page => page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
const toFile = state => ({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(state)) });

test.describe('cvičná témata', () => {
  test.beforeEach(async ({ page }) => {
    await usePracticeTypes(page);
    await install(page);
  });

  test('opravné kolo se do výsledků nepočítá a lekce s opravami je jedna splněná', async ({ page }) => {
    await page.goto('./');
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page, [false, true, false, true]);
    expect((await saved(page)).finishedLessons).toBeUndefined();
    await press(page, 'Další úloha');
    await answer(page, true);
    const state = await saved(page);
    expect(state.firstAttempts).toEqual({ 'practice-1': [[false, true, false], [], []] });
    expect(state.finishedLessons).toEqual({ 'practice-1': [1, 0, 0] });
  });

  test('rozdělaná lekce: po obnovení se žádný výsledek nezapíše dvakrát a lekce přibude až při dokončení', async ({ page }) => {
    await page.goto('./');
    await press(page, 'Další lekce');
    await answer(page, false);
    await page.reload();
    await expect(note(card(page, 1), 'Lehká: 0 lekcí, napoprvé 0 z 1')).toBeVisible();
    await press(page, 'Další lekce');
    await answer(page, true);
    await press(page, 'Další úloha');
    await page.reload();
    expect((await saved(page)).firstAttempts['practice-1'][0]).toEqual([false, true]);
    expect((await saved(page)).finishedLessons).toBeUndefined();
    await press(page, 'Další lekce');
    await completeLesson(page, [true, true]);
    // Obnovení na závěru lekci nezapočte znovu.
    await page.reload();
    const state = await saved(page);
    expect(state.firstAttempts['practice-1'][0]).toEqual([false, true, true]);
    expect(state.finishedLessons).toEqual({ 'practice-1': [1, 0, 0] });
    await expect(note(card(page, 1), 'Lehká: 1 lekce, napoprvé 2 z 3')).toBeVisible();
  });

  test('přeskočená lekce zapíše první pokusy, ale počet lekcí nezvýší', async ({ page }) => {
    await page.goto('./');
    await press(page, 'Další lekce');
    await completeLesson(page, [true, true, false, false]);
    await press(page, SKIP);
    await backToOverview(page);
    expect((await saved(page)).finishedLessons).toBeUndefined();
    await expect(note(card(page, 1), 'Lehká: 0 lekcí, napoprvé 2 z 3')).toBeVisible();
    await card(page, 1).click();
    await expect(note(level(page, 'Lehká'), '0 lekcí, napoprvé 2 z 3')).toBeVisible();
  });

  test('5 lekcí po sobě: zůstane 12 posledních výsledků, tvary slova lekce', async ({ page }) => {
    await page.goto('./');
    const texts = ['1 lekce, napoprvé 2 z 3', '2 lekce, napoprvé 5 z 6', '3 lekce, napoprvé 8 z 9', '4 lekce, napoprvé 11 z 12', '5 lekcí, napoprvé 12 z 12'];
    for (const [i, text] of texts.entries()) {
      await openTask(page, 'Cvičný typ 1', 'Lehká');
      await completeLesson(page, i === 0 ? [false, true, true, true] : [true, true, true]);
      await backToOverview(page);
      await expect(note(card(page, 1), `Lehká: ${text}`)).toBeVisible();
    }
    const state = await saved(page);
    expect(state.firstAttempts['practice-1'][0]).toEqual(Array(12).fill(true));
    expect(state.finishedLessons['practice-1']).toEqual([5, 0, 0]);
  });

  test('vše zlaté: ručně vybraná lekce i Další lekce zvýší počet o 1', async ({ page }) => {
    // Losování vybere první lekci.
    await page.addInitScript(() => { Math.random = () => 0; });
    await openWithProgress(page, { ...EMPTY, stars: everywhere(3, 3, 3) });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page);
    expect((await saved(page)).finishedLessons).toEqual({ 'practice-1': [1, 0, 0] });
    await press(page, 'Další lekce');
    await expect(page.getByRole('heading', { name: 'Cvičný typ 1' })).toBeVisible();
    await completeLesson(page);
    expect((await saved(page)).finishedLessons).toEqual({ 'practice-1': [2, 0, 0] });
  });

  test('těžší obtížnost, která potvrdí i lehčí hvězdu, zvýší jen svůj počet', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(2, 2, 2) });
    await openTask(page, 'Cvičný typ 1', 'Úroveň zkoušky');
    await completeLesson(page);
    const state = await saved(page);
    expect(state.stars['practice-1'].map(({ color }) => color)).toEqual([3, 3, 3]);
    expect(state.finishedLessons).toEqual({ 'practice-1': [0, 0, 1] });
    expect(state.firstAttempts).toEqual({ 'practice-1': [[], [], [true, true, true]] });
  });

  test('dosavadní postup bez nových polí: karta bez počtů, v nabídce 0 lekcí i u zamčené', async ({ page }) => {
    const state = { ...EMPTY, stars: everywhere(1, 0, 0), days: { '2027-01-09': 3 } };
    await openWithProgress(page, state);
    await expect(card(page, 8)).toBeVisible();
    await expect(page.locator('.cards')).not.toContainText(/lekc|napoprvé/);
    await card(page, 1).click();
    for (const name of ['Lehká', 'Střední', 'Úroveň zkoušky']) await expect(note(level(page, name), '0 lekcí')).toBeVisible();
    await expect(level(page, 'Úroveň zkoušky')).toBeDisabled();
    expect(await saved(page)).toEqual(state);
  });

  // Vše zlaté, lehká obtížnost tématu 3 má 12 chyb a váhu 13, ostatních 23 lekcí váhu 1.
  const firstAttempts = Object.fromEntries(TYPE_IDS.map(id => [id, [[true], [true], [true]]]));
  firstAttempts['practice-3'][0] = Array(12).fill(false);
  for (const [name, random, number, levelName, finishedLessons] of [
    ['hodnota v podílu slabé lekce', 0.2, 3, 'Lehká', undefined],
    ['hodnota mimo podíl slabé lekce', 0.9, 5, 'Úroveň zkoušky', undefined],
    ['100 splněných lekcí jinde výběr neovlivní', 0.2, 3, 'Lehká', { 'practice-5': [100, 0, 0] }],
  ]) {
    test(`vážený výběr: ${name}`, async ({ page }) => {
      await page.addInitScript(value => { Math.random = () => value; }, random);
      await openWithProgress(page, { ...EMPTY, stars: everywhere(3, 3, 3), firstAttempts, finishedLessons });
      await press(page, 'Další lekce');
      await expect(page.getByRole('heading', { name: `Cvičný typ ${number}` })).toBeVisible();
      await expect(page.getByText(`Obtížnost: ${levelName}`)).toBeVisible();
    });
  }

  test('přenos souborem zachová obě pole, soubor bez nich projde', async ({ page }, info) => {
    const state = {
      ...EMPTY, stars: everywhere(1, 0, 0),
      firstAttempts: { 'practice-1': [[true, false, true], [], []] }, finishedLessons: { 'practice-1': [1, 0, 0] },
    };
    await openWithProgress(page, state);
    const downloading = page.waitForEvent('download');
    await press(page, 'Uložit postup do souboru');
    const path = info.outputPath('postup.json');
    await (await downloading).saveAs(path);
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(state);

    await chooseFile(page, toFile({ ...EMPTY, stars: everywhere(1, 0, 0) }));
    await press(page, 'Nahradit postup');
    await expect(page.locator('.cards')).not.toContainText('napoprvé');
    await chooseFile(page, path);
    await press(page, 'Nahradit postup');
    await expect(note(card(page, 1), 'Lehká: 1 lekce, napoprvé 2 z 3')).toBeVisible();
    expect(await saved(page)).toEqual(state);
  });

  for (const [name, bad] of Object.entries({
    '13 výsledků': { firstAttempts: { 'practice-1': [Array(13).fill(true), [], []] } },
    'výsledek jako číslo': { firstAttempts: { 'practice-1': [[1], [], []] } },
    'dva počty lekcí': { finishedLessons: { 'practice-1': [1, 0] } },
    'záporný počet lekcí': { finishedLessons: { 'practice-1': [-1, 0, 0] } },
  })) {
    test(`neplatný soubor se odmítne: ${name}`, async ({ page }) => {
      const state = { ...EMPTY, finishedLessons: { 'practice-1': [2, 0, 0] } };
      await openWithProgress(page, state);
      await chooseFile(page, toFile({ ...EMPTY, ...bad }));
      await expect(page.getByRole('alert')).toHaveText('Soubor neobsahuje platný postup, nic se nezměnilo.');
      expect(await saved(page)).toEqual(state);
    });
  }

  test('dvě okna: odpověď a splněná lekce nepřepíšou výsledky a počty z druhého', async ({ page, context }) => {
    await page.goto('./');
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await answer(page, true);
    await press(page, 'Další úloha');
    const other = await context.newPage();
    await usePracticeTypes(other);
    await other.goto('./');
    await openTask(other, 'Cvičný typ 2', 'Lehká');
    await completeLesson(other, [false, true, true, true]);
    await answer(page, true);
    const second = [[false, true, true], [], []];
    let state = await saved(page);
    expect(state.firstAttempts).toEqual({ 'practice-1': [[true, true], [], []], 'practice-2': second });
    expect(state.finishedLessons).toEqual({ 'practice-2': [1, 0, 0] });
    await press(page, 'Další úloha');
    await answer(page, true);
    state = await saved(page);
    expect(state.firstAttempts).toEqual({ 'practice-1': [[true, true, true], [], []], 'practice-2': second });
    expect(state.finishedLessons).toEqual({ 'practice-1': [1, 0, 0], 'practice-2': [1, 0, 0] });
  });

  test('jedna splněná lekce přidá 1 k počtu a mince jednou', async ({ page }) => {
    await openWithProgress(page, {
      ...EMPTY, stars: everywhere(3, 3, 3), money: 5, finishedLessons: { 'practice-1': [4, 0, 0] },
    });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page, [true, false, true, true]);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Šatník 15 mincí' })).toBeVisible();
    await expect(note(card(page, 1), 'Lehká: 5 lekcí, napoprvé 2 z 3')).toBeVisible();
    expect(await saved(page)).toMatchObject({ money: 15, finishedLessons: { 'practice-1': [5, 0, 0] } });
  });
});

test('hodiny: první pokusy i lekce se zapíšou do postupu Hodin, Přijímačky se nezmění', async ({ page }) => {
  await install(page);
  const [type] = clockTypes;
  const exams = { ...EMPTY, module: 'exams', finishedLessons: { 'grid-area': [7, 0, 0] } };
  await openWithProgress(page, exams);
  await openWithProgress(page, { ...EMPTY, module: 'clock' }, 'clock');
  await openTask(page, type.title, 'Lehká');
  for (const [i, isCorrect] of [true, false, true, true].entries()) {
    if (i > 0) await press(page, 'Další úloha');
    await answerClock(page, type, 0, isCorrect);
  }
  const state = await saved(page, 'clock');
  expect(state.firstAttempts).toEqual({ [type.id]: [[true, false, true], [], []] });
  expect(state.finishedLessons).toEqual({ [type.id]: [1, 0, 0] });
  await backToOverview(page);
  await expect(note(page.locator('.cards'), 'Lehká: 1 lekce, napoprvé 2 z 3')).toHaveCount(1);
  expect(await saved(page)).toEqual(exams);
});

for (const [moduleId, id, levelNames] of [
  ['exams', 'grid-area', ['Lehká', 'Střední', 'Úroveň zkoušky']],
  ['clock', 'activity-digital', ['Lehká', 'Střední', 'Těžká']],
]) {
  test(`trojciferné počty se vejdou na šířku: ${moduleId}`, async ({ page }, info) => {
    await install(page);
    await openWithProgress(page, {
      ...EMPTY, module: moduleId, stars: { [id]: [star(3), star(3), star(3)] },
      finishedLessons: { [id]: [110, 110, 110] },
      firstAttempts: { [id]: [0, 1, 2].map(() => Array(12).fill(true)) },
    }, moduleId);
    const item = page.locator('.cards button').filter({ hasText: '110 lekcí' });
    for (const name of levelNames) await expect(note(item, `${name}: 110 lekcí, napoprvé 12 z 12`)).toBeVisible();
    await saveScreenshot(page, info, `401-karta-${moduleId}`);
    await item.click();
    for (const name of levelNames) await expect(note(level(page, name), '110 lekcí, napoprvé 12 z 12')).toBeVisible();
    await saveScreenshot(page, info, `401-nabidka-${moduleId}`);
  });
}
