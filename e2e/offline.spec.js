import { cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { star, writeProgress } from './helpers.js';
import { startServer } from './server.js';

const APP_FILES = ['index.html', 'style.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'sw.js', 'js'];

test.use({ serviceWorkers: 'allow' });

test('aplikace běží offline a po spuštění online má novou verzi', async ({ context }, testInfo) => {
  const root = testInfo.outputPath('aplikace');
  for (const file of APP_FILES) await cp(file, join(root, file), { recursive: true });
  let server = await startServer(root, 0);
  const url = `http://127.0.0.1:${server.port}/prijimacky-trenink/`;

  try {
    let page = await context.newPage();
    await page.goto(url);
    await writeProgress(page, JSON.stringify({
      version: 2, stars: { 'order-of-operations': [star(1, '2027-01-17'), star(0), star(0)] }, days: {}, seen: {},
    }));
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));

    await server.stop();
    await page.close();
    page = await context.newPage();
    await page.goto(url);
    await expect(page.getByRole('button', { name: 'Další lekce' })).toBeVisible();
    await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(1);

    const script = join(root, 'js/app.js');
    const code = await readFile(script, 'utf8');
    await writeFile(script, code.replace("button('Další lekce'", "button('Trénink z nové verze'"));
    server = await startServer(root, server.port);
    // Nová stránka jako při spuštění aplikace, ve stejné by Chrome vzal starý skript z paměti.
    await page.close();
    page = await context.newPage();
    await page.goto(url);
    await expect(page.getByRole('button', { name: 'Trénink z nové verze' })).toBeVisible();
    await expect.poll(() => page.evaluate(async () => (await caches.match('js/app.js')).text()))
      .toContain('Trénink z nové verze');

    await server.stop();
    await page.close();
    page = await context.newPage();
    await page.goto(url);
    await expect(page.getByRole('button', { name: 'Trénink z nové verze' })).toBeVisible();
    await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(1);
  } finally {
    await server.stop();
  }
});
