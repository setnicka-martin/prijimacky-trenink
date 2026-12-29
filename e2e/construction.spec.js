import { expect, test } from '@playwright/test';
import { modules } from '../js/modules.js';
import { button, compose, finish, press } from './construction-helpers.js';
import { openTask, openWithProgress, readProgress, star } from './helpers.js';

const TYPE = modules[0].taskTypes.find(type => type.id === 'construction');
const read = async page => JSON.parse(await readProgress(page));
const getTask = async (page, level) => TYPE.build(level, JSON.parse((await read(page)).seen[TYPE.id][level].at(-1)));

test('rýsování v lehké: náhled nic neprozradí, první chyba se počítá hned a tři úlohy splní lekci', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
  await openWithProgress(page, { version: 2, stars: {}, days: {}, seen: {} });
  await openTask(page, TYPE.title, 'Lehká');

  // Chyba se počítá až po Zkontrolovat. Úloha se dá dokončit, řada ale začne znovu.
  const task = await getTask(page, 0);
  const [, wrong] = task.getStep([]).choices;
  await expect(button(page, 'Zkontrolovat')).toBeDisabled();
  await button(page, wrong.text).click();
  await expect(page.getByRole('status')).toHaveText('');
  expect((await read(page)).firstAttempts).toBeUndefined();
  await press(page, 'Zkontrolovat');
  await expect(page.getByRole('status')).toHaveText(wrong.reason);
  expect((await read(page)).firstAttempts[TYPE.id][0]).toEqual([false]);
  await finish(page, task);
  await expect(page.getByRole('heading', { name: 'Tentokrát chybně' })).toBeVisible();
  await expect(page.getByText(/^Správně v řadě 0 ze 3/)).toBeVisible();

  for (let i = 0; i < 3; i++) {
    await press(page, 'Další úloha');
    await finish(page, await getTask(page, 0));
    await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
  }
  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
  const saved = await read(page);
  expect(saved.firstAttempts[TYPE.id][0]).toEqual([false, true, true, true]);
  expect(saved.stars[TYPE.id][0].color).toBe(1);
});

test('rýsování ve střední: dítě větu složí ze slov, prohlédne si náhled a potvrdí ho', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
  await openWithProgress(page, { version: 2, stars: { [TYPE.id]: [star(1, '2027-01-17'), star(0), star(0)] }, days: {}, seen: {} });
  await openTask(page, TYPE.title, 'Střední');
  const task = await getTask(page, 1);
  const step = task.getStep([]);
  await compose(page, step, step.help);
  await expect(page.locator('main .step svg')).toHaveCount(1);
  expect(await page.locator('main .step').innerHTML()).toContain('#5a6380');
  await finish(page, task);
  await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
  expect((await read(page)).firstAttempts[TYPE.id][1]).toEqual([true]);
});
