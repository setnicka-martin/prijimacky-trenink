import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { taskTypes } from '../js/tasks/index.js';
import {
  answer, backToOverview, chooseFile, completeLesson, openTask, openWithProgress, readProgress, saveScreenshot, star, usePracticeTypes, writeProgress,
} from '../e2e/helpers.js';

const EMPTY = { version: 2, stars: {}, days: {}, seen: {} };
const WARDROBE = { figure: 'boy', hairColor: 'red', owned: ['cap'], worn: { head: 'cap' } };
const TYPE_IDS = [1, 2, 3, 4, 5, 6, 7, 8].map(i => `practice-${i}`);
const SKIP = 'Toto téma nezvládám, pokračovat na jiných tématech';
const read = async page => JSON.parse(await readProgress(page));
const money = (scope, text) => scope.getByRole('img', { name: text, exact: true });
const press = (page, name) => page.getByRole('button', { name }).click();
const everywhere = (ids, ...colors) => Object.fromEntries(ids.map(id => [id, colors.map(color => star(color, color > 0 ? '2027-01-10' : null))]));
const install = page => page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });

test.describe('cvičná témata', () => {
  test.beforeEach(async ({ page }) => {
    await usePracticeTypes(page);
    await install(page);
  });

  test('nekoupená věc se jen vybere, postava ji dostane až po koupi', async ({ page }, info) => {
    await openWithProgress(page, { ...EMPTY, money: 100, wardrobe: WARDROBE });
    await press(page, 'Šatník');
    const figure = page.getByRole('img', { name: 'Postava' });
    const before = await figure.innerHTML();
    const item = page.getByRole('button', { name: 'Vrtulková čepice' });
    await item.click();
    await expect(item).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.stage')).toContainText('Vrtulková čepice');
    await expect(page.getByRole('button', { name: 'Koupit 90 mincí' })).toBeEnabled();
    expect(await figure.innerHTML()).toBe(before);
    expect(await read(page)).toMatchObject({ money: 100, wardrobe: WARDROBE });
    await saveScreenshot(page, info, '397-satnik-vybrana-vec');
    // Druhé klepnutí a změna záložky výběr zruší.
    await item.click();
    await expect(page.getByRole('button', { name: 'Koupit' })).toHaveCount(0);
    await item.click();
    await press(page, 'Trička');
    await expect(page.getByRole('button', { name: 'Koupit' })).toHaveCount(0);
    await press(page, 'Na hlavu');
    await item.click();
    await press(page, 'Koupit 90 mincí');
    expect(await figure.innerHTML()).not.toBe(before);
    expect(await read(page)).toMatchObject({ money: 10, wardrobe: { owned: ['cap', 'propeller-cap'], worn: { head: 'propeller-cap' } } });
  });

  test('koupené věci jde střídat a kombinovat, vybraná nekoupená věc přitom zmizí', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, money: 500, wardrobe: { ...WARDROBE, owned: ['cap', 'propeller-cap', 'jeans'] } });
    await press(page, 'Šatník');
    await press(page, 'Vrtulková čepice Obléknout');
    expect((await read(page)).wardrobe.worn).toEqual({ head: 'propeller-cap' });
    await press(page, 'Koruna');
    await press(page, 'Čepice Obléknout');
    await expect(page.getByRole('button', { name: 'Koupit' })).toHaveCount(0);
    await press(page, 'Kalhoty a sukně');
    await press(page, 'Džíny Obléknout');
    expect((await read(page)).wardrobe.worn).toEqual({ head: 'cap', bottom: 'jeans' });
  });

  test('postava zůstane vidět i po posunu, klepnutí stránku neposune a nechá zaměření', async ({ page }, info) => {
    await page.setViewportSize({ width: info.project.name === 'mobil' ? 360 : 1280, height: 600 });
    await openWithProgress(page, { ...EMPTY, money: 100, wardrobe: WARDROBE });
    await press(page, 'Šatník');
    await page.evaluate(() => window.scrollTo(0, 9999));
    const top = await page.evaluate(() => window.scrollY);
    await expect(page.getByRole('img', { name: 'Postava' })).toBeInViewport({ ratio: 0.99 });
    await page.getByRole('button', { name: 'Vrtulková čepice' }).press('Enter');
    expect(await page.evaluate(() => window.scrollY)).toBe(top);
    await expect(page.getByRole('button', { name: 'Vrtulková čepice' })).toBeFocused();
    await expect(page.getByRole('button', { name: 'Koupit 90 mincí' })).toBeInViewport();
  });

  test('mobil naležato: postava se nepřichytí a k poslední věci jde posunout', async ({ page }, info) => {
    await page.setViewportSize(info.project.name === 'mobil' ? { width: 839, height: 412 } : { width: 1280, height: 500 });
    await openWithProgress(page, { ...EMPTY, money: 100, wardrobe: WARDROBE });
    await press(page, 'Šatník');
    await press(page, 'Doplňky');
    expect(await page.locator('.stage').evaluate(node => getComputedStyle(node).position)).not.toBe('sticky');
    const last = page.getByRole('button', { name: /^Plavací kruh s kachnou/ });
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    await saveScreenshot(page, info, '397-satnik-nalezato');
  });

  test('těžká hvězda, která potvrdí i lehčí, vynese mince jen za sebe', async ({ page }, info) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(TYPE_IDS, 2, 2, 2) });
    await openTask(page, 'Cvičný typ 1', 'Úroveň zkoušky');
    await completeLesson(page);
    await expect(money(page.locator('.total'), '+40 mincí')).toBeVisible();
    await expect(page.locator('.panel.earned p')).toHaveText(
      ['+40', '★ +30 Úroveň zkoušky: zlatá hvězda', '+10 za lekci', 'Zlatý mistr v typu Cvičný typ 1!', 'Celkem máš 40']);
    await expect(page.getByText('Gratulace!')).toHaveCount(0);
    expect((await read(page)).stars['practice-1'].map(({ color }) => color)).toEqual([3, 3, 3]);
    await expect(page.locator('.earned')).toBeInViewport({ ratio: 1 });
    await saveScreenshot(page, info, '397-lekce-tri-hvezdy');
    // Tatáž lekce podruhé, hvězdy jsou už zlaté.
    await backToOverview(page);
    await openTask(page, 'Cvičný typ 1', 'Úroveň zkoušky');
    await completeLesson(page, [true, false, true, true]);
    await expect(money(page.locator('.total'), '+10 mincí')).toBeInViewport();
    await expect(page.locator('.earned-star')).toHaveCount(0);
    expect((await read(page)).money).toBe(50);
  });

  test('lehčí hvězda jiné barvy se potvrdí bez řádku a bez mincí', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(TYPE_IDS, 2, 1, 0) });
    await openTask(page, 'Cvičný typ 1', 'Střední');
    await completeLesson(page);
    await expect(money(page.locator('.total'), '+30 mincí')).toBeVisible();
    await expect(page.locator('.earned-star')).toHaveText(['★ +20 Střední: stříbrná hvězda']);
    expect((await read(page)).stars['practice-1'].map(({ color }) => color)).toEqual([3, 2, 0]);
  });

  test('stříbro: lekce bez chyby po odstupu bronzu vynese 30 mincí', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(TYPE_IDS, 1, 0, 0) });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page);
    await expect(money(page.locator('.total'), '+30 mincí')).toBeVisible();
    await expect(page.locator('.earned-star')).toHaveText(['★ +20 Lehká: stříbrná hvězda']);
    expect((await read(page)).money).toBe(30);
  });

  test('lekce s chybou bez nové hvězdy a ručně vybraná zvládnutá lekce vynesou jen 10 mincí', async ({ page }) => {
    const stars = everywhere(TYPE_IDS, 1, 0, 0);
    stars['practice-2'][0] = star(1, '2027-01-17');
    await openWithProgress(page, { ...EMPTY, stars });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page, [true, false, true, true]);
    await expect(money(page.locator('.total'), '+10 mincí')).toBeVisible();
    await expect(page.locator('.earned-star')).toHaveCount(0);
    await backToOverview(page);
    await openTask(page, 'Cvičný typ 2', 'Lehká');
    await completeLesson(page);
    await expect(money(page.locator('.total'), '+10 mincí')).toBeVisible();
    await expect(page.locator('.earned-star')).toHaveCount(0);
    expect((await read(page)).money).toBe(20);
  });

  test('přeskočená lekce mince nezmění, rozdělaná je dostane jednou při dokončení', async ({ page }) => {
    const stars = everywhere(TYPE_IDS, 1, 0, 0);
    stars['practice-1'][0].skipped = '2027-01-09';
    await openWithProgress(page, { ...EMPTY, stars });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await answer(page, true);
    await press(page, SKIP);
    await expect(page.getByRole('heading', { name: 'Cvičný typ 2' })).toBeVisible();
    expect((await read(page)).money).toBeUndefined();
    await answer(page, true);
    await page.reload();
    expect((await read(page)).money).toBeUndefined();
    await expect(page.getByRole('button', { name: 'Šatník 0 mincí' })).toBeVisible();
    await press(page, 'Další lekce');
    await expect(page.getByText(/^Splněno 1 ze 3/)).toBeVisible();
    await completeLesson(page, [true, true]);
    await expect(money(page.locator('.total'), '+20 mincí')).toBeVisible();
    await backToOverview(page);
    await expect(page.getByRole('button', { name: 'Šatník 20 mincí' })).toBeVisible();
    expect((await read(page)).money).toBe(20);
  });

  test('přeskočená všechna témata: přehled ukáže text i Šatník', async ({ page }) => {
    const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [{ ...star(0), skipped: '2027-01-10' }, star(0), star(0)]]));
    await openWithProgress(page, { ...EMPTY, stars, money: 40 });
    await expect(page.getByText('Další lekce bude zítra')).toBeVisible();
    await expect(page.locator('p:has-text("Další lekce bude zítra") + button')).toHaveAccessibleName('Šatník 40 mincí');
  });

  test('dosavadní postup s hvězdami a bez mincí začne s 0 mincemi', async ({ page }) => {
    const state = { ...EMPTY, stars: everywhere(TYPE_IDS, 2, 1, 0), days: { '2027-01-09': 3 } };
    await openWithProgress(page, state);
    await press(page, 'Šatník 0 mincí');
    await expect(page.getByRole('heading', { name: 'Vyber si postavu' })).toBeVisible();
    expect(await read(page)).toEqual(state);
  });

  test('přenos souborem: mince a šatník se uloží, porovnají a nahradí', async ({ page }, info) => {
    const state = { ...EMPTY, money: 130, wardrobe: { ...WARDROBE, owned: ['cap', 'jeans'] } };
    await openWithProgress(page, state);
    const downloading = page.waitForEvent('download');
    await press(page, 'Uložit postup do souboru');
    const path = info.outputPath('postup.json');
    await (await downloading).saveAs(path);
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(state);

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await chooseFile(page, path);
    const inFile = page.locator('.panel').filter({ hasText: 'V souboru' });
    const inDevice = page.locator('.panel').filter({ hasText: 'V tomto zařízení' });
    await expect(money(inFile, '130 mincí')).toBeVisible();
    await expect(inFile).toContainText('věcí v šatníku: 2');
    await expect(money(inDevice, '0 mincí')).toBeVisible();
    await expect(inDevice).toContainText('věcí v šatníku: 0');
    await press(page, 'Nahradit postup');
    await expect(page.getByRole('button', { name: 'Šatník 130 mincí' })).toBeVisible();
    expect(await read(page)).toEqual(state);
  });

  test('nákup ve starším okně počítá s mincemi z úložiště', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, money: 200, wardrobe: WARDROBE });
    await press(page, 'Šatník');
    await press(page, 'Vrtulková čepice');
    await writeProgress(page, JSON.stringify({ ...EMPTY, money: 50, wardrobe: WARDROBE }));
    await press(page, 'Koupit');
    expect(await read(page)).toMatchObject({ money: 50, wardrobe: WARDROBE });
    await expect(money(page.locator('.balance'), '50 mincí')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Chybí ti 40 mincí' })).toBeDisabled();
  });

  test('změna postavy nechá věci, neznámá věc nevadí', async ({ page }) => {
    const things = { owned: ['cap', 'x'], worn: { head: 'cap', top: 'x' } };
    await openWithProgress(page, { ...EMPTY, money: 5, wardrobe: { ...WARDROBE, ...things } });
    await press(page, 'Šatník');
    await press(page, 'Změnit postavu');
    await press(page, 'Holka, blond vlasy');
    expect((await read(page)).wardrobe).toEqual({ figure: 'girl', hairColor: 'blond', ...things });
  });

  for (const [name, bad] of Object.entries({
    'záporné mince': { money: -1 }, 'mince jako text': { money: '5' },
    'cizí barva': { wardrobe: { ...WARDROBE, hairColor: '"/><script>' } }, 'cizí postava': { wardrobe: { ...WARDROBE, figure: 'x' } },
    'chybí věci': { wardrobe: { figure: 'boy', hairColor: 'red', worn: {} } }, 'oblečené věci jako seznam': { wardrobe: { ...WARDROBE, worn: ['cap'] } },
  })) {
    test(`neplatný postup: ${name}`, async ({ page }) => {
      await openWithProgress(page, { ...EMPTY, ...bad });
      await expect(page.getByRole('heading', { name: 'Uložený postup nejde přečíst' })).toBeVisible();
    });
  }
});

// Odpoví správně na zobrazenou úlohu skutečného tématu. Zadání vezme z uloženého postupu, je v něm jako poslední.
async function answerTask(page, type, level) {
  const { seen } = await read(page);
  const { questions } = type.build(level, JSON.parse(seen[type.id][level].at(-1)));
  for (const [i, question] of questions.entries()) {
    if (question.choices) await page.locator(`input[name="answer-${i}"][value=${JSON.stringify(String(question.answer))}]`).check();
    else await page.locator(`#answer-${i}`).fill(String(question.answer));
  }
  await page.getByRole('button', { name: 'Zkontrolovat' }).click();
}

for (const type of taskTypes.filter(({ id }) => ['column-chart', 'grid-area'].includes(id))) {
  test(`${type.title}: celý panel s odměnou za tři hvězdy je vidět bez posouvání`, async ({ page }, info) => {
    await install(page);
    await openWithProgress(page, { ...EMPTY, stars: everywhere(taskTypes.map(({ id }) => id), 2, 2, 2) });
    await openTask(page, type.title, 'Úroveň zkoušky');
    for (let i = 0; i < 3; i++) {
      if (i > 0) await press(page, 'Další úloha');
      await answerTask(page, type, 2);
    }
    await expect(money(page.locator('.total'), '+40 mincí')).toBeVisible();
    await expect(page.locator('.earned')).toBeInViewport({ ratio: 1 });
    await saveScreenshot(page, info, `397-lekce-${type.id}`);
  });
}
