import { expect, test } from '@playwright/test';
import { saveScreenshot } from '../e2e/helpers.js';

// Pro každý druh úlohy zadání s nejširším obrázkem nebo nejdelším postupem: [téma, obtížnost, parametry, odpovědi].
const TASKS = [
  ['figure-sequence', 0, { kind: 'count', pattern: 'cross', figure: 7 }, ['29']],
  ['figure-sequence', 0, { kind: 'added', pattern: 'triangle', figure: 7 }, ['7']],
  ['figure-sequence', 0, { kind: 'missing', pattern: 'rectangle', figure: 3 }, ['12']],
  ['figure-sequence', 0, { kind: 'missing', pattern: 'corner', figure: 2 }, ['3']],
  ['figure-sequence', 1, { kind: 'count', pattern: 'frame', figure: 30 }, ['120']],
  ['figure-sequence', 1, { kind: 'find', pattern: 'tee', figure: 30 }, ['30']],
  ['figure-sequence', 1, { kind: 'rest', pattern: 'cross', figure: 20, rest: 3 }, ['20', '3']],
  ['figure-sequence', 2, { kind: 'growth', pattern: 'square', figure: 5, neighbor: 8, difference: 171 }, ['25', '17', '86']],
  ['figure-sequence', 2, { kind: 'border', light: 9, dark: 40, wanted: 99 }, ['81', '164', '99']],
  ['figure-sequence', 2, { kind: 'sticks', sides: 3, figure: 30, wanted: 60, smaller: 30, larger: 50 }, ['61', '60', '40']],
  ['figure-sequence', 2, { kind: 'sticks', sides: 4, figure: 30, wanted: 60, smaller: 30, larger: 50 }, ['91', '60', '60']],
  ['digit-counting', 0, { kind: 'ones', digit: 0, last: 100 }, ['10']],
  ['digit-counting', 0, { kind: 'written', first: 1, last: 60 }, ['111']],
  ['digit-counting', 0, { kind: 'digitSum', sum: 9 }, ['9', '90']],
  ['digit-counting', 1, { kind: 'onesAndTens', digit: 9, last: 99 }, ['10', '10']],
  ['digit-counting', 1, { kind: 'written', first: 10, last: 150 }, ['333']],
  ['digit-counting', 1, { kind: 'arrange', digits: [0, 5, 9], canRepeat: true }, ['6', '49']],
  ['digit-counting', 2, { kind: 'all', digit: 4, last: 100, wrong: [10, 11, 19, 21] }, ['20krát']],
  ['digit-counting', 2, { kind: 'pages', pages: 369 }, ['369']],
  ['digit-counting', 2, { kind: 'containing', digit: 6, last: 190 }, ['37']],
];
const LEVEL_NAMES = ['Lehká', 'Střední', 'Úroveň zkoušky'];

for (const [i, [typeId, level, parameters, answers]] of TASKS.entries()) {
  test(`${typeId} ${level} ${parameters.kind} (${i})`, async ({ page }, testInfo) => {
    // Jediné téma s pevným zadáním místo losování.
    await page.route('**/js/tasks/index.js', route => route.fulfill({
      contentType: 'text/javascript; charset=utf-8',
      body: `import * as type from './${typeId}.js';
        export const taskTypes = [{ ...type, drawParameters: () => (${JSON.stringify(parameters)}) }];`,
    }));
    await page.addInitScript(id => {
      const star = { color: 1, from: null };
      localStorage.setItem('prijimacky-trenink-2', JSON.stringify({ version: 2, stars: { [id]: [star, star, star] }, days: {}, seen: {} }));
    }, typeId);
    await page.goto('./');
    await page.locator('.cards button').click();
    await page.getByRole('button', { name: new RegExp(`^${LEVEL_NAMES[level]}`) }).click();
    await saveScreenshot(page, testInfo, `druh-${typeId}-${level}-${parameters.kind}-${i}`);

    const inputs = await page.getByRole('textbox').all();
    if (inputs.length === 0) await page.getByRole('radio', { name: answers[0] }).check();
    else for (const [j, input] of inputs.entries()) await input.fill(answers[j]);
    await page.getByRole('button', { name: 'Zkontrolovat' }).click();
    await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
    await saveScreenshot(page, testInfo, `druh-${typeId}-${level}-${parameters.kind}-${i}-postup`);
  });
}
