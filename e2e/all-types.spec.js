import { expect, test } from '@playwright/test';
import { modules } from '../js/modules.js';
import { backToOverview, openWithProgress, readProgress, saveScreenshot, star } from './helpers.js';

for (const { id: moduleId, levelNames, taskTypes } of modules) {
  for (const type of taskTypes) {
    test(`${type.title}: každá obtížnost se zobrazí a přijme odpověď`, async ({ page }, testInfo) => {
      const stars = Object.fromEntries(taskTypes.map(({ id }) => [id, [star(1), star(1), star(1)]]));
      await openWithProgress(page, { version: 2, module: moduleId, stars, days: {}, seen: {} }, moduleId);

      for (const [level, levelName] of levelNames.entries()) {
        await page.getByRole('button', { name: type.title }).click();
        await page.getByRole('button', { name: new RegExp(`^${levelName}`) }).click();
        await saveScreenshot(page, testInfo, `${type.id}-${level}`);

        // Úlohu řešenou po krocích projde vlastní scénář.
        if (type.id === 'construction') {
          await backToOverview(page);
          continue;
        }
        for (const input of await page.getByRole('textbox').all()) await input.fill('1');
        for (const group of await page.getByRole('group').all()) await group.getByRole('radio').first().check();
        await page.getByRole('button', { name: 'Zkontrolovat' }).click();
        await expect(page.getByRole('heading', { name: 'Postup řešení' })).toBeVisible();
        await saveScreenshot(page, testInfo, `${type.id}-${level}-postup`);
        await page.getByRole('button', { name: 'Zpět na přehled' }).click();
      }
      const saved = JSON.parse(await readProgress(page, moduleId));
      expect(saved.days).toEqual({});
      expect(saved.stars).toEqual(stars);
      expect(saved.seen[type.id].map(keys => keys.length)).toEqual([1, 1, 1]);
    });
  }
}
