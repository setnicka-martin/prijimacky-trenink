import { expect, test } from '@playwright/test';
import { backToOverview, completeLesson, openTask, openWithProgress, readProgress, saveScreenshot, usePracticeTypes } from './helpers.js';

const read = async page => JSON.parse(await readProgress(page));
const money = (scope, text) => scope.getByRole('img', { name: text, exact: true });
const press = (page, name) => page.getByRole('button', { name }).click();

test.beforeEach(async ({ page }) => {
  await usePracticeTypes(page);
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
});

test('lekce vynese mince, věc jde vybrat, koupit a obléknout', async ({ page }, testInfo) => {
  await page.goto('./');
  for (let i = 0; i < 2; i++) {
    await press(page, 'Další lekce');
    await completeLesson(page);
    await expect(money(page.locator('.total'), '+20 mincí')).toBeInViewport();
    await expect(page.getByText('za hvězdu, bronz: Lehká')).toBeInViewport();
    await expect(page.locator('.earned')).toBeInViewport({ ratio: 1 });
    if (i === 0) await saveScreenshot(page, testInfo, 'lekce-mince');
  }
  await expect(page.locator('.earned')).toContainText('Celkem máš 40');
  await backToOverview(page);
  await press(page, 'Šatník 40 mincí');
  await saveScreenshot(page, testInfo, 'satnik-postavy');
  await press(page, 'Holka, zrzavé vlasy');
  await press(page, 'Čepice 30 mincí');
  // Výběr věc nekoupí ani neoblékne.
  expect((await read(page)).wardrobe).toEqual({ figure: 'girl', hairColor: 'red', owned: [], worn: {} });
  await press(page, 'Koupit 30 mincí');
  await expect(money(page.locator('.balance'), '10 mincí')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Koupit' })).toHaveCount(0);
  expect(await read(page)).toMatchObject({ money: 10, wardrobe: { owned: ['cap'], worn: { head: 'cap' } } });
  await press(page, 'Čepice Sundat');
  expect((await read(page)).wardrobe.worn).toEqual({});
  await press(page, 'Čepice Obléknout');
  await press(page, 'Trička');
  await press(page, 'Tričko s hvězdou');
  await expect(page.getByRole('button', { name: 'Chybí ti 30 mincí' })).toBeDisabled();
  await saveScreenshot(page, testInfo, 'satnik');

  // Po obnovení stránky zůstane zůstatek i koupená a oblečená věc.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Šatník 10 mincí' })).toBeVisible();
  await press(page, 'Šatník');
  await expect(money(page.locator('.balance'), '10 mincí')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Čepice Sundat' })).toBeVisible();
  expect(await read(page)).toMatchObject({ money: 10, wardrobe: { figure: 'girl', hairColor: 'red', owned: ['cap'], worn: { head: 'cap' } } });
});

test('výzva vynese 10 a mince za každou hvězdu, jiná lekce 5', async ({ page }, testInfo) => {
  const stars = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(i => [`practice-${i}`, Array(3).fill({ color: 1, from: '2026-01-01' })]));
  await openWithProgress(page, { version: 2, stars, days: {}, seen: {} });
  const card = page.getByRole('button', { name: 'Cvičný typ 1' });
  await expect(money(card, '70 mincí')).toBeVisible();
  await card.click();
  await expect(page.getByRole('button', { name: /^Úroveň zkoušky/ })).toContainText('Výzva: 10 mincí + 60 za hvězdy');
  await press(page, /^Úroveň zkoušky/);
  await completeLesson(page);
  await expect(page.locator('.earned-star')).toHaveText('★★★ +60 za hvězdy, stříbro: Lehká, Střední, Úroveň zkoušky');
  expect((await read(page)).money).toBe(70);
  await backToOverview(page);
  await expect(money(card, '5 mincí')).toBeVisible();
  await expect(page.locator('button.challenge')).toHaveCount(7);
  await saveScreenshot(page, testInfo, 'vyzvy');
  await openTask(page, 'Cvičný typ 1', 'Lehká');
  await completeLesson(page);
  await expect(money(page.locator('.total'), '+5 mincí')).toBeVisible();
  expect((await read(page)).money).toBe(75);
});

test('účes jde koupit a vrátit se k účesu zdarma', async ({ page }, testInfo) => {
  const wardrobe = { figure: 'girl', hairColor: 'red', owned: [], worn: {} };
  await openWithProgress(page, { version: 2, stars: {}, days: {}, seen: {}, money: 50, wardrobe });
  await press(page, 'Šatník');
  await press(page, 'Účesy');
  await press(page, 'Patka na stranu 40 mincí');
  await press(page, 'Koupit 40 mincí');
  await expect(page.getByRole('button', { name: 'Patka na stranu Vybráno' })).toBeVisible();
  expect(await read(page)).toMatchObject({ money: 10, wardrobe: { owned: ['side-fringe'], worn: { hair: 'side-fringe' } } });
  await saveScreenshot(page, testInfo, 'satnik-ucesy');
  await press(page, 'Dlouhé vlasy Vybrat');
  await expect(page.getByRole('button', { name: 'Dlouhé vlasy Vybráno' })).toBeVisible();
  expect(await read(page)).toMatchObject({ money: 10, wardrobe: { owned: ['side-fringe'], worn: { hair: 'long' } } });
});
