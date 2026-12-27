import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/smallest-number.js';
import { createRandom } from './random.js';

const getAnswers = task => task.questions.map(question => question.answer);
const range = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
const isFew = count => count >= 2 && count <= 4;

test('klíč CERMATu', () => {
  const task = build(2, {
    kind: 'prizes', stickerPoints: 4, stickers: 3, posterPoints: 15, posters: 2, times: 2,
  });
  assert.deepEqual(getAnswers(task), [61]);
});

test('cena od tisíce má v postupu pevnou mezeru', () => {
  const { solution } = build(2, { kind: 'cheapest', small: 2, large: 12, smallPrice: 55, largePrice: 135, wanted: 38 });
  assert.ok(solution.includes('Velká 0, malá 19: 0 · 135 + 19 · 55 = 1\u00a0045 Kč.'));
});

const CHECKS = {
  boxes: ({ size, count }, { text }) => {
    assert.match(text, isFew(size) ? / se vejdou nejvýše \d (vejce|děti|fotky|knihy)\.$/ : / se vejde nejvýše \d (vajec|dětí|fotek|knih)\.$/);
    return [range(1, 100).find(boxes => boxes * size >= count)];
  },
  common: ({ first, second }) => [range(1, 200).find(n => n % first === 0 && n % second === 0)],
  exchange: ({ points, stickers, wanted }, { text, solution }) => {
    assert.ok(text.includes(isFew(points) ? ` za každé ${points} body ` : ` za každých ${points} bodů `), text);
    assert.ok(text.includes(isFew(stickers) ? ` dostanou ${stickers} samolepky.` : ` dostane ${stickers} samolepek.`), text);
    assert.match(solution[0], /Vyměnit tedy musí ještě jednou navíc, dohromady \d+krát\.$/);
    return [range(1, 1000).find(n => Math.floor(n / points) * stickers >= wanted)];
  },
  rest: ({ first, second, rest }) => [range(second, 500).find(n => n % first === rest && n % second === rest)],
  prizes: ({ stickerPoints, stickers, posterPoints, posters, times }, { solution }) => {
    for (const [found, count, word] of solution.join(' ').matchAll(/(\d+) (plakát\p{L}*|samolep\p{L}*|bod\p{L}*)/gu)) {
      assert.ok((isFew(Number(count)) ? ['plakáty', 'samolepky', 'body'] : ['plakátů', 'samolepek', 'bodů']).includes(word), found);
    }
    // Všechny dvojice počtů výměn, které dají správný poměr samolepek a plakátů.
    const totals = range(1, 60).flatMap(a => range(1, 60)
      .filter(b => a * stickers === times * b * posters).map(b => a * stickerPoints + b * posterPoints));
    return [Math.min(...totals)];
  },
  cheapest: ({ small, large, smallPrice, largePrice, wanted }, { solution }) => {
    assert.doesNotMatch(solution.join(' '), /\d{4}/);
    return [Math.min(...range(0, 30).flatMap(a => range(0, 30)
      .filter(b => a * small + b * large >= wanted).map(b => a * smallPrice + b * largePrice)))];
  },
};

for (const level of [0, 1, 2]) {
  test(`obtížnost ${level}: odpovědi podle nezávislého přepočtu, vylosují se oba druhy`, () => {
    const random = createRandom(1);
    const kinds = new Set();
    for (let i = 0; i < 1000; i++) {
      const parameters = drawParameters(level, random);
      const task = build(level, parameters);
      kinds.add(parameters.kind);
      assert.deepEqual(getAnswers(task), CHECKS[parameters.kind](parameters, task), JSON.stringify(parameters));
    }
    assert.equal(kinds.size, 2);
  });
}
