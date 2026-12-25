import { expect, test } from '@playwright/test';
import { answerCorrectly, backToOverview, openTask, openWithProgress, readProgress, star, usePracticeTypes } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await usePracticeTypes(page);
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
});

function setDay(page, day) {
  return page.clock.setSystemTime(new Date(`${day}T16:00:00+01:00`));
}

test('cesta ke zlatu a titulům mistra', async ({ page }) => {
  await page.goto('./');
  const card = page.getByRole('button', { name: 'Cvičný typ 1' });

  for (const level of ['Lehká', 'Střední', 'Úroveň zkoušky']) {
    await openTask(page, 'Cvičný typ 1', level);
    await answerCorrectly(page, 3);
    await expect(page.getByText(`★ Cvičný typ 1, ${level}: bronzová hvězda`)).toBeVisible();
    await expect(page.getByText('Mistr v typu Cvičný typ 1!', { exact: true })).toHaveCount(level === 'Úroveň zkoušky' ? 1 : 0);
    await backToOverview(page);
  }
  await expect(card).toContainText('Mistr');
  await expect(card).toContainText('Další barva od 17. 1. 2027');

  // Potvrzení nejtěžší hvězdy potvrdí i obě lehčí.
  await setDay(page, '2027-01-17');
  await openTask(page, 'Cvičný typ 1', 'Úroveň zkoušky');
  await answerCorrectly(page, 3);
  await expect(page.getByText(/stříbrná hvězda$/)).toHaveCount(3);
  await expect(page.getByText('Stříbrný mistr v typu Cvičný typ 1!')).toBeVisible();
  await backToOverview(page);
  await expect(card).toContainText('Další barva od 7. 2. 2027');

  await setDay(page, '2027-02-07');
  await openTask(page, 'Cvičný typ 1', 'Úroveň zkoušky');
  await answerCorrectly(page, 3);
  await expect(page.getByText(/zlatá hvězda$/)).toHaveCount(3);
  await expect(page.getByText('Zlatý mistr v typu Cvičný typ 1!')).toBeVisible();
  await backToOverview(page);
  await expect(card).toContainText('Zlatý mistr');
  await expect(card).toContainText('Všechny hvězdy jsou zlaté.');
});

test('trénink dva dny po sobě řadu zvýší, vynechaný den ji přeruší', async ({ page }) => {
  await page.goto('./');
  await openTask(page, 'Cvičný typ 1', 'Lehká');
  await answerCorrectly(page, 2);
  await backToOverview(page);
  await expect(page.getByText('Řada: 0 dní')).toBeVisible();
  await openTask(page, 'Cvičný typ 2', 'Lehká');
  await answerCorrectly(page, 1);
  await backToOverview(page);
  await expect(page.getByText('Řada: 1 den')).toBeVisible();

  await setDay(page, '2027-01-11');
  await openTask(page, 'Cvičný typ 3', 'Lehká');
  await answerCorrectly(page, 3);
  await backToOverview(page);
  await expect(page.getByText('Řada: 2 dny')).toBeVisible();

  await setDay(page, '2027-01-12');
  await page.reload();
  await expect(page.getByText('Řada: 2 dny')).toBeVisible();

  await setDay(page, '2027-01-13');
  await page.reload();
  await expect(page.getByText('Řada: 0 dní')).toBeVisible();
});

test('volný výběr: zamčená obtížnost a trénink před odstupem', async ({ page }) => {
  const stars = [star(1, '2027-01-15'), star(0), star(0)];
  await openWithProgress(page, { version: 1, stars: { 'practice-1': stars }, days: {} });
  await page.getByRole('button', { name: 'Cvičný typ 1' }).click();
  await expect(page.getByRole('button', { name: /^Střední/ })).toBeEnabled();
  const locked = page.getByRole('button', { name: /^Úroveň zkoušky/ });
  await expect(locked).toBeDisabled();
  await expect(locked).toContainText('Zamčeno: nejdřív získej bronz v obtížnosti Střední.');
  const easy = page.getByRole('button', { name: /^Lehká/ });
  await expect(easy).toContainText('Hvězda se teď nezmění, stříbro jde získat od 15. 1. 2027.');

  await easy.click();
  await answerCorrectly(page, 3);
  await expect(page.getByText('Gratulace!')).toHaveCount(0);
  await expect(page.getByText('Hvězda se teď nezmění')).toBeVisible();
  await backToOverview(page);
  await expect(page.getByText('Řada: 1 den')).toBeVisible();
  const saved = JSON.parse(await readProgress(page));
  expect(saved.stars['practice-1']).toEqual(stars);
  expect(saved.days).toEqual({ '2027-01-10': 3 });
});
