import { expect, test } from '@playwright/test';
import {
  answer, answerClock, backToOverview, completeLesson, openTask, openWithProgress, readProgress, saveScreenshot, star, usePracticeTypes,
} from '../e2e/helpers.js';
import { modules } from '../js/modules.js';

const NOW = new Date('2027-01-10T16:00:00+01:00');
const EMPTY = { version: 2, stars: {}, days: {}, seen: {} };
const TYPE_IDS = [1, 2, 3, 4, 5, 6, 7, 8].map(number => `practice-${number}`);
const skipButton = page => page.getByRole('button', { name: 'Teď přeskočit, chci jiné téma', exact: true });
// Tlačítko začne reagovat až 500 ms po zobrazení.
const skip = async page => {
  await expect(skipButton(page)).toBeVisible();
  await page.clock.fastForward(500);
  await skipButton(page).click();
  await expect(page.getByRole('heading', { name: /^Přeskočeno: / })).toBeVisible();
  await page.getByRole('button', { name: 'Další lekce' }).click();
};
const press = (page, name) => page.getByRole('button', { name }).click();
const title = (page, number) => expect(page.getByRole('heading', { name: `Cvičný typ ${number}` })).toBeVisible();
const saved = async (page, moduleId) => JSON.parse(await readProgress(page, moduleId));

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
});

test.describe('cvičná témata', () => {
  test.beforeEach(({ page }) => usePracticeTypes(page));

  test('první úloha bez odpovědi: zapíše se jen datum přeskočení a přijde jiné téma', async ({ page }) => {
    await page.goto('./');
    await press(page, 'Další lekce');
    await skip(page);
    await title(page, 2);
    const state = await saved(page);
    expect(state.stars).toEqual({ 'practice-1': [{ ...star(0), skipped: '2027-01-10' }, star(0), star(0)] });
    expect(state.days).toEqual({});
    expect(state.lessons).toEqual([]);
    expect(state.firstAttempts).toBeUndefined();
    expect(state.money).toBeUndefined();
    await backToOverview(page);
    await expect(page.getByRole('button', { name: 'Cvičný typ 1' })).toContainText('Přeskočeno: Lehká');
  });

  test('tlačítko je na každém zadání i výsledku, na závěru lekce ne', async ({ page }) => {
    await page.goto('./');
    await press(page, 'Další lekce');
    const answers = [true, false, true, false, true];
    for (const [i, isCorrect] of answers.entries()) {
      await expect(skipButton(page)).toHaveCount(1);
      await answer(page, isCorrect);
      await expect(skipButton(page)).toHaveCount(i < answers.length - 1 ? 1 : 0);
      if (i < answers.length - 1) await press(page, 'Další úloha');
    }
    await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
  });

  for (const [name, answers] of [['bez odpovědi', []], ['po správné', [true]], ['po chybě', [false]]]) {
    test(`přeskočení ${name}: hvězda zůstane beze změny`, async ({ page }) => {
      const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(1, '2027-01-10'), star(3), star(3)]]));
      await openWithProgress(page, { ...EMPTY, stars });
      await openTask(page, 'Cvičný typ 1', 'Lehká');
      await completeLesson(page, answers);
      await skip(page);
      await title(page, 2);
      expect((await saved(page)).stars['practice-1'][0]).toEqual({ ...star(1, '2027-01-10'), skipped: '2027-01-10' });
    });
  }

  test('všechna témata přeskočená hned: další lekce bude zítra, ručně jde spustit, ráno od prvního', async ({ page }) => {
    await page.goto('./');
    await press(page, 'Další lekce');
    for (let i = 1; i <= TYPE_IDS.length; i++) {
      await title(page, i);
      await skip(page);
    }
    await expect(page.getByText('Další lekce bude zítra')).toBeVisible();
    await openTask(page, 'Cvičný typ 3', 'Lehká');
    await completeLesson(page);
    await backToOverview(page);
    await expect(page.getByText('Řada: 1 den')).toBeVisible();
    await expect(page.locator('.cards button', { hasText: 'Přeskočeno' })).toHaveCount(7);
    await page.clock.setSystemTime(new Date('2027-01-11T16:00:00+01:00'));
    // Přehled zobrazený včera drží včerejší nabídku, po obnovení je na řadě první téma.
    await page.reload();
    await press(page, 'Další lekce');
    await title(page, 1);
  });

  test('lekce rozdělaná ve verzi s repairEnd pokračuje', async ({ page }) => {
    await page.goto('./');
    await press(page, 'Další lekce');
    await completeLesson(page, [true, true, false]);
    const state = await saved(page);
    state.lessons[0].repairEnd = 4;
    await openWithProgress(page, state);
    await press(page, 'Další lekce');
    await expect(page.getByText('Splněno 2 ze 3 · zbývá 1 · zodpovězeno 3')).toBeVisible();
    await answer(page, true);
    await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
  });

  test('dvojklik a dvojí klepnutí přeskočí jen jedno téma, po prodlevě jde přeskočit další', async ({ page, hasTouch }) => {
    await page.goto('./');
    await page.clock.pauseAt(new Date('2027-01-10T17:00:00+01:00'));
    await press(page, 'Další lekce');
    const tap = () => (hasTouch ? skipButton(page).tap() : skipButton(page).click());
    await page.clock.runFor(500);
    await skipButton(page).dblclick();
    await expect(page.getByRole('heading', { name: 'Přeskočeno: Cvičný typ 1' })).toBeVisible();
    await press(page, 'Další lekce');
    await title(page, 2);
    await page.clock.runFor(500);
    await tap();
    await press(page, 'Další lekce');
    await title(page, 3);
    await page.clock.runFor(499);
    await tap();
    await title(page, 3);
    expect(Object.keys((await saved(page)).stars)).toEqual(['practice-1', 'practice-2']);
    await page.clock.runFor(1);
    await tap();
    await press(page, 'Další lekce');
    await title(page, 4);
  });

  test('druhé klepnutí po Zkontrolovat a Další úloha téma nepřeskočí', async ({ page }) => {
    await page.goto('./');
    await page.clock.pauseAt(new Date('2027-01-10T17:00:00+01:00'));
    await press(page, 'Další lekce');
    await answer(page, true);
    await skipButton(page).click();
    await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
    await press(page, 'Další úloha');
    await skipButton(page).click();
    await title(page, 1);
    expect((await saved(page)).stars).toEqual({});
    await page.clock.runFor(500);
    await skipButton(page).click();
    await press(page, 'Další lekce');
    await title(page, 2);
  });

  for (const key of ['Enter', 'Space']) {
    test(`klávesa ${key} dvakrát za sebou i podržená přeskočí jen jedno téma`, async ({ page }) => {
      await page.goto('./');
      await press(page, 'Další lekce');
      await page.clock.fastForward(500);
      await skipButton(page).focus();
      await page.keyboard.press(key);
      await page.keyboard.press(key);
      await press(page, 'Další lekce');
      await title(page, 2);
      await page.clock.fastForward(500);
      await skipButton(page).focus();
      for (let i = 0; i < 5; i++) {
        await page.keyboard.down(key);
        await page.clock.fastForward(500);
      }
      await page.keyboard.up(key);
      await press(page, 'Další lekce');
      await title(page, 3);
      expect(Object.keys((await saved(page)).stars)).toEqual(['practice-1', 'practice-2']);
    });
  }

  test('přeskočení zachová postup načtený mezitím v druhém okně', async ({ page, context }) => {
    await page.goto('./');
    await press(page, 'Další lekce');
    const other = await context.newPage();
    await usePracticeTypes(other);
    await openWithProgress(other, { ...EMPTY, stars: { 'practice-3': [star(1, '2027-01-17'), star(0), star(0)] }, days: { '2027-01-09': 2 } });
    await skip(page);
    await title(page, 2);
    const state = await saved(page);
    expect(state.days).toEqual({ '2027-01-09': 2 });
    expect(state.stars['practice-3'][0]).toEqual(star(1, '2027-01-17'));
    expect(state.stars['practice-1'][0]).toEqual({ ...star(0), skipped: '2027-01-10' });
  });

  test('mince: přeskočení je nezmění, rozdělaná lekce je dostane jednou při dokončení', async ({ page }) => {
    const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(1, '2027-01-10'), star(3), star(3)]]));
    await openWithProgress(page, { ...EMPTY, stars, money: 40 });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await answer(page, true);
    await skip(page);
    await title(page, 2);
    expect((await saved(page)).money).toBe(40);
    await answer(page, true);
    await page.reload();
    expect((await saved(page)).money).toBe(40);
    await press(page, 'Další lekce');
    await expect(page.getByText(/^Splněno 1 ze 3/)).toBeVisible();
    await completeLesson(page, [true, true]);
    await backToOverview(page);
    await expect(page.getByRole('button', { name: 'Šatník 70 mincí' })).toBeVisible();
    expect((await saved(page)).money).toBe(70);
  });

  test('statistika: první pokusy se zapíší, počet lekcí se nezvýší', async ({ page }) => {
    await page.goto('./');
    await press(page, 'Další lekce');
    await completeLesson(page, [true, false]);
    await skip(page);
    await backToOverview(page);
    const state = await saved(page);
    expect(state.firstAttempts).toEqual({ 'practice-1': [[true, false], [], []] });
    expect(state.finishedLessons).toBeUndefined();
    await expect(page.getByRole('button', { name: 'Cvičný typ 1' })).toContainText('Lehká: 0 lekcí, napoprvé 1 z 2');
  });

  test('přeskočené téma vynechá Další lekce ve všech obtížnostech, označená je jen přeskočená', async ({ page }) => {
    // Bronz chybí jen střední obtížnosti témat 1 a 2 a úrovni zkoušky tématu 1.
    const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(1, '2027-01-17'), star(1, '2027-01-17'), star(1, '2027-01-17')]]));
    stars['practice-1'] = [star(1, '2027-01-17'), star(0), star(0)];
    stars['practice-2'][1] = star(0);
    await openWithProgress(page, { ...EMPTY, stars });
    await press(page, 'Další lekce');
    await title(page, 1);
    await expect(page.getByText('Obtížnost: Střední')).toBeVisible();
    await skip(page);
    await title(page, 2);
    await completeLesson(page);
    // Úroveň zkoušky tématu 1 je jediná bez bronzu, přesto dnes nepřijde.
    await press(page, 'Další lekce');
    await expect(page.getByText(/^Splněno 0 ze 3/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Cvičný typ 1' })).toHaveCount(0);
    await backToOverview(page);
    await press(page, 'Cvičný typ 1');
    const skipped = page.locator('main button', { hasText: 'Přeskočeno' });
    await expect(skipped).toHaveCount(1);
    await expect(skipped).toContainText('Střední');
  });

  test('přeskočená lekce splněná týž den dá hvězdu i řadu a Další lekce téma zase nabídne', async ({ page }) => {
    const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(1, '2027-01-17'), star(0), star(0)]]));
    stars['practice-1'][0] = star(0);
    await openWithProgress(page, { ...EMPTY, stars });
    await press(page, 'Další lekce');
    await skip(page);
    await title(page, 2);
    await backToOverview(page);
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page);
    await expect(page.locator('.earned-star')).toContainText('bronz: Lehká');
    await backToOverview(page);
    await expect(page.getByText('Řada: 1 den')).toBeVisible();
    await expect(page.getByText('Přeskočeno')).toHaveCount(0);
    await press(page, 'Další lekce');
    await title(page, 1);
    await expect(page.getByText('Obtížnost: Střední')).toBeVisible();
  });

  for (const hasMistake of [false, true]) {
    test(`stříbro po přeskočení ${hasMistake ? 's chybou' : 'bez chyby'} týž den`, async ({ page }) => {
      const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(1, '2027-01-10'), star(3), star(3)]]));
      await openWithProgress(page, { ...EMPTY, stars });
      await openTask(page, 'Cvičný typ 1', 'Lehká');
      await answer(page, !hasMistake);
      await skip(page);
      await title(page, 2);
      await backToOverview(page);
      const silver = page.locator('.earned-star', { hasText: 'stříbro: Lehká' });
      await openTask(page, 'Cvičný typ 1', 'Lehká');
      await completeLesson(page);
      await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
      await expect(silver).toHaveCount(1);
    });
  }

  test('těžší obtížnost potvrdí hvězdu přeskočené lekce, označení zůstane do jejího splnění', async ({ page }) => {
    const stars = Object.fromEntries(TYPE_IDS.map(id => [id, [star(1, '2027-01-10'), star(1, '2027-01-10'), star(3)]]));
    await openWithProgress(page, { ...EMPTY, stars });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await skip(page);
    await backToOverview(page);
    await openTask(page, 'Cvičný typ 1', 'Střední');
    await completeLesson(page);
    await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
    expect((await saved(page)).stars['practice-1'].map(({ color }) => color)).toEqual([2, 2, 3]);
    await backToOverview(page);
    const card = page.getByRole('button', { name: 'Cvičný typ 1' });
    await expect(card).toContainText('Přeskočeno: Lehká');
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page);
    await backToOverview(page);
    await expect(card).not.toContainText('Přeskočeno');
  });

  for (const place of ['výsledek', 'zadání']) {
    test(`obnovení stránky v opravném kole: ${place}`, async ({ page }) => {
      await page.goto('./');
      await press(page, 'Další lekce');
      const text = await page.getByText(/^Cvičná úloha/).textContent();
      await completeLesson(page, [false, true, true]);
      if (place === 'zadání') await press(page, 'Další úloha');
      await page.reload();
      await expect(page.getByRole('button', { name: 'Cvičný typ 1' })).toContainText('Rozdělaná lekce: Lehká');
      await press(page, 'Další lekce');
      await expect(page.getByText('Splněno 2 ze 3 · zbývá 1 · zodpovězeno 3')).toBeVisible();
      await expect(page.getByText(/^Cvičná úloha/)).toHaveText(text);
      await expect(skipButton(page)).toHaveCount(1);
      await answer(page, true);
      await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
      const state = await saved(page);
      expect(state.days).toEqual({ '2027-01-10': 1 });
      expect(state.lessons).toEqual([]);
    });
  }
});

for (const { id, taskTypes } of modules) {
  test(`skutečná témata, modul ${id}: přeskočit jde hned každé`, async ({ page }, testInfo) => {
    await openWithProgress(page, { ...EMPTY, module: id }, id);
    await press(page, 'Další lekce');
    for (const type of taskTypes) {
      await expect(page.getByRole('heading', { name: type.title, exact: true })).toBeVisible();
      await saveScreenshot(page, testInfo, `preskocit-${type.id}`);
      await skip(page);
    }
    await expect(page.getByText('Další lekce bude zítra')).toBeVisible();
  });
}

test('hodiny: přeskočení po chybě', async ({ page }) => {
  const [first, second] = modules.find(({ id }) => id === 'clock').taskTypes;
  await openWithProgress(page, { ...EMPTY, module: 'clock' }, 'clock');
  await press(page, 'Další lekce');
  await answerClock(page, first, 0, false);
  await skip(page);
  await expect(page.getByRole('heading', { name: second.title, exact: true })).toBeVisible();
  expect((await saved(page, 'clock')).lessons).toEqual([]);
});

test('hodiny: dokončení lekce po změně rozvrhu, bez rozvrhu se rozdělaná lekce skryje', async ({ page }) => {
  const type = modules.find(({ id }) => id === 'clock').taskTypes.find(({ id }) => id === 'activity-digital');
  await openWithProgress(page, { ...EMPTY, module: 'clock' }, 'clock');
  await openTask(page, type.title, 'Lehká');
  await answerClock(page, type, 0, true);
  await press(page, 'Další úloha');
  const text = await page.locator('form').textContent();
  const state = await saved(page, 'clock');
  await openWithProgress(page, { ...state, schedule: '' }, 'clock');
  await expect(page.getByRole('button', { name: 'Další lekce' })).toBeVisible();
  await expect(page.getByText('Rozdělaná lekce')).toHaveCount(0);
  // Rozvrh se stejným počtem témat, ale jinými činnostmi.
  await openWithProgress(page, { ...state, schedule: '6:00 a\n7:10 b\n9:00 c\n11:00 d\n13:00 e\n' }, 'clock');
  await openTask(page, type.title, 'Lehká');
  expect(await page.locator('form').textContent()).toBe(text);
  await answerClock(page, type, 0, true);
  await press(page, 'Další úloha');
  await answerClock(page, type, 0, true);
  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
});
