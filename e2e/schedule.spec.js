import { expect, test } from '@playwright/test';
import { DEFAULT_SCHEDULE } from '../js/schedule.js';
import { taskTypes } from '../js/tasks/clock.js';
import { answerClock, openTask, openWithProgress, readProgress } from './helpers.js';

test('vlastní rozvrh se uloží, použije v lekci a zůstane i s hvězdou', async ({ page }) => {
  const schedule = `${DEFAULT_SCHEDULE}16:30 plavání\n`;
  const type = taskTypes.find(({ id }) => id === 'activity-digital');
  const field = page.getByRole('textbox', { name: 'Rozvrh dne' });
  await openWithProgress(page, { version: 2, module: 'clock', stars: {}, days: {}, seen: {} }, 'clock');
  await page.getByRole('button', { name: 'Nastavení' }).click();
  await expect(field).toHaveValue(DEFAULT_SCHEDULE);
  await field.fill(schedule);
  await page.getByRole('button', { name: 'Uložit rozvrh' }).click();
  await expect(page.getByRole('alert')).toHaveText('Rozvrh je uložený.');

  await page.getByRole('button', { name: 'Zpět na přehled' }).click();
  await openTask(page, type.title, 'Lehká');
  for (let i = 0; i < 3; i++) {
    if (i > 0) await page.getByRole('button', { name: 'Další úloha' }).click();
    await answerClock(page, type, 0, true);
  }
  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: type.title }).getByLabel('Lehká: bronzová')).toBeVisible();
  expect(JSON.parse(await readProgress(page, 'clock')).schedule).toBe(schedule);
  await page.getByRole('button', { name: 'Nastavení' }).click();
  await expect(field).toHaveValue(schedule);
});
