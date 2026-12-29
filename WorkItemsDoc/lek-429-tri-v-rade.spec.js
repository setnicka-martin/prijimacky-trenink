import { expect, test } from '@playwright/test';
import { backToOverview, openTask, openWithProgress, readProgress, saveScreenshot, star } from '../e2e/helpers.js';
import { modules } from '../js/modules.js';

const [exams, clock] = modules;
const NOW = new Date('2027-01-10T16:00:00+01:00');
const EMPTY = { version: 2, stars: {}, days: {}, seen: {} };
const RESTART = 'Počítá se znovu od nuly. Lekce skončí po 3 úlohách správně v řadě.';
const [chart, time, solids, digits] = ['column-chart', 'time-word-problem', 'cube-solids', 'digit-counting']
  .map(id => exams.taskTypes.find(type => type.id === id));
const everywhere = (module, ...colors) => Object.fromEntries(module.taskTypes.map(({ id }) => [id, colors.map(color => star(color))]));

test.beforeEach(({ page }) => page.clock.install({ time: NOW }));

// Zadání zobrazené úlohy je v historii poslední. Chybné možnosti v ní nejsou, odpověď na nich nezávisí.
async function answerTask(page, type, level, isCorrect) {
  const { seen } = JSON.parse(await readProgress(page));
  const { questions } = type.build(level, { ...JSON.parse(seen[type.id][level].at(-1)), wrong: [], choices: [] });
  for (const [i, { answer }] of questions.entries()) {
    const input = page.locator(`#answer-${i}`);
    if (await input.count() > 0) {
      await input.fill(String(isCorrect ? answer : answer + 1));
      continue;
    }
    const radios = page.locator(`input[name="answer-${i}"]`);
    const values = await radios.evaluateAll(nodes => nodes.map(node => node.value));
    await radios.nth(values.findIndex(value => (value === answer) === isCorrect)).check();
  }
  await page.getByRole('button', { name: 'Zkontrolovat' }).click();
}
const next = page => page.getByRole('button', { name: 'Další úloha' }).click();
const progress = (page, text) => expect(page.getByText(/ ze 3 · /)).toHaveText(text);

// Graf a Slovní úloha s časem mají řadu jen na úrovni zkoušky, Tělesa ve všech obtížnostech, ostatní témata nikde.
const STREAKS = { [chart.id]: [2], [time.id]: [2], [solids.id]: [0, 1, 2] };
for (const type of exams.taskTypes) {
  test(`${type.title}: průběh lekce podle toho, zda má řadu`, async ({ page }) => {
    await openWithProgress(page, { ...EMPTY, stars: everywhere(exams, 1, 1, 1) });
    for (const [level, name] of exams.levelNames.entries()) {
      await openTask(page, type.title, name);
      await progress(page, STREAKS[type.id]?.includes(level) ? /^Správně v řadě 0 ze 3/ : /^Splněno 0 ze 3/);
      await backToOverview(page);
    }
  });
}

for (const [type, level, color] of [[chart, 2, 0], [time, 2, 1], [solids, 0, 0], [solids, 1, 1]]) {
  test(`${type.title}, obtížnost ${level}, ${color ? 's bronzem' : 'bez bronzu'}: chyba po dvou správných začne řadu znovu`, async ({ page }, info) => {
    const stars = everywhere(exams, 1, 1, 1);
    stars[type.id][level] = star(color);
    await openWithProgress(page, { ...EMPTY, stars });
    await page.getByRole('button', { name: type.title }).click();
    const item = page.getByRole('button', { name: new RegExp(`^${exams.levelNames[level]}`) });
    await expect(item).toContainText('3 úlohy správně v řadě.');
    await saveScreenshot(page, info, `429-${type.id}-${level}-obtiznosti`);
    await item.click();
    const answers = [true, true, false, true, true, true];
    const counts = [1, 2, 0, 1, 2, 3];
    for (const [i, isCorrect] of answers.entries()) {
      await saveScreenshot(page, info, `429-${type.id}-${level}-${i}`);
      await answerTask(page, type, level, isCorrect);
      await progress(page, new RegExp(`^Správně v řadě ${counts[i]} ze 3 · .* · zodpovězeno ${i + 1}$`));
      if (!isCorrect) {
        await expect(page.getByText(RESTART)).toBeVisible();
        await saveScreenshot(page, info, `429-${type.id}-${level}-chyba`);
      }
      if (i < 5) await next(page);
    }
    await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
    const state = JSON.parse(await readProgress(page));
    expect(state.stars[type.id][level].color).toBe(color + 1);
    expect(state.firstAttempts[type.id][level]).toEqual(answers);
    // Každá úloha byla jiná.
    expect(new Set(state.seen[type.id][level]).size).toBe(6);
  });
}

test('rozdělaná řada vydrží obnovení stránky, chyba uprostřed také', async ({ page }) => {
  await openWithProgress(page, { ...EMPTY, stars: everywhere(exams, 1, 1, 1) });
  await openTask(page, time.title, 'Úroveň zkoušky');
  await answerTask(page, time, 2, true);
  await page.reload();
  await page.getByRole('button', { name: time.title }).click();
  await expect(page.getByRole('button', { name: /^Úroveň zkoušky/ }))
    .toContainText('Rozdělaná lekce: Správně v řadě 1 ze 3 · zbývají 2 · zodpovězeno 1');
  await page.getByRole('button', { name: /^Úroveň zkoušky/ }).click();
  await answerTask(page, time, 2, false);
  await page.reload();
  await openTask(page, time.title, 'Úroveň zkoušky');
  await progress(page, 'Správně v řadě 0 ze 3 · zbývají 3 · zodpovězeno 2');
  // Úlohu, kterou dítě vidělo, obnovením nevymění.
  const { seen } = JSON.parse(await readProgress(page));
  await page.reload();
  await openTask(page, time.title, 'Úroveň zkoušky');
  expect(JSON.parse(await readProgress(page)).seen[time.id][2]).toEqual(seen[time.id][2]);
});

test('lekce rozdělaná před vydáním začne znovu', async ({ page }) => {
  await openWithProgress(page, { ...EMPTY, stars: everywhere(exams, 1, 1, 1), lessons: [{
    typeId: time.id, level: 2, starMoney: 20, answered: 2, day: '2027-01-10', parametersVersion: 3, queue: [null],
  }] });
  await openTask(page, time.title, 'Úroveň zkoušky');
  await progress(page, 'Správně v řadě 0 ze 3 · zbývají 3 · zodpovězeno 0');
});

test('jiné téma: po chybě bez bronzu se úloha vrátí a splněné zůstanou', async ({ page }) => {
  await openWithProgress(page, EMPTY);
  await openTask(page, digits.title, 'Lehká');
  await answerTask(page, digits, 0, true);
  await next(page);
  await answerTask(page, digits, 0, false);
  await progress(page, 'Splněno 1 ze 3 · zbývají 2 · zodpovězeno 2');
  await expect(page.getByText('Úloha se na konci lekce vrátí.')).toBeVisible();
});

test('Hodiny mají výběr, ale řadu ne', async ({ page }) => {
  await openWithProgress(page, { ...EMPTY, module: 'clock', stars: everywhere(clock, 1, 1, 1) }, 'clock');
  for (const { title } of clock.taskTypes) {
    await openTask(page, title, 'Těžká');
    await progress(page, 'Splněno 0 ze 3 · zbývají 3 · zodpovězeno 0');
    await backToOverview(page);
  }
});

test('Počítání číslic: „kolikrát napíšeme číslici“ má pole a uzná správné číslo', async ({ page }, info) => {
  await page.route('**/js/tasks/index.js', route => route.fulfill({
    contentType: 'text/javascript; charset=utf-8',
    body: `import * as type from './digit-counting.js';
      export const taskTypes = [{ ...type, drawParameters: () => ({ kind: 'all', digit: 4, last: 100 }) }];`,
  }));
  await openWithProgress(page, { ...EMPTY, stars: { [digits.id]: [star(1), star(1), star(1)] } });
  await openTask(page, digits.title, 'Úroveň zkoušky');
  await expect(page.getByRole('radio')).toHaveCount(0);
  await saveScreenshot(page, info, '429-cislice');
  await page.getByRole('textbox', { name: 'Kolikrát přitom napíšeme číslici 4?' }).fill('20');
  await page.getByRole('button', { name: 'Zkontrolovat' }).click();
  await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
});
