import { add, divide, multiply, subtract } from './arithmetic.js';
import { createGenerator, drawUntil, formatNumber, plural, randomInt } from './helpers.js';

export const id = 'smallest-number';
export const title = 'Nejmenší počet';

const BOXES = [
  { place: 'Do jedné krabičky', few: 'vejce', many: 'vajec', boxes: 'krabiček' },
  { place: 'Do jednoho auta', few: 'děti', many: 'dětí', boxes: 'aut' },
  { place: 'Do jednoho alba', few: 'fotky', many: 'fotek', boxes: 'alb' },
  { place: 'Na jednu polici', few: 'knihy', many: 'knih', boxes: 'polic' },
];
const PAIRS = [
  { first: 'Rohlíky', second: 'párky', firsts: 'rohlíků', seconds: 'párků' },
  { first: 'Šrouby', second: 'matice', firsts: 'šroubů', seconds: 'matic' },
  { first: 'Hrnky', second: 'talířky', firsts: 'hrnků', seconds: 'talířků' },
];
const TIMES_NAMES = { 2: 'dvakrát', 3: 'třikrát' };

export const { drawParameters, build } = createGenerator([
  {
    boxes: { draw: drawBoxes, build: buildBoxes },
    common: {
      draw: random => ({ theme: randomInt(random, 0, PAIRS.length - 1), ...drawSizes(random, 2, 10) }),
      build: buildCommon,
    },
  },
  {
    exchange: { draw: drawExchange, build: buildExchange },
    rest: { draw: drawRest, build: buildRest },
  },
  {
    prizes: { draw: drawPrizes, build: buildPrizes },
    cheapest: { draw: drawCheapest, build: buildCheapest },
  },
]);

function drawBoxes(random) {
  return drawUntil(
    () => ({ theme: randomInt(random, 0, BOXES.length - 1), size: randomInt(random, 3, 9), count: randomInt(random, 20, 80) }),
    ({ size, count }) => count % size !== 0);
}

// Větší číslo není násobek menšího, jinak by hned bylo výsledkem.
function drawSizes(random, min, max) {
  return drawUntil(
    () => ({ first: randomInt(random, min, max), second: randomInt(random, min, max) }),
    ({ first, second }) => Math.max(first, second) % Math.min(first, second) !== 0);
}

function drawExchange(random) {
  return drawUntil(
    () => ({ points: randomInt(random, 3, 12), stickers: randomInt(random, 2, 6), wanted: randomInt(random, 8, 40) }),
    ({ points, stickers, wanted }) => points !== stickers && wanted % stickers !== 0 && wanted > 2 * stickers);
}

function drawRest(random) {
  const { first, second } = drawUntil(() => drawSizes(random, 3, 10), sizes => sizes.first < sizes.second);
  return { first, second, rest: randomInt(random, 1, first - 1) };
}

function drawPrizes(random) {
  return drawUntil(() => ({
    stickerPoints: randomInt(random, 2, 9),
    stickers: randomInt(random, 2, 7),
    posterPoints: randomInt(random, 5, 25),
    posters: randomInt(random, 2, 5),
    times: randomInt(random, 2, 3),
  }), parameters => {
    const count = findPosters(parameters);
    // Nejmenší možný počet plakátů nesmí vyhovět hned, ale ani až po dlouhém zkoušení.
    return count > parameters.posters && count <= 5 * parameters.posters && parameters.stickerPoints !== parameters.stickers;
  });
}

function drawCheapest(random) {
  return drawUntil(() => {
    const small = randomInt(random, 2, 5);
    const large = randomInt(random, small + 2, 12);
    return {
      small, large,
      smallPrice: 5 * randomInt(random, 2, 12), largePrice: 5 * randomInt(random, 4, 30),
      wanted: randomInt(random, 2 * large + 1, 4 * large),
    };
  }, parameters => {
    const options = listPurchases(parameters);
    const lowest = Math.min(...options.map(option => option.price));
    const best = options.filter(option => option.price === lowest);
    const { small, large, smallPrice, largePrice } = parameters;
    // Velké balení je výhodnější na kus a nejlevnější nákup je jediný a z obou balení.
    return largePrice > smallPrice && largePrice * small < smallPrice * large
      && best.length === 1 && best[0].smalls > 0 && best[0].larges > 0;
  });
}

function buildBoxes({ theme, size, count }) {
  const { place, few, many, boxes } = BOXES[theme];
  const rest = count % size;
  const full = divide(subtract(count, rest), size);
  const answer = add(full, 1);
  return {
    text: `${place} se ${plural(size, '', 'vejdou', 'vejde')} nejvýše ${size} ${plural(size, '', few, many)}.`,
    questions: [{ label: `Kolik ${boxes} je nejméně potřeba, aby se vešlo ${count} ${many}?`, answer }],
    solution: [
      `${count} : ${size} = ${full}, zbytek ${rest}.`,
      `I na zbytek je potřeba místo, proto o 1 více: ${full} + 1 = ${answer}.`,
    ],
  };
}

function buildCommon({ theme, first, second }) {
  const { first: firstName, second: secondName, firsts, seconds } = PAIRS[theme];
  const { answer, steps } = findCommonMultiple(first, second);
  return {
    text: `${firstName} se prodávají v balení po ${first}, ${secondName} v balení po ${second}. ` +
      `Chceme koupit stejný počet ${firsts} a ${seconds}, jen celá balení.`,
    questions: [{ label: `Kolik ${firsts} musíme koupit nejméně?`, answer }],
    solution: steps,
  };
}

function buildExchange({ points, stickers, wanted }) {
  const rest = wanted % stickers;
  const full = divide(subtract(wanted, rest), stickers);
  const exchanges = add(full, 1);
  const answer = multiply(exchanges, points);
  return {
    text: `V soutěži se za ${plural(points, '', 'každé', 'každých')} ${points} ${plural(points, '', 'body', 'bodů')} ` +
      `${plural(stickers, '', 'dostanou', 'dostane')} ${stickers} ` +
      `${plural(stickers, '', 'samolepky', 'samolepek')}. Menší počet bodů vyměnit nejde.`,
    questions: [{ label: `Kolik bodů je nejméně potřeba, aby Anežka měla aspoň ${wanted} samolepek?`, answer }],
    solution: [
      `${wanted} : ${stickers} = ${full}, zbytek ${rest}. Vyměnit tedy musí ještě jednou navíc, dohromady ${exchanges}krát.`,
      `Potřebuje ${exchanges} · ${points} = ${answer} bodů.`,
    ],
  };
}

function buildRest({ first, second, rest }) {
  const { answer: common, steps } = findCommonMultiple(first, second);
  const answer = add(common, rest);
  const remains = `${plural(rest, 'zbude', 'zbudou', 'zbude')} ${rest}`;
  return {
    text: `Když kuličky rozdělíme na hromádky po ${first}, ${remains}. Když je rozdělíme na hromádky po ${second}, ${remains} také. ` +
      `Aspoň jednu hromádku z nich složíme vždy.`,
    questions: [{ label: 'Kolik je kuliček nejméně?', answer }],
    solution: [
      `Bez zbylých kuliček jde ostatní rozdělit po ${first} i po ${second} beze zbytku.`,
      ...steps,
      `Se zbylými: ${common} + ${rest} = ${answer}.`,
    ],
  };
}

function buildPrizes(parameters) {
  const { stickerPoints, stickers, posterPoints, posters, times } = parameters;
  const posterCount = findPosters(parameters);
  const stickerCount = multiply(posterCount, times);
  const [posterTimes, stickerTimes] = [divide(posterCount, posters), divide(stickerCount, stickers)];
  const [forPosters, forStickers] = [multiply(posterTimes, posterPoints), multiply(stickerTimes, stickerPoints)];
  const answer = add(forPosters, forStickers);
  const tried = Array.from({ length: posterTimes }, (_, i) => multiply(posters, i + 1));
  return {
    text: `Body ze soutěže se mění jen takto: ${stickers} ${plural(stickers, '', 'samolepky', 'samolepek')} ` +
      `za ${stickerPoints} ${plural(stickerPoints, '', 'body', 'bodů')}, ${posters} ${plural(posters, '', 'plakáty', 'plakátů')} ` +
      `za ${posterPoints} bodů. Tobiáš vyměnil všechny své body, dostal aspoň jeden plakát a ${TIMES_NAMES[times]} tolik samolepek.`,
    questions: [{ label: 'Kolik bodů měl nejméně?', answer }],
    solution: [
      `Počet plakátů je násobek ${posters}, samolepek je ${TIMES_NAMES[times]} tolik a jejich počet musí být násobek ${stickers}.`,
      `Zkoušíme: ${tried.map(count => `${count} · ${times} = ${multiply(count, times)}`).join(', ')}. ` +
        `Násobek ${stickers} je poprvé ${stickerCount}.`,
      `${posterCount} ${plural(posterCount, '', 'plakáty', 'plakátů')}: ${posterCount} : ${posters} = ${posterTimes}, ${posterTimes} · ${posterPoints} = ${forPosters} bodů.`,
      `${stickerCount} samolepek: ${stickerCount} : ${stickers} = ${stickerTimes}, ${stickerTimes} · ${stickerPoints} = ${forStickers} ${plural(forStickers, '', 'body', 'bodů')}.`,
      `Dohromady: ${forPosters} + ${forStickers} = ${answer} bodů.`,
    ],
  };
}

function buildCheapest(parameters) {
  const { small, large, smallPrice, largePrice, wanted } = parameters;
  const options = listPurchases(parameters);
  const answer = Math.min(...options.map(option => option.price));
  return {
    text: `Fixy se prodávají v malém balení po ${small} za ${smallPrice} Kč a ve velkém balení po ${large} za ${largePrice} Kč. ` +
      `Potřebujeme aspoň ${wanted} fixů.`,
    questions: [{ label: 'Kolik korun musíme zaplatit nejméně?', unit: 'Kč', answer }],
    solution: [
      'Zkoušíme postupně počet velkých balení a zbytek doplníme malými.',
      ...options.map(({ larges, smalls, price }) =>
        `Velká ${larges}, malá ${smalls}: ${larges} · ${largePrice} + ${smalls} · ${smallPrice} = ${formatNumber(price)} Kč.`),
      `Nejméně je ${formatNumber(answer)} Kč.`,
    ],
  };
}

// Nejmenší společný násobek vypsáním násobků většího čísla.
function findCommonMultiple(first, second) {
  const [smaller, larger] = [Math.min(first, second), Math.max(first, second)];
  const multiples = [larger];
  while (multiples.at(-1) % smaller !== 0) multiples.push(add(multiples.at(-1), larger));
  const answer = multiples.at(-1);
  return {
    answer,
    steps: [
      `Vypisujeme násobky ${larger}, dokud nejde o násobek ${smaller}: ${multiples.join(', ')}.`,
      `Číslo ${answer} jde dělit oběma: ${answer} : ${larger} = ${multiples.length}, ${answer} : ${smaller} = ${answer / smaller}.`,
    ],
  };
}

// Nejmenší počet plakátů, ke kterému jde vyměnit přesný počet samolepek.
function findPosters({ stickers, posters, times }) {
  let count = posters;
  while (count * times % stickers !== 0) count += posters;
  return count;
}

function listPurchases({ small, large, smallPrice, largePrice, wanted }) {
  return Array.from({ length: Math.ceil(wanted / large) + 1 }, (_, larges) => {
    const smalls = Math.ceil(Math.max(0, wanted - larges * large) / small);
    return { larges, smalls, price: add(multiply(larges, largePrice), multiply(smalls, smallPrice)) };
  });
}
