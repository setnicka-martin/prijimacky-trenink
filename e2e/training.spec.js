import { expect, test } from '@playwright/test';
import { answer, backToOverview, openTask, openWithProgress, readProgress, star, usePracticeTypes } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await usePracticeTypes(page);
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
});

test('první trénink vede k bronzové hvězdě a gratulaci', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByText('Řada: 0 dní')).toBeVisible();
  await expect(page.getByLabel('Lehká: zatím nezískaná')).toHaveCount(8);
  await page.getByRole('button', { name: 'Dnešní trénink' }).click();

  // Typy se losují: nejhůř přijdou dvě správné od každého z 8 typů a pak třetí.
  const congratulation = page.getByText('Gratulace!');
  let count = 0;
  while (count < 17) {
    await answer(page, true);
    count++;
    await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
    if (await congratulation.isVisible()) break;
    await page.getByRole('button', { name: 'Další úloha' }).click();
  }
  await expect(congratulation).toBeVisible();
  await expect(page.getByText(/^★ Cvičný typ \d, Lehká: bronzová hvězda$/)).toBeVisible();

  await backToOverview(page);
  await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(1);
  await expect(page.getByText('Řada: 1 den')).toBeVisible();
  expect(JSON.parse(await readProgress(page)).days).toEqual({ '2027-01-10': count });
});

test('chyba ukáže výsledek a postup, vynuluje řadu a nechá barvu', async ({ page }) => {
  await openWithProgress(page, {
    version: 1, stars: { 'practice-8': [star(1, '2027-01-10', 2), star(0), star(0)] }, days: {},
  });
  await openTask(page, 'Cvičný typ 8', 'Lehká');
  const submit = page.getByRole('button', { name: 'Zkontrolovat' });
  await expect(submit).toBeDisabled();
  await page.getByRole('textbox').fill('4 2');
  await expect(submit).toBeDisabled();
  await page.getByRole('radio', { name: 'A) první' }).check();
  await expect(submit).toBeEnabled();
  await page.getByRole('textbox').fill('42 cm');
  await expect(submit).toBeDisabled();
  await page.getByRole('textbox').fill('4 2');
  await submit.click();

  await expect(page.getByRole('heading', { name: 'Tentokrát chybně' })).toBeVisible();
  await expect(page.getByText('✓ Správně')).toHaveCount(1);
  await expect(page.getByText('✗ Chybně, správná odpověď: C) správná')).toBeVisible();
  await expect(page.getByText('Druhý krok postupu')).toBeVisible();
  await expect(page.getByText('0 ze 3 správně v řadě.')).toBeVisible();
  await expect(submit).toHaveCount(0);

  await backToOverview(page);
  await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(1);
  const saved = JSON.parse(await readProgress(page));
  expect(saved.stars['practice-8'][0]).toEqual({ color: 1, streak: 0, from: '2027-01-11', wrong: true });
  expect(saved.days).toEqual({ '2027-01-10': 1 });
});

test('po 15 minutách jde dokončit úlohu a pak přijde souhrn', async ({ page }) => {
  await openWithProgress(page, {
    version: 1, stars: { 'practice-1': [star(0, null, 2), star(0), star(0)] }, days: {},
  });
  await page.getByRole('button', { name: 'Dnešní trénink' }).click();
  await answer(page, false);
  await page.getByRole('button', { name: 'Další úloha' }).click();
  await page.clock.fastForward('15:00');
  await answer(page, false);
  await expect(page.getByRole('button', { name: 'Další úloha' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Souhrn' }).click();

  await expect(page.getByRole('heading', { name: 'Dnešní trénink je hotový' })).toBeVisible();
  await expect(page.getByText('Vyřešené úlohy: 2, z toho správně: 0')).toBeVisible();
  await backToOverview(page);
  await expect(page.getByRole('button', { name: 'Dnešní trénink' })).toBeVisible();
});

test('souhrn ukáže získanou a nejbližší hvězdu', async ({ page }) => {
  // Každý typ má dvě správné, první úloha tedy určitě dá bronz.
  const stars = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(number =>
    [`practice-${number}`, [star(0, null, 2), star(0), star(0)]]));
  await openWithProgress(page, { version: 1, stars, days: {} });
  await page.getByRole('button', { name: 'Dnešní trénink' }).click();
  await page.clock.fastForward('15:00');
  await answer(page, true);
  await page.getByRole('button', { name: 'Souhrn' }).click();
  await expect(page.getByText('Vyřešené úlohy: 1, z toho správně: 1')).toBeVisible();
  await expect(page.getByText(/^★ Cvičný typ \d, Lehká: bronzová hvězda$/)).toBeVisible();
  await expect(page.getByText(/^Cvičný typ \d, Lehká: chybí 1 správná úloha$/)).toBeVisible();
});

test('nečitelný postup se ohlásí a nepřepíše', async ({ page }) => {
  await openWithProgress(page, '{"version": 1');
  await expect(page.getByRole('heading', { name: 'Uložený postup nejde přečíst' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dnešní trénink' })).toHaveCount(0);
  expect(await readProgress(page)).toBe('{"version": 1');
});
