import { expect, test } from '@playwright/test';
import { taskTypes } from '../js/tasks/index.js';
import { openWithProgress, readProgress, star } from './helpers.js';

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

// Zalomené výpočty: znaménko a číslo za ním, nebo číslo a · či : za ním jsou na různých řádcích.
function findBrokenCalculations(page) {
  return page.evaluate(() => {
    const broken = [];
    const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      for (const match of node.data.matchAll(/[+−·:=]\s(?=\(?\d)|\d\)?\s(?=[·:]\s)/g)) {
        const range = document.createRange();
        const getTop = index => {
          range.setStart(node, index);
          range.setEnd(node, index + 1);
          return range.getBoundingClientRect().top;
        };
        const isCalculation = /\d\)?\s$/.test(node.data.slice(0, match.index)) || /^\d/.test(match[0]);
        if (isCalculation && getTop(match.index) !== getTop(match.index + match[0].length)) broken.push(node.data);
      }
    }
    return broken;
  });
}

async function saveScreenshot(page, testInfo, name) {
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'stránka se nesmí posouvat vodorovně').toBeLessThanOrEqual(0);
  expect(await findBrokenCalculations(page), 'výpočet se smí zalomit jen před =, + a −').toEqual([]);
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}/${name}.png`, fullPage: true });
}
