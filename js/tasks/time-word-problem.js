import { add, divide, multiply, subtract } from './arithmetic.js';
import { drawUntil, pick, randomInt } from './helpers.js';

export const id = 'time-word-problem';
export const title = 'Slovní úloha s časem';
export const streakLevels = [2];

const THEMES = [
  {
    person: 'Klára',
    tell: (repeat, minutes, words, extra) =>
      `${repeat} cvičila na klavír, pokaždé ${minutes} minut. Pak ještě ${words} zpívala a ${extra} minut psala noty.`,
    other: 'Adam', spent: 'strávil', shorter: 'četl', longer: 'kreslil',
  },
  {
    person: 'Filip',
    tell: (repeat, minutes, words, extra) =>
      `${repeat} trénoval střelbu na branku, pokaždé ${minutes} minut. Pak ještě ${words} běhal a ${extra} minut se protahoval.`,
    other: 'Ema', spent: 'strávila', shorter: 'plavala', longer: 'jezdila na kole',
  },
  {
    person: 'Eliška',
    tell: (repeat, minutes, words, extra) =>
      `${repeat} malovala kulisy, pokaždé ${minutes} minut. Pak ještě ${words} šila kostým a ${extra} minut uklízela.`,
    other: 'Marek', spent: 'strávil', shorter: 'opakoval text', longer: 'stavěl jeviště',
  },
  {
    person: 'Ondra',
    tell: (repeat, minutes, words, extra) =>
      `${repeat} stavěl model letadla, pokaždé ${minutes} minut. Pak ještě ${words} model barvil a ${extra} minut psal návod.`,
    other: 'Julie', spent: 'strávila', shorter: 'lepila model lodi', longer: 'skládala stavebnici',
  },
];
const REPEAT_NAMES = { 2: 'dvakrát', 3: 'třikrát', 4: 'čtyřikrát' };
const TIME_NAMES = { 15: 'čtvrt hodiny', 30: 'půl hodiny', 45: 'tři čtvrtě hodiny', 60: 'hodinu' };
const TIME_EXPLANATIONS = { 15: 'Čtvrt hodiny', 30: 'Půl hodiny', 45: 'Tři čtvrtě hodiny', 60: 'Hodina' };

export function drawParameters(level, random) {
  const draw = () => ({
    theme: randomInt(random, 0, THEMES.length - 1),
    repeat: randomInt(random, 2, 4),
    minutes: 5 * randomInt(random, 4, 11),
    inWords: pick(random, [15, 30, 45, 60]),
    extra: 5 * randomInt(random, 1, 7),
  });
  if (level === 0) return draw();
  if (level === 1) return drawUntil(draw, parameters => getTotal(parameters) % 2 === 0);

  const parameters = drawUntil(
    // Od rozdílu 15 minut se na stejnou stranu od poloviny vejdou dvě možnosti.
    () => ({ ...draw(), difference: 5 * randomInt(random, 3, 8), ask: pick(random, ['shorter', 'longer']) }),
    drawn => {
      const doubled = getTotal(drawn) - drawn.difference;
      return doubled % 2 === 0 && doubled / 2 >= 40;
    });
  const { shorter, longer } = splitTime(parameters);
  // Obě části jsou v nabídce ještě jednou, posunuté o méně než polovinu rozdílu. Rozdíl ze zadání tak mají dvě dvojice
  // a na stejné straně od poloviny jako odpověď je právě jedna chybná možnost. Pátá je na opačné straně.
  const shift = pick(random, [-5, 5]) * randomInt(random, 1, Math.ceil(parameters.difference / 10) - 1);
  const parts = [shorter, longer, shorter + shift, longer + shift];
  const distance = 5 * randomInt(random, 1, 4);
  const [answer, fifth] = parameters.ask === 'shorter'
    ? [shorter, Math.max(...parts) + distance]
    : [longer, Math.min(...parts) - distance];
  return { ...parameters, wrong: [...parts, fifth].filter(minutes => minutes !== answer) };
}

export function build(level, parameters) {
  const { repeat, minutes, inWords, extra } = parameters;
  const theme = THEMES[parameters.theme];
  const story = `${theme.person} ${theme.tell(REPEAT_NAMES[repeat], minutes, TIME_NAMES[inWords], extra)}`;
  const total = getTotal(parameters);
  const totalSteps = [
    `${TIME_EXPLANATIONS[inWords]} je ${inWords} minut.`,
    `Celkem: ${repeat} · ${minutes} + ${inWords} + ${extra} = ${multiply(repeat, minutes)} + ${inWords} + ${extra} = ${total} minut.`,
  ];

  if (level === 0) {
    return {
      text: story,
      questions: [{ label: 'Kolik minut to bylo celkem?', unit: 'min', answer: total }],
      solution: totalSteps,
    };
  }

  const sameTime = `${theme.other} ${theme.spent} dvěma činnostmi celkem stejně dlouhou dobu jako ${theme.person}: ` +
    `nejdřív ${theme.shorter}, potom ${theme.longer}.`;
  if (level === 1) {
    const answer = divide(total, 2);
    return {
      text: `${story} ${sameTime} Obojí trvalo stejně dlouho.`,
      questions: [{ label: `Kolik minut ${theme.other} ${theme.shorter}?`, unit: 'min', answer }],
      solution: [...totalSteps, `Dvě stejné části: ${total} : 2 = ${answer} minut.`],
    };
  }

  const { difference, ask, wrong } = parameters;
  const { shorter, longer, doubled } = splitTime(parameters);
  const answer = ask === 'shorter' ? shorter : longer;
  const solution = [
    ...totalSteps,
    `Bez rozdílu by obě části byly stejně dlouhé: ${total} − ${difference} = ${doubled} minut.`,
    `Kratší část: ${doubled} : 2 = ${shorter} minut.`,
  ];
  if (ask === 'longer') solution.push(`Delší část: ${shorter} + ${difference} = ${longer} minut.`);
  return {
    text: `${story} ${sameTime} Druhá činnost trvala o ${difference} minut déle než první.`,
    questions: [{
      label: `Jak dlouho ${theme.other} ${theme[ask]}?`,
      choices: [answer, ...wrong].sort((a, b) => a - b).map(formatChoice),
      answer: formatChoice(answer),
    }],
    solution,
  };
}

function getTotal({ repeat, minutes, inWords, extra }) {
  return add(add(multiply(repeat, minutes), inWords), extra);
}

function splitTime(parameters) {
  const doubled = subtract(getTotal(parameters), parameters.difference);
  const shorter = divide(doubled, 2);
  return { doubled, shorter, longer: add(shorter, parameters.difference) };
}

function formatChoice(minutes) {
  return `${minutes} minut`;
}
