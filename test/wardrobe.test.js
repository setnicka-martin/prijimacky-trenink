import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIGURES, HAIR_COLORS, KINDS, drawFigure, drawItem, getHairstyle, items } from '../js/wardrobe.js';

const hairstyles = items.filter(({ kind }) => kind === 'hair');
const draw = worn => drawFigure({ figure: 'boy', hairColor: 'black', worn });

test('šatník má 24 věcí, po 4 v každém druhu, a k tomu 10 účesů', () => {
  assert.equal(items.length, 34);
  for (const { id } of KINDS) assert.equal(items.filter(item => item.kind === id).length, id === 'hair' ? 10 : 4, id);
});

test('věci mají jedinečné id a celé ceny se součtem 3 290, zdarma jsou jen dva počáteční účesy', () => {
  assert.equal(new Set(items.map(({ id }) => id)).size, items.length);
  for (const { id, price } of items) assert.ok(Number.isInteger(price) && price >= 0, id);
  assert.deepEqual(items.filter(({ price }) => price === 0).map(({ id }) => id), Object.values(FIGURES));
  assert.equal(items.reduce((sum, { price }) => sum + price, 0), 3290);
});

test('každý doplněk má vlastní výřez náhledu', () => {
  for (const item of items.filter(({ kind }) => kind === 'extra')) assert.ok(item.view, item.id);
});

test('postava má obrázek jen oblečených věcí a neznámou věc přeskočí', () => {
  const cap = items.find(({ id }) => id === 'cap');
  const svg = drawFigure({ figure: 'boy', hairColor: 'black', worn: { head: 'cap', top: 'neznama-vec' } });
  assert.ok(svg.includes(cap.picture));
  for (const item of items.filter(({ id, kind }) => id !== 'cap' && kind !== 'hair')) assert.equal(svg.includes(item.picture), false, item.id);
  assert.equal(drawFigure({ figure: 'boy', hairColor: 'black', worn: { top: 'neznama-vec' } }),
    drawFigure({ figure: 'boy', hairColor: 'black', worn: {} }));
});

test('bez vybraného účesu nebo s neznámým má postava účes, se kterým začíná', () => {
  for (const [figure, id] of Object.entries(FIGURES)) {
    assert.equal(getHairstyle({ figure, worn: {} }).id, id);
    assert.equal(getHairstyle({ figure, worn: { hair: 'neznamy-uces' } }).id, id);
    assert.equal(getHairstyle({ figure, worn: { hair: 'mohawk' } }).id, 'mohawk');
  }
});

test('část účesu přes obrys čepice je vidět bez věci na hlavě a pod Korunou, pod čepicí ne', () => {
  for (const { id, top } of hairstyles.filter(item => item.top)) {
    for (const head of [undefined, 'crown', 'neznama-vec']) assert.ok(draw({ hair: id, head }).includes(top), `${id}, ${head}`);
    for (const head of ['cap', 'propeller-cap', 'pineapple-hat']) {
      assert.equal(draw({ hair: id, head }).includes(top), false, `${id}, ${head}`);
    }
  }
});

test('náhled účesu má zvolenou barvu vlasů', () => {
  for (const item of hairstyles) {
    for (const [name, color] of Object.entries(HAIR_COLORS)) assert.ok(drawItem(item, name).includes(`<g fill="${color}"`), item.id);
  }
});
