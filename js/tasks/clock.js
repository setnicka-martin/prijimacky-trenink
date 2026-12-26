// Témata modulu Hodiny. Téma je dvojice zápisů téhož času, úloha se ptá z jednoho na druhý.
// Čas je { hour, minute }, minuta násobek 5. Hodina je 1-12, v tématech s rozvrhem a odpolednem 0-23.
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
  // Ručičky ukazují dopoledne i odpoledne stejně.
  period: 720,
  format: time => formatDigital(toTime(getTotal(time))),
};
const digital = {
  ask: 'Jaký je to čas digitálně?',
  period: 1440,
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

const activity = {
  ask: 'Která činnost je v rozvrhu v tento čas?',
  tell: time => `Činnost z rozvrhu: ${time.name}`,
  format: time => time.name,
};
const afternoon = {
  ask: 'Kolik je to odpoledne nebo večer?',
  tell: time => `Je ${formatPartOfDay(time)}`,
  format: formatPartOfDay,
};
const MIN_EVENTS = 5;
const NEAR = 120;

export const taskTypes = [
  createType('hands-digital', 'Ručičky a digitální hodiny', hands, digital, drawTime(MINUTES, true)),
  createType('digital-words', 'Digitální hodiny a čas slovy', digital, words, drawTime(MINUTES)),
  createType('hands-words', 'Ručičky a čas slovy', hands, words, drawTime(MINUTES, true)),
  createType('fraction-words', 'Čas zlomkem a slovy', fraction, words, drawTime(FRACTION_MINUTES)),
  createActivityType('activity-digital', 'Činnosti a digitální hodiny', digital),
  createActivityType('activity-hands', 'Činnosti a ručičky', hands),
  createType('afternoon', 'Odpoledne', digital, afternoon, drawAfternoon),
  { id: 'time-shift', title: 'Kolik bude', drawParameters: drawShift, build: buildShift },
];

// draw vylosuje čas a aspoň 4 špatné možnosti.
function createType(id, title, first, second, draw) {
  return {
    id,
    title,
    drawParameters(level, random, events) {
      const { time, wrong } = draw(level, random, events);
      const isReversed = pick(random, [false, true]);
      const count = (isReversed ? first : second).isPicture ? 3 : 4;
      return { ...time, isReversed, choices: shuffle(random, [time, ...shuffle(random, wrong).slice(0, count)]) };
    },
    build(level, { isReversed, choices, ...time }) {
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
          ...(first === activity ? [`V rozvrhu je ${formatDigital(time)} ${time.name}.`] : []),
          ...(first === hands || second === hands ? explainHands(time) : []),
          ...(second === afternoon ? explainAfternoon(time) : []),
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

function createActivityType(id, title, clock) {
  const getDistinct = events => [...new Map(events.map(event => [clock.format(event), event])).values()];
  const draw = (level, random, events) => {
    const time = pick(random, events);
    // Z činností ve stejný čas zůstane jedna náhodná, čas správné odpovědi žádná.
    const others = getDistinct(shuffle(random, events))
      .filter(event => clock.format(event) !== clock.format(time))
      .map(event => ({ event, distance: getDistance(event, time, clock.period) }))
      .sort((a, b) => (level === 0 ? b.distance - a.distance : a.distance - b.distance));
    // Lehká vybírá z časů dál než 2 hodiny, střední do 2 hodin, nejméně však ze 6 nejbližších, těžká ze 4 nejbližších.
    const fitting = [
      others.filter(({ distance }) => distance > NEAR),
      others.filter(({ distance }) => distance <= NEAR),
      [],
    ][level];
    return { time, wrong: others.slice(0, Math.max(level === 1 ? 6 : 4, fitting.length)).map(({ event }) => event) };
  };
  return {
    ...createType(id, title, activity, clock, draw),
    isAvailable: events => getDistinct(events).length >= MIN_EVENTS,
  };
}

function getDistance(a, b, period) {
  const distance = Math.abs(getTotal(a) - getTotal(b)) % period;
  return Math.min(distance, period - distance);
}

// Typické chyby: hodina vedle, odečtených 10 místo 12, dopoledne místo odpoledne, jiná čtvrthodina.
function drawAfternoon(level, random) {
  const time = { hour: randomInt(random, 13, 23), minute: pick(random, MINUTES[level]) };
  const { hour, minute } = time;
  const wrong = [
    ...[-12, -2, -1, 1, 2].map(shift => ({ hour: hour + shift, minute })),
    ...[15, 30, 45].map(shift => ({ hour, minute: (minute + shift) % 60 })),
  ].filter(mistake => mistake.hour < 24);
  return { time, wrong };
}

const SHIFTS = [
  [[60, '1 hodinu'], [120, '2 hodiny'], [180, '3 hodiny']],
  [[15, 'čtvrt hodiny'], [30, 'půl hodiny'], [45, 'tři čtvrtě hodiny']],
  [5, 10, 20, 25, 35, 40, 50, 55].map(shift => [shift, `${shift} minut`]),
];

// Obráceně se ptá, kolik bylo. Hodiny 8-18 drží výsledek i možnosti v jednom dni.
function drawShift(level, random) {
  const start = randomInt(random, 8, 18) * 60 + pick(random, level === 2 ? [...Array(12).keys()].map(i => i * 5) : [0, 15, 30, 45]);
  const [shift] = pick(random, SHIFTS[level]);
  const isReversed = pick(random, [false, true]);
  const sign = isReversed ? -1 : 1;
  const end = start + sign * shift;
  const step = level === 2 ? 5 : 15;
  // Opačný směr, zapomenutý přechod přes hodinu, hodina vedle, minuty vedle.
  const wrong = new Set([
    start - sign * shift,
    Math.floor(start / 60) * 60 + end % 60,
    end - 60, end + 60, end - step, end + step,
  ]);
  wrong.delete(end);
  // Čas ze zadání by šel vyloučit bez počítání.
  wrong.delete(start);
  const choices = shuffle(random, [end, ...shuffle(random, [...wrong]).slice(0, 4)]);
  return { ...fromTotal(start), shift, isReversed, choices: choices.map(fromTotal) };
}

function buildShift(level, { hour, minute, shift, isReversed, choices }) {
  const start = hour * 60 + minute;
  const [, amount] = SHIFTS[level].find(([minutes]) => minutes === shift);
  return {
    text: `Je ${formatDigital({ hour, minute })}.`,
    questions: [{
      label: isReversed ? `Kolik bylo o ${amount} dřív?` : `Kolik bude za ${amount}?`,
      choices: choices.map(formatDigital),
      answer: formatDigital(fromTotal(isReversed ? start - shift : start + shift)),
    }],
    solution: explainShift({ hour, minute }, shift, isReversed),
  };
}

function explainShift({ hour, minute }, shift, isReversed) {
  const start = hour * 60 + minute;
  const end = formatDigital(fromTotal(isReversed ? start - shift : start + shift));
  const sign = isReversed ? '−' : '+';
  if (shift % 60 === 0) {
    const hours = shift / 60;
    return [`Minuty zůstanou, hodiny: ${hour} ${sign} ${hours} = ${isReversed ? hour - hours : hour + hours}. Vyjde ${end}.`];
  }
  if (isReversed && minute === 0) {
    return [
      `${formatDigital({ hour, minute })} je ${hour - 1} hodin a 60 minut.`,
      `Minuty: 60 − ${shift} = ${60 - shift}. Vyjde ${end}.`,
    ];
  }
  const toHour = isReversed ? minute : 60 - minute;
  if (shift < toHour) {
    return [`Minuty: ${minute} ${sign} ${shift} = ${isReversed ? minute - shift : minute + shift}. Vyjde ${end}.`];
  }
  const nextHour = formatDigital({ hour: isReversed ? hour : hour + 1, minute: 0 });
  const steps = [`${isReversed ? 'Zpátky do' : 'Do'} ${nextHour} je to ${toHour} minut.`];
  if (shift > toHour) steps.push(`Zbývá ${shift} − ${toHour} = ${shift - toHour} minut. Vyjde ${end}.`);
  return steps;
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

function getTotal({ hour, minute }) {
  return hour * 60 + minute;
}

function fromTotal(total) {
  return { hour: Math.floor(total / 60), minute: total % 60 };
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

// 15:10 → 3:10 odpoledne
function formatPartOfDay({ hour, minute }) {
  const part = hour < 12 ? 'dopoledne' : hour < 18 ? 'odpoledne' : 'večer';
  return `${formatDigital({ hour: hour % 12 || 12, minute })} ${part}`;
}

function explainAfternoon(time) {
  return [`Po dvanácté se hodiny počítají dál: ${time.hour} − 12 = ${time.hour - 12}.`,
    `${formatDigital(time)} je ${formatPartOfDay(time)}.`];
}

function explainHands(time) {
  const { hour, minute } = toTime(getTotal(time));
  const sameTime = hour === time.hour ? [] : [`${formatDigital(time)} ukazují ručičky stejně jako ${formatDigital({ hour, minute })}.`];
  return [...sameTime, ...(minute === 0
    ? [`Malá ručička je přesně na ${hour}, velká na 12.`]
    : [
      `Malá ručička je mezi ${hour} a ${hour % 12 + 1}, hodina je tedy ${hour}.`,
      `Velká ručička je na ${minute / 5}, to je ${minute / 5} · 5 = ${minute} minut.`,
    ])];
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
