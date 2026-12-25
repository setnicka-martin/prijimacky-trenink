import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/figure-sequence.js';
import { createRandom } from './random.js';

test('klíč CERMATu', () => {
  const task = build(2, { kind: 'growth', pattern: 'square', figure: 5, neighbor: 8, difference: 171 });
  assert.deepEqual(task.questions.map(question => question.answer), [25, 17, 86]);
});

// Počty puntíků postupným přičítáním: první obrazec, první přírůstek a o kolik přírůstek roste.
const GROWTH = {
  corner: [1, 2, 0],
  cross: [5, 4, 0],
  tee: [4, 3, 0],
  frame: [4, 4, 0],
  square: [1, 3, 2],
  rectangle: [2, 4, 2],
  triangle: [1, 2, 1],
};

// Očekávané odpovědi a počet dílků v obrázku, counts[n] je počet dílků n-tého obrazce.
const CHECKS = {
  count: ({ figure }, counts) => [counts[figure]],
  added: ({ figure }, counts) => [counts[figure] - counts[figure - 1]],
  missing: ({ figure }, counts) => [counts[figure]],
  find: ({ figure }) => [figure],
  rest: ({ figure, rest }) => [figure, rest],
  growth: ({ figure, neighbor, difference }, counts) => [
    counts[figure],
    counts[neighbor + 1] - counts[neighbor],
    counts.findIndex((count, n) => n > 1 && count - counts[n - 1] === difference),
  ],
};

function countFigures([first, firstAdded, growth]) {
  const counts = [0, first];
  for (let added = firstAdded; counts.length <= 100; added += growth) counts.push(counts.at(-1) + added);
  return counts;
}

function getNumber(text) {
  return Number(text.match(/(\d+) (?:tmavých|puntíků|dřívek)/)[1]);
}

function forRandomTasks(level, check) {
  const random = createRandom(1);
  const kinds = new Set();
  for (let i = 0; i < 3000; i++) {
    const parameters = drawParameters(level, random);
    const task = build(level, parameters);
    kinds.add(parameters.kind);
    const pieces = task.picture.match(/<(?:circle|path) [^>]+>/g);
    assert.equal(new Set(pieces).size, pieces.length, 'dílky se nepřekrývají');
    for (const text of [task.text, ...task.questions.map(({ label }) => label), ...task.solution]) {
      assert.doesNotMatch(text, /(?<!\d)[1-4] (puntíků|dřívek)/);
    }
    check(parameters, task, pieces, task.questions.map(question => question.answer), JSON.stringify(parameters));
  }
  assert.equal(kinds.size, 3, 'vylosují se všechny druhy');
}

for (const level of [0, 1, 2]) {
  test(`obtížnost ${level}: přepočet po jednom obrazci`, () => {
    forRandomTasks(level, (parameters, task, pieces, answers, message) => {
      const { kind, pattern, figure, rest } = parameters;
      if (kind === 'border' || kind === 'sticks') return;
      const counts = countFigures(GROWTH[pattern]);
      assert.deepEqual(answers, CHECKS[kind](parameters, counts), message);
      const drawn = kind === 'missing' ? [1, 2, 3, 4].filter(n => n !== figure) : [1, 2, 3];
      assert.equal(pieces.length, drawn.reduce((sum, n) => sum + counts[n], 0), message);
      if (kind === 'find') assert.equal(getNumber(task.questions[0].label), counts[figure], message);
      if (kind === 'rest') {
        assert.equal(getNumber(task.text), counts[figure] + rest, message);
        assert.ok(counts[figure] + rest < counts[figure + 1], 'větší obrazec už složit nejde');
      }
    });
  });
}

// Strana čtverce z puntíků spočítaná ze souřadnic v obrázku.
function measureSide(pieces) {
  const columns = pieces.map(piece => Number(piece.match(/cx="([\d.]+)"/)[1]));
  return Math.max(...columns) - Math.min(...columns) + 1;
}

test('postup uvádí stranu okraje podle obrázku', () => {
  const frame = build(0, { kind: 'missing', pattern: 'frame', figure: 2 });
  const third = frame.picture.match(/<circle [^>]+>/g).slice(4, 4 + 12);
  assert.equal(measureSide(third), 4);
  const { solution } = build(0, { kind: 'count', pattern: 'frame', figure: 3 });
  assert.match(solution[0], /strana má 4 puntíky, bez jednoho rohu 3: 4 · 3 = 12/);

  const border = build(2, { kind: 'border', light: 5, dark: 3, wanted: 20 });
  assert.equal(measureSide(border.picture.match(/<circle [^>]+>/g).slice(-25)), 5);
  assert.match(border.solution[1], /má v 3\. obrazci 5 puntíků, bez jednoho rohu 4: 4 · 4 = 16/);
});

test('úroveň zkoušky: tmavý okraj a dřívka', () => {
  forRandomTasks(2, (parameters, { questions, picture }, pieces, answers, message) => {
    if (parameters.kind === 'border') {
      const { light, dark, wanted } = parameters;
      const countDark = n => (n + 2) ** 2 - n ** 2;
      assert.deepEqual(answers, [light ** 2, countDark(dark), wanted], message);
      assert.equal(getNumber(questions[2].label), countDark(wanted), message);
      assert.equal(picture.match(/#ffffff/g).length, 1 + 4 + 9);
      assert.equal(pieces.length, 9 + 16 + 25);
    }
    if (parameters.kind === 'sticks') {
      const { sides, figure, wanted, smaller, larger } = parameters;
      const counts = countFigures([sides, sides - 1, 0]);
      assert.deepEqual(answers, [counts[figure], wanted, counts[larger] - counts[smaller]], message);
      assert.equal(getNumber(questions[1].label), counts[wanted], message);
      assert.equal(pieces.length, counts[1] + counts[2] + counts[3]);
    }
  });
});
