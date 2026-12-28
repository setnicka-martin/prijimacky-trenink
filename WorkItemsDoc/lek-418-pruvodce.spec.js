import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { PARAMETERS_VERSION } from '../js/lesson.js';
import { modules } from '../js/modules.js';
import { openTask, openWithProgress, readProgress, saveScreenshot, star, writeProgress } from '../e2e/helpers.js';

const NOW = new Date('2027-01-10T16:00:00+01:00');
const LEVELS = ['Lehká', 'Střední', 'Úroveň zkoušky'];
const TYPE = modules[0].taskTypes.find(type => type.id === 'shared-work');
const STARS = { 'shared-work': [star(1, '2027-01-10'), star(1, '2027-01-10'), star(0)] };
const EMPTY = { version: 2, stars: STARS, days: {}, seen: {} };
// Polovina, třetina i obě otázky lehké obtížnosti.
const SAMPLES = [
  [0, { theme: 1, ask: 'pieces', minutes: 5, pieces: 10, times: 4 }],
  [0, { theme: 0, ask: 'minutes', minutes: 5, pieces: 10, times: 4 }],
  [1, { theme: 1, minutes: 10, parts: 3, unit: 10, times: 4 }],
  [2, { theme: 0, minutes: 10, times: 3, parts: 2, unit: 50, slow: 50, split: 5, count: 12 }],
];
const button = (page, name) => page.getByRole('button', { name, exact: true });
const rows = page => page.locator('.steps details');
const field = page => page.getByRole('textbox');
const saved = async page => JSON.parse(await readProgress(page));

// Klepnutí na tlačítko, které začne reagovat 500 ms po zobrazení.
const press = async (page, name) => {
  await expect(button(page, name)).toBeVisible();
  await page.clock.fastForward(500);
  await button(page, name).click();
};
const write = async (page, value) => {
  await field(page).fill(String(value));
  await button(page, 'Zkontrolovat').click();
};
// Celý krok správně, i s výpočty.
const pass = async (page, step) => {
  await press(page, step.choices[0].text);
  for (const { result } of step.calculations) await write(page, result);
};
// Zobrazená úloha je v historii poslední.
const getShown = async (page, level) => JSON.parse((await saved(page)).seen['shared-work'][level].at(-1));
const answer = async (page, level, isCorrect) => {
  const { questions } = TYPE.build(level, await getShown(page, level));
  for (const [i, question] of questions.entries()) await page.getByRole('textbox').nth(i).fill(String(question.answer + (isCorrect ? 0 : 1)));
  await button(page, 'Zkontrolovat').click();
};
// Otevře průvodce danou úlohou v rozdělané lekci.
const openGuide = async (page, level, parameters) => {
  const task = { parameters, key: JSON.stringify(parameters) };
  await openWithProgress(page, { ...EMPTY, lessons: [{
    typeId: TYPE.id, level, isNext: false, queue: [task, null, null], answered: 1, day: '2027-01-10', parametersVersion: PARAMETERS_VERSION }] });
  await openTask(page, 'Společná práce', LEVELS[level]);
  await press(page, 'Ukaž mi, jak na to');
  return TYPE.buildGuide(level, parameters);
};

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
  await openWithProgress(page, EMPTY);
});

for (const [level, parameters] of SAMPLES) {
  const name = [LEVELS[level], parameters.ask].filter(Boolean).join(', ');
  test(`${name}: průvodce od začátku do konce, každá špatná volba i výpočet`, async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const steps = await openGuide(page, level, parameters);
    const prefix = `lek-418-${level}${parameters.ask === 'minutes' ? 'm' : ''}`;
    for (const [i, step] of steps.entries()) {
      const shot = `${prefix}-${String(i + 1).padStart(2, '0')}`;
      await expect(page.locator('main h3')).toHaveText(step.question);
      await expect(rows(page)).toHaveCount(i);
      if (i > 0) {
        await expect(rows(page).last().locator('summary')).toHaveText(`✓ ${steps[i - 1].known.join(': ')}`);
        // Stránka se posunula na nový krok, nad ním je vidět řádek předchozího.
        const { top, isAtEnd } = await rows(page).last().evaluate(node => ({
          top: node.getBoundingClientRect().top, isAtEnd: innerHeight + scrollY >= document.documentElement.scrollHeight - 1 }));
        expect(top).toBeGreaterThanOrEqual(-1);
        if (!isAtEnd) expect(top).toBeLessThanOrEqual(1);
      }
      await saveScreenshot(page, testInfo, shot);
      const [right, ...wrongs] = step.choices;
      for (const [j, wrong] of wrongs.entries()) {
        await press(page, wrong.text);
        await expect(page.getByRole('status')).toHaveText(wrong.reason);
        await expect(page.getByRole('status')).toBeInViewport();
        await saveScreenshot(page, testInfo, `${shot}-x${j + 1}`);
      }
      await press(page, right.text);
      for (const [j, { expression, result }] of step.calculations.entries()) {
        await expect(page.locator('main .question label')).toHaveText(`${expression} =`);
        await expect(page.locator('main').getByText(right.reason).last()).toBeVisible();
        await write(page, result + 1);
        await expect(page.getByRole('status')).toContainText('je moc, zkus menší číslo.');
        await saveScreenshot(page, testInfo, `${shot}-v${j + 1}`);
        await write(page, result);
      }
      if (step.calculations.length === 0) await expect(page.locator('.step > p.good')).toHaveText(right.reason);
    }
    await expect(page.getByText('Máš to!')).toBeVisible();
    await expect(rows(page)).toHaveCount(steps.length);
    await expect(page.locator('.steps h2')).toHaveText([...new Set(steps.map(step => step.part))]);
    await saveScreenshot(page, testInfo, `${prefix}-konec`);
    const state = await saved(page);
    expect(state.money).toBeUndefined();
    expect(state.firstAttempts).toBeUndefined();
    expect(state.stars).toEqual(STARS);

    await press(page, 'Zkusit další úlohu');
    const next = await getShown(page, level);
    expect(next).not.toEqual(parameters);
    expect([next.theme, next.ask]).toEqual([parameters.theme, parameters.ask]);
    await answer(page, level, true);
    expect((await saved(page)).firstAttempts['shared-work'][level]).toEqual([true]);
  });
}

test('výpočet: rada po první chybě, po druhé výsledek, neplatný zápis odeslat nejde', async ({ page }) => {
  const [level, parameters] = SAMPLES[0];
  const steps = await openGuide(page, level, parameters);
  await pass(page, steps[0]);
  await pass(page, steps[1]);
  await press(page, steps[2].choices[0].text);
  const submit = button(page, 'Zkontrolovat');
  await expect(submit).toBeDisabled();
  for (const text of ['', 'čtyři', '4,5', '-4', '4 krát']) {
    await field(page).fill(text);
    await expect(submit).toBeDisabled();
  }
  await write(page, 3);
  await expect(page.getByRole('status')).toHaveText('3 je málo, zkus větší číslo.');
  await expect(field(page)).toHaveValue('');
  await expect(field(page)).toBeFocused();
  await expect(submit).toBeDisabled();
  await field(page).fill('5');
  await field(page).press('Enter');
  await expect(page.getByRole('status')).toHaveText('Vyjde 20 : 5 = 4.');
  await expect(field(page)).toHaveCount(0);
  await press(page, 'Pokračovat');
  await expect(page.locator('main h3')).toHaveText(steps[3].question);
  await pass(page, steps[3]);
  // Mezery ani nuly na začátku nevadí. Nový výpočet má zase dva pokusy.
  await press(page, steps[4].choices[0].text);
  await write(page, 999999);
  await expect(page.getByRole('status')).toContainText('je moc, zkus menší číslo.');
  await write(page, ' 040 ');
  await expect(page.locator('main h3')).toHaveText(steps[5].question);
});

test('dva výpočty v jednom kroku, druhý po ukázaném výsledku prvního', async ({ page }) => {
  test.setTimeout(90_000);
  const [level, parameters] = SAMPLES[2];
  const steps = await openGuide(page, level, parameters);
  for (const step of steps.slice(0, -1)) await pass(page, step);
  const { choices, calculations: [first, second] } = steps.at(-1);
  await press(page, choices[0].text);
  await write(page, first.result + 1);
  await write(page, first.result + 1);
  await press(page, 'Pokračovat');
  await expect(page.locator('main .question label')).toHaveText(`${second.expression} =`);
  await write(page, second.result - 1);
  await expect(page.getByRole('status')).toContainText('je málo');
  await write(page, second.result);
  await expect(page.getByText('Máš to!')).toBeVisible();
});

test('hotový krok jde rozkliknout a zůstane rozkliknutý i u dalšího kroku', async ({ page }, testInfo) => {
  const [level, parameters] = SAMPLES[2];
  const steps = await openGuide(page, level, parameters);
  for (const step of steps.slice(0, 3)) await pass(page, step);
  const row = rows(page).nth(1);
  const { question, choices: [right] } = steps[1];
  await expect(row.getByText(question)).toBeHidden();
  await row.locator('summary').click();
  await expect(row.locator('svg').first()).toBeVisible();
  for (const text of [question, `✓ ${right.text}`, right.reason]) await expect(row.getByText(text, { exact: true })).toBeVisible();
  await saveScreenshot(page, testInfo, 'lek-418-rozkliknuty');
  await pass(page, steps[3]);
  await expect(row.getByText(question)).toBeVisible();
  await expect(rows(page)).toHaveCount(4);
});

test('rada, pole a tlačítko se vejdou nad klávesnici telefonu', async ({ page }) => {
  const [level, parameters] = SAMPLES[2];
  const steps = await openGuide(page, level, parameters);
  for (const step of steps.slice(0, 6)) await pass(page, step);
  await press(page, steps[6].choices[0].text);
  // Pole se samo neaktivuje, klávesnice by zakryla obrázek.
  await expect(field(page)).not.toBeFocused();
  await expect(button(page, 'Zkontrolovat')).toBeInViewport({ ratio: 0.95 });
  await write(page, 999);
  const height = await page.evaluate(() => document.querySelector('main form button').getBoundingClientRect().bottom
    - document.querySelector('main [role=status]').getBoundingClientRect().top);
  // Obrazovka vysoká 640 bodů a klávesnice kolem 300.
  expect(height).toBeLessThan(250);
});

test('ovládání klávesnicí: po volbě vede Tab do pole, po výpočtu do nového kroku', async ({ page }) => {
  const [level, parameters] = SAMPLES[0];
  const steps = await openGuide(page, level, parameters);
  for (const step of steps.slice(0, 2)) await pass(page, step);
  await page.clock.fastForward(500);
  await button(page, steps[2].choices[0].text).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(field(page)).toBeFocused();
  await page.keyboard.type('4');
  await page.keyboard.press('Enter');
  await expect(page.locator('main h3')).toHaveText(steps[3].question);
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.querySelector('.step').contains(document.activeElement) && document.activeElement.matches('summary, button'))).toBe(true);
});

test('tlačítko je pod Zkontrolovat a nad přeskočením, po správné odpovědi a u jiného tématu není', async ({ page }) => {
  await openTask(page, 'Společná práce', 'Lehká');
  const names = () => page.locator('main button').allTextContents();
  expect((await names()).slice(-3)).toEqual(['Zkontrolovat', 'Ukaž mi, jak na to', 'Teď přeskočit, chci jiné téma']);
  await answer(page, 0, false);
  expect((await names()).slice(-3)).toEqual(['Další úloha', 'Ukaž mi, jak na to', 'Teď přeskočit, chci jiné téma']);
  await press(page, 'Další úloha');
  await answer(page, 0, true);
  await expect(button(page, 'Ukaž mi, jak na to')).toHaveCount(0);
  await page.getByRole('button', { name: 'Zpět na přehled' }).click();
  await openTask(page, 'Pořadí operací', 'Lehká');
  await expect(button(page, 'Ukaž mi, jak na to')).toHaveCount(0);
});

test('průvodce po chybě: v opravném kole přijde stejná úloha s jinými čísly', async ({ page }) => {
  await openTask(page, 'Společná práce', 'Lehká');
  const parameters = await getShown(page, 0);
  await answer(page, 0, false);
  await press(page, 'Ukaž mi, jak na to');
  await expect(page.locator('main h3')).toHaveText(TYPE.buildGuide(0, parameters)[0].question);
  const { lessons } = await saved(page);
  const replaced = lessons[0].queue.at(-1).parameters;
  expect(replaced).not.toEqual(parameters);
  expect([replaced.theme, replaced.ask]).toEqual([parameters.theme, parameters.ask]);
  await press(page, 'Ukončit průvodce');
  await expect(page.getByText('Splněno 0 ze 3 · zbývají 3 · zodpovězeno 1')).toBeVisible();
  await answer(page, 0, true);
  await button(page, 'Další úloha').click();
  await answer(page, 0, true);
  await button(page, 'Další úloha').click();
  expect(await getShown(page, 0)).toEqual(replaced);
  await answer(page, 0, true);
  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
  // První pokusy zůstaly poctivé: chyba se průvodcem nesmazala.
  expect((await saved(page)).firstAttempts['shared-work'][0]).toEqual([false, true, true]);
});

test('zavření aplikace uprostřed průvodce: lekce pokračuje jinými čísly, průvodce začne znovu', async ({ page }) => {
  await openTask(page, 'Společná práce', 'Lehká');
  await answer(page, 0, true);
  await button(page, 'Další úloha').click();
  const parameters = await getShown(page, 0);
  await press(page, 'Ukaž mi, jak na to');
  await pass(page, TYPE.buildGuide(0, parameters)[0]);
  await page.reload();
  await openTask(page, 'Společná práce', 'Lehká');
  await expect(page.getByText('Splněno 1 ze 3 · zbývají 2 · zodpovězeno 1')).toBeVisible();
  expect(await getShown(page, 0)).not.toEqual(parameters);
  await press(page, 'Ukaž mi, jak na to');
  await expect(page.getByText('krok 1/5')).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
});

test('průvodce u první úlohy bez odpovědi nezaloží rozdělanou lekci', async ({ page }) => {
  await openTask(page, 'Společná práce', 'Lehká');
  const parameters = await getShown(page, 0);
  await press(page, 'Ukaž mi, jak na to');
  await page.getByRole('button', { name: 'Zpět na přehled' }).click();
  expect((await saved(page)).lessons).toBeUndefined();
  await openTask(page, 'Společná práce', 'Lehká');
  expect(await getShown(page, 0)).not.toEqual(parameters);
});

test('dvojí klepnutí nepřeskočí krok, výpočet ani nespustí průvodce znovu', async ({ page }) => {
  // Čas stojí, jinak by na pomalém počítači prodleva uplynula sama.
  await page.clock.pauseAt(new Date(NOW.getTime() + 60_000));
  const [level, parameters] = SAMPLES[0];
  const steps = await openGuide(page, level, parameters);
  const question = page.locator('main h3');
  await page.clock.fastForward(200);
  await button(page, steps[0].choices[0].text).click();
  await expect(question).toHaveText(steps[0].question);
  await press(page, steps[0].choices[0].text);
  await button(page, steps[1].choices[0].text).click();
  await expect(question).toHaveText(steps[1].question);
  // Po špatné volbě se tlačítka posunou, druhé klepnutí může trefit správnou volbu nebo ukončení.
  const [right, wrong] = steps[1].choices;
  await press(page, wrong.text);
  await page.clock.fastForward(200);
  await button(page, right.text).click();
  await button(page, 'Ukončit průvodce').click();
  await expect(question).toHaveText(steps[1].question);
  await expect(page.getByRole('status')).toHaveText(wrong.reason);
  await press(page, right.text);
  // Dvojí odeslání špatného výsledku je jedna chyba.
  await press(page, steps[2].choices[0].text);
  await button(page, 'Ukončit průvodce').click();
  await field(page).fill('9');
  await button(page, 'Zkontrolovat').dblclick();
  await field(page).press('Enter');
  await expect(page.getByRole('status')).toHaveText('9 je moc, zkus menší číslo.');
  await write(page, 9);
  await button(page, 'Pokračovat').click();
  await expect(page.getByRole('status')).toHaveText('Vyjde 20 : 5 = 4.');
  await press(page, 'Pokračovat');
  await expect(question).toHaveText(steps[3].question);
  await press(page, 'Ukončit průvodce');
  await button(page, 'Ukaž mi, jak na to').click();
  await expect(button(page, 'Zkontrolovat')).toBeVisible();
});

test('postup načtený v druhém okně průvodce nepřepíše', async ({ page }) => {
  await openTask(page, 'Společná práce', 'Lehká');
  await writeProgress(page, JSON.stringify({ ...EMPTY, money: 70 }));
  await press(page, 'Ukaž mi, jak na to');
  await expect(page.getByText('krok 1/5')).toBeVisible();
  expect((await saved(page)).money).toBe(70);
});

for (const isUnfinished of [false, true]) {
  test(`průvodce jde otevřít hned po začátku ${isUnfinished ? 'rozdělané' : 'nové'} lekce přeskočeného tématu`, async ({ page }) => {
    // Volání, které v aplikaci udělá tlačítko na obrazovce po přeskočení.
    const source = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
    await page.route('**/js/app.js', route => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: `${source}
window.startGuide = () => {
  startLesson(taskTypes.find(type => type.id === 'shared-work'), 1, false);
  openGuide(0);
};` }));
    const skipped = { 'shared-work': [star(1, '2027-01-10'), { ...star(0), skipped: '2027-01-10' }, star(0)] };
    const lessons = [{ typeId: TYPE.id, level: 1, isNext: false, queue: [null, null], answered: 1, day: '2027-01-10', parametersVersion: PARAMETERS_VERSION }];
    await openWithProgress(page, { ...EMPTY, stars: skipped, ...(isUnfinished ? { lessons } : {}) });
    await page.evaluate(() => window.startGuide());
    const parameters = await getShown(page, 1);
    const [first, second] = TYPE.buildGuide(1, parameters);
    await expect(page.locator('main h3')).toHaveText(first.question);
    const state = await saved(page);
    expect(state.stars).toEqual(skipped);
    expect(state.lessons?.length).toBe(isUnfinished ? 1 : undefined);
    if (isUnfinished) expect(state.lessons[0].queue[0].parameters).not.toEqual(parameters);
    await pass(page, first);
    await expect(page.locator('main h3')).toHaveText(second.question);
    await press(page, 'Ukončit průvodce');
    expect(await getShown(page, 1)).not.toEqual(parameters);
    await expect(button(page, 'Zkontrolovat')).toBeVisible();
  });
}
