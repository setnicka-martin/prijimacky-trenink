import { expect, test } from '@playwright/test';
import {
  answer, backToOverview, chooseFile, completeLesson, openTask, openWithProgress, readProgress, star, usePracticeTypes,
} from '../e2e/helpers.js';

const TYPE_IDS = [1, 2, 3, 4, 5, 6, 7, 8].map(number => `practice-${number}`);
const NEW_LESSON = 'Splněno 0 ze 3 · zbývají 3 · zodpovězeno 0';
const FIRST_VERSION = JSON.stringify({
  version: 1,
  stars: { 'practice-1': [0, 1, 2].map(() => ({ color: 1, streak: 0, from: '2027-01-17', wrong: false })) },
  days: { '2027-01-10': 5 },
});

test.beforeEach(async ({ page }) => {
  await usePracticeTypes(page);
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
});

function setDay(page, day, time = '16:00:00') {
  return page.clock.setSystemTime(new Date(`${day}T${time}+01:00`));
}

// Postup se stejnou lehkou hvězdou ve všech tématech kromě vyjmenovaných.
function createProgress(easyStar, exceptions = {}) {
  const stars = Object.fromEntries(TYPE_IDS.map(typeId => [typeId, [easyStar, star(0), star(0)]]));
  return { version: 2, stars: { ...stars, ...exceptions }, days: {}, seen: {} };
}

async function readSaved(page) {
  return JSON.parse(await readProgress(page));
}

for (const [name, answers] of [['uprostřed', [true]], ['v opravném kole', [true, false, true]]]) {
  test(`lekce opuštěná ${name} nic nezmění a nová začíná od začátku`, async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Další lekce' }).click();
    await completeLesson(page, answers);
    await page.getByRole('button', { name: 'Další úloha' }).click();
    await backToOverview(page);
    const saved = await readSaved(page);
    expect(saved.stars).toEqual({});
    expect(saved.days).toEqual({});

    await page.getByRole('button', { name: 'Další lekce' }).click();
    await expect(page.getByRole('heading', { name: 'Cvičný typ 1' })).toBeVisible();
    await expect(page.getByText(NEW_LESSON)).toBeVisible();
  });
}

test('opakování na stříbro: čistá lekce ho dá, po chybě se téma vrátí další den', async ({ page }) => {
  await openWithProgress(page, createProgress(star(1, '2027-01-10')));
  const repetition = page.getByText(/^Lehká na stříbro:/);
  await expect(page.getByRole('heading', { name: 'Jde opakovat na vyšší barvu' })).toBeVisible();
  await expect(repetition).toHaveText(`Lehká na stříbro: ${[1, 2, 3, 4, 5, 6, 7, 8].map(number => `Cvičný typ ${number}`).join(', ')}`);

  await openTask(page, 'Cvičný typ 1', 'Lehká');
  await completeLesson(page);
  await expect(page.getByText('★ Cvičný typ 1, Lehká: stříbrná hvězda')).toBeVisible();
  await backToOverview(page);
  await expect(page.getByLabel('Lehká: stříbrná')).toHaveCount(1);
  await expect(repetition).not.toContainText('Cvičný typ 1');

  await openTask(page, 'Cvičný typ 2', 'Lehká');
  await completeLesson(page, [false, true, true, true]);
  await expect(page.getByText('Vyšší barva je jen za 3 správné napoprvé.')).toBeVisible();
  await expect(page.getByText('Hvězda se teď nezmění, stříbro jde získat od 11. 1. 2027.')).toBeVisible();
  await backToOverview(page);
  await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(7);
  await expect(repetition).not.toContainText('Cvičný typ 2');

  await setDay(page, '2027-01-11');
  await page.reload();
  await expect(repetition).toContainText('Cvičný typ 2');
});

const incomplete = [
  {
    name: 'stříbro nejde získat, když jednomu tématu chybí bronz',
    easyStar: star(1, '2027-01-10'),
    missing: star(0),
    text: 'Hvězda se teď nezmění, stříbro jde získat, až bude mít obtížnost Lehká bronz ve všech tématech.',
  },
  {
    name: 'zlato nejde získat, když jednomu tématu chybí stříbro',
    easyStar: star(2, '2027-01-10'),
    missing: star(1, '2027-01-15'),
    text: 'Hvězda se teď nezmění, zlato jde získat, až bude mít obtížnost Lehká stříbro ve všech tématech.',
  },
];

for (const { name, easyStar, missing, text } of incomplete) {
  test(name, async ({ page }) => {
    const progress = createProgress(easyStar, { 'practice-8': [missing, star(0), star(0)] });
    await openWithProgress(page, progress);
    await expect(page.getByRole('button', { name: 'Další lekce' })).toBeVisible();
    await expect(page.getByText('Jde opakovat na vyšší barvu')).toHaveCount(0);

    await page.getByRole('button', { name: 'Cvičný typ 1' }).click();
    const easy = page.getByRole('button', { name: /^Lehká/ });
    await expect(easy).toContainText(text);
    await easy.click();
    await completeLesson(page);
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.getByText('Gratulace!')).toHaveCount(0);
    expect((await readSaved(page)).stars).toEqual(progress.stars);
  });
}

test('obtížnost bez bronzu v předchozí je zamčená', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Cvičný typ 1' }).click();
  const locked = page.getByRole('button', { name: /^Střední/ });
  await expect(locked).toBeDisabled();
  await expect(locked).toContainText('Zamčeno: nejdřív získej bronz v obtížnosti Lehká.');
});

test('ruční lekce před odstupem řadu neprodlouží, Další lekce ano', async ({ page }) => {
  await openWithProgress(page, createProgress(star(1, '2027-01-15')));
  await openTask(page, 'Cvičný typ 1', 'Lehká');
  await completeLesson(page);
  await backToOverview(page);
  await expect(page.getByText('Řada: 0 dní')).toBeVisible();

  await page.getByRole('button', { name: 'Další lekce' }).click();
  await completeLesson(page);
  await backToOverview(page);
  await expect(page.getByText('Řada: 1 den')).toBeVisible();
});

test('lekce dva dny po sobě řadu zvýší, vynechaný den ji přeruší', async ({ page }) => {
  await page.goto('./');
  for (const day of ['2027-01-10', '2027-01-11']) {
    await setDay(page, day);
    await page.getByRole('button', { name: 'Další lekce' }).click();
    await completeLesson(page);
    await backToOverview(page);
  }
  await expect(page.getByText('Řada: 2 dny')).toBeVisible();

  await setDay(page, '2027-01-12');
  await page.reload();
  await expect(page.getByText('Řada: 2 dny')).toBeVisible();

  await setDay(page, '2027-01-13');
  await page.reload();
  await expect(page.getByText('Řada: 0 dní')).toBeVisible();
});

test('lekce dokončená po půlnoci patří do nového dne', async ({ page }) => {
  await setDay(page, '2027-01-10', '23:59:00');
  await page.goto('./');
  await page.getByRole('button', { name: 'Další lekce' }).click();
  await completeLesson(page, [true, true]);
  await page.getByRole('button', { name: 'Další úloha' }).click();
  await setDay(page, '2027-01-11', '00:01:00');
  await answer(page, true);
  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
  expect((await readSaved(page)).days).toEqual({ '2027-01-11': 1 });
});

for (const [name, text] of [['platný', FIRST_VERSION], ['poškozený', '{"version": 1']]) {
  test(`${name} postup první verze se nečte`, async ({ page }) => {
    await page.goto('./');
    await page.evaluate(value => {
      localStorage.clear();
      localStorage.setItem('prijimacky-trenink', value);
    }, text);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Další lekce' })).toBeVisible();
    await expect(page.getByLabel(/zatím nezískaná$/)).toHaveCount(24);
    await expect(page.getByText('Uložený postup nejde přečíst')).toHaveCount(0);
  });
}

test('soubor první verze import odmítne', async ({ page }) => {
  await page.goto('./');
  await chooseFile(page, { name: 'postup.json', mimeType: 'application/json', buffer: Buffer.from(FIRST_VERSION) });
  await expect(page.getByRole('alert')).toHaveText('Soubor neobsahuje platný postup, nic se nezměnilo.');
  expect(await readProgress(page)).toBeNull();
});

test('cesta ke zlatu a titulům mistra', async ({ page }) => {
  const silver = [star(2), star(2), star(2)];
  const progress = createProgress(star(0), Object.fromEntries(TYPE_IDS.slice(1).map(typeId => [typeId, silver])));
  await openWithProgress(page, progress);
  const card = page.getByRole('button', { name: 'Cvičný typ 1' });

  for (const level of ['Lehká', 'Střední', 'Úroveň zkoušky']) {
    await openTask(page, 'Cvičný typ 1', level);
    await completeLesson(page);
    await expect(page.getByText(`★ Cvičný typ 1, ${level}: bronzová hvězda`)).toBeVisible();
    await expect(page.getByText('Mistr v typu Cvičný typ 1!', { exact: true })).toHaveCount(level === 'Úroveň zkoušky' ? 1 : 0);
    await backToOverview(page);
  }
  await expect(card).toContainText('Mistr');

  // Potvrzení nejtěžší hvězdy potvrdí i obě lehčí.
  await setDay(page, '2027-01-17');
  await openTask(page, 'Cvičný typ 1', 'Úroveň zkoušky');
  await completeLesson(page);
  await expect(page.getByText(/stříbrná hvězda$/)).toHaveCount(3);
  await expect(page.getByText('Stříbrný mistr v typu Cvičný typ 1!')).toBeVisible();
  await backToOverview(page);

  await setDay(page, '2027-02-07');
  await openTask(page, 'Cvičný typ 1', 'Úroveň zkoušky');
  await completeLesson(page);
  await expect(page.getByText(/zlatá hvězda$/)).toHaveCount(3);
  await expect(page.getByText('Zlatý mistr v typu Cvičný typ 1!')).toBeVisible();
  await backToOverview(page);
  await expect(card).toContainText('Zlatý mistr');
});

test('nečitelný postup se ohlásí a nepřepíše', async ({ page }) => {
  await openWithProgress(page, '{"version": 2');
  await expect(page.getByRole('heading', { name: 'Uložený postup nejde přečíst' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Další lekce' })).toHaveCount(0);
  expect(await readProgress(page)).toBe('{"version": 2');
});
