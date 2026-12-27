import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/coin-sums.js';
import { createRandom } from './random.js';

const getAnswers = task => task.questions.map(question => question.answer);
const range = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

test('klíč CERMATu', () => {
  const task = build(2, { kind: 'missing', values: [1, 2, 5], counts: [3, 3, 3], taken: 3 });
  assert.deepEqual(getAnswers(task), [3, 10, 14]);
});

const expand = ({ values, counts }) => values.flatMap((value, i) => Array(counts[i]).fill(value));

// Součty všech výběrů daného počtu mincí, mince se přidávají jedna po druhé.
function pickAll(coins, taken) {
  let picks = [[0, 0]];
  for (const value of coins) {
    const extended = picks.map(([count, sum]) => [count + 1, sum + value]);
    picks = [...new Map([...picks, ...extended].map(item => [String(item), item])).values()];
  }
  return [...new Set(picks.filter(([count]) => count === taken).map(([, sum]) => sum))].sort((a, b) => a - b);
}

const CHECKS = {
  total: parameters => [expand(parameters).reduce((a, b) => a + b)],
  extremes: parameters => {
    const sums = pickAll(expand(parameters), parameters.taken);
    return [sums[0], sums.at(-1)];
  },
  fewest: ({ amount }) => {
    const best = [0];
    for (const sum of range(1, amount)) {
      best[sum] = 1 + Math.min(...[1, 2, 5, 10, 20, 50].filter(value => value <= sum).map(value => best[sum - value]));
    }
    assert.ok(best[amount] >= 2, `${amount} Kč je hodnota jedné mince`);
    return [best[amount]];
  },
  possible: parameters => [pickAll(expand(parameters), 2).length],
  missing: parameters => {
    const sums = pickAll(expand(parameters), parameters.taken);
    const missing = range(sums[0], sums.at(-1)).filter(sum => sum % parameters.values[0] === 0 && !sums.includes(sum));
    return [missing.length, missing[0], missing.at(-1)];
  },
  ways: ({ values, amount }, { solution }) => {
    const [small, middle, large] = values;
    for (const line of solution.slice(1, -1)) {
      const rest = amount - Number(line.match(/^Počet (\d+): /)[1]) * large;
      const middles = range(0, Math.floor(rest / middle)).filter(count => (rest - count * middle) % small === 0);
      const { length } = middles;
      const list = length === 1 ? `jen ${middles[0]}` : `${middles.slice(0, -1).join(', ')} nebo ${middles.at(-1)}`;
      const total = length === 1 ? 'to je 1 způsob' : length <= 4 ? `to jsou ${length} způsoby` : `to je ${length} způsobů`;
      assert.ok(line.endsWith(` může být ${list}, ${total}.`), line);
    }
    const ways = [1, ...Array(amount).fill(0)];
    for (const value of values) for (const sum of range(value, amount)) ways[sum] += ways[sum - value];
    return [ways[amount]];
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
