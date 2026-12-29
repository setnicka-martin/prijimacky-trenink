import { add, divide, multiply, subtract } from './arithmetic.js';
import { drawUntil, formatNumber, pick, randomInt, shuffle } from './helpers.js';

export const id = 'column-chart';
export const title = 'Graf';
export const streakLevels = [2];

const DAYS = ['pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek'];
const ON_DAYS = ['v pondělí', 'v úterý', 've středu', 've čtvrtek', 'v pátek'];
const LAST_DAY = 4;
const THEMES = [
  [
    { one: 'dětská vstupenka', few: 'dětské vstupenky', many: 'dětských vstupenek' },
    { one: 'rodinná vstupenka', few: 'rodinné vstupenky', many: 'rodinných vstupenek' },
    { one: 'studentská vstupenka', few: 'studentské vstupenky', many: 'studentských vstupenek' },
  ],
  [
    { one: 'sešit', few: 'sešity', many: 'sešitů' },
    { one: 'kniha', few: 'knihy', many: 'knih' },
    { one: 'pastelka', few: 'pastelky', many: 'pastelek' },
  ],
  [
    { one: 'koláč', few: 'koláče', many: 'koláčů' },
    { one: 'dort', few: 'dorty', many: 'dortů' },
    { one: 'zákusek', few: 'zákusky', many: 'zákusků' },
  ],
  [
    { one: 'malá limonáda', few: 'malé limonády', many: 'malých limonád' },
    { one: 'velká limonáda', few: 'velké limonády', many: 'velkých limonád' },
    { one: 'střední limonáda', few: 'střední limonády', many: 'středních limonád' },
  ],
];
const RATIO_NAMES = { 2: 'dvakrát', 3: 'třikrát', 4: 'čtyřikrát' };
// Řady se liší hlavně jasem, aby šly poznat i bez barev.
const SERIES_COLORS = ['#1f3480', '#7d9be8', '#dbe4fb'];
const TOTAL_COLOR = '#8a8f9c';

export function drawParameters(level, random) {
  const theme = randomInt(random, 0, THEMES.length - 1);
  if (level === 2) return drawExam(random, theme);
  const values = DAYS.map(() => 5 * randomInt(random, 1, 14));
  if (level === 0) return { theme, values, day: randomInt(random, 0, LAST_DAY) };
  return drawUntil(
    () => ({ theme, values: values.map(() => 5 * randomInt(random, 1, 14)), days: shuffle(random, [0, 1, 2, 3, 4]).slice(0, 2) }),
    drawn => drawn.values[drawn.days[0]] > drawn.values[drawn.days[1]]);
}

function drawExam(random, theme) {
  const isTrue = [0, 1, 2].map(() => random() < 0.5);
  const base = drawUntil(() => {
    const ratio = randomInt(random, 2, 4);
    return {
      prices: shuffle(random, [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120]).slice(0, 3),
      sold: [0, 1, 2, 3].map(() => [0, 1, 2].map(() => 5 * randomInt(random, 1, 9))),
      last: { total: 5 * (ratio + 1) * randomInt(random, 1, 4), ratio },
      series: randomInt(random, 0, 2),
      days: shuffle(random, [0, 1, 2, 3, 4]).slice(0, 2).sort(),
    };
  }, ({ prices, sold, last, series, days }) => {
    const table = completeTable(sold, last);
    const revenues = getRevenues(table, prices);
    return [...sold.map(day => day.reduce(add)), last.total].every(total => total <= 70)
      && table[days[0]][series] !== table[days[1]][series]
      && revenues.filter(revenue => revenue === Math.max(...revenues)).length === 1;
  });

  const { prices, sold, last, series, days } = base;
  const table = completeTable(sold, last);
  const revenues = getRevenues(table, prices);
  const limitSeries = randomInt(random, 0, 2);
  const sum = table.map(day => day[limitSeries]).reduce(add);
  const difference = Math.abs(table[days[0]][series] - table[days[1]][series]);
  const best = revenues.indexOf(Math.max(...revenues));
  // V polovině tvrzení je hodnota tak daleko od pravdy, že stačí odhad po desítkách.
  const nearDistance = isTrue[0] ? 5 : 0;
  const limitDistance = sum > 50 && random() < 0.5 ? 5 * randomInt(random, 6, 8) : nearDistance;
  const wrongDifferences = random() < 0.5
    ? [5, 10, 15, 20, 25, 30, 35, 40, 45].filter(value => Math.abs(value - difference) >= 20)
    : [difference - 5, difference + 5].filter(value => value > 0);
  return {
    theme,
    prices,
    sold,
    last,
    statements: [
      { series: limitSeries, limit: isTrue[0] ? sum - limitDistance : sum + limitDistance },
      { series, days, difference: isTrue[1] ? difference : pick(random, wrongDifferences) },
      { day: isTrue[2] ? best : pick(random, [0, 1, 2, 3, 4].filter(day => day !== best)) },
    ],
  };
}

export function build(level, parameters) {
  return [buildValue, buildComparison, buildExam][level]({ ...parameters, theme: THEMES[parameters.theme] });
}

function buildValue({ theme, values, day }) {
  const { many } = theme[0];
  return {
    ...describeSimpleChart(theme, values),
    questions: [{ label: `Kolik ${many} se prodalo ${ON_DAYS[day]}?`, answer: values[day] }],
    solution: [
      `Najdeme sloupec „${DAYS[day]}“ a od jeho horního okraje jdeme vodorovně k číslům vlevo: ${values[day]}.`,
      'Mezi dvěma popsanými čarami je ještě jedna, čáry jsou tedy po 5.',
    ],
  };
}

function buildComparison({ theme, values, days: [higher, lower] }) {
  const { many } = theme[0];
  const sum = add(values[higher], values[lower]);
  const difference = subtract(values[higher], values[lower]);
  return {
    ...describeSimpleChart(theme, values),
    questions: [
      { label: `Kolik ${many} se prodalo ${ON_DAYS[higher]} a ${ON_DAYS[lower]} dohromady?`, answer: sum },
      { label: `O kolik více ${many} se prodalo ${ON_DAYS[higher]} než ${ON_DAYS[lower]}?`, answer: difference },
    ],
    solution: [
      `Z grafu: ${ON_DAYS[higher]} ${values[higher]}, ${ON_DAYS[lower]} ${values[lower]}.`,
      `Dohromady: ${values[higher]} + ${values[lower]} = ${sum}.`,
      `Rozdíl: ${values[higher]} − ${values[lower]} = ${difference}.`,
    ],
  };
}

function describeSimpleChart(theme, values) {
  return {
    text: `Graf ukazuje, kolik ${theme[0].many} se prodalo od pondělí do pátku.`,
    picture: drawChart(values.map(value => [{ value, color: SERIES_COLORS[0] }]), []),
  };
}

function buildExam({ theme, prices, sold, last, statements }) {
  const table = completeTable(sold, last);
  const revenues = getRevenues(table, prices);
  const [limited, compared, best] = statements;

  const limitedValues = table.map(day => day[limited.series]);
  const sum = limitedValues.reduce(add);
  const comparedValues = compared.days.map(day => table[day][compared.series]);
  const [low, high] = [Math.min(...comparedValues), Math.max(...comparedValues)];
  const difference = subtract(high, low);
  const highestRevenue = Math.max(...revenues);
  const truths = [sum > limited.limit, difference === compared.difference, revenues[best.day] === highestRevenue];
  const [first, second, third] = theme;

  return {
    text: `Graf ukazuje prodej od pondělí do pátku. Ceny: ${theme.map(({ one }, i) => `${one} ${prices[i]} Kč`).join(', ')}. ` +
      `Pro pátek je v grafu jen celkový počet. V pátek se prodalo 0 ${second.many} a ` +
      `${first.many} se prodalo ${RATIO_NAMES[last.ratio]} více než ${third.many}. ` +
      'Rozhodni, zda tvrzení platí.',
    picture: drawChart([
      ...sold.map(day => day.map((value, i) => ({ value, color: SERIES_COLORS[i] }))),
      [{ value: last.total, color: TOTAL_COLOR }],
    ], [
      ...theme.map(({ few }, i) => ({ name: few, color: SERIES_COLORS[i] })),
      { name: 'celkem', color: TOTAL_COLOR },
    ]),
    questions: [
      `Za všech pět dní se prodalo více než ${limited.limit} ${theme[limited.series].many}.`,
      `Počet prodaných ${theme[compared.series].many} se ${ON_DAYS[compared.days[0]]} a ${ON_DAYS[compared.days[1]]} lišil o ${compared.difference}.`,
      `Nejvyšší tržba byla ${ON_DAYS[best.day]}.`,
    ].map((label, i) => ({ label, choices: ['Ano', 'Ne'], answer: truths[i] ? 'Ano' : 'Ne' })),
    solution: [
      `Pátek: počet ${third.many} je jeden díl a počet ${first.many} ${last.ratio} díly. ` +
        `Jeden díl je ${last.total} : ${add(last.ratio, 1)} = ${table[LAST_DAY][2]}, ` +
        `${first.many} se prodalo ${table[LAST_DAY][2]} · ${last.ratio} = ${table[LAST_DAY][0]}.`,
      `1. tvrzení: ${limitedValues.join(' + ')} = ${sum}, to ${truths[0] ? 'je' : 'není'} více než ${limited.limit}.`,
      `2. tvrzení: ${high} − ${low} = ${difference}, tvrzení ${truths[1] ? 'platí' : 'neplatí'}.`,
      ...table.map((day, i) => `Tržba ${ON_DAYS[i]}: ` +
        `${day.map((count, j) => `${count} · ${prices[j]}`).join(' + ')} = ${formatNumber(revenues[i])} Kč.`),
      `3. tvrzení: nejvyšší tržba byla ${ON_DAYS[revenues.indexOf(highestRevenue)]}, tvrzení ${truths[2] ? 'platí' : 'neplatí'}.`,
    ],
  };
}

// Doplní pátý den, který je v grafu jen jako celkový počet.
function completeTable(sold, { total, ratio }) {
  const third = divide(total, add(ratio, 1));
  return [...sold, [multiply(third, ratio), 0, third]];
}

function getRevenues(table, prices) {
  return table.map(day => day.map((count, i) => multiply(count, prices[i])).reduce(add));
}

// Sloupec je pole dílů { value, color } odspodu, čáry jsou po 5 a popisky po 10.
function drawChart(columns, legend) {
  const [width, plotLeft, plotTop, step, columnWidth] = [360, 32, 12, 64, 40];
  const toY = value => plotTop + (75 - value) * 3;
  const plotBottom = toY(0);
  const height = plotBottom + 28 + legend.length * 22;

  const lines = Array.from({ length: 16 }, (_, i) => {
    const y = toY(5 * i);
    const label = i % 2 === 0 ? `<text x="${plotLeft - 6}" y="${y + 5}" text-anchor="end">${5 * i}</text>` : '';
    return `<path d="M${plotLeft} ${y}H${width}" stroke="${i % 2 === 0 ? '#8a93ab' : '#cfd5e4'}"/>${label}`;
  });
  const bars = columns.map((column, i) => {
    const x = plotLeft + 6 + i * step;
    let bottom = 0;
    const segments = column.map(({ value, color }) => {
      bottom += value;
      return `<rect x="${x}" y="${toY(bottom)}" width="${columnWidth}" height="${value * 3}" fill="${color}" stroke="#1d2440"/>`;
    });
    return `${segments.join('')}<text x="${x + columnWidth / 2}" y="${plotBottom + 18}" text-anchor="middle">${DAYS[i]}</text>`;
  });
  const names = legend.map(({ name, color }, i) => {
    const y = plotBottom + 32 + i * 22;
    return `<rect x="${plotLeft}" y="${y}" width="14" height="14" fill="${color}" stroke="#1d2440"/>` +
      `<text x="${plotLeft + 22}" y="${y + 12}">${name}</text>`;
  });
  return `<svg role="img" aria-label="Sloupcový graf" width="${width * 1.4}" height="${height * 1.4}" viewBox="0 0 ${width} ${height}" ` +
    `font-size="14" fill="#1d2440">${[...lines, ...bars, ...names].join('')}</svg>`;
}
