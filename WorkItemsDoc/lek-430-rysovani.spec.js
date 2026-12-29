import { expect, test } from '@playwright/test';
import { button, compose, finish, pass, press, write } from '../e2e/construction-helpers.js';
import { backToOverview, openTask, openWithProgress, readProgress, saveScreenshot, star } from '../e2e/helpers.js';
import { PARAMETERS_VERSION } from '../js/lesson.js';
import { modules } from '../js/modules.js';

const TYPES = modules[0].taskTypes;
const TYPE = TYPES.find(type => type.id === 'construction');
const LEVELS = modules[0].levelNames;
const DAY = '2027-01-10';
const SAMPLES = [
  [0, { kind: 'triangle', letters: 'ABC', angle: 10, ab: 7, bc: 5, ac: 4 }],
  [0, { kind: 'rectangle', letters: 'KLMN', angle: -10, ab: 6, ad: 4 }],
  [1, { kind: 'equilateralSide', letters: 'KLM', angle: 40, distance: 3 }],
  [1, { kind: 'equilateralMiddle', letters: 'ABC', extra: 'S', angle: 40, distance: 3 }],
  [1, { kind: 'squareSide', letters: 'EFGH', lines: 'p', angle: -15, side: 3 }],
  [1, { kind: 'squareDiagonal', letters: 'ABCD', extra: 'S', lines: 'q', angle: 15, side: 3, order: [1, 3, 2] }],
  [2, { kind: 'rectanglePoint', letters: 'EFGH', extra: 'T', lines: 'pq', angle: -15, isRight: true, near: 3, far: 5, cross: 1 }],
  [2, { kind: 'rectangleVertex', letters: 'KLMN', lines: 'pr', angle: 10, isRight: false, near: 3, far: 5, cross: 1 }],
  [2, { kind: 'triangleDouble', letters: 'ABC', extra: 'S', angle: 45, distance: 3 }],
  [2, { kind: 'triangleRight', letters: 'PQR', extra: 'X', angle: 45, distance: 3 }],
];
const RESTART = 'Počítá se znovu od nuly. Lekce skončí po 3 úlohách správně v řadě.';
const SIDE_NOTE = 'Tahle strana spojuje dva známé body, hledaný bod nenajde. Zkus jinou čáru.';
const getSample = kind => SAMPLES.find(([, parameters]) => parameters.kind === kind);
const read = async page => JSON.parse(await readProgress(page));
const status = page => page.getByRole('status');

// Rozdělaná lekce s danými úlohami ve frontě, výchozí je s bronzem.
async function open(page, level, queue, { answered = 1, color = 1 } = {}) {
  await page.clock.install({ time: new Date(`${DAY}T16:00:00+01:00`) });
  const stars = Object.fromEntries(TYPES.map(({ id }) => [id, [star(1), star(1), star(1)]]));
  stars[TYPE.id] = stars[TYPE.id].map((item, i) => (i < level ? item : star(color)));
  await openWithProgress(page, {
    version: 2, stars, days: {}, seen: {},
    lessons: [{ typeId: TYPE.id, level, starMoney: 0, answered, day: DAY, parametersVersion: PARAMETERS_VERSION,
      queue: queue.map(parameters => parameters && { parameters, key: JSON.stringify(parameters) }) }],
  });
  await openTask(page, TYPE.title, LEVELS[level]);
}

const getSentences = ({ tools }) =>
  tools.flatMap(({ id, slots: [first, second] }) => first.words.flatMap(a => second.words.map(b => [id, a, b])));
const getWrong = step => getSentences(step).filter(words => step.draw(words)?.picture);

// Projde úlohu bez chyby. V každém kroku musí být obrázek a Zkontrolovat vidět najednou, u věty a volby s náhledem.
async function passVisibly(page, testInfo, task, name) {
  const history = [];
  const check = async suffix => {
    await expect(page.locator('main .step svg')).toBeInViewport({ ratio: 0.99 });
    await expect(button(page, 'Zkontrolovat')).toBeInViewport({ ratio: 0.99 });
    await saveScreenshot(page, testInfo, `${name}-${history.length + 1}${suffix}`);
  };
  for (let step = task.getStep(history); step.question; step = task.getStep(history)) {
    await expect(page.locator('.steps details')).toHaveCount(history.length);
    if (step.tools) await compose(page, step, step.help);
    else if (step.choices) await button(page, step.choices[0].text).click();
    if (step.tools || step.choices) {
      await check('');
      await press(page, 'Zkontrolovat');
    }
    for (const { result } of step.calculations) {
      await expect(page.getByRole('textbox')).toBeVisible();
      await check('-cislo');
      await write(page, result);
    }
    history.push(step.help);
  }
  await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
  await saveScreenshot(page, testInfo, `${name}-konec`);
}

for (const [level, parameters] of SAMPLES) {
  test(`${parameters.kind}: celá úloha bez chyby, náhled a tlačítka jsou vidět najednou`, async ({ page }, testInfo) => {
    await open(page, level, [parameters, null]);
    await passVisibly(page, testInfo, TYPE.build(level, parameters), `430-${parameters.kind}`);
    await expect(page.getByRole('heading', { name: 'Postup řešení' })).toHaveCount(0);
    expect((await read(page)).firstAttempts[TYPE.id][level]).toEqual([true]);
  });

  test(`${parameters.kind}: chyba v každém kroku, úloha je jedna chybná odpověď`, async ({ page }, testInfo) => {
    const task = TYPE.build(level, parameters);
    await open(page, level, [parameters, null]);
    const history = [];
    for (let step = task.getStep(history); step.question; step = task.getStep(history)) {
      const name = `430-${parameters.kind}-${history.length + 1}-chyba`;
      if (step.tools) {
        const [words] = getWrong(step);
        // Na začátku čtverce podle strany je správná každá věta, kterou jde složit.
        if (!words) {
          history.push(await pass(page, step));
          continue;
        }
        await compose(page, step, words);
        await expect(status(page)).toHaveText('');
        await press(page, 'Zkontrolovat');
        await expect(status(page)).toHaveText(step.draw(words).reason);
      } else if (step.choices) {
        for (const { text, reason } of step.choices.slice(1)) {
          await button(page, text).click();
          await press(page, 'Zkontrolovat');
          await expect(status(page)).toHaveText(reason);
        }
      } else await write(page, step.calculations[0].result + 1);
      await expect(status(page)).toBeInViewport();
      await saveScreenshot(page, testInfo, name);
      history.push(await pass(page, step));
    }
    await expect(page.getByRole('heading', { name: 'Tentokrát chybně' })).toBeVisible();
    await expect(page.getByText(RESTART)).toBeVisible();
    const { lessons, firstAttempts } = await read(page);
    expect(lessons[0]).toMatchObject({ answered: 2, queue: [null, null, null] });
    expect(firstAttempts[TYPE.id][level]).toEqual([false]);
  });
}

// Úlohy s nejvyšším obrázkem, jedna s hotovými větami a jedna se skládáním.
for (const [level, parameters] of [
  [0, { kind: 'rectangle', letters: 'KLMN', angle: -20, ab: 5, ad: 6 }],
  [2, { kind: 'rectanglePoint', letters: 'KLMN', extra: 'X', lines: 'pq', angle: -25, isRight: false, near: 2.5, far: 4, cross: 1 }],
]) {
  test(`${parameters.kind}: náhled a tlačítka se vejdou i na okno 360 × 640`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await open(page, level, [parameters, null]);
    await passVisibly(page, testInfo, TYPE.build(level, parameters), `430-360-${parameters.kind}`);
  });
}

// Čára k vrcholu, na který by jinak přišla řada až později.
for (const [kind, words] of [['squareSide', ['parallel', 'p', 'H']], ['triangleRight', ['line', 'P', 'X']]]) {
  test(`${kind}: začít jde i čárou k pozdějšímu vrcholu`, async ({ page }) => {
    const [level, parameters] = getSample(kind);
    const task = TYPE.build(level, parameters);
    await open(page, level, [parameters, null]);
    const history = [await pass(page, task.getStep([]), words)];
    await expect(page.locator('.steps details')).toHaveCount(1);
    await finish(page, task, history);
    await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
  });
}

test('jiné správné pořadí: začít jde druhou kružnicí i kolmicí středem', async ({ page }) => {
  const [level, parameters] = getSample('equilateralMiddle');
  const task = TYPE.build(level, parameters);
  await open(page, level, [parameters, null]);
  const history = [];
  for (const words of [['perpendicular', 'AS', 'S'], ['circle', 'A', 'dvojnásobek AS'], ['line', 'S', 'A']]) {
    history.push(await pass(page, task.getStep(history), words));
    await expect(page.locator('.steps details')).toHaveCount(history.length);
  }
  await finish(page, task, history);
  await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
});

test('náhled jde měnit bez omezení, čára z obrázku ani neúplná věta se nevyhodnotí', async ({ page }) => {
  const [level, parameters] = getSample('equilateralSide');
  const task = TYPE.build(level, parameters);
  await open(page, level, [parameters, null]);
  const step = task.getStep([]);
  await button(page, 'Kružnici').click();
  await expect(button(page, 'Narýsovat')).toBeDisabled();
  for (const words of getWrong(step).slice(0, 4)) await compose(page, step, words);
  await expect(button(page, 'Zkontrolovat')).toBeEnabled();
  // Změna slova náhled zruší.
  await button(page, 'Přímku').click();
  await expect(button(page, 'Zkontrolovat')).toBeDisabled();
  // Přímka dvakrát stejným bodem nejde.
  await button(page.getByRole('group', { name: 'bodem', exact: true }), 'K').click();
  await button(page.getByRole('group', { name: 'a bodem', exact: true }), 'K').click();
  await expect(button(page, 'Narýsovat')).toBeDisabled();
  expect((await read(page)).firstAttempts).toBeUndefined();

  const first = await pass(page, step);
  await compose(page, task.getStep([first]), first);
  await expect(status(page)).toHaveText('Tahle čára už na obrázku je, zkus jinou.');
  await expect(button(page, 'Zkontrolovat')).toBeDisabled();
  await finish(page, task, [first]);
  await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
});

test('po druhé chybné větě ukáže správnou a jde pokračovat', async ({ page }) => {
  const [level, parameters] = getSample('rectanglePoint');
  const task = TYPE.build(level, parameters);
  await open(page, level, [parameters, null]);
  const step = task.getStep([]);
  for (const words of getWrong(step).slice(0, 2)) {
    await compose(page, step, words);
    await press(page, 'Zkontrolovat');
  }
  await expect(page.getByText(`Tady pomůže narýsovat ${step.draw(step.help).text}.`)).toBeVisible();
  await press(page, 'Pokračovat');
  await finish(page, task, [step.help]);
  await expect(page.getByRole('heading', { name: 'Tentokrát chybně' })).toBeVisible();
});

test('chyba ve vyplněném čísle se počítá, po druhé se ukáže výsledek celou větou', async ({ page }) => {
  const [level, parameters] = getSample('triangle');
  const [answer] = TYPE.build(level, parameters).getStep([]).calculations;
  await open(page, level, [parameters, null]);
  await button(page, 'Kružnici se středem A').click();
  await press(page, 'Zkontrolovat');
  await write(page, answer.result + 1);
  await expect(status(page)).toHaveText(`${answer.result + 1} je moc, zkus menší číslo.`);
  expect((await read(page)).firstAttempts[TYPE.id][level]).toEqual([false]);
  await write(page, answer.result - 1);
  await expect(status(page)).toHaveText(`Poloměr je ${answer.result} cm.`);
  expect((await read(page)).lessons[0].answered).toBe(2);
});

test('odchod po chybě ji nesmaže a přijde nová konstrukce, bez chyby začne úloha znovu od prvního kroku', async ({ page }) => {
  const [level, first] = getSample('triangle');
  const step = TYPE.build(level, first).getStep([]);
  await open(page, level, [first, null], { color: 0 });
  await pass(page, step);
  await backToOverview(page);
  expect((await read(page)).lessons[0]).toMatchObject({ answered: 1 });
  await openTask(page, TYPE.title, LEVELS[level]);
  await expect(page.locator('main h3')).toHaveText(step.question);

  await button(page, step.choices[1].text).click();
  await press(page, 'Zkontrolovat');
  await page.reload();
  expect((await read(page)).lessons[0]).toMatchObject({ answered: 2, queue: [null, null, null] });
  await openTask(page, TYPE.title, LEVELS[level]);
  await expect(page.getByText(/ ze 3 · /)).toHaveText('Správně v řadě 0 ze 3 · zbývají 3 · zodpovězeno 2');
  expect((await read(page)).seen[TYPE.id][level].at(-1)).not.toBe(JSON.stringify(first));
});

for (const [kind, color] of [['triangle', 0], ['squareDiagonal', 0], ['rectanglePoint', 0], ['triangleDouble', 1]]) {
  test(`${kind}, ${color ? 's bronzem' : 'bez bronzu'}: chyba po dvou správných vrátí řadu na nulu a přijde nová konstrukce`, async ({ page }) => {
    const [level, parameters] = getSample(kind);
    const task = TYPE.build(level, parameters);
    await open(page, level, [parameters], { answered: 2, color });
    const progress = page.getByText(/ ze 3 · /);
    await expect(progress).toHaveText('Správně v řadě 2 ze 3 · zbývá 1 · zodpovězeno 2');
    const step = task.getStep([]);
    if (step.choices) await button(page, step.choices[1].text).click();
    else await compose(page, step, getWrong(step)[0]);
    await press(page, 'Zkontrolovat');
    await expect(progress).toHaveText('Správně v řadě 0 ze 3 · zbývají 3 · zodpovězeno 3');
    await finish(page, task);
    await expect(page.getByText(RESTART)).toBeVisible();
    await press(page, 'Další úloha');
    const { seen, stars, firstAttempts } = await read(page);
    const next = JSON.parse(seen[TYPE.id][level].at(-1));
    expect(next).not.toEqual(parameters);
    expect(stars[TYPE.id][level].color).toBe(color);
    // Do statistiky patří každá konstrukce, i když je lekce bez bronzu už za třetí odpovědí.
    await finish(page, TYPE.build(level, next));
    await expect(progress).toHaveText('Správně v řadě 1 ze 3 · zbývají 2 · zodpovězeno 4');
    expect(firstAttempts[TYPE.id][level]).toEqual([false]);
    expect((await read(page)).firstAttempts[TYPE.id][level]).toEqual([false, true]);
  });
}

// before je počet kroků, po kterých jsou oba body strany známé.
for (const [kind, before, sides] of [
  ['equilateralSide', 0, [['line', 'K', 'L']]],
  ['triangleDouble', 3, [['line', 'A', 'C₁'], ['line', 'A', 'C₂']]],
  ['triangleRight', 2, [['line', 'P', 'R₁'], ['line', 'P', 'R₂']]],
]) {
  test(`${kind}: strana mezi dvěma známými body není chyba, místo náhledu je text`, async ({ page }) => {
    const [level, parameters] = getSample(kind);
    const task = TYPE.build(level, parameters);
    await open(page, level, [parameters, null]);
    const history = [];
    while (history.length < before) history.push(await pass(page, task.getStep(history)));
    const step = task.getStep(history);
    for (const words of sides) {
      await compose(page, step, words);
      await expect(status(page)).toHaveText(SIDE_NOTE);
      await expect(button(page, 'Zkontrolovat')).toBeDisabled();
      await expect(page.locator('main .step svg [stroke="#5a6380"]')).toHaveCount(0);
    }
    expect((await read(page)).firstAttempts).toBeUndefined();
    await finish(page, task, history);
    await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
  });
}

test('dvojí klepnutí: náhled se jím nevyhodnotí a výsledek úlohy ani závěr lekce nepřeskočí', async ({ page }) => {
  const [level, parameters] = getSample('rectangle');
  const task = TYPE.build(level, parameters);
  await open(page, level, [parameters, parameters]);
  // Čas běží jen přes fastForward, pomalý stroj proto prodlevu neuplatní dřív.
  await page.clock.pauseAt(new Date(`${DAY}T17:00:00+01:00`));
  const step = task.getStep([]);
  await button(page, step.choices[1].text).click();
  await button(page, 'Zkontrolovat').click();
  await expect(button(page, 'Zkontrolovat')).toBeEnabled();
  expect((await read(page)).firstAttempts).toBeUndefined();

  await finish(page, task);
  await button(page, 'Další úloha').click();
  await button(page, 'Teď přeskočit, chci jiné téma').click();
  await expect(page.getByRole('heading', { name: 'Správně!' })).toBeVisible();
  await press(page, 'Další úloha');
  await finish(page, task);
  await page.getByRole('button', { name: /^Další lekce/ }).click();
  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toBeVisible();
  await page.clock.fastForward(500);
  await page.getByRole('button', { name: /^Další lekce/ }).click();
  await expect(page.getByRole('heading', { name: 'Lekce je splněná!' })).toHaveCount(0);
});

test('přeskočení po chybě uprostřed úlohy ukáže obrazovku přeskočení a lekce zanikne', async ({ page }) => {
  const [level, parameters] = getSample('triangle');
  await open(page, level, [parameters, null]);
  await button(page, TYPE.build(level, parameters).getStep([]).choices[1].text).click();
  await press(page, 'Zkontrolovat');
  await press(page, 'Teď přeskočit, chci jiné téma');
  await expect(page.getByRole('heading', { name: `Přeskočeno: ${TYPE.title}` })).toBeVisible();
  const { stars, lessons, firstAttempts } = await read(page);
  expect(stars[TYPE.id][level].skipped).toBe(DAY);
  expect(lessons.filter(({ typeId }) => typeId === TYPE.id)).toEqual([]);
  expect(firstAttempts[TYPE.id][level]).toEqual([false]);
});

// Obsah konce se musí přidat dřív, než se stránka posune.
test('průvodce Společné práce: tlačítko na konci je vidět bez posouvání', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.clock.install({ time: new Date(`${DAY}T16:00:00+01:00`) });
  await openWithProgress(page, { version: 2, stars: {}, days: {}, seen: {} });
  await openTask(page, 'Společná práce', 'Lehká');
  const guide = TYPES.find(type => type.id === 'shared-work');
  const steps = guide.buildGuide(0, JSON.parse((await read(page)).seen['shared-work'][0].at(-1)));
  await press(page, 'Ukaž mi, jak na to');
  for (const { choices, calculations } of steps) {
    await press(page, choices[0].text);
    for (const { result } of calculations) await write(page, result);
  }
  await expect(button(page, 'Zkusit další úlohu')).toBeInViewport({ ratio: 0.99 });
});
