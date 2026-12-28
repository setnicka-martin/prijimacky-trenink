import { expect, test } from '@playwright/test';
import { openTask, openWithProgress, saveScreenshot, star } from '../e2e/helpers.js';

const LEVEL_NAMES = ['Lehká', 'Střední', 'Úroveň zkoušky'];

// Otevře úlohu s pevnými parametry, vyplní odpovědi a zkontroluje je.
async function answerTask(page, { id, title, level, parameters, answers }) {
  await page.route('**/js/tasks/index.js', route => route.fulfill({
    contentType: 'text/javascript; charset=utf-8',
    body: `import * as type from './${id}.js';
      export const taskTypes = [{ ...type, drawParameters: () => (${JSON.stringify(parameters)}) }];`,
  }));
  await openWithProgress(page, { version: 2, stars: { [id]: [star(1), star(1), star(1)] }, days: {}, seen: {} });
  await openTask(page, title, LEVEL_NAMES[level]);
  const inputs = await page.getByRole('textbox').all();
  expect(inputs).toHaveLength(answers.length);
  for (const [i, input] of inputs.entries()) await input.fill(String(answers[i]));
  await page.getByRole('button', { name: 'Zkontrolovat' }).click();
}

test('Společná práce: správná odpověď 4 je bez jednotky', async ({ page }, testInfo) => {
  await answerTask(page, {
    id: 'shared-work', title: 'Společná práce', level: 0, answers: [5],
    parameters: { theme: 1, ask: 'pieces', minutes: 2, pieces: 2, times: 2 },
  });
  await expect(page.getByText('✗ Chybně, správná odpověď: 4', { exact: true })).toBeVisible();
  await saveScreenshot(page, testInfo, 'spolecna-prace-bez-jednotky');
});

test('Posloupnost obrazců: v postupu „a zbudou 2“', async ({ page }, testInfo) => {
  await answerTask(page, {
    id: 'figure-sequence', title: 'Posloupnost obrazců', level: 1, answers: [10, 2],
    parameters: { kind: 'rest', pattern: 'cross', figure: 10, rest: 2 },
  });
  await expect(page.getByText('38 : 4 = 9 a zbudou 2, za prvním obrazcem je tedy ještě 9 dalších.')).toBeVisible();
  await saveScreenshot(page, testInfo, 'obrazce-zbudou');
});

test('Částky z mincí: v postupu „zbývají 3 Kč“', async ({ page }, testInfo) => {
  await answerTask(page, {
    id: 'coin-sums', title: 'Částky z mincí', level: 2, answers: [7],
    parameters: { kind: 'ways', values: [1, 2, 5], amount: 8 },
  });
  await expect(page.getByText('Počet 1: zbývají 3 Kč.')).toBeVisible();
  await saveScreenshot(page, testInfo, 'mince-zbyvaji');
});
