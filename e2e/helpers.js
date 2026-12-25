import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

const STORAGE_KEY = 'prijimacky-trenink-2';

export async function usePracticeTypes(page) {
  await page.route('**/js/tasks/index.js', route => route.fulfill({
    path: fileURLToPath(new URL('practice-types.js', import.meta.url)),
    contentType: 'text/javascript; charset=utf-8',
  }));
}

// Vloží postup do úložiště a načte s ním aplikaci.
export async function openWithProgress(page, state) {
  await page.goto('./');
  await writeProgress(page, typeof state === 'string' ? state : JSON.stringify(state));
  await page.reload();
}

export function writeProgress(page, text) {
  return page.evaluate(([key, value]) => localStorage.setItem(key, value), [STORAGE_KEY, text]);
}

export function readProgress(page) {
  return page.evaluate(key => localStorage.getItem(key), STORAGE_KEY);
}

export function star(color, from = null) {
  return { color, from };
}

// Odpoví na cvičnou úlohu, viz practice-types.js.
export async function answer(page, isCorrect) {
  for (const input of await page.getByRole('textbox').all()) await input.fill(isCorrect ? '42' : '41');
  for (const choice of await page.getByRole('radio', { name: isCorrect ? 'správná' : 'první' }).all()) await choice.check();
  await page.getByRole('button', { name: 'Zkontrolovat' }).click();
}

// Odpoví na úlohy otevřené lekce a skončí na výsledku poslední z nich.
export async function completeLesson(page, answers = [true, true, true]) {
  for (const [i, isCorrect] of answers.entries()) {
    if (i > 0) await page.getByRole('button', { name: 'Další úloha' }).click();
    await answer(page, isCorrect);
  }
}

export async function openTask(page, title, levelName) {
  await page.getByRole('button', { name: title }).click();
  await page.getByRole('button', { name: new RegExp(`^${levelName}`) }).click();
}

export async function backToOverview(page) {
  await page.getByRole('button', { name: 'Zpět na přehled' }).click();
}

export async function chooseFile(page, file) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Načíst postup ze souboru' }).click();
  await (await chooser).setFiles(file);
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

export async function saveScreenshot(page, testInfo, name) {
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'stránka se nesmí posouvat vodorovně').toBeLessThanOrEqual(0);
  expect(await findBrokenCalculations(page), 'výpočet se smí zalomit jen před =, + a −').toEqual([]);
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}/${name}.png`, fullPage: true });
}
