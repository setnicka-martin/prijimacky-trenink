import { expect, test } from '@playwright/test';
import { taskTypes as clockTypes } from '../js/tasks/clock.js';
import {
  answer, answerClock, backToOverview, chooseFile, completeLesson, openTask, openWithProgress, readProgress, star, usePracticeTypes,
} from '../e2e/helpers.js';

const SKIP = 'Toto téma nezvládám, pokračovat na jiných tématech';
const START = 'Splněno 0 ze 3 · zbývají 3 · zodpovězeno 0';
const TYPE_IDS = [1, 2, 3, 4, 5, 6, 7, 8].map(number => `practice-${number}`);
// Číslo verze parametrů z js/lesson.js.
const parametersVersion = 1;
const EMPTY = { version: 2, stars: {}, days: {}, seen: {} };
const skipButton = page => page.getByRole('button', { name: SKIP });
const next = page => page.getByRole('button', { name: 'Další lekce' });
const task = page => page.getByRole('button', { name: 'Další úloha' });
const title = (page, number) => expect(page.getByRole('heading', { name: `Cvičný typ ${number}` })).toBeVisible();
const saved = async (page, moduleId) => JSON.parse(await readProgress(page, moduleId));
const setDay = (page, day, time = '16:00:00') => page.clock.setSystemTime(new Date(`${day}T${time}+01:00`));

test.describe('přijímačky', () => {
  test.beforeEach(async ({ page }) => {
    await usePracticeTypes(page);
    await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
  });

  test('přeskočení po prvním opravném kole, další den od začátku, splnění zvýraznění zruší', async ({ page }) => {
    await page.goto('./');
    await next(page).click();
    for (const isCorrect of [true, false, false, true]) {
      await expect(skipButton(page)).toHaveCount(0);
      await answer(page, isCorrect);
      await expect(skipButton(page)).toHaveCount(0);
      await task(page).click();
    }
    await answer(page, false);
    await expect(skipButton(page)).toHaveCount(1);
    await task(page).click();
    await expect(skipButton(page)).toHaveCount(1);
    await skipButton(page).click();
    await title(page, 2);
    await expect(skipButton(page)).toHaveCount(0);
    await backToOverview(page);
    const card = page.getByRole('button', { name: 'Cvičný typ 1' });
    await expect(card).toContainText('Přeskočeno: Lehká');
    await expect(card).toHaveClass('skipped');
    await expect(card).not.toContainText('Rozdělaná');
    expect((await saved(page)).days).toEqual({});

    await setDay(page, '2027-01-11');
    await page.reload();
    await next(page).click();
    await title(page, 1);
    await expect(page.getByText(START)).toBeVisible();
    await expect(skipButton(page)).toHaveCount(1);
    await completeLesson(page);
    await expect(page.getByText('★ Cvičný typ 1, Lehká: bronzová hvězda')).toBeVisible();
    await expect(skipButton(page)).toHaveCount(0);
    await backToOverview(page);
    await expect(card).not.toHaveClass('skipped');
  });

  test('ruční návrat týž den dá hvězdu i řadu a Další lekce téma zase nabídne', async ({ page }) => {
    const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(1, '2027-01-17'), star(0), star(0)]]));
    stars['practice-1'][0] = { ...star(0), skipped: '2027-01-10' };
    await openWithProgress(page, { ...EMPTY, stars });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page);
    await expect(page.getByText('★ Cvičný typ 1, Lehká: bronzová hvězda')).toBeVisible();
    await backToOverview(page);
    await expect(page.getByText('Řada: 1 den')).toBeVisible();
    await expect(page.getByText('Přeskočeno')).toHaveCount(0);
    await next(page).click();
    await title(page, 1);
    await expect(page.getByText('Obtížnost: Střední')).toBeVisible();
  });

  for (const hasMistake of [true, false]) {
    test(`vyšší barva po přeskočení lekce ${hasMistake ? 's chybou až další den' : 'bez chyby týž den'}`, async ({ page }) => {
      const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(1), star(0), star(0)]]));
      stars['practice-1'][0].skipped = '2027-01-09';
      await openWithProgress(page, { ...EMPTY, stars });
      await openTask(page, 'Cvičný typ 1', 'Lehká');
      await answer(page, !hasMistake);
      await skipButton(page).click();
      await title(page, 2);
      await backToOverview(page);
      await openTask(page, 'Cvičný typ 1', 'Lehká');
      await completeLesson(page);
      const silver = page.getByText('★ Cvičný typ 1, Lehká: stříbrná hvězda');
      await expect(silver).toHaveCount(hasMistake ? 0 : 1);
      expect((await saved(page)).days).toEqual(hasMistake ? {} : { '2027-01-10': 1 });
      if (!hasMistake) return;
      await setDay(page, '2027-01-11');
      await backToOverview(page);
      await openTask(page, 'Cvičný typ 1', 'Lehká');
      await completeLesson(page);
      await expect(silver).toBeVisible();
    });
  }

  test('dvě přeskočené obtížnosti: po splnění jedné zůstane téma ten den vynechané', async ({ page }) => {
    const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(1), star(0), star(0)]]));
    for (const level of [0, 1]) stars['practice-1'][level].skipped = '2027-01-10';
    await openWithProgress(page, { ...EMPTY, stars });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page);
    await backToOverview(page);
    await expect(page.getByRole('button', { name: 'Cvičný typ 1' })).toContainText('Přeskočeno: Střední');
    await next(page).click();
    await title(page, 2);
  });

  test('přeskočená všechna témata', async ({ page }) => {
    const all = Object.fromEntries(TYPE_IDS.map(id => [id, [{ ...star(0), skipped: '2027-01-09' }, star(0), star(0)]]));
    await openWithProgress(page, { ...EMPTY, stars: all });
    await next(page).click();
    for (let i = 1; i <= 8; i++) {
      await title(page, i);
      await skipButton(page).click();
    }
    const message = page.getByText('Další lekce bude zítra');
    await expect(message).toBeVisible();
    await expect(page.getByText('Řada: 0 dní')).toBeVisible();
    await next(page).click();
    await expect(message).toBeVisible();
    // Přehled otevřený přes půlnoc.
    await setDay(page, '2027-01-11');
    await next(page).click();
    await title(page, 1);
  });

  test('přeskočené téma vynechá Další lekce ve všech obtížnostech, ručně jde spustit', async ({ page }) => {
    // Všude lehká i střední stříbrná a úroveň zkoušky bronzová, jen téma 1 má střední bronzovou.
    const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(2, '2027-01-30'), star(2, '2027-01-30'), star(1, '2027-01-10')]]));
    stars['practice-1'][1] = { ...star(1, '2027-01-10'), skipped: '2027-01-09' };
    await openWithProgress(page, { ...EMPTY, stars });
    await next(page).click();
    await title(page, 1);
    await expect(page.getByText('Obtížnost: Střední')).toBeVisible();
    await skipButton(page).click();
    await title(page, 2);
    await backToOverview(page);
    await expect(page.getByRole('button', { name: 'Cvičný typ 1' })).toContainText('Přeskočeno: Střední');
    await page.getByRole('button', { name: 'Cvičný typ 1' }).click();
    await expect(page.locator('button.skipped')).toHaveCount(1);
    await expect(page.locator('button.skipped')).toContainText('Střední');
    await page.getByRole('button', { name: /^Lehká/ }).click();
    await title(page, 1);
    // Tlačítko je u přeskočeného tématu hned, i v obtížnosti, kterou dítě nepřeskočilo.
    await expect(skipButton(page)).toHaveCount(1);
    await setDay(page, '2027-01-11');
    await backToOverview(page);
    await next(page).click();
    await title(page, 1);
    await expect(page.getByText('Obtížnost: Střední')).toBeVisible();
  });

  test('přeskočené lehké téma, ostatní lehké v bronzu: přijde střední obtížnost jiného tématu', async ({ page }) => {
    const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(1, '2027-01-17'), star(0), star(0)]]));
    stars['practice-1'][0] = { ...star(0), skipped: '2027-01-10' };
    await openWithProgress(page, { ...EMPTY, stars });
    await next(page).click();
    await title(page, 2);
    await expect(page.getByText('Obtížnost: Střední')).toBeVisible();
  });

  for (const place of ['výsledek', 'zadání']) {
    test(`zavření v opravném kole: ${place}`, async ({ page }) => {
      await page.goto('./');
      await next(page).click();
      const texts = [];
      for (const isCorrect of [false, true, true]) {
        if (texts.length > 0) await task(page).click();
        texts.push(await page.getByText(/^Cvičná úloha/).textContent());
        await answer(page, isCorrect);
      }
      if (place === 'zadání') await task(page).click();
      await page.reload();
      await expect(page.getByRole('button', { name: 'Cvičný typ 1' })).toContainText('Rozdělaná lekce: Lehká');
      await next(page).click();
      await expect(page.getByText('Splněno 2 ze 3 · zbývá 1 · zodpovězeno 3')).toBeVisible();
      await expect(page.getByText(/^Cvičná úloha/)).toHaveText(texts[0]);
      await answer(page, false);
      await expect(skipButton(page)).toHaveCount(1);
      await page.reload();
      await next(page).click();
      await expect(skipButton(page)).toHaveCount(1);
      await answer(page, true);
      await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
      const state = await saved(page);
      expect(state.days).toEqual({ '2027-01-10': 1 });
      expect(state.lessons).toEqual([]);
    });
  }

  test('dvě rozdělané lekce, druhý den zmizí, úloha bez odpovědi se neuloží', async ({ page }) => {
    await page.goto('./');
    for (const number of [1, 2]) {
      await openTask(page, `Cvičný typ ${number}`, 'Lehká');
      await answer(page, true);
      await backToOverview(page);
    }
    await openTask(page, 'Cvičný typ 3', 'Lehká');
    await backToOverview(page);
    await expect(page.getByText('Rozdělaná lekce: Lehká')).toHaveCount(2);
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await expect(page.getByText(/^Splněno 1 ze 3/)).toBeVisible();
    await setDay(page, '2027-01-11');
    await page.reload();
    await expect(page.getByText('Rozdělaná lekce')).toHaveCount(0);
    await next(page).click();
    await expect(page.getByText(START)).toBeVisible();
    await answer(page, true);
    expect((await saved(page)).lessons.map(({ typeId, day }) => [typeId, day])).toEqual([['practice-1', '2027-01-11']]);
  });

  test('rozdělaná lekce se přenese souborem, neplatná se odmítne', async ({ page }) => {
    const lesson = { parametersVersion, typeId: 'practice-2', level: 0, isNext: false, answered: 1, day: '2027-01-10', queue: [{ parameters: { number: 4 }, key: '{"number":4}' }, null] };
    const file = value => ({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...EMPTY, lessons: [value] })) });
    await page.goto('./');
    for (const invalid of [{ queue: [] }, { parametersVersion: undefined }]) {
      await page.reload();
      await chooseFile(page, file({ ...lesson, ...invalid }));
      await expect(page.getByRole('alert')).toHaveText('Soubor neobsahuje platný postup, nic se nezměnilo.');
    }
    await chooseFile(page, file(lesson));
    await page.getByRole('button', { name: 'Nahradit postup' }).click();
    await openTask(page, 'Cvičný typ 2', 'Lehká');
    await expect(page.getByText('Cvičná úloha 2, obtížnost 0, zadání 4')).toBeVisible();
  });

  test('těžší obtížnost potvrdí hvězdu přeskočené lekce, zvýraznění zůstane do jejího splnění', async ({ page }) => {
    const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(1), star(1), star(0)]]));
    stars['practice-1'][0].skipped = '2027-01-10';
    await openWithProgress(page, { ...EMPTY, stars });
    await openTask(page, 'Cvičný typ 1', 'Střední');
    await completeLesson(page);
    await expect(page.getByText('★ Cvičný typ 1, Lehká: stříbrná hvězda')).toBeVisible();
    await backToOverview(page);
    const card = page.getByRole('button', { name: 'Cvičný typ 1' });
    await expect(card).toContainText('Přeskočeno: Lehká');
    // Hvězda se už nezmění, splněná lekce datum přesto smaže.
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page);
    await backToOverview(page);
    await expect(card).not.toHaveClass('skipped');
  });

  test('ruční spuštění ve starším okně pokračuje v lekci rozdělané v druhém', async ({ page, context }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Cvičný typ 1' }).click();
    const other = await context.newPage();
    await usePracticeTypes(other);
    await other.goto('./');
    await openTask(other, 'Cvičný typ 1', 'Lehká');
    await answer(other, true);
    await task(other).click();
    const text = await other.getByText(/^Cvičná úloha/).textContent();
    await page.getByRole('button', { name: /^Lehká/ }).click();
    await expect(page.getByText('Splněno 1 ze 3 · zbývají 2 · zodpovězeno 1')).toBeVisible();
    await expect(page.getByText(/^Cvičná úloha/)).toHaveText(text);
    await answer(page, true);
    expect((await saved(page)).lessons.map(({ typeId, answered }) => [typeId, answered])).toEqual([['practice-1', 2]]);
  });

  test('ručně začatá lekce dokončená přes Další lekce prodlouží řadu', async ({ page }) => {
    // Všechny hvězdy jsou zlaté, ruční lekce se sama do řady nepočítá. Losování vybere první lekci.
    await page.addInitScript(() => { Math.random = () => 0; });
    const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(3), star(3), star(3)]]));
    await openWithProgress(page, { ...EMPTY, stars });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await answer(page, true);
    await backToOverview(page);
    await next(page).click();
    await title(page, 1);
    await expect(page.getByText(/^Splněno 1 ze 3/)).toBeVisible();
    await completeLesson(page, [true, true]);
    await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
    expect((await saved(page)).days).toEqual({ '2027-01-10': 1 });
  });

  test('přeskočení zachová postup načtený mezitím v druhém okně', async ({ page, context }) => {
    await openWithProgress(page, { ...EMPTY, stars: { 'practice-1': [{ ...star(0), skipped: '2027-01-09' }, star(0), star(0)] } });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    const other = await context.newPage();
    await usePracticeTypes(other);
    await other.goto('./');
    const imported = { ...EMPTY, stars: { 'practice-3': [star(1, '2027-01-17'), star(0), star(0)] }, days: { '2027-01-09': 2 } };
    await chooseFile(other, { name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(imported)) });
    await other.getByRole('button', { name: 'Nahradit postup' }).click();
    await expect(other.getByText('Řada: 1 den')).toBeVisible();
    await skipButton(page).click();
    await title(page, 2);
    const state = await saved(page);
    expect(state.days).toEqual({ '2027-01-09': 2 });
    expect(state.stars['practice-3'][0]).toEqual(star(1, '2027-01-17'));
    expect(state.stars['practice-1'][0]).toEqual({ ...star(0), skipped: '2027-01-10' });
  });
});

test('lekce s jinou verzí parametrů začne znovu, i když úlohu jde sestavit', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
  // Bez parametru unit se úloha sestaví bez chyby, jen s textem undefined.
  const lesson = { typeId: 'grid-area', level: 0, isNext: true, answered: 1, day: '2027-01-10', queue: [{ parameters: { squareArea: 4, heights: [1, 2, 3] }, key: 'x' }, null] };
  await openWithProgress(page, { ...EMPTY, lessons: [{ ...lesson, parametersVersion: parametersVersion - 1 }] });
  await expect(page.getByRole('button', { name: 'Další lekce' })).toBeVisible();
  await expect(page.getByText('Rozdělaná lekce')).toHaveCount(0);
  await openTask(page, 'Obsah ve čtvercové síti', 'Lehká');
  await expect(page.getByText(START)).toBeVisible();
  await expect(page.locator('main')).not.toContainText('undefined');
});

test('úloha, která nejde sestavit, se zahodí i se stejnou verzí a lekce začne znovu', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
  await openWithProgress(page, { ...EMPTY, lessons: [{
    parametersVersion, typeId: 'digit-counting', level: 0, isNext: true, answered: 1, day: '2027-01-10', queue: [{ parameters: { digit: 3, last: 50 }, key: 'x' }, null],
  }] });
  await openTask(page, 'Počítání číslic', 'Lehká');
  await expect(page.getByText(START)).toBeVisible();
});

test('hodiny: přeskočení i dokončení po změně rozvrhu', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
  const type = clockTypes.find(({ id }) => id === 'activity-digital');
  await openWithProgress(page, { ...EMPTY, module: 'clock' }, 'clock');
  await openTask(page, type.title, 'Lehká');
  await answerClock(page, type, 0, false);
  await task(page).click();
  const label = await page.locator('form').textContent();
  const state = await saved(page, 'clock');
  // Rozvrh se stejným počtem témat, ale jinými činnostmi.
  state.schedule = '6:00 a\n7:10 b\n9:00 c\n11:00 d\n13:00 e\n';
  await openWithProgress(page, state, 'clock');
  await openTask(page, type.title, 'Lehká');
  expect(await page.locator('form').textContent()).toBe(label);
  await answerClock(page, type, 0, false);
  await task(page).click();
  await answerClock(page, type, 0, false);
  for (let i = 0; i < 3; i++) {
    await expect(skipButton(page)).toHaveCount(0);
    await task(page).click();
    await answerClock(page, type, 0, false);
  }
  await skipButton(page).click();
  await expect(page.getByRole('heading', { name: 'Ručičky a digitální hodiny' })).toBeVisible();
  // Bez rozvrhu je téma i s rozdělanou lekcí skryté.
  await openWithProgress(page, { ...state, schedule: '' }, 'clock');
  await expect(page.getByText('Rozdělaná lekce')).toHaveCount(0);
});
