import { cp, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import {
  answerClock, backToOverview, chooseFile, openTask, openWithProgress, readProgress, saveScreenshot, star, writeProgress,
} from '../e2e/helpers.js';
import { startServer } from '../e2e/server.js';
import { taskTypes } from '../js/tasks/clock.js';

const [HANDS_DIGITAL] = taskTypes;
const OTHER_MODULE = 'Soubor obsahuje postup jiného modulu, nic se nezměnilo.';
const INVALID = 'Soubor neobsahuje platný postup, nic se nezměnilo.';
// Postup z doby před moduly, bez pole module.
const EXAMS = JSON.stringify({
  version: 2,
  stars: { 'digit-counting': [star(1, '2027-01-17'), star(0), star(0)] },
  days: { '2027-01-10': 1 },
  seen: {},
});
const CLOCK = JSON.stringify({
  version: 2,
  module: 'clock',
  stars: { 'hands-digital': [star(1, '2027-01-17'), star(0), star(0)] },
  days: { '2027-01-10': 1 },
  seen: { 'hands-digital': [['{"hour":7,"minute":30,"isReversed":false}'], [], []] },
});

function createFile(text) {
  return { name: 'postup.json', mimeType: 'application/json', buffer: Buffer.from(text) };
}

async function switchModule(page, title) {
  await page.getByRole('button', { name: 'Nastavení' }).click();
  await page.getByRole('button', { name: title }).click();
}

// Spustí další lekci a odpoví na její úlohy, v prázdném postupu jde o první téma.
async function completeClockLesson(page) {
  await page.getByRole('button', { name: 'Další lekce' }).click();
  for (let i = 0; i < 3; i++) {
    if (i > 0) await page.getByRole('button', { name: 'Další úloha' }).click();
    await answerClock(page, HANDS_DIGITAL, 0, true);
  }
  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
}

// Odpoví na úlohu přijímaček, na správnosti nezáleží.
async function answerAnything(page) {
  for (const input of await page.getByRole('textbox').all()) await input.fill('1');
  for (const group of await page.getByRole('group').all()) await group.getByRole('radio').first().check();
  await page.getByRole('button', { name: 'Zkontrolovat' }).click();
}

test('dosavadní postup se ukáže bez dotazu a lekce hodin ho nezmění', async ({ page }) => {
  await page.goto('./');
  await writeProgress(page, EXAMS);
  expect(await page.evaluate(() => localStorage.getItem('prijimacky-trenink-modul'))).toBeNull();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Trénink na přijímačky' })).toBeVisible();
  await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(1);

  await switchModule(page, 'Hodiny');
  await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(0);
  await completeClockLesson(page);
  expect(await readProgress(page)).toBe(EXAMS);
  await backToOverview(page);
  await switchModule(page, 'Přijímačky');
  await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(1);
  expect(await readProgress(page)).toBe(EXAMS);
});

test('opravné kolo má stejnou úlohu, jiné pořadí možností a dá bronz', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Hodiny' }).click();
  await page.getByRole('button', { name: 'Další lekce' }).click();
  const readTask = async () => ({
    key: JSON.parse(await readProgress(page, 'clock')).seen[HANDS_DIGITAL.id][0].at(-1),
    label: await page.locator('legend').textContent(),
    choices: await page.getByRole('radio').evaluateAll(nodes => nodes.map(node => node.value)),
  });
  const tasks = [];
  for (const isCorrect of [false, true, true, true]) {
    if (tasks.length > 0) await page.getByRole('button', { name: 'Další úloha' }).click();
    tasks.push(await readTask());
    await answerClock(page, HANDS_DIGITAL, 0, isCorrect);
    await expect(page.getByText(isCorrect ? '✓ Správně' : /^✗ Chybně, správná odpověď: [A-E]\)/)).toBeVisible();
  }
  const [first, , , repeated] = tasks;
  expect(repeated.key).toBe(first.key);
  expect(repeated.label).toBe(first.label);
  expect(repeated.choices).not.toEqual(first.choices);
  expect(repeated.choices.toSorted()).toEqual(first.choices.toSorted());
  await expect(page.getByText(`★ ${HANDS_DIGITAL.title}, Lehká: bronzová hvězda`)).toBeVisible();
});

test('soubor s postupem patří jednomu modulu', async ({ page }, testInfo) => {
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
  await openWithProgress(page, CLOCK, 'clock');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Uložit postup do souboru' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('hodiny-postup-2027-01-10.json');
  const clockPath = testInfo.outputPath('hodiny.json');
  await download.saveAs(clockPath);

  await chooseFile(page, createFile(EXAMS));
  await expect(page.getByRole('alert')).toHaveText(OTHER_MODULE);
  await chooseFile(page, createFile('{"version": 2}'));
  await expect(page.getByRole('alert')).toHaveText(INVALID);
  expect(await readProgress(page, 'clock')).toBe(CLOCK);

  await writeProgress(page, EXAMS);
  await switchModule(page, 'Přijímačky');
  await chooseFile(page, clockPath);
  await expect(page.getByRole('alert')).toHaveText(OTHER_MODULE);
  await chooseFile(page, createFile('{"version": 2, "module": "clock"}'));
  await expect(page.getByRole('alert')).toHaveText(INVALID);
  expect(await readProgress(page)).toBe(EXAMS);
  await chooseFile(page, createFile(EXAMS));
  await expect(page.getByRole('button', { name: 'Nahradit postup' })).toBeVisible();
});

for (const type of taskTypes) {
  for (const isReversed of [false, true]) {
    test(`${type.title}${isReversed ? ', obráceně' : ''}: úloha i výsledek se vejdou`, async ({ page }, testInfo) => {
      const wanted = JSON.stringify({ hour: 10, minute: 50, isReversed });
      // V historii jsou všechny úlohy kromě jedné, aplikace proto vylosuje právě ji.
      const keys = Array.from({ length: 288 }, (_, i) => JSON.stringify({
        hour: Math.floor(i / 24) + 1, minute: Math.floor(i % 24 / 2) * 5, isReversed: i % 2 === 1,
      }));
      await openWithProgress(page, {
        version: 2,
        module: 'clock',
        stars: { [type.id]: [star(1), star(1), star(1)] },
        days: {},
        seen: { [type.id]: [[], [], keys.filter(key => key !== wanted)] },
      }, 'clock');
      await openTask(page, type.title, 'Těžká');
      expect(JSON.parse(await readProgress(page, 'clock')).seen[type.id][2].at(-1)).toBe(wanted);

      const isPicture = isReversed && type.id.startsWith('hands');
      await expect(page.getByRole('radio')).toHaveCount(isPicture ? 4 : 5);
      await expect(page.locator('.choice svg')).toHaveCount(isPicture ? 4 : 0);
      const name = `hodiny-${type.id}${isReversed ? '-obracene' : ''}`;
      await saveScreenshot(page, testInfo, name);
      await answerClock(page, type, 2, false);
      await expect(page.getByRole('heading', { name: 'Tentokrát chybně' })).toBeVisible();
      await saveScreenshot(page, testInfo, `${name}-vysledek`);
    });
  }
}

test('nečitelný postup hodin nezablokuje přijímačky', async ({ page }) => {
  await openWithProgress(page, 'poškozeno', 'clock');
  await expect(page.getByRole('heading', { name: 'Uložený postup nejde přečíst' })).toBeVisible();
  await switchModule(page, 'Přijímačky');
  await expect(page.getByRole('heading', { name: 'Trénink na přijímačky' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Další lekce' })).toBeVisible();
  expect(await readProgress(page, 'clock')).toBe('poškozeno');
});

test('dvě okna s různými moduly si postup nepřepíšou', async ({ page, context }) => {
  await openWithProgress(page, EXAMS);
  await page.getByRole('button', { name: 'Další lekce' }).click();
  await answerAnything(page);
  const exams = await readProgress(page);

  const other = await context.newPage();
  await other.goto('./');
  await switchModule(other, 'Hodiny');
  await completeClockLesson(other);
  expect(await readProgress(page)).toBe(exams);
  const clock = await readProgress(page, 'clock');

  await page.getByRole('button', { name: 'Další úloha' }).click();
  await answerAnything(page);
  await expect(page.getByRole('heading', { name: 'Postup řešení' })).toBeVisible();
  expect(await readProgress(page)).not.toBe(exams);
  expect(await readProgress(page, 'clock')).toBe(clock);
});

test.describe('se service workerem', () => {
  test.use({ serviceWorkers: 'allow' });

  const APP_FILES = ['index.html', 'style.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'sw.js', 'js'];

  async function installWithClock(context, testInfo) {
    const root = testInfo.outputPath('aplikace');
    for (const file of APP_FILES) await cp(file, join(root, file), { recursive: true });
    const server = await startServer(root, 0);
    const url = `http://127.0.0.1:${server.port}/prijimacky-trenink/`;
    const page = await context.newPage();
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
    await page.getByRole('button', { name: 'Hodiny' }).click();
    return { server, url, page };
  }

  test('přenos hodin funguje i offline', async ({ context }, testInfo) => {
    const app = await installWithClock(context, testInfo);
    await writeProgress(app.page, CLOCK, 'clock');
    await app.server.stop();
    await app.page.close();
    const page = await context.newPage();
    await page.goto(app.url);
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Uložit postup do souboru' }).click();
    const path = testInfo.outputPath('postup.json');
    await (await downloading).saveAs(path);
    expect(await readFile(path, 'utf8')).toBe(CLOCK);

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByRole('button', { name: 'Hodiny' }).click();
    await chooseFile(page, path);
    await page.getByRole('button', { name: 'Nahradit postup' }).click();
    await page.reload();
    await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(1);
    expect(await readProgress(page, 'clock')).toBe(CLOCK);
  });

  test('chyba serveru spustí uloženou kopii s hodinami', async ({ context }, testInfo) => {
    const app = await installWithClock(context, testInfo);
    const { port } = app.server;
    await app.server.stop();
    await app.page.close();
    const broken = createServer((request, response) => response.writeHead(503).end('Chyba'));
    await new Promise(done => broken.listen(port, '127.0.0.1', done));
    try {
      for (let i = 0; i < 2; i++) {
        const page = await context.newPage();
        await page.goto(app.url);
        await expect(page.getByRole('heading', { name: 'Trénink hodin' })).toBeVisible();
        await page.close();
      }
    } finally {
      broken.closeAllConnections();
      await new Promise(done => broken.close(done));
    }
  });
});
