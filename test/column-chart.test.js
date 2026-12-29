import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/column-chart.js';
import { createRandom } from './random.js';

test('klíč CERMATu', () => {
  const task = build(2, {
    theme: 0,
    prices: [30, 120, 60],
    sold: [[20, 15, 15], [25, 30, 5], [25, 20, 10], [45, 15, 5]],
    last: { total: 60, ratio: 2 },
    statements: [{ series: 1, limit: 80 }, { series: 2, days: [0, 4], difference: 5 }, { day: 3 }],
  });
  assert.deepEqual(task.questions.map(question => question.answer), ['Ne', 'Ano', 'Ne']);
});

function forRandomTasks(level, check) {
  const random = createRandom(1);
  for (let i = 0; i < 1000; i++) {
    const parameters = drawParameters(level, random);
    check(build(level, parameters), parameters);
  }
}

// Výšky dílů sloupců v obrázku převedené na hodnoty, první díl má spodek na nule.
function readChart(picture) {
  return [...picture.matchAll(/<rect x="\d+" y="[\d.]+" width="40" height="(\d+)"/g)].map(match => Number(match[1]) / 3);
}

test('hodnota jednoho dne', () => {
  forRandomTasks(0, ({ picture, questions }, { values, day }) => {
    assert.deepEqual(readChart(picture), values);
    assert.ok(values.every(value => value > 0 && value <= 70 && value % 5 === 0));
    assert.equal(questions[0].answer, values[day]);
  });
});

test('součet a rozdíl dvou dnů', () => {
  forRandomTasks(1, ({ picture, questions }, { values, days: [higher, lower] }) => {
    assert.deepEqual(readChart(picture), values);
    const [sum, difference] = questions.map(question => question.answer);
    assert.equal((sum + difference) / 2, values[higher]);
    assert.equal((sum - difference) / 2, values[lower]);
    assert.ok(difference > 0);
  });
});

test('úroveň zkoušky: tvrzení vyhodnocená z tabulky', () => {
  const trueCounts = [0, 0, 0];
  const farCounts = [0, 0];
  forRandomTasks(2, ({ picture, questions }, { prices, sold, last, statements }) => {
    assert.deepEqual(readChart(picture), [...sold.flat(), last.total]);
    let third = 0;
    while (third + third * last.ratio < last.total) third++;
    assert.equal(third + third * last.ratio, last.total);
    const table = [...sold, [third * last.ratio, 0, third]];
    for (const day of table) assert.ok(day[0] + day[1] + day[2] <= 70);

    const revenue = day => day[0] * prices[0] + day[1] * prices[1] + day[2] * prices[2];
    const [limited, compared, best] = statements;
    let sum = 0;
    for (const day of table) sum += day[limited.series];
    const [a, b] = compared.days.map(day => table[day][compared.series]);
    const others = table.filter((day, i) => i !== best.day);
    const truths = [
      sum > limited.limit,
      a - b === compared.difference || b - a === compared.difference,
      others.every(day => revenue(day) < revenue(table[best.day])),
    ];
    assert.deepEqual(questions.map(question => question.answer), truths.map(isTrue => (isTrue ? 'Ano' : 'Ne')));
    assert.equal(table.filter(day => table.every(other => revenue(other) <= revenue(day))).length, 1);
    truths.forEach((isTrue, i) => { if (isTrue) trueCounts[i]++; });
    if (Math.abs(sum - limited.limit) >= 30) {
      farCounts[0]++;
      // Závěr musí vyjít i s počty zaokrouhlenými na desítky.
      for (const round of [Math.floor, Math.ceil]) {
        const estimate = table.reduce((all, day) => all + 10 * round(day[limited.series] / 10), 0);
        assert.equal(estimate > limited.limit, truths[0]);
      }
    } else assert.ok(limited.limit === sum || limited.limit === sum - 5);
    const distance = Math.abs(Math.abs(a - b) - compared.difference);
    if (distance >= 20) farCounts[1]++;
    else assert.ok(distance === 0 || distance === 5);
  });
  for (const count of trueCounts) assert.ok(count > 400 && count < 600, `pravdivých ${count} z 1000`);
  assert.ok(farCounts[0] > 300 && farCounts[0] < 500, `odhad stačí u ${farCounts[0]} z 1000`);
  assert.ok(farCounts[1] > 200 && farCounts[1] < 300, `odhad stačí u ${farCounts[1]} z 1000`);
});
