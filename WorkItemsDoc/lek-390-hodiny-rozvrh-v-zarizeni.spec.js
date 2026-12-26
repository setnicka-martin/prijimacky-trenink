import { cp, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import {
  answerClock, backToOverview, chooseFile, openTask, openWithProgress, readProgress, saveScreenshot, star, writeProgress,
} from '../e2e/helpers.js';
import { startServer } from '../e2e/server.js';
import { taskTypes } from '../js/tasks/clock.js';

const NEW_TYPES = taskTypes.slice(4);
const LONG = 'nejneobhospodařovávatelnějšíodpolednínepřerušovanéčekánínaautobus';
const FIVE = '7:00 ranní běh\n8:00 kolo\n9:00 šachy\n10:00 malování\n11:00 vaření\n';
const createClock = (extra = {}) => ({ version: 2, module: 'clock', stars: {}, days: {}, seen: {}, ...extra });
const field = page => page.getByRole('textbox', { name: 'Rozvrh dne' });
const click = (page, name) => page.getByRole('button', { name }).click();
const savedSchedule = async page => JSON.parse(await readProgress(page, 'clock') ?? '{}').schedule;

async function upload(page, text) {
  const chooser = page.waitForEvent('filechooser');
  await click(page, 'Nahrát rozvrh');
  await (await chooser).setFiles({ name: 'rozvrh.txt', mimeType: 'text/plain', buffer: Buffer.from(text) });
}

// Směr se losuje, úloha se proto otevírá, dokud nepřijde žádaný.
async function openInDirection(page, type, levelName, level, isReversed) {
  for (let i = 0; i < 40; i++) {
    await openTask(page, type.title, levelName);
    const { seen } = JSON.parse(await readProgress(page, 'clock'));
    if (JSON.parse(seen[type.id][level].at(-1)).isReversed === isReversed) return;
    await backToOverview(page);
  }
  throw new Error(`Úloha tématu ${type.title} v žádaném směru nepřišla`);
}

test('úprava, chyba, stažení a nahrání', async ({ page }, testInfo) => {
  await openWithProgress(page, createClock(), 'clock');
  await click(page, 'Nastavení');
  await expect(field(page)).toHaveValue(/^6:30 vstávání\n/);
  await saveScreenshot(page, testInfo, 'rozvrh');
  await field(page).fill(`${FIVE}12.00 oběd`);
  await click(page, 'Uložit rozvrh');
  await expect(page.getByRole('alert')).toContainText('Řádek 6:');
  await saveScreenshot(page, testInfo, 'rozvrh-chyba');
  expect(await savedSchedule(page)).toBeUndefined();

  await field(page).fill(FIVE);
  await click(page, 'Uložit rozvrh');
  await expect(page.getByRole('alert')).toHaveText('Rozvrh je uložený.');
  await page.reload();
  await click(page, 'Nastavení');
  await expect(field(page)).toHaveValue(FIVE);

  const downloading = page.waitForEvent('download');
  await click(page, 'Stáhnout rozvrh');
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('hodiny-rozvrh.txt');
  const path = testInfo.outputPath('rozvrh.txt');
  await download.saveAs(path);
  expect(await readFile(path, 'utf8')).toBe(FIVE);

  await upload(page, '7:00 a\nnesmysl');
  await expect(page.getByRole('alert')).toContainText('Řádek 2:');
  await expect(field(page)).toHaveValue(FIVE);
  expect(await savedSchedule(page)).toBe(FIVE);
  await upload(page, `\ufeff${FIVE.replaceAll('\n', '\r\n')}15:00 <b>tučně</b>\r\n`);
  await expect(page.getByRole('alert')).toHaveText('Rozvrh je uložený.');
  await expect(field(page)).toHaveValue(/<b>tučně<\/b>/);
});

test('málo časů skryje témata s činnostmi', async ({ page }) => {
  await openWithProgress(page, createClock({ schedule: '7:00 a\n' }), 'clock');
  await expect(page.locator('.cards button')).toHaveCount(6);
  await click(page, 'Nastavení');
  await field(page).fill('7:00 a\n8:00 b\n9:00 c\n10:00 d\n19:00 e');
  await click(page, 'Uložit rozvrh');
  await expect(page.getByRole('alert')).toContainText('nenabízejí: Činnosti a ručičky.');
  await expect(page.getByRole('alert')).toContainText('na ručičkách jsou 7:00 a 19:00 stejné');
  await backToOverview(page);
  await expect(page.locator('.cards button')).toHaveCount(7);
});

test('postup přenese i rozvrh, bez něj platí vzorový', async ({ page }) => {
  await openWithProgress(page, createClock({ schedule: FIVE }), 'clock');
  const file = value => ({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value)) });
  await chooseFile(page, file(createClock({ schedule: 'nesmysl' })));
  await expect(page.getByRole('alert')).toHaveText('Soubor neobsahuje platný postup, nic se nezměnilo.');
  await chooseFile(page, file(createClock()));
  await expect(page.locator('.panel').filter({ hasText: 'V souboru' })).toContainText('Rozvrh: vzorový');
  await expect(page.locator('.panel').filter({ hasText: 'V tomto zařízení' })).toContainText('Rozvrh: vlastní');
  await click(page, 'Zrušit');
  await chooseFile(page, file(createClock({ schedule: `${FIVE}12:00 plavání\n` })));
  await click(page, 'Nahradit postup');
  await click(page, 'Nastavení');
  await expect(field(page)).toHaveValue(/plavání/);
});

test('zkrácení rozvrhu v jiném okně lekci ukončí bez chyby', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error));
  await openWithProgress(page, createClock(), 'clock');
  await openTask(page, 'Činnosti a digitální', 'Lehká');
  await answerClock(page, NEW_TYPES[0], 0, true);
  await writeProgress(page, JSON.stringify(createClock({ schedule: '' })), 'clock');
  await click(page, 'Další úloha');
  await expect(page.getByRole('heading', { name: 'Trénink hodin' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('přijímačky a nečitelný postup rozvrh nenabízejí', async ({ page }) => {
  await openWithProgress(page, 'poškozeno', 'clock');
  await click(page, 'Nastavení');
  await expect(field(page)).toHaveCount(0);
  await click(page, 'Přijímačky');
  await click(page, 'Nastavení');
  await expect(field(page)).toHaveCount(0);
});

test('soubor, který nejde přečíst, nic nezmění', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error));
  await page.addInitScript(() => {
    Blob.prototype.text = () => Promise.reject(new DOMException('Soubor nejde přečíst', 'NotReadableError'));
  });
  const progress = JSON.stringify(createClock({ schedule: FIVE }));
  await openWithProgress(page, progress, 'clock');
  const expectUnchanged = async () => {
    expect(await readProgress(page, 'clock')).toBe(progress);
    expect(await page.locator('input[type="file"]').evaluate(input => input.files.length)).toBe(0);
  };
  await chooseFile(page, { name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(progress) });
  await expect(page.getByRole('alert')).toHaveText('Soubor neobsahuje platný postup, nic se nezměnilo.');
  await expectUnchanged();
  await click(page, 'Nastavení');
  await upload(page, '7:00 a');
  await expect(page.getByRole('alert')).toHaveText('Soubor nejde přečíst. Rozvrh zůstal beze změny.');
  await expect(field(page)).toHaveValue(FIVE);
  await expectUnchanged();
  expect(errors).toEqual([]);
});

test('rozvrh uložený v jiném okně se ukáže po otevření nastavení', async ({ page, context }) => {
  await openWithProgress(page, createClock(), 'clock');
  const other = await context.newPage();
  await other.goto('./');
  await click(other, 'Nastavení');
  await field(other).fill(FIVE);
  await click(other, 'Uložit rozvrh');
  await expect(other.getByRole('alert')).toHaveText('Rozvrh je uložený.');
  await click(page, 'Nastavení');
  await expect(field(page)).toHaveValue(FIVE);
});

test('značky v názvu činnosti se v úloze ukážou jako text', async ({ page }) => {
  await openWithProgress(page, createClock({ schedule: FIVE.replace('ranní běh', '<b>běh</b>') }), 'clock');
  await openInDirection(page, NEW_TYPES[0], 'Lehká', 0, true);
  await expect(page.locator('.choice')).toHaveCount(5);
  await expect(page.locator('.choice').filter({ hasText: '<b>běh</b>' })).toHaveCount(1);
  await expect(page.locator('main b')).toHaveCount(0);
});

for (const type of NEW_TYPES) for (const isReversed of [false, true]) {
  test(`${type.title}${isReversed ? ', obráceně' : ''}: úloha i výsledek se vejdou`, async ({ page }, testInfo) => {
    // Jen 5 událostí, dlouhý název je tak vždy mezi možnostmi.
    const schedule = FIVE.replace('11:00 vaření', `15:10 ${LONG}`);
    await openWithProgress(page, createClock({ schedule, stars: { [type.id]: [star(1), star(1), star(1)] } }), 'clock');
    await openInDirection(page, type, 'Těžká', 2, isReversed);
    if (type.isAvailable && isReversed) await expect(page.locator('.choice').filter({ hasText: LONG })).toHaveCount(1);
    const name = `${type.id}${isReversed ? '-obracene' : ''}`;
    await saveScreenshot(page, testInfo, name);
    await answerClock(page, type, 2, false);
    await expect(page.getByRole('heading', { name: 'Tentokrát chybně' })).toBeVisible();
    await saveScreenshot(page, testInfo, `${name}-vysledek`);
  });
}

test.describe('se service workerem', () => {
  test.use({ serviceWorkers: 'allow' });

  test('rozvrh jde upravit i offline', async ({ page }, testInfo) => {
    const root = testInfo.outputPath('aplikace');
    for (const file of ['index.html', 'style.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'sw.js', 'js']) {
      await cp(file, join(root, file), { recursive: true });
    }
    const server = await startServer(root, 0);
    await page.goto(`http://127.0.0.1:${server.port}/prijimacky-trenink/`);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
    await click(page, 'Hodiny');
    await server.stop();
    await click(page, 'Nastavení');
    await field(page).fill(FIVE);
    await click(page, 'Uložit rozvrh');
    await expect(page.getByRole('alert')).toHaveText('Rozvrh je uložený.');
    await page.reload();
    await click(page, 'Nastavení');
    await expect(field(page)).toHaveValue(FIVE);
  });
});
