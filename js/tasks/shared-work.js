import { add, divide, multiply, subtract } from './arithmetic.js';
import { drawUntil, formatNumber, pick, plural, randomInt } from './helpers.js';

export const id = 'shared-work';
export const title = 'Společná práce';

export const THEMES = [
  {
    one: 'Tiskárna', first: 'První tiskárna', second: 'Druhá tiskárna', third: 'Třetí tiskárna',
    two: 'Dvě tiskárny', firstTwo: 'První dvě tiskárny', three: 'Tři tiskárny',
    does: 'vytiskne', do: 'vytisknou', few: 'stránky', many: 'stránek',
  },
  {
    one: 'Pec', first: 'První pec', second: 'Druhá pec', third: 'Třetí pec',
    two: 'Dvě pece', firstTwo: 'První dvě pece', three: 'Tři pece',
    does: 'upeče', do: 'upečou', few: 'rohlíky', many: 'rohlíků',
  },
  {
    one: 'Robot', first: 'První robot', second: 'Druhý robot', third: 'Třetí robot',
    two: 'Dva roboti', firstTwo: 'První dva roboti', three: 'Tři roboti',
    does: 'zabalí', do: 'zabalí', few: 'balíčky', many: 'balíčků',
  },
  {
    one: 'Linka', first: 'První linka', second: 'Druhá linka', third: 'Třetí linka',
    two: 'Dvě linky', firstTwo: 'První dvě linky', three: 'Tři linky',
    does: 'naplní', do: 'naplní', few: 'sklenice', many: 'sklenic',
  },
];
export const PART_NAMES = { 2: 'polovinu', 3: 'třetinu', 4: 'čtvrtinu' };
const MINUTES = [2, 3, 4, 5, 10];

export function drawParameters(level, random) {
  const theme = randomInt(random, 0, THEMES.length - 1);
  if (level === 0) {
    return {
      theme,
      ask: pick(random, ['pieces', 'minutes']),
      minutes: pick(random, MINUTES),
      pieces: randomInt(random, 2, 9) * pick(random, [1, 10]),
      times: randomInt(random, 2, 9),
    };
  }
  if (level === 1) {
    return {
      theme,
      minutes: pick(random, MINUTES),
      parts: randomInt(random, 2, 4),
      unit: randomInt(random, 2, 20),
      times: randomInt(random, 2, 6),
    };
  }
  return drawUntil(() => ({
    theme,
    minutes: 10,
    times: pick(random, [2, 3, 6]),
    parts: randomInt(random, 2, 4),
    unit: 10 * randomInt(random, 1, 10),
    slow: 10 * randomInt(random, 1, 10),
    split: pick(random, [2, 5]),
    count: randomInt(random, 3, 15),
  }), ({ parts, unit, slow, split, count }) =>
    slow < parts * unit && count % split !== 0 && /^[1-9]0*$/.test(String((parts + 1) * unit / split)));
}

// Stejná úloha s jinými čísly, dostane ji dítě po průvodci.
export function drawSimilar(level, { theme, ask }, random) {
  return { ...drawUntil(() => drawParameters(level, random), drawn => drawn.ask === ask), theme };
}

export function build(level, parameters) {
  return [buildOne, buildTwo, buildThree][level]({ ...parameters, theme: THEMES[parameters.theme] });
}

function buildOne({ theme, ask, minutes, pieces, times }) {
  const allMinutes = multiply(minutes, times);
  const allPieces = multiply(pieces, times);
  const rate = `${theme.one} ${theme.does} za ${formatMinutes(minutes)} ${formatPieces(pieces, theme)}.`;
  if (ask === 'pieces') {
    return {
      text: `${rate} Pracuje pořád stejně rychle.`,
      questions: [{ label: `Kolik ${theme.many} ${theme.does} za ${formatMinutes(allMinutes)}?`, answer: allPieces }],
      solution: [
        `Čas je ${allMinutes} : ${minutes} = ${divide(allMinutes, minutes)}krát delší.`,
        `Práce je také ${times}krát více: ${pieces} · ${times} = ${formatNumber(allPieces)}.`,
      ],
    };
  }
  return {
    text: `${rate} Pracuje pořád stejně rychle.`,
    questions: [{ label: `Za kolik minut ${theme.does} ${formatPieces(allPieces, theme)}?`, unit: 'min', answer: allMinutes }],
    solution: [
      `Práce je ${formatNumber(allPieces)} : ${pieces} = ${divide(allPieces, pieces)}krát více.`,
      `Čas je také ${times}krát delší: ${minutes} · ${times} = ${formatMinutes(allMinutes)}.`,
    ],
  };
}

function buildTwo({ theme, minutes, parts, unit, times }) {
  const { first, second, both, steps } = splitWork(theme, minutes, parts, unit);
  const allMinutes = multiply(minutes, times);
  const answer = multiply(second, times);
  return {
    text: `${theme.two} společně ${theme.do} za ${formatMinutes(minutes)} ${formatPieces(both, theme)}. ` +
      `${theme.second} přitom ${theme.does} o ${PART_NAMES[parts]} více než první. ` +
      'Pracují pořád stejně rychle.',
    questions: [
      { label: `Kolik ${theme.many} ${theme.does} ${theme.first.toLowerCase()} za ${formatMinutes(minutes)}?`, answer: first },
      { label: `Kolik ${theme.many} ${theme.does} ${theme.second.toLowerCase()} za ${formatMinutes(allMinutes)}?`, answer },
    ],
    solution: [
      ...steps,
      `Čas ${formatMinutes(allMinutes)} je ${allMinutes} : ${minutes} = ${divide(allMinutes, minutes)}krát delší, ` +
        `${theme.second.toLowerCase()} ${theme.does}: ${second} · ${times} = ${formatPieces(answer, theme)}.`,
    ],
  };
}

function buildThree({ theme, minutes, times, parts, unit, slow, split, count }) {
  const { first, second, both, steps } = splitWork(theme, minutes, parts, unit);
  const allMinutes = multiply(minutes, times);
  const all = multiply(add(both, slow), times);
  const bothLonger = multiply(both, times);
  const slowLonger = subtract(all, bothLonger);
  const partMinutes = divide(minutes, split);
  const partPieces = divide(second, split);
  const wanted = multiply(partPieces, count);
  const answer = multiply(partMinutes, divide(wanted, partPieces));
  return {
    text: `${theme.three} společně ${theme.do} za ${formatMinutes(allMinutes)} ${formatPieces(all, theme)}. ` +
      `${theme.firstTwo} společně ${theme.do} za ${formatMinutes(minutes)} ${formatPieces(both, theme)}. ` +
      `${theme.second} přitom ${theme.does} o ${PART_NAMES[parts]} více než první. ` +
      'Pracují pořád stejně rychle.',
    questions: [
      { label: `Kolik ${theme.many} ${theme.does} ${theme.third.toLowerCase()} za ${formatMinutes(allMinutes)}?`, answer: slowLonger },
      { label: `Kolik ${theme.many} ${theme.does} ${theme.first.toLowerCase()} za ${formatMinutes(minutes)}?`, answer: first },
      { label: `Za kolik minut ${theme.does} ${theme.second.toLowerCase()} ${formatPieces(wanted, theme)}?`, unit: 'min', answer },
    ],
    solution: [
      `${theme.firstTwo} ${theme.do} za ${formatMinutes(allMinutes)}: ${both} · ${times} = ${formatPieces(bothLonger, theme)}.`,
      `${theme.third} ${theme.does} za ${formatMinutes(allMinutes)} zbytek: ` +
        `${formatNumber(all)} − ${formatNumber(bothLonger)} = ${formatPieces(slowLonger, theme)}.`,
      ...steps,
      `${theme.second} ${theme.does} za ${formatMinutes(partMinutes)}: ${second} : ${split} = ${formatPieces(partPieces, theme)}.`,
      `${formatNumber(wanted)} : ${partPieces} = ${count}, trvá to ${count} · ${partMinutes} = ${formatMinutes(answer)}.`,
    ],
  };
}

// Rozdělí společnou práci prvních dvou na stejně velké díly.
export function splitWork(theme, minutes, parts, unit) {
  const secondParts = add(parts, 1);
  const allParts = add(parts, secondParts);
  const both = multiply(unit, allParts);
  const onePart = divide(both, allParts);
  const first = multiply(onePart, parts);
  const second = multiply(onePart, secondParts);
  return {
    first,
    second,
    both,
    steps: [
      `Když ${theme.first.toLowerCase()} zvládne ${formatParts(parts)} práce, ${theme.second.toLowerCase()} ` +
        `zvládne o ${PART_NAMES[parts]} více, tedy ${formatParts(secondParts)}. Dohromady je to ${formatParts(allParts)}.`,
      `Za ${formatMinutes(minutes)} je jeden díl: ${formatNumber(both)} : ${allParts} = ${onePart}.`,
      `${theme.first} ${theme.does} za ${formatMinutes(minutes)}: ${onePart} · ${parts} = ${formatPieces(first, theme)}, ` +
        `${theme.second.toLowerCase()}: ${onePart} · ${secondParts} = ${formatPieces(second, theme)}.`,
    ],
  };
}

// Jediný kus se v úlohách nevyskytuje.
export function formatPieces(count, theme) {
  return `${formatNumber(count)} ${plural(count, '', theme.few, theme.many)}`;
}

export function formatMinutes(count) {
  return `${count} ${plural(count, 'minutu', 'minuty', 'minut')}`;
}

export function formatParts(count) {
  return `${count} ${plural(count, 'díl', 'díly', 'dílů')}`;
}
