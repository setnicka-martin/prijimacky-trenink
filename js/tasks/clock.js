// Témata modulu Hodiny. Téma je dvojice zápisů téhož času, úloha se ptá z jednoho na druhý.
// Čas je { hour, minute }, hodina 1-12, minuta násobek 5.
import { pick, randomInt, shuffle } from './helpers.js';

const HOURS = [
  null,
  { name: 'jedna hodina', short: 'jedna', to: 'jednu', half: 'jedné' },
  { name: 'dvě hodiny', short: 'dvě', to: 'dvě', half: 'druhé' },
  { name: 'tři hodiny', short: 'tři', to: 'tři', half: 'třetí' },
  { name: 'čtyři hodiny', short: 'čtyři', to: 'čtyři', half: 'čtvrté' },
  { name: 'pět hodin', short: 'pět', to: 'pět', half: 'páté' },
  { name: 'šest hodin', short: 'šest', to: 'šest', half: 'šesté' },
  { name: 'sedm hodin', short: 'sedm', to: 'sedm', half: 'sedmé' },
  { name: 'osm hodin', short: 'osm', to: 'osm', half: 'osmé' },
  { name: 'devět hodin', short: 'devět', to: 'devět', half: 'deváté' },
  { name: 'deset hodin', short: 'deset', to: 'deset', half: 'desáté' },
  { name: 'jedenáct hodin', short: 'jedenáct', to: 'jedenáct', half: 'jedenácté' },
  { name: 'dvanáct hodin', short: 'dvanáct', to: 'dvanáct', half: 'dvanácté' },
];
const MINUTES = [[0, 30], [15, 45], [5, 10, 20, 25, 35, 40, 50, 55]];
const FRACTION_MINUTES = [[30], [15, 45], [10, 20, 25, 35, 40, 50]];

const hands = {
  ask: 'Které hodiny ukazují tento čas?',
  isPicture: true,
  format: formatDigital,
};
const digital = {
  ask: 'Jaký je to čas digitálně?',
  tell: time => `Digitální hodiny ukazují ${formatDigital(time)}`,
  format: formatDigital,
};
const words = {
  ask: 'Jak se tento čas řekne slovy?',
  tell: time => `Čas slovy: ${formatWords(time)}`,
  format: formatWords,
};
const fraction = {
  ask: 'Jak se tento čas zapíše zlomkem?',
  tell: time => `Čas se zlomkem: ${formatFraction(time)}`,
  format: formatFraction,
};

export const taskTypes = [
  createType('hands-digital', 'Ručičky a digitální hodiny', hands, digital, drawTime(MINUTES, true)),
  createType('digital-words', 'Digitální hodiny a čas slovy', digital, words, drawTime(MINUTES)),
  createType('hands-words', 'Ručičky a čas slovy', hands, words, drawTime(MINUTES, true)),
  createType('fraction-words', 'Čas zlomkem a slovy', fraction, words, drawTime(FRACTION_MINUTES)),
];

// draw vylosuje čas a aspoň 4 špatné možnosti.
function createType(id, title, first, second, draw) {
  return {
    id,
    title,
    drawParameters(level, random) {
      const { time, wrong } = draw(level, random);
      const isReversed = pick(random, [false, true]);
      const count = isReversed && first.isPicture ? 3 : 4;
      return { ...time, isReversed, choices: shuffle(random, [time, ...shuffle(random, wrong).slice(0, count)]) };
    },
    build(level, { hour, minute, isReversed, choices }) {
      const time = { hour, minute };
      const [from, to] = isReversed ? [second, first] : [first, second];
      return {
        text: from.isPicture ? 'Podívej se na hodiny.' : from.tell(time),
        picture: from.isPicture ? drawClock(time) : undefined,
        questions: [{
          label: to.ask,
          choices: choices.map(to.format),
          pictures: to.isPicture ? choices.map(drawClock) : undefined,
          answer: to.format(time),
        }],
        solution: [
          ...(first === hands ? explainHands(time) : []),
          ...(second === words ? explainWords(time) : []),
          ...(first === fraction ? [`Zlomkem: ${formatFraction(time)}`] : []),
        ],
      };
    },
  };
}

function drawTime(minutes, hasHands = false) {
  return (level, random) => {
    const time = { hour: randomInt(random, 1, 12), minute: pick(random, minutes[level]) };
    const wrong = getMistakes(time, hasHands);
    // Zlomek nemají všechny časy, nesmí být ani mezi možnostmi.
    return { time, wrong: minutes === FRACTION_MINUTES ? wrong.filter(formatFraction) : wrong };
  };
}

// Typické chyby: hodina vedle, jiná čtvrthodina, „za pět minut“ místo „a pět minut“, zaměněné ručičky.
function getMistakes({ hour, minute }, hasHands) {
  const total = hour * 60 + minute;
  const offset = getOffset(minute);
  const mistakes = [
    toTime(total - 60),
    toTime(total + 60),
    ...[15, 30, 45].map(shift => ({ hour, minute: (minute + shift) % 60 })),
    toTime(total - 2 * offset),
    ...(hasHands ? [{ hour: minute / 5 || 12, minute: hour * 5 % 60 }] : []),
  ];
  const unique = new Map(mistakes.map(time => [formatDigital(time), time]));
  unique.delete(formatDigital({ hour, minute }));
  return [...unique.values()];
}

function toTime(total) {
  const inDay = (total + 720) % 720;
  return { hour: Math.floor(inDay / 60) || 12, minute: inDay % 60 };
}

// O kolik minut je čas za nejbližší čtvrthodinou: -5, 0, nebo 5.
function getOffset(minute) {
  return (minute + 5) % 15 - 5;
}

function formatDigital({ hour, minute }) {
  return `${hour}:${String(minute).padStart(2, '0')}`;
}

function formatWords(time) {
  const offset = getOffset(time.minute);
  const { hour, minute } = toTime(time.hour * 60 + time.minute - offset);
  const next = HOURS[hour % 12 + 1];
  const quarter = {
    0: offset < 0 ? HOURS[hour].short : HOURS[hour].name,
    15: `čtvrt na ${next.to}`,
    30: `půl ${next.half}`,
    45: `tři čtvrtě na ${next.to}`,
  }[minute];
  return { '-5': `za pět minut ${quarter}`, 0: quarter, 5: `${quarter} a pět minut` }[offset];
}

// Celá hodina a 5 minut kolem ní zlomek nemají, vrátí null.
function formatFraction(time) {
  const offset = getOffset(time.minute);
  const { hour, minute } = toTime(time.hour * 60 + time.minute - offset);
  const next = HOURS[hour % 12 + 1];
  const quarter = { 15: `¼ na ${next.to}`, 30: `½ ${next.half}`, 45: `¾ na ${next.to}` }[minute];
  if (!quarter) return null;
  return { '-5': `za 5 minut ${quarter}`, 0: quarter, 5: `${quarter} a 5 minut` }[offset];
}

function explainHands({ hour, minute }) {
  return minute === 0
    ? [`Malá ručička je přesně na ${hour}, velká na 12.`]
    : [
      `Malá ručička je mezi ${hour} a ${hour % 12 + 1}, hodina je tedy ${hour}.`,
      `Velká ručička je na ${minute / 5}, to je ${minute / 5} · 5 = ${minute} minut.`,
    ];
}

function explainWords(time) {
  const offset = getOffset(time.minute);
  const base = toTime(time.hour * 60 + time.minute - offset);
  const baseText = capitalize(formatWords(base));
  const steps = [base.minute === 0
    ? `${baseText} je ${formatDigital(base)}.`
    : `${baseText} je ${base.minute} minut po ${formatDigital({ ...base, minute: 0 })}, tedy ${formatDigital(base)}.`];
  if (offset !== 0) {
    steps.push(`${capitalize(formatWords(time))} je o 5 minut ${offset < 0 ? 'dřív' : 'později'}, tedy ${formatDigital(time)}.`);
  }
  return steps;
}

function capitalize(text) {
  return text[0].toUpperCase() + text.slice(1);
}

function drawClock({ hour, minute }) {
  const at = (angle, radius) => {
    const radians = angle * Math.PI / 180;
    return [Math.sin(radians) * radius, -Math.cos(radians) * radius].map(value => value.toFixed(2));
  };
  const content = ['<circle r="48" fill="#ffffff" stroke-width="2.5"/>'];
  for (let i = 1; i <= 60; i++) {
    const [x1, y1] = at(i * 6, i % 5 === 0 ? 42 : 44.5);
    const [x2, y2] = at(i * 6, 46.5);
    content.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${i % 5 === 0 ? 1.6 : 0.6}"/>`);
  }
  for (let i = 1; i <= 12; i++) {
    const [x, y] = at(i * 30, 35);
    content.push(`<text x="${x}" y="${y}" dy="0.36em" stroke="none">${i}</text>`);
  }
  // Malá ručička se posouvá i podle minut.
  const [hourX, hourY] = at((hour % 12) * 30 + minute / 2, 17);
  const [minuteX, minuteY] = at(minute * 6, 26);
  content.push(
    `<line x2="${hourX}" y2="${hourY}" stroke-width="5" stroke-linecap="round"/>`,
    `<line x2="${minuteX}" y2="${minuteY}" stroke-width="2.4" stroke-linecap="round" stroke="#2f4bb8"/>`,
    '<circle r="3.2" stroke="none"/>');
  return '<svg role="img" aria-label="Hodiny s ručičkami" width="200" height="200" viewBox="-50 -50 100 100" ' +
    `font-size="11" text-anchor="middle" fill="#1d2440" stroke="#1d2440">${content.join('')}</svg>`;
}
