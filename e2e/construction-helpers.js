// Ovládání úloh Rýsování ve scénářích.
import { expect } from '@playwright/test';

export const button = (page, name) => page.getByRole('button', { name, exact: true });

// Klepnutí na tlačítko, které začne reagovat 500 ms po poslední změně obsahu.
export async function press(page, name) {
  await expect(button(page, name)).toBeEnabled();
  await page.clock.fastForward(500);
  await button(page, name).click();
}

export async function write(page, value) {
  await page.getByRole('textbox').fill(String(value));
  await button(page, 'Zkontrolovat').click();
}

// Složí větu [nástroj, slovo, slovo] a ukáže ji v obrázku.
export async function compose(page, { tools }, [id, ...words]) {
  const { text, slots } = tools.find(tool => tool.id === id);
  await button(page.getByRole('group', { name: 'Narýsuji', exact: true }), text).click();
  for (const [i, { label }] of slots.entries()) await button(page.getByRole('group', { name: label, exact: true }), words[i]).click();
  await button(page, 'Narýsovat').click();
}

// Celý krok správně. Vrátí odpověď, kterou potřebuje další getStep.
export async function pass(page, step, words = step.help) {
  if (step.tools) await compose(page, step, words);
  else if (step.choices) await button(page, step.choices[0].text).click();
  if (step.tools || step.choices) await press(page, 'Zkontrolovat');
  for (const { result } of step.calculations) await write(page, result);
  return words;
}

// Dokončí úlohu bez chyby od kroku za history.
export async function finish(page, task, history = []) {
  for (let step = task.getStep(history); step.question; step = task.getStep(history)) {
    await expect(step.choices || step.tools ? page.locator('main h3') : page.locator('main .question label')).toHaveText(step.question);
    history.push(await pass(page, step));
  }
  return history;
}
