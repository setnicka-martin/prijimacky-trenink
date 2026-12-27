import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import {
  chooseFile, openWithProgress, readProgress, saveScreenshot, usePracticeTypes, writeProgress,
} from '../e2e/helpers.js';

const EMPTY = { version: 2, stars: {}, days: {}, seen: {} };
const WARDROBE = { figure: 'girl', hairColor: 'red', owned: [], worn: {} };
const read = async page => JSON.parse(await readProgress(page));
const press = (page, name) => page.getByRole('button', { name }).click();
const item = (page, name) => page.getByRole('button', { name });
const figure = page => page.getByRole('img', { name: 'Postava' }).innerHTML();
const choice = (page, name) => page.getByRole('button', { name }).locator('svg').innerHTML();

async function openHairstyles(page, wardrobe, money = 300) {
  await openWithProgress(page, { ...EMPTY, money, wardrobe });
  await press(page, 'Šatník');
  await press(page, 'Účesy');
}

test.beforeEach(({ page }) => usePracticeTypes(page));

test('nekoupený účes se jen vybere, postava ho dostane koupí a má ho i po obnovení stránky', async ({ page }, info) => {
  await openHairstyles(page, WARDROBE);
  await saveScreenshot(page, info, '402-ucesy');
  const before = await figure(page);
  await press(page, 'Číro 160 mincí');
  await expect(item(page, 'Číro')).toHaveAttribute('aria-pressed', 'true');
  expect(await figure(page)).toBe(before);
  expect(await read(page)).toMatchObject({ money: 300, wardrobe: WARDROBE });
  await press(page, 'Koupit 160 mincí');
  const after = await figure(page);
  expect(after).not.toBe(before);
  expect(await read(page)).toMatchObject({ money: 140, wardrobe: { owned: ['mohawk'], worn: { hair: 'mohawk' } } });
  await saveScreenshot(page, info, '402-ciro');
  await page.reload();
  await press(page, 'Šatník 140 mincí');
  expect(await figure(page)).toBe(after);
});

test('když mince nestačí, tlačítko je neaktivní a ukazuje, kolik chybí', async ({ page }) => {
  await openHairstyles(page, WARDROBE, 100);
  await press(page, 'Velké afro');
  await expect(item(page, 'Chybí ti 120 mincí')).toBeDisabled();
});

test('vybraný účes nejde sundat, účes zdarma jde vybrat bez mincí', async ({ page }) => {
  await openHairstyles(page, { ...WARDROBE, owned: ['mohawk'], worn: { hair: 'mohawk' } }, 0);
  await press(page, 'Číro Vybráno');
  await expect(item(page, 'Číro Vybráno')).toHaveAttribute('aria-pressed', 'true');
  expect((await read(page)).wardrobe.worn).toEqual({ hair: 'mohawk' });
  await press(page, 'Krátké vlasy Vybrat');
  expect(await read(page)).toMatchObject({ money: 0, wardrobe: { owned: ['mohawk'], worn: { hair: 'short' } } });
  await press(page, 'Číro Vybrat');
  expect((await read(page)).wardrobe).toMatchObject({ owned: ['mohawk'], worn: { hair: 'mohawk' } });
});

test('bez vybraného účesu má každá postava svůj počáteční, klepnutí na něj nic neuloží', async ({ page }) => {
  await openHairstyles(page, WARDROBE);
  await press(page, 'Dlouhé vlasy Vybráno');
  expect((await read(page)).wardrobe).toEqual(WARDROBE);
  await press(page, 'Změnit postavu');
  expect(await choice(page, 'Kluk, zrzavé vlasy')).not.toBe(await choice(page, 'Holka, zrzavé vlasy'));
  await press(page, 'Kluk, zrzavé vlasy');
  expect((await read(page)).wardrobe).toEqual({ ...WARDROBE, figure: 'boy' });
  await press(page, 'Účesy');
  await expect(item(page, 'Krátké vlasy Vybráno')).toBeVisible();
});

test('vybraný účes zůstane po změně barvy i postavy a výběr postavy ho ukazuje', async ({ page }, info) => {
  const wardrobe = { ...WARDROBE, owned: ['afro', 'cap'], worn: { hair: 'afro', head: 'cap' } };
  await openHairstyles(page, wardrobe);
  await press(page, 'Změnit postavu');
  expect(await choice(page, 'Kluk, černé vlasy')).toBe(await choice(page, 'Holka, černé vlasy'));
  await saveScreenshot(page, info, '402-postavy');
  await press(page, 'Holka, černé vlasy');
  expect((await read(page)).wardrobe).toEqual({ ...wardrobe, hairColor: 'black' });
  await press(page, 'Změnit postavu');
  await press(page, 'Kluk, černé vlasy');
  expect((await read(page)).wardrobe).toEqual({ ...wardrobe, figure: 'boy', hairColor: 'black' });
  await press(page, 'Účesy');
  await expect(item(page, 'Velké afro Vybráno')).toBeVisible();
});

test('neznámý účes: postava má svůj počáteční a postup se nezmění', async ({ page }) => {
  const wardrobe = { ...WARDROBE, owned: ['neznamy'], worn: { hair: 'neznamy' } };
  await openHairstyles(page, wardrobe);
  await expect(item(page, 'Dlouhé vlasy Vybráno')).toBeVisible();
  expect((await read(page)).wardrobe).toEqual(wardrobe);
});

test('přenos souborem zachová koupený i vybraný účes', async ({ page }, info) => {
  const state = { ...EMPTY, money: 5, wardrobe: { ...WARDROBE, owned: ['mohawk', 'afro'], worn: { hair: 'afro' } } };
  await openWithProgress(page, state);
  const downloading = page.waitForEvent('download');
  await press(page, 'Uložit postup do souboru');
  const path = info.outputPath('postup.json');
  await (await downloading).saveAs(path);
  expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(state);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await chooseFile(page, path);
  await expect(page.locator('.panel').filter({ hasText: 'V souboru' })).toContainText('věcí v šatníku: 2');
  await press(page, 'Nahradit postup');
  await expect(item(page, 'Šatník 5 mincí')).toBeVisible();
  expect(await read(page)).toEqual(state);
});

test('starší okno: účes, který z postupu zmizel, nejde nasadit', async ({ page }) => {
  await openHairstyles(page, { ...WARDROBE, owned: ['mohawk'] });
  const current = { ...EMPTY, money: 20, wardrobe: WARDROBE };
  await writeProgress(page, JSON.stringify(current));
  await press(page, 'Číro Vybrat');
  await expect(item(page, 'Číro 160 mincí')).toBeVisible();
  expect(await read(page)).toEqual(current);
});

test('na šířce 360 px stránka nepřetéká', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openHairstyles(page, WARDROBE);
  await saveScreenshot(page, info, '402-ucesy-360');
});
