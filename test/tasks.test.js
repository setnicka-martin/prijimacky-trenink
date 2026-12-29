import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { DEFAULT_SCHEDULE, parseSchedule } from '../js/schedule.js';
import { modules } from '../js/modules.js';
import { PARAMETERS_VERSION, needsStreak } from '../js/lesson.js';
import { formatNumber } from '../js/tasks/helpers.js';
import { checkCzech } from './czech-texts.js';
import { createRandom } from './random.js';

const events = parseSchedule(DEFAULT_SCHEDULE);
const taskTypes = modules.flatMap(module => module.taskTypes);

test('typy mají jedinečné id a název', () => {
  assert.equal(new Set(taskTypes.map(type => type.id)).size, taskTypes.length);
  for (const type of taskTypes) assert.ok(type.title);
});

for (const type of taskTypes) {
  for (const level of [0, 1, 2]) {
    test(`${type.id}, obtížnost ${level}: 1000 náhodných úloh`, () => {
      const random = createRandom(377);
      let hasChoices = false;
      for (let i = 0; i < 1000; i++) {
        const task = type.build(level, type.drawParameters(level, random, events));
        checkTask(task);
        hasChoices ||= (task.getStep ? getSteps(task) : task.questions).some(({ choices }) => choices);
      }
      // Hodiny mají výběr všude a řadu nikde.
      assert.equal(needsStreak(type, level), hasChoices && modules[0].taskTypes.includes(type), 'streakLevels neodpovídají úlohám s výběrem');
    });
  }
}

test('změněné úlohy mají nové číslo verze parametrů', () => {
  const random = createRandom(398);
  const hash = createHash('sha256');
  for (const type of taskTypes) {
    for (const level of [0, 1, 2]) {
      for (let i = 0; i < 200; i++) {
        const parameters = type.drawParameters(level, random, events);
        hash.update(JSON.stringify([parameters, type.build(level, parameters)]));
      }
    }
  }
  assert.deepEqual([PARAMETERS_VERSION, hash.digest('hex').slice(0, 12)], [5, '7d3e7c0cbb24'],
    'Úlohy se změnily: zvyš PARAMETERS_VERSION v js/lesson.js a přepiš tady číslo i otisk.');
});

// Kroky úlohy při správných odpovědích.
function getSteps({ getStep }) {
  const steps = [];
  for (let step = getStep([]); step.question; step = getStep(steps.map(({ help }) => help))) steps.push(step);
  return steps;
}

function checkTask(task) {
  checkText(task.text);
  // Úloha řešená po krocích otázky nemá, kroky kontroluje vlastní test tématu.
  if (task.getStep) return;
  assert.ok(task.solution.length > 0);
  task.solution.forEach(checkText);
  assert.ok(task.questions.length > 0);
  for (const { label, choices, unit, answer } of task.questions) {
    checkText(label);
    if (choices) {
      choices.forEach(checkText);
      assert.equal(new Set(choices).size, choices.length);
      assert.ok(choices.includes(answer));
    } else {
      assert.ok(Number.isInteger(answer) && answer >= 0 && answer <= 1_000_000, `odpověď ${answer}`);
      // Takto správnou odpověď ukáže aplikace.
      if (unit) checkText(`${formatNumber(answer)} ${unit}`);
    }
  }
}

function checkText(text) {
  assert.equal(typeof text, 'string');
  assert.ok(text.trim());
  assert.doesNotMatch(text, /undefined|NaN|null|\[object/);
  checkCzech(text);
}
