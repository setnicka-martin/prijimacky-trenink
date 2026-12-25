import assert from 'node:assert/strict';
import { test } from 'node:test';
import { add, divide, divideMentally, multiply, subtract } from '../js/tasks/arithmetic.js';

test('počítá do milionu včetně', () => {
  assert.equal(add(999_999, 1), 1_000_000);
  assert.equal(subtract(5, 5), 0);
  assert.equal(multiply(1000, 1000), 1_000_000);
});

test('odmítne výsledek mimo učivo', () => {
  assert.throws(() => add(1_000_000, 1));
  assert.throws(() => subtract(4, 5));
  assert.throws(() => multiply(1001, 1000));
});

test('odmítne vstup mimo učivo', () => {
  assert.throws(() => add(0.5, 0.5));
  assert.throws(() => add(-1, 2));
  assert.throws(() => subtract(1_000_001, 1));
  assert.throws(() => multiply(1_000_001, 0));
  assert.throws(() => divide(2_000_000, 2));
});

test('dělí jednociferným dělitelem a dělitelem s jedinou nenulovou číslicí', () => {
  for (const divideBy of [divide, divideMentally]) {
    assert.equal(divideBy(1564, 4), 391);
    assert.equal(divideBy(1600, 40), 40);
    assert.equal(divideBy(9000, 300), 30);
    assert.equal(divideBy(8000, 2000), 4);
    assert.equal(divideBy(0, 5), 0);
  }
});

test('odmítne nedovolené dělení', () => {
  for (const divideBy of [divide, divideMentally]) {
    assert.throws(() => divideBy(360, 15));
    assert.throws(() => divideBy(1564, 23));
    assert.throws(() => divideBy(7, 2));
    assert.throws(() => divideBy(5, 0));
    assert.throws(() => divideBy(0, 0));
  }
});

test('dvojciferným dělitelem jde do 100 dělit jen zpaměti', () => {
  assert.throws(() => divide(60, 15));
  assert.equal(divideMentally(60, 15), 4);
  assert.equal(divideMentally(100, 25), 4);
  assert.throws(() => divideMentally(105, 15));
  assert.throws(() => divideMentally(61, 15));
});
