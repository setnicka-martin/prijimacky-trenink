import { expect, test } from '@playwright/test';
import { modules } from '../js/modules.js';
import { openTask, openWithProgress, readProgress, star } from './helpers.js';

const TYPE = modules[0].taskTypes.find(type => type.id === 'shared-work');

test('průvodce dovede dítě k výsledku a lekce pak dá stejnou úlohu s jinými čísly', async ({ page }) => {
  const button = name => page.getByRole('button', { name, exact: true });
  // Tlačítka průvodce začnou reagovat až 500 ms po zobrazení.
  const press = async name => {
    await expect(button(name)).toBeVisible();
    await page.clock.fastForward(500);
    await button(name).click();
  };
  const write = async value => {
    await page.getByRole('textbox').fill(String(value));
    await button('Zkontrolovat').click();
  };
  // Zobrazená úloha je v historii poslední.
  const getShown = async () => JSON.parse(JSON.parse(await readProgress(page)).seen[TYPE.id][0].at(-1));

  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
  await openWithProgress(page, { version: 2, stars: {}, days: {}, seen: {} });
  await openTask(page, 'Společná práce', 'Lehká');
  const parameters = await getShown();
  const steps = TYPE.buildGuide(0, parameters);
  await press('Ukaž mi, jak na to');

  const [, wrong] = steps[0].choices;
  await press(wrong.text);
  await expect(page.getByRole('status')).toHaveText(wrong.reason);

  let hasMistake = false;
  for (const { question, choices, calculations } of steps) {
    await expect(page.locator('main h3')).toHaveText(question);
    await press(choices[0].text);
    for (const { result } of calculations) {
      if (!hasMistake) {
        await write(result + 1);
        await expect(page.getByRole('status')).toContainText('je moc, zkus menší číslo.');
        hasMistake = true;
      }
      await write(result);
    }
  }
  await expect(page.getByRole('heading', { name: 'Máš to! Zkouška vyšla a úloha je vyřešená.' })).toBeVisible();
  await expect(page.locator('.steps details')).toHaveCount(steps.length);

  await press('Zkusit další úlohu');
  await expect(button('Zkontrolovat')).toBeVisible();
  const next = await getShown();
  expect(next).not.toEqual(parameters);
  expect([next.theme, next.ask]).toEqual([parameters.theme, parameters.ask]);
  expect(JSON.parse(await readProgress(page)).firstAttempts).toBeUndefined();
});

test('po přeskočení jde průvodce otevřít v nové lekci přeskočeného tématu', async ({ page }) => {
  const press = async name => {
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
    await page.clock.fastForward(500);
    await page.getByRole('button', { name, exact: true }).click();
  };
  await page.clock.install({ time: new Date('2027-01-10T16:00:00+01:00') });
  await openWithProgress(page, { version: 2, stars: { [TYPE.id]: [star(1, '2027-01-17'), star(0), star(0)] }, days: {}, seen: {} });
  await openTask(page, 'Společná práce', 'Střední');
  await press('Teď přeskočit, chci jiné téma');
  await expect(page.getByText('Zítra se vrátí. Nerozumíš mu?', { exact: true })).toBeVisible();
  await press('Ukaž mi, jak na to');
  const parameters = JSON.parse(JSON.parse(await readProgress(page)).seen[TYPE.id][1].at(-1));
  await expect(page.locator('main h3')).toHaveText(TYPE.buildGuide(1, parameters)[0].question);
});
