import { cp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { chooseFile, openWithProgress, readProgress, star, usePracticeTypes, writeProgress } from '../e2e/helpers.js';
import { startServer } from '../e2e/server.js';

const STATE = {
  version: 2,
  stars: {
    'practice-1': [star(2, '2027-02-07'), star(1, '2027-01-17'), star(0)],
    'practice-2': [star(1, '2027-01-17'), star(0), star(0)],
  },
  days: { '2027-01-08': 4, '2027-01-10': 5 },
  seen: { 'practice-1': [['{"number":3}', '{"number":1}'], ['{"number":2}'], []] },
};

test.beforeEach(async ({ page }) => {
  await usePracticeTypes(page);
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
});

test('poškozený soubor postup nezmění', async ({ page }) => {
  await openWithProgress(page, STATE);
  await chooseFile(page, { name: 'postup.json', mimeType: 'application/json', buffer: Buffer.from('{"version": 2}') });
  await expect(page.getByRole('alert')).toHaveText('Soubor neobsahuje platný postup, nic se nezměnilo.');
  expect(JSON.parse(await readProgress(page))).toEqual(STATE);
});

test('nečitelný postup v zařízení jde nahradit ze souboru', async ({ page }) => {
  await openWithProgress(page, 'poškozeno');
  const file = { name: 'postup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(STATE)) };
  await chooseFile(page, file);
  await expect(page.getByText('Postup nejde přečíst.')).toBeVisible();
  await page.getByRole('button', { name: 'Zrušit' }).click();
  await expect(page.getByRole('heading', { name: 'Uložený postup nejde přečíst' })).toBeVisible();
  expect(await readProgress(page)).toBe('poškozeno');

  await chooseFile(page, file);
  await page.getByRole('button', { name: 'Nahradit postup' }).click();
  await expect(page.getByRole('button', { name: 'Další lekce' })).toBeVisible();
  expect(JSON.parse(await readProgress(page))).toEqual(STATE);
});

test('po odmítnutí jde vybrat opravený soubor stejného jména', async ({ page }, testInfo) => {
  await page.goto('./');
  const path = testInfo.outputPath('postup.json');
  await writeFile(path, '{"version": 2}');
  await chooseFile(page, path);
  await expect(page.getByRole('alert')).toHaveText('Soubor neobsahuje platný postup, nic se nezměnilo.');
  await writeFile(path, JSON.stringify(STATE));
  await chooseFile(page, path);
  await expect(page.getByRole('button', { name: 'Nahradit postup' })).toBeVisible();
});

test.describe('se service workerem', () => {
  test.use({ serviceWorkers: 'allow' });

  const APP_FILES = ['index.html', 'style.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'sw.js', 'js'];
  const OFFLINE_STATE = {
    version: 2,
    stars: { 'order-of-operations': [star(1, '2027-01-17'), star(0), star(0)] },
    days: { '2027-01-10': 1 },
    seen: { 'order-of-operations': [['{"a":1}'], [], []] },
  };

  async function install(context, testInfo) {
    const root = testInfo.outputPath('aplikace');
    for (const file of APP_FILES) await cp(file, join(root, file), { recursive: true });
    const server = await startServer(root, 0);
    const url = `http://127.0.0.1:${server.port}/prijimacky-trenink/`;
    const page = await context.newPage();
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
    return { server, url, page };
  }

  test('přenos funguje i offline', async ({ context }, testInfo) => {
    const app = await install(context, testInfo);
    await writeProgress(app.page, JSON.stringify(OFFLINE_STATE));
    await app.server.stop();
    await app.page.close();
    const page = await context.newPage();
    await page.goto(app.url);
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Uložit postup do souboru' }).click();
    const path = testInfo.outputPath('postup.json');
    await (await downloading).saveAs(path);
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(OFFLINE_STATE);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await chooseFile(page, path);
    await page.getByRole('button', { name: 'Nahradit postup' }).click();
    await page.reload();
    await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(1);
    expect(JSON.parse(await readProgress(page))).toEqual(OFFLINE_STATE);
  });

  test('chyba serveru spustí uloženou kopii', async ({ context }, testInfo) => {
    const app = await install(context, testInfo);
    const { port } = app.server;
    await app.server.stop();
    await app.page.close();
    const broken = createServer((request, response) => response.writeHead(503).end('Chyba'));
    await new Promise(done => broken.listen(port, '127.0.0.1', done));
    try {
      for (let i = 0; i < 2; i++) {
        const page = await context.newPage();
        await page.goto(app.url);
        await expect(page.getByRole('heading', { name: 'Trénink na přijímačky' })).toBeVisible();
        await page.close();
      }
    } finally {
      broken.closeAllConnections();
      await new Promise(done => broken.close(done));
    }
  });
});
