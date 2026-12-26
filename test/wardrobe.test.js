import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KINDS, drawFigure, items } from '../js/wardrobe.js';

test('šatník má 24 věcí, po 4 v každém druhu', () => {
  assert.equal(items.length, 24);
  for (const { id } of KINDS) assert.equal(items.filter(item => item.kind === id).length, 4, id);
});

test('věci mají jedinečné id a kladné celé ceny se součtem 2 490', () => {
  assert.equal(new Set(items.map(({ id }) => id)).size, items.length);
  for (const { id, price } of items) assert.ok(Number.isInteger(price) && price > 0, id);
  assert.equal(items.reduce((sum, { price }) => sum + price, 0), 2490);
});

test('každý doplněk má vlastní výřez náhledu', () => {
  for (const item of items.filter(({ kind }) => kind === 'extra')) assert.ok(item.view, item.id);
});

test('postava má obrázek jen oblečených věcí a neznámou věc přeskočí', () => {
  const cap = items.find(({ id }) => id === 'cap');
  const svg = drawFigure({ figure: 'boy', hairColor: 'black', worn: { head: 'cap', top: 'neznama-vec' } });
  assert.ok(svg.includes(cap.picture));
  for (const item of items.filter(({ id }) => id !== 'cap')) assert.equal(svg.includes(item.picture), false, item.id);
  assert.equal(drawFigure({ figure: 'boy', hairColor: 'black', worn: { top: 'neznama-vec' } }),
    drawFigure({ figure: 'boy', hairColor: 'black', worn: {} }));
});
