import { expect, test } from '@playwright/test';
import {
  chooseFile, openTask, openWithProgress, readProgress, saveScreenshot, star, usePracticeTypes,
} from '../e2e/helpers.js';
import { PARAMETERS_VERSION } from '../js/lesson.js';
import { taskTypes } from '../js/tasks/index.js';
import { createRandom } from '../test/random.js';

const NEW_IDS = ['coin-sums', 'direct-proportion', 'perimeter', 'smallest-number', 'cube-solids'];
const OLD_IDS = [
  'order-of-operations', 'digit-counting', 'column-chart', 'fraction-of-number',
  'grid-area', 'time-word-problem', 'figure-sequence', 'shared-work',
];
const LEVEL_NAMES = ['Lehká', 'Střední', 'Úroveň zkoušky'];
const NOW = new Date('2027-01-10T16:00:00+01:00');
const EMPTY = { version: 2, stars: {}, days: {}, seen: {} };

// Od každého druhu úloha s nejdelším textem ze 100 vylosovaných.
const TASKS = NEW_IDS.map(id => taskTypes.find(type => type.id === id)).flatMap(type => [0, 1, 2].flatMap(level => {
  const random = createRandom(3);
  const longest = {};
  for (let i = 0; i < 100; i++) {
    const parameters = type.drawParameters(level, random);
    const { text, solution, questions } = type.build(level, parameters);
    const { length } = JSON.stringify([text, solution, questions.map(question => question.label)]);
    if (length > (longest[parameters.kind]?.length ?? 0)) longest[parameters.kind] = { type, level, parameters, questions, length };
  }
  return Object.values(longest);
}));

test('nová témata mají 30 druhů zadání', () => {
  expect(TASKS).toHaveLength(30);
});

for (const { type, level, parameters, questions } of TASKS) {
  test(`${type.title}, ${LEVEL_NAMES[level]}, druh ${parameters.kind}: vejde se na šířku a správná odpověď se uzná`, async ({ page }, testInfo) => {
    await page.route('**/js/tasks/index.js', route => route.fulfill({
      contentType: 'text/javascript; charset=utf-8',
      body: `import * as type from './${type.id}.js';
        export const taskTypes = [{ ...type, drawParameters: () => (${JSON.stringify(parameters)}) }];`,
    }));
    await openWithProgress(page, { ...EMPTY, stars: { [type.id]: [star(1), star(1), star(1)] } });
    await openTask(page, type.title, LEVEL_NAMES[level]);
    const name = `druh-${type.id}-${level}-${parameters.kind}`;
    await saveScreenshot(page, testInfo, name);
    const inputs = await page.getByRole('textbox').all();
    if (inputs.length === 0) await page.getByRole('radio').nth(questions[0].choices.indexOf(questions[0].answer)).check();
    for (const [i, input] of inputs.entries()) await input.fill(String(questions[i].answer));
    await page.getByRole('button', { name: 'Zkontrolovat' }).click();
    await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
    await saveScreenshot(page, testInfo, `${name}-postup`);
  });
}

test('dítě se všemi bronzy: nic nezmizí, stříbro čeká a Další lekce začne novými tématy', async ({ page }) => {
  await page.clock.install({ time: NOW });
  const stars = Object.fromEntries(OLD_IDS.map(id => [id, Array(3).fill(star(1, '2027-01-10'))]));
  await openWithProgress(page, { ...EMPTY, stars, money: 500 });
  await expect(page.getByRole('button', { name: 'Šatník 500 mincí' })).toBeVisible();
  expect(JSON.parse(await readProgress(page)).stars).toEqual(stars);
  await page.getByRole('button', { name: 'Obsah ve čtvercové síti' }).click();
  await expect(page.getByRole('button', { name: /^Lehká/ })).toContainText(
    'Hvězda se teď nezmění, stříbro jde získat, až bude mít obtížnost Lehká bronz ve všech tématech.');
  await page.reload();
  await page.getByRole('button', { name: 'Další lekce' }).click();
  await expect(page.getByRole('heading', { name: 'Částky z mincí' })).toBeVisible();
  await expect(page.getByText('Obtížnost: Lehká')).toBeVisible();
});

test('rozdělaná lekce se přenese souborem, neplatná se odmítne', async ({ page }) => {
  await usePracticeTypes(page);
  await page.clock.install({ time: NOW });
  const lesson = {
    parametersVersion: PARAMETERS_VERSION, typeId: 'practice-2', level: 0, isNext: false, answered: 1, day: '2027-01-10',
    queue: [{ parameters: { number: 4 }, key: '{"number":4}' }, null],
  };
  const file = value => ({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...EMPTY, lessons: [value] })) });
  await page.goto('./');
  for (const invalid of [{ queue: [] }, { parametersVersion: undefined }]) {
    await page.reload();
    await chooseFile(page, file({ ...lesson, ...invalid }));
    await expect(page.getByRole('alert')).toHaveText('Soubor neobsahuje platný postup, nic se nezměnilo.');
  }
  await chooseFile(page, file(lesson));
  await page.getByRole('button', { name: 'Nahradit postup' }).click();
  await openTask(page, 'Cvičný typ 2', 'Lehká');
  await expect(page.getByText(/^Splněno 1 ze 3/)).toBeVisible();
  await expect(page.getByText('Cvičná úloha 2, obtížnost 0, zadání 4')).toBeVisible();
});

test('úloha, která nejde sestavit, se zahodí i se stejnou verzí a lekce začne znovu', async ({ page }) => {
  await page.clock.install({ time: NOW });
  await openWithProgress(page, { ...EMPTY, lessons: [{
    parametersVersion: PARAMETERS_VERSION, typeId: 'digit-counting', level: 0, isNext: true, answered: 1, day: '2027-01-10',
    queue: [{ parameters: { digit: 3, last: 50 }, key: 'x' }, null],
  }] });
  await openTask(page, 'Počítání číslic', 'Lehká');
  await expect(page.getByText('Splněno 0 ze 3 · zbývají 3 · zodpovězeno 0')).toBeVisible();
});
