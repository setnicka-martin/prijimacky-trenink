import { add, multiply, subtract } from './arithmetic.js';
import { createGenerator, drawUntil, pick, plural, randomInt } from './helpers.js';

export const id = 'coin-sums';
export const title = 'Částky z mincí';

const COIN_NAMES = { 1: 'jednokorunov', 2: 'dvoukorunov', 5: 'pětikorunov', 10: 'desetikorunov', 20: 'dvacetikorunov', 50: 'padesátikorunov' };
const COINS = [1, 2, 5, 10, 20, 50];
// Trojice mincí, ze kterých se vytahuje. Druhá je desetkrát větší, chová se tedy stejně.
const DRAWN_COINS = [[1, 2, 5], [10, 20, 50]];
const PAID_COINS = [[1, 2, 5], [1, 2, 10], [1, 5, 10], [2, 5, 10], [5, 10, 20], [10, 20, 50]];

export const { drawParameters, build } = createGenerator([
  {
    total: { draw: random => ({ values: pick(random, DRAWN_COINS), counts: drawCounts(random, 6) }), build: buildTotal },
    extremes: { draw: random => drawTaken(random, 2, 4), build: buildExtremes },
  },
  {
    fewest: { draw: random => drawUntil(() => ({ amount: randomInt(random, 13, 99) }), ({ amount }) => !COINS.includes(amount)), build: buildFewest },
    possible: { draw: random => ({ values: pick(random, DRAWN_COINS), counts: drawCounts(random, 3) }), build: buildPossible },
  },
  {
    missing: { draw: drawMissing, build: buildMissing },
    ways: { draw: drawWays, build: buildWays },
  },
]);

function drawCounts(random, max) {
  return [0, 1, 2].map(() => randomInt(random, 1, max));
}

function drawTaken(random, min, max) {
  return drawUntil(
    () => ({ values: pick(random, DRAWN_COINS), counts: drawCounts(random, 4), taken: randomInt(random, min, max) }),
    ({ counts, taken }) => counts.reduce(add) > taken);
}

function drawMissing(random) {
  return drawUntil(() => drawTaken(random, 3, 5), parameters => {
    const { length } = findMissing(parameters);
    return length >= 2 && length <= 5;
  });
}

function drawWays(random) {
  return drawUntil(() => {
    const values = pick(random, PAID_COINS);
    return { values, amount: values[0] * randomInt(random, 5, 30) };
  }, ({ values, amount }) => {
    const ways = listWays(values, amount);
    return amount >= values[2] && ways.length >= 4 && ways.length <= 8;
  });
}

function buildTotal({ values, counts }) {
  const amounts = values.map((value, i) => multiply(counts[i], value));
  const answer = amounts.reduce(add);
  return {
    text: `V kasičce jsou tyto mince: ${formatContent(values, counts)}.`,
    questions: [{ label: 'Kolik korun je v kasičce?', unit: 'Kč', answer }],
    solution: [
      ...values.map((value, i) => `${formatCoins(counts[i], value)}: ${counts[i]} · ${value} = ${amounts[i]} Kč.`),
      `Dohromady: ${amounts.join(' + ')} = ${answer} Kč.`,
    ],
  };
}

function buildExtremes({ values, counts, taken }) {
  const all = values.flatMap((value, i) => Array(counts[i]).fill(value));
  const [lowest, highest] = [all.slice(0, taken), all.toReversed().slice(0, taken)];
  return {
    text: describeTaking(values, counts, taken),
    questions: [
      { label: 'Jaká je nejmenší částka, kterou může vytáhnout?', unit: 'Kč', answer: lowest.reduce(add) },
      { label: 'Jaká je největší částka, kterou může vytáhnout?', unit: 'Kč', answer: highest.reduce(add) },
    ],
    solution: [
      `Nejmenší částka je z mincí s nejmenší hodnotou: ${lowest.join(' + ')} = ${lowest.reduce(add)} Kč.`,
      `Největší částka je z mincí s největší hodnotou: ${highest.join(' + ')} = ${highest.reduce(add)} Kč.`,
    ],
  };
}

function buildFewest({ amount }) {
  const used = [];
  let rest = amount;
  for (const value of COINS.toReversed()) {
    while (rest >= value) {
      used.push(value);
      rest = subtract(rest, value);
    }
  }
  return {
    text: `Chceme zaplatit přesně ${amount} Kč co nejmenším počtem mincí. ` +
      `Máme dost mincí všech hodnot: ${COINS.join(', ')} Kč.`,
    questions: [{ label: 'Kolik mincí použijeme?', answer: used.length }],
    solution: [
      'Bereme vždy minci s největší hodnotou, která se do zbytku ještě vejde.',
      `${used.join(' + ')} = ${amount}, to ${plural(used.length, 'je', 'jsou', 'je')} ${used.length} ${plural(used.length, 'mince', 'mince', 'mincí')}.`,
    ],
  };
}

function buildPossible({ values, counts }) {
  const pairs = values.flatMap((first, i) => values.slice(i).flatMap((second, j) =>
    (j > 0 || counts[i] > 1 ? [[first, second]] : [])));
  return {
    text: describeTaking(values, counts, 2),
    questions: [{ label: 'Kolik různých částek může vytáhnout?', answer: new Set(pairs.map(pair => pair.reduce(add))).size }],
    solution: [
      'Vypíšeme všechny dvojice mincí. Dvě stejné jdou vytáhnout, jen když jsou v kasičce aspoň dvě.',
      `${pairs.map(pair => `${pair.join(' + ')} = ${pair.reduce(add)}`).join(', ')}.`,
      `Různých částek je ${pairs.length}.`,
    ],
  };
}

function buildMissing({ values, counts, taken }) {
  const [unit, , largest] = values;
  const sums = listSums({ values, counts, taken });
  const all = sums.flatMap(group => group.sums);
  const [lowest, highest] = [Math.min(...all), Math.max(...all)];
  const missing = findMissing({ values, counts, taken });
  const wanted = unit === 1 ? 'částek' : 'částek v celých desítkách korun';
  return {
    text: `${describeTaking(values, counts, taken)} Dostane nejméně ${lowest} Kč a nejvíce ${highest} Kč.`,
    questions: [
      { label: `Kolik ${wanted} mezi ${lowest} a ${highest} Kč vytáhnout nemůže?`, answer: missing.length },
      { label: 'Která z nich je nejmenší?', unit: 'Kč', answer: missing[0] },
      { label: 'Která z nich je největší?', unit: 'Kč', answer: missing.at(-1) },
    ],
    solution: [
      `Vypíšeme částky podle toho, kolik je mezi vytaženými mincemi ${COIN_NAMES[largest]}ých.`,
      ...sums.map(group => `Počet ${group.count}: ${group.sums.join(', ')} Kč.`),
      `Chybí ${missing.join(', ')} Kč, ${plural(missing.length, 'je', 'jsou', 'je')} to ${missing.length} ${plural(missing.length, 'částka', 'částky', 'částek')}.`,
    ],
  };
}

function buildWays({ values, amount }) {
  const [small, middle, large] = values;
  const ways = listWays(values, amount);
  const largeCounts = [...new Set(ways.map(way => way[2]))];
  return {
    text: `Chceme zaplatit přesně ${amount} Kč. Máme dost mincí s hodnotou ${small}, ${middle} a ${large} Kč, některé použít nemusíme.`,
    questions: [{ label: 'Kolika různými způsoby jde částka zaplatit?', answer: ways.length }],
    solution: [
      `Zkoušíme postupně, kolik použijeme mincí s hodnotou ${large} Kč.`,
      ...largeCounts.map(count => {
        const rest = subtract(amount, multiply(count, large));
        const middles = ways.filter(way => way[2] === count).map(way => way[1]);
        return `Počet ${count}: ${plural(rest, 'zbývá', 'zbývají', 'zbývá')} ${rest} Kč. Mincí s hodnotou ${middle} Kč může být ${middles.length === 1 ? 'jen ' : ''}${joinOr(middles)}, ` +
          `to ${plural(middles.length, 'je', 'jsou', 'je')} ${middles.length} ${plural(middles.length, 'způsob', 'způsoby', 'způsobů')}.`;
      }),
      `Dohromady ${ways.length} ${plural(ways.length, 'způsob', 'způsoby', 'způsobů')}.`,
    ],
  };
}

// Částky z daného počtu vytažených mincí, po skupinách podle počtu mincí s největší hodnotou.
function listSums({ values: [small, middle, large], counts, taken }) {
  const groups = [];
  for (let c = 0; c <= Math.min(counts[2], taken); c++) {
    const sums = [];
    for (let b = 0; b <= Math.min(counts[1], taken - c); b++) {
      const a = taken - b - c;
      if (a <= counts[0]) sums.push(add(add(multiply(a, small), multiply(b, middle)), multiply(c, large)));
    }
    if (sums.length > 0) groups.push({ count: c, sums });
  }
  return groups;
}

function findMissing({ values, counts, taken }) {
  const sums = listSums({ values, counts, taken }).flatMap(group => group.sums);
  const [lowest, highest] = [Math.min(...sums), Math.max(...sums)];
  const missing = [];
  for (let sum = lowest; sum <= highest; sum += values[0]) if (!sums.includes(sum)) missing.push(sum);
  return missing;
}

// Způsoby zaplacení jako trojice počtů mincí.
function listWays([small, middle, large], amount) {
  const ways = [];
  for (let c = 0; c * large <= amount; c++) {
    for (let b = 0; b * middle + c * large <= amount; b++) {
      const rest = amount - b * middle - c * large;
      if (rest % small === 0) ways.push([rest / small, b, c]);
    }
  }
  return ways;
}

function describeTaking(values, counts, taken) {
  return `V kasičce jsou tyto mince: ${formatContent(values, counts)}. ` +
    `Matěj z ní poslepu vytáhne ${taken} ${plural(taken, 'minci', 'mince', 'mincí')}.`;
}

function formatContent(values, counts) {
  const coins = values.map((value, i) => formatCoins(counts[i], value));
  return `${coins.slice(0, -1).join(', ')} a ${coins.at(-1)}`;
}

function formatCoins(count, value) {
  const name = COIN_NAMES[value];
  return `${count} ${plural(count, `${name}á mince`, `${name}é mince`, `${name}ých mincí`)}`;
}

function joinOr(numbers) {
  return numbers.length === 1 ? `${numbers[0]}` : `${numbers.slice(0, -1).join(', ')} nebo ${numbers.at(-1)}`;
}
