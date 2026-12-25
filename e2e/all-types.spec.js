import { expect, test } from '@playwright/test';
import { taskTypes } from '../js/tasks/index.js';
import { openWithProgress, readProgress, saveScreenshot, star } from './helpers.js';

const LEVEL_NAMES = ['Lehká', 'Střední', 'Úroveň zkoušky'];

for (const type of taskTypes) {
  test(`${type.title}: každá obtížnost se zobrazí a přijme odpověď`, async ({ page }, testInfo) => {
    const stars = Object.fromEntries(taskTypes.map(({ id }) => [id, [star(1), star(1), star(1)]]));
    await openWithProgress(page, { version: 2, stars, days: {}, seen: {} });

    for (const [level, levelName] of LEVEL_NAMES.entries()) {
      await page.getByRole('button', { name: type.title }).click();
      await page.getByRole('button', { name: new RegExp(`^${levelName}`) }).click();
      await saveScreenshot(page, testInfo, `${type.id}-${level}`);

      for (const input of await page.getByRole('textbox').all()) await input.fill('1');
      for (const group of await page.getByRole('group').all()) await group.getByRole('radio').first().check();
      await page.getByRole('button', { name: 'Zkontrolovat' }).click();
      await expect(page.getByRole('heading', { name: 'Postup řešení' })).toBeVisible();
      await saveScreenshot(page, testInfo, `${type.id}-${level}-postup`);
      await page.getByRole('button', { name: 'Zpět na přehled' }).click();
    }
    const saved = JSON.parse(await readProgress(page));
    expect(saved.days).toEqual({});
    expect(saved.stars).toEqual(stars);
    expect(saved.seen[type.id].map(keys => keys.length)).toEqual([1, 1, 1]);
  });
}
