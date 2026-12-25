import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { openWithProgress, readProgress, star, usePracticeTypes } from './helpers.js';

const STATE = {
  version: 1,
  stars: {
    'practice-1': [star(2, '2027-02-07', 1), star(1, '2027-01-17'), star(0)],
    'practice-2': [star(1, '2027-01-17'), star(0, null, 2), star(0)],
  },
  days: { '2027-01-08': 4, '2027-01-10': 5 },
};

test.beforeEach(async ({ page }) => {
  await usePracticeTypes(page);
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
});

async function chooseFile(page, file) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Načíst postup ze souboru' }).click();
  await (await chooser).setFiles(file);
}

async function exportProgress(page, testInfo) {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Uložit postup do souboru' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('prijimacky-postup-2027-01-10.json');
  const path = testInfo.outputPath('postup.json');
  await download.saveAs(path);
  return path;
}

test('export, smazání postupu a import vrátí stejný stav', async ({ page }, testInfo) => {
  await openWithProgress(page, STATE);
  const path = await exportProgress(page, testInfo);
  expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(STATE);

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByLabel(/bronzová|stříbrná/)).toHaveCount(0);

  await chooseFile(page, path);
  await expect(page.locator('.panel').filter({ hasText: 'V souboru' })).toContainText('3 hvězdy');
  await expect(page.locator('.panel').filter({ hasText: 'V souboru' })).toContainText('Poslední trénink: 10. 1. 2027');
  await expect(page.locator('.panel').filter({ hasText: 'V tomto zařízení' })).toContainText('0 hvězd');
  await expect(page.locator('.panel').filter({ hasText: 'V tomto zařízení' })).toContainText('zatím žádný');
  await page.getByRole('button', { name: 'Zrušit' }).click();
  await expect(page.getByRole('button', { name: 'Dnešní trénink' })).toBeVisible();
  expect(await readProgress(page)).toBeNull();

  await chooseFile(page, path);
  await page.getByRole('button', { name: 'Nahradit postup' }).click();
  await expect(page.getByLabel('Lehká: stříbrná')).toHaveCount(1);
  expect(JSON.parse(await readProgress(page))).toEqual(STATE);
});

test('poškozený soubor postup nezmění', async ({ page }) => {
  await openWithProgress(page, STATE);
  await chooseFile(page, { name: 'postup.json', mimeType: 'application/json', buffer: Buffer.from('{"version": 1}') });
  await expect(page.getByRole('alert')).toHaveText('Soubor neobsahuje platný postup, nic se nezměnilo.');
  expect(JSON.parse(await readProgress(page))).toEqual(STATE);
});

test('nečitelný postup v zařízení jde nahradit ze souboru', async ({ page }) => {
  await openWithProgress(page, 'poškozeno');
  const file = { name: 'postup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(STATE)) };
  await chooseFile(page, file);
  await expect(page.getByText('Postup nejde přečíst.')).toBeVisible();
  await page.getByRole('button', { name: 'Zrušit' }).click();
  await expect(page.getByRole('heading', { name: 'Uložený postup nejde přečíst' })).toBeVisible();
  expect(await readProgress(page)).toBe('poškozeno');

  await chooseFile(page, file);
  await page.getByRole('button', { name: 'Nahradit postup' }).click();
  await expect(page.getByRole('button', { name: 'Dnešní trénink' })).toBeVisible();
  expect(JSON.parse(await readProgress(page))).toEqual(STATE);
});
