import { expect, test } from '@playwright/test';
import {
  answer, answerClock, backToOverview, completeLesson, openTask, openWithProgress, readProgress, saveScreenshot, star, usePracticeTypes, writeProgress,
} from '../e2e/helpers.js';
import { PARAMETERS_VERSION } from '../js/lesson.js';
import { modules } from '../js/modules.js';

const EMPTY = { version: 2, stars: {}, days: {}, seen: {} };
const TODAY = '2027-01-10';
const TOMORROW = '2027-01-11';
const LATER = '2027-01-17';
const LEVELS = ['Lehká', 'Střední', 'Úroveň zkoušky'];
const IDS = [1, 2, 3, 4, 5, 6, 7, 8].map(i => `practice-${i}`);
const GUIDED = modules[0].taskTypes.find(({ id }) => id === 'shared-work');
const everywhere = (...typeStars) => Object.fromEntries(IDS.map(id => [id, structuredClone(typeStars)]));
const read = async (page, moduleId) => JSON.parse(await readProgress(page, moduleId));
const press = (page, name) => page.getByRole('button', { name }).click();
const pressDelayed = async (page, name) => {
  await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  await page.clock.fastForward(500);
  await page.getByRole('button', { name, exact: true }).click();
};
const skip = page => pressDelayed(page, 'Teď přeskočit, chci jiné téma');
const next = page => page.getByRole('button', { name: /^Další lekce/ });
const card = (page, i) => page.getByRole('button', { name: `Cvičný typ ${i}` });
const level = (page, name = 'Lehká') => page.getByRole('button', { name: new RegExp(`^${name}`) });
const money = (scope, count) => expect(scope.getByRole('img', { name: `${count} mincí`, exact: true })).toBeVisible();
const title = (page, i) => expect(page.getByRole('heading', { name: `Cvičný typ ${i}`, exact: true })).toBeVisible();
// Rozdělaná lekce, které zbývá jediná úloha.
const started = (i, levelIndex, more = {}) => ({
  typeId: `practice-${i}`, level: levelIndex, day: TODAY, parametersVersion: PARAMETERS_VERSION, answered: 2, queue: [null], ...more,
});

test.beforeEach(({ page }) => page.clock.install({ time: new Date(`${TODAY}T16:00:00+01:00`) }));

test.describe('cvičná témata', () => {
  test.beforeEach(({ page }) => usePracticeTypes(page));

  for (const [color, text, total, most] of [[0, '10 mincí + 10 za hvězdu', 20, 20], [1, '10 mincí + 20 za hvězdu', 30, 70], [2, '10 mincí + 30 za hvězdu', 40, 100]]) {
    test(`výzva na barvu ${color + 1}: součet na kartě a tlačítku, rozpis u obtížnosti, mince i hvězda po chybě`, async ({ page }) => {
      const from = color === 0 ? null : TODAY;
      await openWithProgress(page, { ...EMPTY, stars: everywhere(star(color, from), star(color, from), star(color, from)) });
      await expect(page.locator('.cards button.challenge')).toHaveCount(8);
      await money(card(page, 1), most);
      await expect(card(page, 1)).not.toContainText('za hvězdu');
      await expect(next(page)).toHaveText(`Další lekce ${total}`);
      await card(page, 1).click();
      await expect(page.locator('button.challenge')).toHaveCount(color === 0 ? 1 : 3);
      await expect(level(page)).toContainText(`Výzva: ${text}`);
      await expect(page.getByText('napoprvé.')).toHaveCount(0);
      await backToOverview(page);
      await next(page).click();
      await title(page, 1);
      await completeLesson(page, [false, true, false, true, true]);
      const state = await read(page);
      expect(state.money).toBe(total);
      expect(state.stars['practice-1'][0].color).toBe(color + 1);
      await expect(page.locator('.earned')).toContainText('+10 za lekci');
    });
  }

  test('více hvězd najednou: rozpis u obtížnosti, mince, závěr a lehčí lekce potom za 5', async ({ page }) => {
    for (const [color, name, rewards, title2] of [
      [1, 'stříbro', ['20 za hvězdu', '40 za hvězdy', '60 za hvězdy'], 'Stříbrný mistr'], [2, 'zlato', ['30 za hvězdu', '60 za hvězdy', '90 za hvězdy'], 'Zlatý mistr'],
    ]) {
      await openWithProgress(page, { ...EMPTY, stars: everywhere(star(color, TODAY), star(color, TODAY), star(color, TODAY)) });
      await card(page, 1).click();
      for (const [i, levelName] of LEVELS.entries()) {
        await expect(level(page, levelName)).toContainText(`Výzva: 10 mincí + ${rewards[i]}`);
        await expect(level(page, levelName)).toContainText(`Jde získat ${name}: ${LEVELS.slice(0, i + 1).join(', ')}. 3 úlohy, místo chybné přijde nová.`);
      }
      const starMoney = color === 1 ? 60 : 90;
      await level(page, LEVELS[2]).click();
      await completeLesson(page, [true, false, true, true]);
      await expect(page.locator('.panel.earned p')).toHaveText([`+${starMoney + 10}`, `★★★ +${starMoney} za hvězdy, ${name}: ${LEVELS.join(', ')}`,
        '+10 za lekci', `${title2} v typu Cvičný typ 1!`, `Celkem máš ${starMoney + 10}`]);
      expect((await read(page)).stars['practice-1'].map(item => item.color)).toEqual(Array(3).fill(color + 1));
      await backToOverview(page);
      await money(card(page, 1), 5);
      await card(page, 1).click();
      await expect(page.locator('.challenge')).toHaveCount(0);
      for (const levelName of LEVELS) await expect(level(page, levelName).getByText('5 mincí', { exact: true })).toBeVisible();
      await level(page).click();
      await completeLesson(page);
      expect((await read(page)).money).toBe(starMoney + 15);
    }
  });

  test('lehčí hvězda, která čeká na odstup, se do odměny nepočítá, čekající těžší výzvou není', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(star(1, TODAY), star(1, LATER), star(1, TODAY)) });
    await money(card(page, 1), 50);
    await card(page, 1).click();
    await expect(level(page, 'Úroveň zkoušky')).toContainText('Jde získat stříbro: Lehká, Úroveň zkoušky.');
    await expect(level(page, 'Střední').getByText('5 mincí', { exact: true })).toBeVisible();
    await expect(level(page, 'Střední')).not.toHaveClass('challenge');
  });

  test('výzvou je i odemčená těžší obtížnost, i když jiným tématům chybí lehká, lekce bez hvězdy nemá denní limit', async ({ page }) => {
    const stars = everywhere(star(0), star(0), star(0));
    stars['practice-1'][0] = star(1, LATER);
    await openWithProgress(page, { ...EMPTY, stars });
    await card(page, 1).click();
    await expect(level(page, 'Střední')).toHaveClass('challenge');
    await level(page, 'Střední').click();
    await completeLesson(page);
    expect((await read(page)).money).toBe(20);
    await backToOverview(page);
    for (let i = 1; i <= 4; i++) {
      await openTask(page, 'Cvičný typ 1', 'Lehká');
      await completeLesson(page);
      await expect(page.locator('.earned')).toContainText('+5 za lekci');
      expect(await read(page)).toMatchObject({ money: 20 + 5 * i, days: { [TODAY]: i + 1 } });
      await backToOverview(page);
    }
  });

  test('žádná výzva: Další lekce vynese 5 a karty nejsou zvýrazněné', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(star(3), star(3), star(3)) });
    await expect(page.locator('.challenge')).toHaveCount(0);
    await money(card(page, 1), 5);
    await expect(next(page)).toHaveText('Další lekce 5');
    await next(page).click();
    await completeLesson(page);
    expect(await read(page)).toMatchObject({ money: 5, days: { [TODAY]: 1 } });
  });

  test('vyšší barva je zakázaná, dokud nižší kdekoli čeká, text řekne proč a hvězdy zůstanou', async ({ page }) => {
    const stars = everywhere(star(2, TODAY), star(1, TODAY), star(1, TODAY));
    stars['practice-8'][2] = star(1, LATER);
    await openWithProgress(page, { ...EMPTY, stars });
    await expect(page.getByText('Jde opakovat na vyšší barvu')).toHaveCount(0);
    await card(page, 1).click();
    await expect(level(page)).toContainText('Hvězda se teď nezmění, zlato jde získat, až bude stříbro ve všech tématech a obtížnostech.');
    await expect(level(page).getByText('5 mincí', { exact: true })).toBeVisible();
    await level(page).click();
    await completeLesson(page);
    const state = await read(page);
    expect(state.stars['practice-1'][0]).toEqual(star(2, TODAY));
    expect(state.money).toBe(5);
  });

  test('bez bronzu se vrátí stejná úloha, s bronzem přijde nová, dokud nejsou tři napoprvé', async ({ page }) => {
    const play = async answers => {
      const texts = [];
      for (const [i, isCorrect] of answers.entries()) {
        if (i > 0) await press(page, 'Další úloha');
        texts.push(await page.getByText(/^Cvičná úloha/).textContent());
        await answer(page, isCorrect);
      }
      await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
      return texts;
    };
    await page.goto('./');
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    const bronze = await play([false, true, true, false, true]);
    expect([bronze[3], bronze[4]]).toEqual([bronze[0], bronze[0]]);
    expect((await read(page)).firstAttempts['practice-1'][0]).toEqual([false, true, true]);

    // Zásoba cvičného tématu je 5 úloh, šestá je proto ta nejdávnější.
    await openWithProgress(page, { ...EMPTY, stars: everywhere(star(1, LATER), star(0), star(0)) });
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    const repeated = await play([false, true, false, false, true, true]);
    expect(new Set(repeated.slice(0, 5)).size).toBe(5);
    expect(repeated[5]).toBe(repeated[0]);
    expect((await read(page)).firstAttempts['practice-1'][0]).toEqual([false, true, false, false, true, true]);
  });

  test('chyba v poslední úloze: nová úloha přijde i po obnovení stránky', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(star(1, TODAY), star(1, TODAY), star(1, TODAY)) });
    await next(page).click();
    await completeLesson(page, [true, true, false]);
    await expect(page.getByText('Místo této úlohy přijde na konci lekce nová.')).toBeVisible();
    const wrong = await page.getByText(/^Cvičná úloha/).textContent();
    expect((await read(page)).lessons[0].queue).toEqual([null]);
    await page.reload();
    await expect(next(page)).toHaveText('Další lekce 30');
    await next(page).click();
    await expect(page.getByText('Splněno 2 ze 3 · zbývá 1 · zodpovězeno 3')).toBeVisible();
    expect(await page.getByText(/^Cvičná úloha/).textContent()).not.toBe(wrong);
    await answer(page, true);
    expect((await read(page)).money).toBe(30);
  });

  test('lekce rozdělaná před vydáním: opravovaná úloha se vrátí jednou, slib se doplní', async ({ page }) => {
    const parameters = { number: 3 };
    const lesson = started(1, 0, { isNext: true, queue: [{ parameters, key: JSON.stringify(parameters) }], answered: 3 });
    await openWithProgress(page, { ...EMPTY, stars: everywhere(star(1, TODAY), star(1, TODAY), star(1, TODAY)), lessons: [lesson] });
    await next(page).click();
    await expect(page.getByText('zadání 3')).toBeVisible();
    await answer(page, false);
    expect((await read(page)).lessons[0]).toMatchObject({ queue: [null], starMoney: 20 });
    await press(page, 'Další úloha');
    await answer(page, true);
    expect((await read(page)).money).toBe(30);
  });

  test('přeskočení: krátká obrazovka s odměnou, zbylé výzvy a nakonec další obtížnost téže barvy', async ({ page }) => {
    const stars = everywhere(star(1, LATER), star(0), star(0));
    stars['practice-3'][0] = star(0);
    await openWithProgress(page, { ...EMPTY, stars });
    await expect(page.locator('.cards button.challenge')).toHaveCount(8);
    await next(page).click();
    await title(page, 3);
    await answer(page, false);
    await skip(page);
    await expect(page.getByRole('heading', { name: 'Přeskočeno: Cvičný typ 3' })).toBeVisible();
    await expect(page.getByText('Zítra se vrátí. Nerozumíš mu? Popros rodiče, ať ti ukáže, jak na to.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ukaž mi, jak na to' })).toHaveCount(0);
    await expect(next(page)).toHaveText('Další lekce 20');
    await backToOverview(page);
    // Přeskočené téma zůstane výzvou.
    await expect(page.locator('.cards button.challenge')).toHaveCount(8);
    await card(page, 1).click();
    await expect(level(page, 'Střední')).toContainText('Výzva: ');
    await backToOverview(page);
    // Přeskočené téma jde spustit ručně za plnou odměnu.
    await money(card(page, 3), 20);
    await expect(card(page, 3)).toContainText('Přeskočeno: Lehká');
    await card(page, 3).click();
    await expect(level(page)).toHaveClass('challenge');
    await expect(level(page)).toContainText('Přeskočeno');
    await expect(level(page)).toContainText('Výzva: 10 mincí + 10 za hvězdu');
    await level(page).click();
    await completeLesson(page);
    expect((await read(page)).money).toBe(20);
  });

  test('přeskočení po chybě nic neodkládá: stříbro jde získat týž den', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(star(1, TODAY), star(1, TODAY), star(1, TODAY)) });
    await next(page).click();
    await answer(page, false);
    await skip(page);
    expect((await read(page)).stars['practice-1'][0]).toEqual({ ...star(1, TODAY), skipped: TODAY });
    await backToOverview(page);
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page);
    const state = await read(page);
    expect([state.stars['practice-1'][0].color, state.money]).toEqual([2, 30]);
  });

  test('přeskočená všechna témata: obrazovka i přehled ohlásí zítřek, ráno jsou zase výzvy', async ({ page }) => {
    const stars = everywhere(star(0), star(0), star(0));
    for (const id of IDS.slice(1)) stars[id][0].skipped = TODAY;
    await openWithProgress(page, { ...EMPTY, stars });
    await next(page).click();
    await skip(page);
    await expect(page.getByText('Další lekce bude zítra')).toBeVisible();
    await expect(next(page)).toHaveText('Další lekce');
    await next(page).click();
    await expect(page.getByRole('heading', { name: 'Trénink na přijímačky' })).toBeVisible();
    await expect(page.getByText('Další lekce bude zítra')).toBeVisible();
    await page.clock.setSystemTime(new Date(`${TOMORROW}T08:00:00+01:00`));
    await next(page).click();
    await expect(next(page)).toHaveText('Další lekce 20');
    await expect(page.locator('.cards button')).toHaveCount(8);
  });

  test('rychlé druhé klepnutí po přeskočení další téma nepřeskočí', async ({ page }) => {
    await page.goto('./');
    await next(page).click();
    await page.clock.fastForward(500);
    await page.getByRole('button', { name: 'Teď přeskočit, chci jiné téma' }).dblclick();
    expect(Object.keys((await read(page)).stars)).toEqual(['practice-1']);
  });

  test('přeskočení jiné obtížnosti rozdělanou výzvu ani její cenu nezmění', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(star(1, TODAY), star(1, TODAY), star(1, TODAY)) });
    await next(page).click();
    await answer(page, true);
    await backToOverview(page);
    await openTask(page, 'Cvičný typ 1', 'Střední');
    await skip(page);
    await backToOverview(page);
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await completeLesson(page, [true, true]);
    expect((await read(page)).money).toBe(30);
  });

  for (const [color, starMoney] of [[1, 20], [2, 30]]) {
    test(`hvězdy z nejtěžší lekce na barvu ${color + 1} zruší slib rozdělaných lekcí téhož tématu, jinému zůstane`, async ({ page }) => {
      const lessons = [started(1, 0, { starMoney }), started(1, 1, { starMoney: 2 * starMoney }), started(2, 0, { starMoney })];
      await openWithProgress(page, { ...EMPTY, stars: everywhere(star(color, TODAY), star(color, TODAY), star(color, TODAY)), lessons });
      await openTask(page, 'Cvičný typ 1', 'Úroveň zkoušky');
      await completeLesson(page);
      const total = 10 + 3 * starMoney;
      const state = await read(page);
      expect(state.money).toBe(total);
      expect(state.lessons).toEqual([{ ...lessons[0], starMoney: 0 }, { ...lessons[1], starMoney: 0 }, lessons[2]]);
      await backToOverview(page);
      await money(card(page, 1), 5);
      await expect(card(page, 1)).not.toHaveClass('challenge');
      for (const [i, name] of ['Střední', 'Lehká'].entries()) {
        await card(page, 1).click();
        await expect(level(page, name).getByText('5 mincí', { exact: true })).toBeVisible();
        await level(page, name).click();
        await answer(page, true);
        expect((await read(page)).money).toBe(total + 5 * (i + 1));
        await backToOverview(page);
      }
    });
  }

  test('hvězda z lehčí lekce sníží slib rozdělané těžší o svoje mince, lekce bez hvězdy slib nezmění', async ({ page }) => {
    for (const [from, first, text, total] of [[TODAY, 30, '10 mincí + 20 za hvězdu', 60], [LATER, 5, '10 mincí + 40 za hvězdy', 55]]) {
      await openWithProgress(page, { ...EMPTY, stars: everywhere(star(1, from), star(1, TODAY), star(1, TODAY)), lessons: [started(1, 1, { starMoney: 40 })] });
      await openTask(page, 'Cvičný typ 1', 'Lehká');
      await completeLesson(page);
      expect((await read(page)).money).toBe(first);
      await backToOverview(page);
      await card(page, 1).click();
      await expect(level(page, 'Střední')).toContainText(`Výzva: ${text}`);
      await level(page, 'Střední').click();
      await answer(page, true);
      expect((await read(page)).money).toBe(total);
    }
  });

  test('lekce rozdělaná za 5, ve které mezitím jde získat hvězda, vynese plnou odměnu', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(star(1, TODAY), star(1, TODAY), star(1, TODAY)), lessons: [started(1, 1, { starMoney: 0 })] });
    await openTask(page, 'Cvičný typ 1', 'Střední');
    await answer(page, true);
    expect((await read(page)).money).toBe(50);
  });

  test('přes půlnoc: rozdělaná lekce i přehled otevřený přes noc drží slíbenou odměnu', async ({ page }) => {
    const stars = everywhere(star(1, '2027-01-12'), star(1, TODAY), star(1, TODAY));
    await openWithProgress(page, { ...EMPTY, stars });
    await expect(next(page)).toHaveText('Další lekce 30');
    await page.clock.setSystemTime(new Date(`${TODAY}T23:58:00+01:00`));
    await next(page).click();
    await expect(page.getByText('Obtížnost: Střední')).toBeVisible();
    await answer(page, true);
    await page.clock.setSystemTime(new Date(`${TOMORROW}T00:01:00+01:00`));
    await press(page, 'Další úloha');
    await completeLesson(page, [true, true]);
    expect(await read(page)).toMatchObject({ money: 30, days: { [TOMORROW]: 1 } });

    await page.clock.setSystemTime(new Date(`${TODAY}T20:00:00+01:00`));
    await openWithProgress(page, { ...EMPTY, stars });
    await page.clock.setSystemTime(new Date(`${TOMORROW}T08:00:00+01:00`));
    await next(page).click();
    await expect(page.getByText('Obtížnost: Střední')).toBeVisible();
    await completeLesson(page);
    expect((await read(page)).money).toBe(30);
  });

  // Co druhé okno mezitím udělalo s postupem.
  const silver = everywhere(star(1, TODAY), star(1, TODAY), star(1, TODAY));
  const changes = {
    'získalo tutéž hvězdu': stars => { stars['practice-1'][0] = star(2, '2027-01-31'); },
    'přeskočilo téma': stars => { stars['practice-1'][0].skipped = TODAY; },
    'načetlo postup s chybějícím bronzem': stars => { stars['practice-8'][2] = star(0); },
    'načetlo prázdný postup': stars => { for (const id of IDS) delete stars[id]; },
  };
  for (const [name, change] of Object.entries(changes)) {
    for (const moment of ['před začátkem', 'během lekce', 'u rozdělané lekce']) {
      test(`druhé okno ${name} ${moment}: slíbených 30 mincí se vyplatí`, async ({ page }) => {
        await openWithProgress(page, { ...EMPTY, stars: silver });
        await expect(next(page)).toHaveText('Další lekce 30');
        const changeElsewhere = async () => {
          const state = await read(page);
          change(state.stars);
          await writeProgress(page, JSON.stringify(state));
        };
        if (moment === 'před začátkem') await changeElsewhere();
        await next(page).click();
        await title(page, 1);
        await answer(page, true);
        if (moment !== 'před začátkem') await changeElsewhere();
        if (moment === 'u rozdělané lekce') {
          await page.reload();
          await openTask(page, 'Cvičný typ 1', 'Lehká');
        } else await press(page, 'Další úloha');
        const { color } = (await read(page)).stars['practice-1']?.[0] ?? star(0);
        await completeLesson(page, [true, true]);
        const state = await read(page);
        expect(state.money).toBe(30);
        // Hvězda se řídí skutečným stavem, závěr neukáže barvu, kterou nemá.
        const after = state.stars['practice-1'][0].color;
        const raised = after === color ? '' : `, ${['bronz', 'stříbro'][color]}: Lehká`;
        expect(after).toBe({ 'získalo tutéž hvězdu': 2, 'přeskočilo téma': 2, 'načetlo postup s chybějícím bronzem': 1, 'načetlo prázdný postup': 1 }[name]);
        expect(after).toBeGreaterThanOrEqual(color);
        await expect(page.locator('.earned-star')).toHaveText(`${raised && '★'} +20 za hvězdu${raised}`);
      });
    }
  }

  test('druhé okno lekci mezitím rozdělalo jako výzvu: nabídka za 5 ji nezlevní', async ({ page }) => {
    const stars = everywhere(star(1, LATER), star(0), star(0));
    await openWithProgress(page, { ...EMPTY, stars });
    await card(page, 1).click();
    await expect(level(page).getByText('5 mincí', { exact: true })).toBeVisible();
    await writeProgress(page, JSON.stringify({ ...EMPTY, stars, lessons: [started(1, 0, { starMoney: 10 })] }));
    await level(page).click();
    await answer(page, true);
    expect((await read(page)).money).toBe(20);
  });

  for (const moment of ['před začátkem', 'během lekce']) {
    test(`slib za tři hvězdy platí celý, i když druhé okno ${moment} jednu nebo všechny získá`, async ({ page }) => {
      for (const taken of [[0], [0, 1, 2]]) {
        await openWithProgress(page, { ...EMPTY, stars: silver });
        await card(page, 1).click();
        const take = async () => {
          const state = await read(page);
          for (const i of taken) state.stars['practice-1'][i] = star(2, '2027-01-31');
          await writeProgress(page, JSON.stringify(state));
        };
        if (moment === 'před začátkem') await take();
        await level(page, LEVELS[2]).click();
        await answer(page, true);
        if (moment === 'během lekce') await take();
        await press(page, 'Další úloha');
        await completeLesson(page, [true, true]);
        await expect(page.locator('.total')).toHaveText('+70');
        await expect(page.locator('.earned-star')).toHaveText(taken.length === 1 ? '★★ +60 za hvězdy, stříbro: Střední, Úroveň zkoušky' : ' +60 za hvězdy');
        expect((await read(page)).money).toBe(70);
      }
    });
  }

  test('druhé okno odměnu zvýší: vyplatí se vyšší částka', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(star(1, LATER), star(1, TODAY), star(3)) });
    await openTask(page, 'Cvičný typ 1', 'Střední');
    await answer(page, true);
    const state = await read(page);
    expect(state.lessons[0].starMoney).toBe(20);
    state.stars['practice-1'][0].from = TODAY;
    await writeProgress(page, JSON.stringify(state));
    await press(page, 'Další úloha');
    await completeLesson(page, [true, true]);
    expect((await read(page)).money).toBe(50);
  });

  test('zamčená obtížnost odměnu neukazuje', async ({ page }) => {
    await page.goto('./');
    await card(page, 1).click();
    await expect(level(page, 'Střední')).toBeDisabled();
    await expect(level(page, 'Střední')).not.toContainText('mincí');
  });

  test('uložená lekce má navíc jen slíbené mince za hvězdy', async ({ page }) => {
    await page.goto('./');
    await openTask(page, 'Cvičný typ 1', 'Lehká');
    await answer(page, true);
    const state = await read(page);
    expect(Object.keys(state).sort()).toEqual(['days', 'firstAttempts', 'lessons', 'module', 'seen', 'stars', 'version']);
    expect(Object.keys(state.lessons[0]).sort()).toEqual(['answered', 'day', 'level', 'parametersVersion', 'queue', 'starMoney', 'typeId']);
    expect(state.lessons[0]).toMatchObject({ starMoney: 10 });
  });
});

test.describe('průvodce', () => {
  const getShown = async (page, levelIndex) => JSON.parse((await read(page)).seen[GUIDED.id][levelIndex].at(-1));
  const solve = async (page, levelIndex, isCorrect) => {
    const { questions } = GUIDED.build(levelIndex, await getShown(page, levelIndex));
    for (const [i, question] of questions.entries()) await page.getByRole('textbox').nth(i).fill(String(question.answer + (isCorrect ? 0 : 1)));
    await page.getByRole('button', { name: 'Zkontrolovat', exact: true }).click();
  };
  const getGuided = (levelIndex, parameters) => GUIDED.buildGuide(levelIndex, parameters)[0].question;
  // Stejná úloha s jinými čísly.
  const expectSimilar = (task, original) => {
    expect(task).not.toEqual(original);
    expect([task.theme, task.ask]).toEqual([original.theme, original.ask]);
  };

  for (const [levelIndex, levelName] of LEVELS.entries()) {
    test(`s bronzem po chybě, ${levelName}: průvodce řeší chybnou úlohu a na konci přijde podobná`, async ({ page }) => {
      await openWithProgress(page, { ...EMPTY, stars: { [GUIDED.id]: [star(1, LATER), star(1, LATER), star(1, LATER)] } });
      await openTask(page, GUIDED.title, levelName);
      const wrong = await getShown(page, levelIndex);
      await solve(page, levelIndex, false);
      await expect(page.getByText('Místo této úlohy přijde na konci lekce nová.')).toBeVisible();
      expect((await read(page)).lessons[0].queue).toEqual([null, null, null]);
      await pressDelayed(page, 'Ukaž mi, jak na to');
      await expect(page.locator('main h3')).toHaveText(getGuided(levelIndex, wrong));
      await expect(page.locator('.step details p').first()).toHaveText(GUIDED.build(levelIndex, wrong).text.replaceAll('\u00a0', ' '), { useInnerText: false });
      const { queue } = (await read(page)).lessons[0];
      expect(queue.slice(0, 2)).toEqual([null, null]);
      expectSimilar(queue[2].parameters, wrong);
      await pressDelayed(page, 'Ukončit průvodce');
      await expect(page.getByText('Splněno 0 ze 3 · zbývají 3 · zodpovězeno 1')).toBeVisible();
      for (let i = 0; i < 2; i++) {
        await solve(page, levelIndex, true);
        await press(page, 'Další úloha');
      }
      expect(await getShown(page, levelIndex)).toEqual(queue[2].parameters);
      await solve(page, levelIndex, true);
      await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
      expect((await read(page)).firstAttempts[GUIDED.id][levelIndex]).toEqual([false, true, true, true]);
    });
  }

  test('s bronzem po chybě v poslední úloze: po průvodci přijde rovnou podobná', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: { [GUIDED.id]: [star(1, LATER), star(0), star(0)] } });
    await openTask(page, GUIDED.title, 'Lehká');
    for (const isCorrect of [true, true, false]) {
      if (await page.getByRole('button', { name: 'Další úloha' }).count()) await press(page, 'Další úloha');
      await solve(page, 0, isCorrect);
    }
    const wrong = await getShown(page, 0);
    await pressDelayed(page, 'Ukaž mi, jak na to');
    await pressDelayed(page, 'Ukončit průvodce');
    expectSimilar(await getShown(page, 0), wrong);
    await solve(page, 0, true);
    await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
  });

  test('bez bronzu po chybě: průvodce řeší chybnou úlohu a v opravném kole přijde podobná', async ({ page }) => {
    await openWithProgress(page, EMPTY);
    await openTask(page, GUIDED.title, 'Lehká');
    const wrong = await getShown(page, 0);
    await solve(page, 0, false);
    await expect(page.getByText('Úloha se na konci lekce vrátí.')).toBeVisible();
    await pressDelayed(page, 'Ukaž mi, jak na to');
    await expect(page.locator('main h3')).toHaveText(getGuided(0, wrong));
    expectSimilar((await read(page)).lessons[0].queue.at(-1).parameters, wrong);
  });

  test('po přeskočení: tlačítko spustí novou lekci téhož tématu s otevřeným průvodcem za plnou odměnu', async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: { [GUIDED.id]: [star(1, LATER), star(0), star(0)] } });
    await openTask(page, GUIDED.title, 'Střední');
    await solve(page, 1, false);
    await skip(page);
    await expect(page.getByText('Zítra se vrátí. Nerozumíš mu?', { exact: true })).toBeVisible();
    expect(await page.locator('main button').allTextContents()).toEqual(['← Zpět na přehled', 'Ukaž mi, jak na to', 'Další lekce 20']);
    await pressDelayed(page, 'Ukaž mi, jak na to');
    await expect(page.locator('main h3')).toHaveText(getGuided(1, await getShown(page, 1)));
    await pressDelayed(page, 'Ukončit průvodce');
    await expect(page.getByText('Splněno 0 ze 3 · zbývají 3 · zodpovězeno 0')).toBeVisible();
    for (let i = 0; i < 3; i++) {
      if (i > 0) await press(page, 'Další úloha');
      await solve(page, 1, true);
    }
    const state = await read(page);
    expect(state.money).toBe(20);
    expect(state.stars[GUIDED.id][1]).toEqual(star(1, LATER));
  });
});

test('hodiny: vlastní výzvy, téma skryté rozvrhem je nebrzdí', async ({ page }) => {
  const { taskTypes } = modules.find(({ id }) => id === 'clock');
  const hidden = ['activity-digital', 'activity-hands'];
  const stars = Object.fromEntries(taskTypes.filter(({ id }) => !hidden.includes(id)).map(({ id }) => [id, [star(1, TODAY), star(1, TODAY), star(1, TODAY)]]));
  await openWithProgress(page, { ...EMPTY, module: 'clock', stars, schedule: '' }, 'clock');
  await expect(page.locator('.cards button')).toHaveCount(Object.keys(stars).length);
  await expect(next(page)).toHaveText('Další lekce 30');
  await next(page).click();
  for (let i = 0; i < 4; i++) {
    if (i > 0) await press(page, 'Další úloha');
    await answerClock(page, taskTypes[0], 0, i > 0);
  }
  expect((await read(page, 'clock')).money).toBe(30);
  expect(await readProgress(page)).toBeNull();
});

test('hodiny: rozvrh zkrácený v druhém okně, nabídnuté téma už není a tlačítko ukáže přehled', async ({ page }) => {
  const { taskTypes } = modules.find(({ id }) => id === 'clock');
  const state = { ...EMPTY, module: 'clock', stars: Object.fromEntries(taskTypes.map(({ id }) => [id, [star(id === 'activity-digital' ? 0 : 1), star(1), star(1)]])) };
  await openWithProgress(page, state, 'clock');
  await expect(next(page)).toHaveText('Další lekce 20');
  await writeProgress(page, JSON.stringify({ ...state, schedule: '' }), 'clock');
  await next(page).click();
  await expect(next(page)).toHaveText('Další lekce 30');
});

// Úlohy s největším obrázkem.
for (const id of ['column-chart', 'grid-area']) {
  test(`${id}: celý panel s odměnou za tři hvězdy je vidět bez posouvání`, async ({ page }) => {
    const { taskTypes } = modules[0];
    const type = taskTypes.find(item => item.id === id);
    const stars = Object.fromEntries(taskTypes.map(item => [item.id, [star(2, TODAY), star(2, TODAY), star(2, TODAY)]]));
    await openWithProgress(page, { ...EMPTY, stars });
    await openTask(page, type.title, 'Úroveň zkoušky');
    for (let i = 0; i < 3; i++) {
      if (i > 0) await press(page, 'Další úloha');
      const { questions } = type.build(2, JSON.parse((await read(page)).seen[id][2].at(-1)));
      for (const [j, question] of questions.entries()) {
        if (question.choices) await page.locator(`input[name="answer-${j}"][value=${JSON.stringify(String(question.answer))}]`).check();
        else await page.locator(`#answer-${j}`).fill(String(question.answer));
      }
      await press(page, 'Zkontrolovat');
    }
    await expect(page.locator('.total')).toHaveText('+100');
    await expect(page.locator('.earned')).toBeInViewport({ ratio: 1 });
  });
}

// Snímky skutečných témat na úzkém telefonu.
for (const { id, taskTypes } of modules) {
  test(`360 px, modul ${id}: karty, tlačítko, obtížnosti, přeskočení a závěr se vejdou`, async ({ page }, info) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const shot = name => saveScreenshot(page, info, `414-360-${id}-${name}`);
    const stars = Object.fromEntries(taskTypes.map((type, i) => [type.id, [star(i < 3 ? 1 : 0, i < 3 ? LATER : null), star(0), star(0)]]));
    await openWithProgress(page, { ...EMPTY, module: id, stars, money: 60 }, id);
    await shot('prehled');
    // Číslo s mincí zůstane na řádku s názvem a nezalomí se.
    for (const height of await page.locator('.cards .money, main > button .money').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height))) {
      expect(height).toBeLessThan(40);
    }
    await expect(next(page)).toHaveJSProperty('offsetHeight', 49);
    const longest = taskTypes.slice(3).toSorted((a, b) => b.title.length - a.title.length)[0];
    await press(page, longest.title);
    await shot('obtiznosti-vyzva');
    await level(page).click();
    await skip(page);
    await expect(next(page)).toBeInViewport({ ratio: 1 });
    await shot('preskoceno');
    await backToOverview(page);
    await shot('prehled-preskoceno');
    await press(page, taskTypes[0].title);
    await shot('obtiznosti-bez-hvezdy');
    // Stříbro: rozpis obtížností, chyba s novou úlohou a závěr lekce.
    const bronze = Object.fromEntries(taskTypes.map(type => [type.id, [star(1, TODAY), star(1, TODAY), star(1, TODAY)]]));
    const type = id === 'clock' ? taskTypes[0] : GUIDED;
    const lesson = { typeId: type.id, level: 0, starMoney: 20, day: TODAY, parametersVersion: PARAMETERS_VERSION, answered: 2, queue: [null] };
    await openWithProgress(page, { ...EMPTY, module: id, stars: bronze, money: 60, lessons: [lesson] }, id);
    await press(page, type.title);
    await shot('obtiznosti-stribro');
    await level(page).click();
    const solve = async isCorrect => {
      if (id === 'clock') return answerClock(page, type, 0, isCorrect);
      const { seen } = await read(page);
      const [{ answer: value }] = type.build(0, JSON.parse(seen[type.id][0].at(-1))).questions;
      await page.getByRole('textbox').fill(String(value + (isCorrect ? 0 : 1)));
      return press(page, 'Zkontrolovat');
    };
    await solve(false);
    await shot('chyba');
    await press(page, 'Další úloha');
    await solve(true);
    await expect(page.locator('.total')).toHaveText('+30');
    await shot('zaver');
    // Nejtěžší obtížnost: tři hvězdy najednou.
    await openWithProgress(page, { ...EMPTY, module: id, stars: bronze, money: 60, lessons: [{ ...lesson, level: 2, starMoney: 60 }] }, id);
    await shot('prehled-stribro');
    await press(page, type.title);
    await page.getByRole('button', { name: /^(Úroveň zkoušky|Těžká)/ }).click();
    if (id === 'clock') await answerClock(page, type, 2, true);
    else {
      const { seen } = await read(page);
      const { questions } = type.build(2, JSON.parse(seen[type.id][2].at(-1)));
      for (const [i, question] of questions.entries()) await page.getByRole('textbox').nth(i).fill(String(question.answer));
      await press(page, 'Zkontrolovat');
    }
    await expect(page.locator('.total')).toHaveText('+70');
    await shot('zaver-tri-hvezdy');
    await page.locator('.result').scrollIntoViewIfNeeded();
    await page.locator('.earned').screenshot({ path: `e2e/screenshots/${info.project.name}/414-360-${id}-panel-tri-hvezdy.png` });
  });
}

test('360 px: po přeskočení tématu s průvodcem se vejde rada i obě tlačítka', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openWithProgress(page, EMPTY);
  await openTask(page, GUIDED.title, 'Lehká');
  await skip(page);
  await expect(next(page)).toBeInViewport({ ratio: 1 });
  await saveScreenshot(page, info, '414-360-exams-preskoceno-pruvodce');
});
