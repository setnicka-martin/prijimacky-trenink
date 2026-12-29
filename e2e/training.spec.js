import { expect, test } from '@playwright/test';
import { answer, backToOverview, completeLesson, openTask, openWithProgress, readProgress, star, usePracticeTypes } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await usePracticeTypes(page);
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
});

test('první lekce s chybou vrátí chybnou úlohu a dá bronzovou hvězdu', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByText('Řada: 0 dní')).toBeVisible();
  await expect(page.getByLabel('Lehká: zatím nezískaná')).toHaveCount(8);
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'přehled se nesmí posouvat vodorovně').toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Další lekce' }).click();
  await expect(page.getByText('Splněno 0 ze 3 · zbývají 3 · zodpovězeno 0')).toBeVisible();

  const steps = [
    [true, 'Splněno 1 ze 3 · zbývají 2 · zodpovězeno 1'],
    [false, 'Splněno 1 ze 3 · zbývají 2 · zodpovězeno 2'],
    [true, 'Splněno 2 ze 3 · zbývá 1 · zodpovězeno 3'],
    [true, 'Splněno 3 ze 3 · zbývá 0 · zodpovězeno 4'],
  ];
  const texts = [];
  for (const [i, [isCorrect, progress]] of steps.entries()) {
    if (i > 0) await page.getByRole('button', { name: 'Další úloha' }).click();
    texts.push(await page.getByText(/^Cvičná úloha/).textContent());
    await answer(page, isCorrect);
    await expect(page.getByText(/^Splněno/)).toHaveText(progress);
  }
  expect(new Set(texts.slice(0, 3)).size).toBe(3);
  expect(texts[3]).toBe(texts[1]);

  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
  await expect(page.getByText('★ +10 za hvězdu, bronz: Lehká')).toBeVisible();
  await backToOverview(page);
  await expect(page.getByRole('button', { name: 'Cvičný typ 1' }).getByLabel('Lehká: bronzová')).toBeVisible();
  await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(1);
  await expect(page.getByText('Řada: 1 den')).toBeVisible();
  const state = JSON.parse(await readProgress(page));
  expect(state.days).toEqual({ '2027-01-10': 1 });
  expect(state.firstAttempts['practice-1'][0]).toEqual([true, false, true]);
  expect(state.finishedLessons['practice-1']).toEqual([1, 0, 0]);
  const card = page.getByRole('button', { name: 'Cvičný typ 1' });
  await expect(card).toContainText('Lehká: 1 lekce, napoprvé 2 z 3');
  await card.click();
  await expect(page.getByRole('button', { name: /^Lehká/ })).toContainText('1 lekce, napoprvé 2 z 3');
  await expect(page.getByRole('button', { name: /^Střední/ }).getByText('0 lekcí', { exact: true })).toBeVisible();
});

for (const isChosen of [false, true]) {
  test(`po ${isChosen ? 'ručně vybrané lekci' : 'lekci z přehledu'} jedno klepnutí spustí další`, async ({ page }) => {
    await page.goto('./');
    if (isChosen) await openTask(page, 'Cvičný typ 1', 'Lehká');
    else await page.getByRole('button', { name: 'Další lekce' }).click();
    await completeLesson(page);

    await page.getByRole('button', { name: 'Další lekce' }).click();
    await expect(page.getByRole('heading', { name: 'Cvičný typ 2' })).toBeVisible();
    await expect(page.getByText('Obtížnost: Lehká')).toBeVisible();
    await expect(page.getByText('Splněno 0 ze 3 · zbývají 3 · zodpovězeno 0')).toBeVisible();
  });
}

test('chyba ukáže výsledek a postup, opuštěná lekce hvězdu ani řadu nezmění', async ({ page }) => {
  await openWithProgress(page, {
    version: 2, stars: { 'practice-8': [star(1, '2027-01-10'), star(0), star(0)] }, days: {}, seen: {},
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
  await expect(page.getByText('Splněno 0 ze 3 · zbývají 3 · zodpovězeno 1')).toBeVisible();
  await expect(page.getByText('Místo této úlohy přijde na konci lekce nová.')).toBeVisible();
  await expect(submit).toHaveCount(0);

  await backToOverview(page);
  await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(1);
  const saved = JSON.parse(await readProgress(page));
  expect(saved.stars['practice-8'][0]).toEqual(star(1, '2027-01-10'));
  expect(saved.days).toEqual({});
});

test('s bronzem přijde po chybě nová úloha a dokončená lekce dá stříbro', async ({ page }) => {
  const stars = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(i => [`practice-${i}`, Array(3).fill(star(1, '2027-01-10'))]));
  await openWithProgress(page, { version: 2, stars, days: {}, seen: {} });
  await page.getByRole('button', { name: 'Další lekce 30 mincí' }).click();
  const texts = [];
  for (const [i, isCorrect] of [false, true, true, true].entries()) {
    if (i > 0) await page.getByRole('button', { name: 'Další úloha' }).click();
    texts.push(await page.getByText(/^Cvičná úloha/).textContent());
    await answer(page, isCorrect);
  }
  expect(new Set(texts).size).toBe(4);
  await expect(page.getByText('★ +20 za hvězdu, stříbro: Lehká')).toBeVisible();
  const state = JSON.parse(await readProgress(page));
  expect(state.money).toBe(30);
  expect(state.firstAttempts['practice-1'][0]).toEqual([false, true, true, true]);
});

test('lekce s výběrem končí až třemi správnými v řadě', async ({ page }) => {
  await openWithProgress(page, { version: 2, stars: { 'practice-7': [star(1), star(1), star(0)] }, days: {}, seen: {} });
  await openTask(page, 'Cvičný typ 7', 'Úroveň zkoušky');
  await expect(page.getByText('Správně v řadě 0 ze 3 · zbývají 3 · zodpovězeno 0')).toBeVisible();
  await completeLesson(page, [true, true]);
  await page.getByRole('button', { name: 'Další úloha' }).click();
  const text = await page.getByText(/^Cvičná úloha/).textContent();
  await answer(page, false);
  await expect(page.getByText('Správně v řadě 0 ze 3 · zbývají 3 · zodpovězeno 3')).toBeVisible();
  await expect(page.getByText('Počítá se znovu od nuly. Lekce skončí po 3 úlohách správně v řadě.')).toBeVisible();
  await page.getByRole('button', { name: 'Další úloha' }).click();
  await expect(page.getByText(/^Cvičná úloha/)).not.toHaveText(text);
  await completeLesson(page);
  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
  const state = JSON.parse(await readProgress(page));
  expect(state.stars['practice-7'][2].color).toBe(1);
  expect(state.firstAttempts['practice-7'][2]).toEqual([true, true, false, true, true, true]);
});

test('téma jde přeskočit hned od první úlohy a zůstane označené textem Přeskočeno', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Další lekce' }).click();
  await page.clock.fastForward(500);
  await page.getByRole('button', { name: 'Teď přeskočit, chci jiné téma' }).click();
  await expect(page.getByRole('heading', { name: 'Přeskočeno: Cvičný typ 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Další lekce 20 mincí' }).click();
  await expect(page.getByRole('heading', { name: 'Cvičný typ 2' })).toBeVisible();
  await backToOverview(page);
  await expect(page.getByRole('button', { name: 'Cvičný typ 1' })).toContainText('Přeskočeno: Lehká');
  await expect(page.getByText('Řada: 0 dní')).toBeVisible();
});

test('rozdělaná lekce po obnovení stránky pokračuje stejnou úlohou', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Další lekce' }).click();
  await answer(page, true);
  await page.getByRole('button', { name: 'Další úloha' }).click();
  const text = await page.getByText(/^Cvičná úloha/).textContent();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Cvičný typ 1' })).toContainText('Rozdělaná lekce: Lehká');
  await page.getByRole('button', { name: 'Další lekce' }).click();
  await expect(page.getByText('Splněno 1 ze 3 · zbývají 2 · zodpovězeno 1')).toBeVisible();
  await expect(page.getByText(/^Cvičná úloha/)).toHaveText(text);
  await completeLesson(page, [true, true]);
  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
});
