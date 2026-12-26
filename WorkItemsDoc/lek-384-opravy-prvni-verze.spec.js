import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import {
  answer, backToOverview, chooseFile, completeLesson, openTask, readProgress, star, usePracticeTypes, writeProgress,
} from '../e2e/helpers.js';
import { startServer } from '../e2e/server.js';

const IMPORTED = {
  version: 2,
  stars: { 'practice-2': [star(1, '2027-01-17'), star(0), star(0)] },
  days: { '2027-01-09': 2 },
  seen: { 'practice-2': [['{"number":3}'], [], []] },
};

test.describe('dvě okna', () => {
  async function openWindow(context) {
    const page = await context.newPage();
    await usePracticeTypes(page);
    await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
    await page.goto('./');
    return page;
  }

  async function importProgress(page) {
    await chooseFile(page, { name: 'postup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(IMPORTED)) });
    await page.getByRole('button', { name: 'Nahradit postup' }).click();
    await expect(page.getByRole('button', { name: 'Další lekce' })).toBeVisible();
  }

  test('lekce ve starším okně zachová postup načtený v druhém', async ({ context }) => {
    const older = await openWindow(context);
    const newer = await openWindow(context);
    await importProgress(newer);
    await openTask(older, 'Cvičný typ 1', 'Lehká');
    expect(JSON.parse(await readProgress(older)).stars).toEqual(IMPORTED.stars);
    await completeLesson(older);
    const saved = JSON.parse(await readProgress(older));
    expect(saved.stars['practice-2']).toEqual(IMPORTED.stars['practice-2']);
    expect(saved.stars['practice-1'][0].color).toBe(1);
    expect(saved.days).toEqual({ '2027-01-09': 2, '2027-01-10': 1 });
    expect(saved.seen['practice-2']).toEqual(IMPORTED.seen['practice-2']);
  });

  test('postup načtený uprostřed lekce ve starším okně zůstane', async ({ context }) => {
    const older = await openWindow(context);
    const newer = await openWindow(context);
    await openTask(older, 'Cvičný typ 1', 'Lehká');
    await answer(older, true);
    await older.getByRole('button', { name: 'Další úloha' }).click();
    await answer(older, true);
    await older.getByRole('button', { name: 'Další úloha' }).click();
    await importProgress(newer);
    await answer(older, true);
    const saved = JSON.parse(await readProgress(older));
    expect(saved.stars['practice-2']).toEqual(IMPORTED.stars['practice-2']);
    expect(saved.stars['practice-1'][0].color).toBe(1);
    await backToOverview(older);
    await expect(older.getByLabel('Lehká: bronzová')).toHaveCount(2);
  });

  test('uložení do souboru ve starším okně obsahuje postup z druhého', async ({ context }, testInfo) => {
    const older = await openWindow(context);
    const newer = await openWindow(context);
    await importProgress(newer);
    const downloading = older.waitForEvent('download');
    await older.getByRole('button', { name: 'Uložit postup do souboru' }).click();
    const path = testInfo.outputPath('postup.json');
    await (await downloading).saveAs(path);
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(IMPORTED);
  });

  test('porovnání před nahrazením ve starším okně ukáže postup z druhého', async ({ context }) => {
    const older = await openWindow(context);
    const newer = await openWindow(context);
    await importProgress(newer);
    await chooseFile(older, { name: 'postup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(IMPORTED)) });
    await expect(older.locator('.panel').filter({ hasText: 'V tomto zařízení' })).toContainText('1 hvězda');
  });

  // V postupu ze souboru chybí bronz v Lehké, Střední je s ním zamčená.
  const lockedStarts = {
    'rozdělaná lekce': async (older, load) => {
      await openTask(older, 'Cvičný typ 1', 'Střední');
      await load();
    },
    'lekce z dřív otevřeného výběru obtížnosti': async (older, load) => {
      await older.getByRole('button', { name: 'Cvičný typ 1' }).click();
      await load();
      await older.getByRole('button', { name: /^Střední/ }).click();
    },
  };

  for (const [name, startLesson] of Object.entries(lockedStarts)) {
    test(`${name} v obtížnosti, kterou načtený postup zamkne, řekne důvod`, async ({ context }) => {
      const older = await openWindow(context);
      await writeProgress(older, JSON.stringify({
        version: 2, stars: { 'practice-1': [star(1, '2027-01-17'), star(0), star(0)] }, days: {}, seen: {},
      }));
      await older.reload();
      const newer = await openWindow(context);
      await startLesson(older, () => importProgress(newer));
      await completeLesson(older);
      await expect(older.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
      await expect(older.getByText('Zamčeno: nejdřív získej bronz v obtížnosti Lehká.')).toBeVisible();
      const saved = JSON.parse(await readProgress(older));
      expect(saved.stars).toEqual({ ...IMPORTED.stars, 'practice-1': [star(0), star(0), star(0)] });
      expect(saved.days).toEqual({ '2027-01-09': 2, '2027-01-10': 1 });
    });
  }

  test('postup, který starší okno nepřečte, zůstane beze změny', async ({ context }) => {
    const older = await openWindow(context);
    await openTask(older, 'Cvičný typ 1', 'Lehká');
    await writeProgress(older, '{"version": 3}');
    await answer(older, true);
    await expect(older.getByRole('heading', { name: 'Uložený postup nejde přečíst' })).toBeVisible();
    expect(await readProgress(older)).toBe('{"version": 3}');
  });
});

test.describe('nespolehlivé připojení', () => {
  test.use({ serviceWorkers: 'allow' });

  const APP_FILES = ['index.html', 'style.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'sw.js', 'js'];
  const STATE = {
    version: 2, stars: { 'order-of-operations': [star(1, '2027-01-17'), star(0), star(0)] }, days: {}, seen: {},
  };

  async function install(context, testInfo, prepare = () => {}) {
    const root = testInfo.outputPath('aplikace');
    for (const file of APP_FILES) await cp(file, join(root, file), { recursive: true });
    await prepare(root);
    const server = await startServer(root, 0);
    const url = `http://127.0.0.1:${server.port}/prijimacky-trenink/`;
    const page = await context.newPage();
    await page.goto(url);
    await writeProgress(page, JSON.stringify(STATE));
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
    await page.close();
    await server.stop();
    return { root, port: server.port, url };
  }

  // Nová verze, ve které app.js potřebuje nový export ze state.js.
  async function createNewVersion(root) {
    const app = join(root, 'js/app.js');
    const state = join(root, 'js/state.js');
    await writeFile(app, (await readFile(app, 'utf8'))
      .replace('import { exportState,', 'import { BUTTON, exportState,')
      .replace("button('Další lekce'", 'button(BUTTON'));
    await writeFile(state, `${await readFile(state, 'utf8')}\nexport const BUTTON = 'Trénink z nové verze';\n`);
    const index = join(root, 'index.html');
    await writeFile(index, (await readFile(index, 'utf8')).replace('<title>', '<title>Nová verze: '));
  }

  // Nová verze, ve které app.js bere popisek tlačítka z přidaného souboru.
  async function addButtonFile(root, app, name, text) {
    await writeFile(join(root, 'js/app.js'), `import { ${name} } from './button.js';\n${app}`
      .replace("button('Další lekce'", `button(${name}`));
    await writeFile(join(root, 'js/button.js'), `export const ${name} = '${text}';\n`);
  }

  function listButtonFile(worker) {
    return worker.replace("'js/app.js',", "'js/app.js',\n  'js/button.js',");
  }

  async function listen(port, handler) {
    const server = createServer(handler);
    await new Promise(done => server.listen(port, '127.0.0.1', done));
    return () => new Promise(done => {
      server.close(done);
      server.closeAllConnections();
    });
  }

  async function expectButton(context, url, name) {
    const page = await context.newPage();
    await page.goto(url);
    await expect(page.getByRole('button', { name })).toBeVisible();
    await expect(page.getByLabel('Lehká: bronzová')).toHaveCount(1);
    await page.close();
  }

  test('když server neodpovídá, spustí se uložená kopie', async ({ context }, testInfo) => {
    const { port, url } = await install(context, testInfo);
    const stop = await listen(port, () => {});
    try {
      const started = Date.now();
      await expectButton(context, url, 'Další lekce');
      expect(Date.now() - started).toBeLessThan(10_000);
    } finally {
      await stop();
    }
  });

  test('nová verze s novým souborem běží po jednom spuštění i offline', async ({ context }, testInfo) => {
    const { root, port, url } = await install(context, testInfo);
    const worker = join(root, 'sw.js');
    await addButtonFile(root, await readFile(join(root, 'js/app.js'), 'utf8'), 'BUTTON', 'Trénink z nové verze');
    await writeFile(worker, listButtonFile(await readFile(worker, 'utf8')));
    const server = await startServer(root, port);
    try {
      await expectButton(context, url, 'Trénink z nové verze');
    } finally {
      await server.stop();
    }
    await expectButton(context, url, 'Trénink z nové verze');
  });

  test('verze s odebraným souborem se ukáže při druhém spuštění, do té doby běží celá předchozí', async ({ context }, testInfo) => {
    const importLine = "import './extra.js';\n";
    const listLine = "  'js/extra.js',\n";
    const { root, port, url } = await install(context, testInfo, async folder => {
      const app = join(folder, 'js/app.js');
      const worker = join(folder, 'sw.js');
      await writeFile(app, importLine + await readFile(app, 'utf8'));
      await writeFile(join(folder, 'js/extra.js'), 'export {};\n');
      await writeFile(worker, (await readFile(worker, 'utf8')).replace(/ {2}'js\/app\.js',\r?\n/, line => line + listLine));
    });
    const app = join(root, 'js/app.js');
    const worker = join(root, 'sw.js');
    await writeFile(app, (await readFile(app, 'utf8')).replace(importLine, ''));
    await writeFile(worker, (await readFile(worker, 'utf8')).replace(listLine, ''));
    await rm(join(root, 'js/extra.js'));
    await createNewVersion(root);
    const server = await startServer(root, port);
    try {
      const page = await context.newPage();
      await page.goto(url);
      await expect(page.getByRole('button', { name: 'Další lekce' })).toBeVisible();
      // Nový sw.js se instaluje až po zobrazení stránky.
      await expect.poll(() => page.evaluate(async () => (await caches.match('js/state.js')).text())).toContain('nové verze');
      await page.close();
      await expectButton(context, url, 'Trénink z nové verze');
    } finally {
      await server.stop();
    }
    await expectButton(context, url, 'Trénink z nové verze');
  });

  test('soubor přidaný, odebraný a znovu přidaný s jiným obsahem se vezme z nové verze', async ({ context }, testInfo) => {
    const { root, port, url } = await install(context, testInfo);
    const app = await readFile(join(root, 'js/app.js'), 'utf8');
    const worker = await readFile(join(root, 'sw.js'), 'utf8');
    const server = await startServer(root, port);
    try {
      await addButtonFile(root, app, 'BUTTON', 'Trénink z verze 2');
      await updateWorker(context, url, 'Trénink z verze 2', root, listButtonFile(worker));

      await writeFile(join(root, 'js/app.js'), app);
      await rm(join(root, 'js/button.js'));
      await updateWorker(context, url, 'Trénink z verze 2', root, worker);
      await expectButton(context, url, 'Další lekce');

      await addButtonFile(root, app, 'LABEL', 'Trénink z verze 4');
      await updateWorker(context, url, 'Trénink z verze 4', root, listButtonFile(worker));
    } finally {
      await server.stop();
    }
    await expectButton(context, url, 'Trénink z verze 4');
  });

  test('přidaný soubor, který další verze změní, se obnoví i bez instalace nového sw.js', async ({ context }, testInfo) => {
    const { root, port, url } = await install(context, testInfo);
    const app = await readFile(join(root, 'js/app.js'), 'utf8');
    // sw.js zůstává původní, jako když se nový nestihne nainstalovat.
    await addButtonFile(root, app, 'BUTTON', 'Trénink z verze 2');
    let server = await startServer(root, port);
    try {
      await expectButton(context, url, 'Trénink z verze 2');
      await server.stop();
      await expectButton(context, url, 'Trénink z verze 2');

      await addButtonFile(root, app, 'LABEL', 'Trénink z verze 3');
      server = await startServer(root, port);
      await expectButton(context, url, 'Trénink z verze 3');
    } finally {
      await server.stop();
    }
    await expectButton(context, url, 'Trénink z verze 3');
  });

  // Spustí aplikaci s dosavadním sw.js a pak nainstaluje nový. Vydaný dřív by ho Chrome mohl nainstalovat už před spuštěním.
  async function updateWorker(context, url, name, root, worker) {
    const page = await context.newPage();
    await page.goto(url);
    await expect(page.getByRole('button', { name })).toBeVisible();
    await writeFile(join(root, 'sw.js'), worker);
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    });
    await expect.poll(() => page.evaluate(async () => {
      const { installing, waiting } = await navigator.serviceWorker.ready;
      return installing === null && waiting === null;
    })).toBe(true);
    await page.close();
  }

  test('adresa s parametrem má po vydání novou verzi celou, online i offline', async ({ context }, testInfo) => {
    const { root, port, url } = await install(context, testInfo);
    const address = `${url}?odkaz=1`;
    let server = await startServer(root, port);
    try {
      await expectButton(context, address, 'Další lekce');
      await server.stop();
      await createNewVersion(root);
      server = await startServer(root, port);
      await expectNewVersion(context, address);
    } finally {
      await server.stop();
    }
    await expectNewVersion(context, address);
  });

  test('stránka uložená první verzí pod adresou s parametrem nenahradí novou', async ({ context }, testInfo) => {
    const { root, port, url } = await install(context, testInfo);
    const server = await startServer(root, port);
    try {
      const page = await context.newPage();
      await page.goto(url);
      // sw.js první verze ukládal stránku pod každou adresou, se kterou se otevřela.
      await page.evaluate(async () => {
        const cache = await caches.open('prijimacky-trenink');
        await cache.put('./?odkaz=1', await cache.match('./'));
      });
      await page.close();
      await createNewVersion(root);
      await expectNewVersion(context, url);
      await expectNewVersion(context, `${url}?odkaz=1`);
    } finally {
      await server.stop();
    }
    await expectNewVersion(context, url);
  });

  async function expectNewVersion(context, address) {
    const page = await context.newPage();
    await page.goto(address);
    await expect(page.getByRole('button', { name: 'Trénink z nové verze' })).toBeVisible();
    await expect(page).toHaveTitle(/^Nová verze/);
    await page.close();
  }

  const failures = {
    'spadne': (request, response) => request.socket.destroy(),
    'spadne uprostřed souboru': (request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Content-Length': 100_000 });
      response.write('export const x = 1;', () => request.socket.destroy());
    },
    'se zasekne uprostřed souboru': (request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Content-Length': 100_000 });
      response.write('export const x = 1;');
    },
  };

  for (const [name, fail] of Object.entries(failures)) {
    test(`když spojení při stahování nové verze ${name}, zůstane celá předchozí`, async ({ context }, testInfo) => {
      const { root, port, url } = await install(context, testInfo);
      await createNewVersion(root);
      const inner = await startServer(root, 0);
      // Vše kromě state.js se stáhne.
      const stop = await listen(port, async (request, response) => {
        if (request.url.endsWith('js/state.js')) return fail(request, response);
        const answered = await fetch(`http://127.0.0.1:${inner.port}${request.url}`);
        response.writeHead(answered.status, { 'Content-Type': answered.headers.get('content-type') ?? 'text/plain' });
        response.end(Buffer.from(await answered.arrayBuffer()));
      });
      try {
        await expectButton(context, url, 'Další lekce');
      } finally {
        await stop();
        await inner.stop();
      }
      await expectButton(context, url, 'Další lekce');

      const server = await startServer(root, port);
      try {
        await expectButton(context, url, 'Trénink z nové verze');
      } finally {
        await server.stop();
      }
      await expectButton(context, url, 'Trénink z nové verze');
    });
  }
});
