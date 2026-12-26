import { expect, test } from '@playwright/test';
import { taskTypes } from '../js/tasks/clock.js';
import { answerClock, backToOverview, saveScreenshot } from './helpers.js';

test('první spuštění, lekce hodin a přepnutí na přijímačky', async ({ page }, testInfo) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Co chceš trénovat?' })).toBeVisible();
  await saveScreenshot(page, testInfo, 'vyber-modulu');
  await page.getByRole('button', { name: 'Hodiny' }).click();
  await expect(page.getByRole('heading', { name: 'Trénink hodin' })).toBeVisible();

  await page.getByRole('button', { name: 'Další lekce' }).click();
  for (let i = 0; i < 3; i++) {
    if (i > 0) await page.getByRole('button', { name: 'Další úloha' }).click();
    await answerClock(page, taskTypes[0], 0, true);
  }
  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
  await backToOverview(page);
  await expect(page.getByRole('button', { name: taskTypes[0].title }).getByLabel('Lehká: bronzová')).toBeVisible();
  await expect(page.getByLabel(/bronzová/)).toHaveCount(1);
  await expect(page.getByText('Řada: 1 den')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Šatník 20 mincí' })).toBeVisible();
  await saveScreenshot(page, testInfo, 'hodiny-prehled');

  await page.getByRole('button', { name: 'Nastavení' }).click();
  await expect(page.getByRole('button', { name: 'Hodiny' })).toContainText('Právě vybráno');
  await saveScreenshot(page, testInfo, 'nastaveni');
  await page.getByRole('button', { name: 'Přijímačky' }).click();
  for (const isReloaded of [false, true]) {
    if (isReloaded) await page.reload();
    await expect(page.getByRole('heading', { name: 'Trénink na přijímačky' })).toBeVisible();
    await expect(page.getByText('Řada: 0 dní')).toBeVisible();
    await expect(page.getByLabel(/bronzová|stříbrná|zlatá/)).toHaveCount(0);
    // Mince patří modulu, ve kterém je dítě získalo.
    await expect(page.getByRole('button', { name: 'Šatník 0 mincí' })).toBeVisible();
  }
});
