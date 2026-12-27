import { divide, divideMentally, multiply } from './arithmetic.js';
import { createGenerator, drawUntil, formatNumber, plural, randomInt } from './helpers.js';

export const id = 'direct-proportion';
export const title = 'Přímá úměrnost';

// Věci, které se kupují na kusy.
const PIECES = [
  { one: 'sešit', few: 'sešity', many: 'sešitů' },
  { one: 'rohlík', few: 'rohlíky', many: 'rohlíků' },
  { one: 'pastelka', few: 'pastelky', many: 'pastelek' },
  { one: 'balonek', few: 'balonky', many: 'balonků' },
];
const INGREDIENTS = ['rýže', 'mouky', 'těstovin', 'čočky'];
const GOODS = ['sýra', 'ořechů', 'jahod', 'bonbonů', 'šunky'];

export const { drawParameters, build } = createGenerator([
  {
    price: { draw: drawPieces, build: buildPrice },
    amount: { draw: drawPieces, build: buildAmount },
  },
  {
    recipe: { draw: drawRecipe, build: buildRecipe },
    weight: {
      draw: random => ({ goods: drawIndex(random, GOODS), hundred: randomInt(random, 4, 30), hundreds: randomInt(random, 2, 9) }),
      build: buildWeight,
    },
  },
  {
    shop: { draw: drawShop, build: buildShop },
    pack: { draw: drawPack, build: buildPack },
  },
]);

function drawIndex(random, list) {
  return randomInt(random, 0, list.length - 1);
}

function drawPieces(random) {
  return drawUntil(() => ({
    pieces: drawIndex(random, PIECES),
    price: randomInt(random, 2, 9),
    known: randomInt(random, 2, 9),
    wanted: randomInt(random, 2, 12),
  }), ({ known, wanted }) => known !== wanted);
}

function drawRecipe(random) {
  return drawUntil(() => ({
    ingredient: drawIndex(random, INGREDIENTS),
    portion: 10 * randomInt(random, 2, 9),
    known: randomInt(random, 2, 6),
    wanted: randomInt(random, 2, 10),
    last: randomInt(random, 2, 12),
  }), ({ known, wanted, last }) => new Set([known, wanted, last]).size === 3);
}

// hundred je cena 100 g, bought počet stovek gramů, které se kupují za danou částku.
function drawShop(random) {
  return drawUntil(() => ({
    goods: drawIndex(random, GOODS),
    hundred: randomInt(random, 11, 45),
    hundreds: randomInt(random, 2, 9),
    bought: randomInt(random, 2, 9),
  }), ({ hundred, hundreds, bought }) => hundreds !== bought && hundred * bought <= 100);
}

function drawPack(random) {
  return drawUntil(() => drawShop(random), ({ hundreds }) => hundreds !== 5);
}

function buildPrice({ pieces, price, known, wanted }) {
  const total = multiply(known, price);
  const answer = multiply(wanted, price);
  return {
    text: `${formatPieces(known, pieces)} stojí ${total} Kč.`,
    questions: [{ label: `Kolik korun stojí ${formatPieces(wanted, pieces)}?`, unit: 'Kč', answer }],
    solution: [
      explainOne(pieces, total, known, price),
      `${formatPieces(wanted, pieces)}: ${wanted} · ${price} = ${answer} Kč.`,
    ],
  };
}

function buildAmount({ pieces, price, known, wanted }) {
  const total = multiply(known, price);
  const money = multiply(wanted, price);
  return {
    text: `${formatPieces(known, pieces)} stojí ${total} Kč.`,
    questions: [{ label: `Kolik ${PIECES[pieces].many} koupíme za ${money} Kč?`, answer: divide(money, price) }],
    solution: [
      explainOne(pieces, total, known, price),
      `Za ${money} Kč koupíme ${money} : ${price} = ${wanted}.`,
    ],
  };
}

function explainOne(pieces, total, known, price) {
  return `1 ${PIECES[pieces].one} stojí ${total} : ${known} = ${divide(total, known)} Kč.`;
}

function buildRecipe({ ingredient, portion, known, wanted, last }) {
  const [knownGrams, wantedGrams, lastGrams] = [known, wanted, last].map(count => multiply(count, portion));
  const name = INGREDIENTS[ingredient];
  return {
    text: `Na ${formatPortions(known)} je potřeba ${knownGrams} g ${name}.`,
    questions: [
      { label: `Kolik gramů ${name} je potřeba na ${formatPortions(wanted)}?`, unit: 'g', answer: wantedGrams },
      { label: `Na kolik porcí vystačí ${formatNumber(lastGrams)} g ${name}?`, answer: divide(lastGrams, portion) },
    ],
    solution: [
      `Na 1 porci je potřeba ${knownGrams} : ${known} = ${divide(knownGrams, known)} g.`,
      `Na ${formatPortions(wanted)}: ${wanted} · ${portion} = ${wantedGrams} g.`,
      `${formatNumber(lastGrams)} g vystačí na ${formatNumber(lastGrams)} : ${portion} = ${last}.`,
    ],
  };
}

function buildWeight({ goods, hundred, hundreds }) {
  const kilogram = multiply(hundred, 10);
  const answer = multiply(hundred, hundreds);
  return {
    text: `1 kg ${GOODS[goods]} stojí ${kilogram} Kč.`,
    questions: [{ label: `Kolik korun stojí ${multiply(hundreds, 100)} g ${GOODS[goods]}?`, unit: 'Kč', answer }],
    solution: [
      explainHundred(kilogram),
      `${multiply(hundreds, 100)} g stojí ${hundreds} · ${hundred} = ${answer} Kč.`,
    ],
  };
}

function buildShop({ goods, hundred, hundreds, bought }) {
  const kilogram = multiply(hundred, 10);
  const price = multiply(hundred, hundreds);
  return {
    text: `1 kg ${GOODS[goods]} stojí ${kilogram} Kč.`,
    questions: [
      { label: `Kolik korun stojí ${multiply(hundreds, 100)} g ${GOODS[goods]}?`, unit: 'Kč', answer: price },
      askWeight(goods, hundred, bought),
    ],
    solution: [
      explainHundred(kilogram),
      `${multiply(hundreds, 100)} g stojí ${hundreds} · ${hundred} = ${price} Kč.`,
      explainWeight(hundred, bought),
    ],
  };
}

function buildPack({ goods, hundred, hundreds, bought }) {
  const price = multiply(hundred, hundreds);
  const grams = multiply(hundreds, 100);
  return {
    text: `Balení ${grams} g ${GOODS[goods]} stojí ${price} Kč. Kilogramová cena je u všech balení stejná.`,
    questions: [
      { label: `Kolik korun stojí 1 kg ${GOODS[goods]}?`, unit: 'Kč', answer: multiply(hundred, 10) },
      askWeight(goods, hundred, bought),
    ],
    solution: [
      `${grams} g je ${hundreds}krát 100 g, 100 g tedy stojí ${price} : ${hundreds} = ${divide(price, hundreds)} Kč.`,
      `1 kg je 10krát 100 g a stojí 10 · ${hundred} = ${multiply(hundred, 10)} Kč.`,
      explainWeight(hundred, bought),
    ],
  };
}

function askWeight(goods, hundred, bought) {
  return { label: `Kolik gramů ${GOODS[goods]} koupíme za ${multiply(hundred, bought)} Kč?`, unit: 'g', answer: multiply(bought, 100) };
}

function explainHundred(kilogram) {
  return `1 kg je 1\u00a0000 g, tedy 10krát 100 g. 100 g stojí ${kilogram} : 10 = ${divide(kilogram, 10)} Kč.`;
}

function explainWeight(hundred, bought) {
  const money = multiply(hundred, bought);
  return `Za ${money} Kč koupíme ${money} : ${hundred} = ${divideMentally(money, hundred)}krát 100 g, to je ${multiply(bought, 100)} g.`;
}

function formatPieces(count, pieces) {
  const { one, few, many } = PIECES[pieces];
  return `${count} ${plural(count, one, few, many)}`;
}

function formatPortions(count) {
  return `${count} ${plural(count, 'porci', 'porce', 'porcí')}`;
}
