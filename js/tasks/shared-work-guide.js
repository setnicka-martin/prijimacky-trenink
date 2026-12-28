// Průvodce úlohou Společná práce: řešení po malých krocích, v každém se vybírá, jak dál.
// Krok = otázka, obrázek a volby. První volba je správná. Každá má důvod, ostatní i obrázek, co by znamenaly.
// calculations jsou výpočty, které dítě po správné volbě napíše samo. Každý má vlastní obrázek.
// known je řádek [název, hodnota], do kterého se hotový krok sbalí.
// Obrázek se mění s každým krokem i výpočtem a výsledek předem neprozrazuje. Poslední krok má i donePicture, obrázek na konec průvodce.
import { add, divide, multiply, subtract } from './arithmetic.js';
import { formatNumber, plural } from './helpers.js';
import { PART_NAMES, THEMES, formatMinutes, formatParts, formatPieces, splitWork } from './shared-work.js';

// Doplnění k THEMES ve stejném pořadí: 2. pád prvního stroje a prvních dvou, obrázek stroje a kusu v poli 24 × 24.
const GUIDE_THEMES = [
  {
    firstOf: 'první tiskárny',
    bothOf: 'první a druhé tiskárny',
    machine: '<path d="M6 9V2h12v7" fill="#fff" stroke="#1d2440"/><rect x="2" y="8" width="20" height="10" rx="2" fill="#8793a8" stroke="#1d2440"/><path d="M6 14h12v8H6z" fill="#fff" stroke="#1d2440"/>',
    piece: '<path d="M5 2h10l4 4v16H5z" fill="#fff" stroke="#1d2440"/><path d="M8 10h8M8 14h8M8 18h5" stroke="#5a6380"/>',
  },
  {
    firstOf: 'první pece',
    bothOf: 'první a druhé pece',
    machine: '<rect x="2" y="2" width="20" height="20" rx="2" fill="#8793a8" stroke="#1d2440"/><rect x="5" y="10" width="14" height="9" rx="1" fill="#ffb84d" stroke="#1d2440"/><path d="M6 6h2M11 6h2M16 6h2" stroke="#1d2440" stroke-width="2"/>',
    piece: '<path d="M2 16C3 7 21 7 22 16c-3 2-4-2-10-2s-7 4-10 2z" fill="#d9964a" stroke="#7a4a1a"/><path d="M8 10l1 4M13 9v5M17 11l-1 4" stroke="#7a4a1a"/>',
  },
  {
    firstOf: 'prvního robota',
    bothOf: 'prvního a druhého robota',
    machine: '<path d="M12 6V2" stroke="#1d2440" stroke-width="2"/><rect x="4" y="6" width="16" height="11" rx="3" fill="#9db4ee" stroke="#1d2440"/><circle cx="9" cy="11" r="1.6"/><circle cx="15" cy="11" r="1.6"/><path d="M8 17v5M16 17v5" stroke="#1d2440" stroke-width="2"/>',
    piece: '<rect x="3" y="6" width="18" height="15" fill="#c99a5b" stroke="#6b4a1f"/><path d="M12 6v15M3 12h18" stroke="#b3261e" stroke-width="2"/>',
  },
  {
    firstOf: 'první linky',
    bothOf: 'první a druhé linky',
    machine: '<rect x="1" y="13" width="22" height="7" rx="3.5" fill="#8793a8" stroke="#1d2440"/><circle cx="6" cy="16.500" r="1.500"/><circle cx="12" cy="16.500" r="1.500"/><circle cx="18" cy="16.500" r="1.500"/><path d="M9 2h6v5h-2v3h-2V7H9z" fill="#9db4ee" stroke="#1d2440"/>',
    piece: '<path d="M6 7h12v15H6z" fill="#e58a7a" stroke="#1d2440"/><rect x="5" y="2" width="14" height="5" fill="#8793a8" stroke="#1d2440"/>',
  },
];
const NOT_KNOWN_YET = 'To ještě nevíme, proto to hledáme.';
const PART_NOMINATIVES = { 2: 'polovina', 3: 'třetina', 4: 'čtvrtina', 5: 'pětina' };

export function buildGuide(level, parameters) {
  const theme = { ...THEMES[parameters.theme], ...GUIDE_THEMES[parameters.theme] };
  return [guideOne, guideTwo, guideThree][level]({ ...parameters, theme });
}

// ---------- Obtížnosti ----------

function guideOne({ theme, ask, minutes, pieces, times }) {
  const allMinutes = multiply(minutes, times);
  const allPieces = multiply(pieces, times);
  const name = theme.one.toLowerCase();
  const work = { theme, name, minutes, pieces, times, allMinutes, allPieces };
  const picture = draw(theme, [timeRow(work, 1)]);
  if (ask === 'pieces') {
    return [
      ...inPart('Úloha', [
        step('Na co se úloha ptá?', picture, ['Hledáme', `${name}, ${formatMinutes(allMinutes)}, ? ${theme.many}`],
          right(`Kolik ${theme.many} ${theme.does} ${name} za ${formatMinutes(allMinutes)}`, NOT_KNOWN_YET),
          wrong(`Za kolik minut ${theme.does} ${name} ${formatPieces(pieces, theme)}`, `To už víme ze zadání: za ${formatMinutes(minutes)}.`, draw(theme, [timeRow(work, 1, 'To už víme')]))),
        ...askPieces(work),
      ]),
      ...inPart('Zkouška', checkBack(work, allPieces, pieces, count => formatPieces(count, theme))),
    ];
  }
  return [
    ...inPart('Úloha', [
      step('Na co se úloha ptá?', picture, ['Hledáme', `${name}, ${formatPieces(allPieces, theme)}, ? minut`],
        right(`Za kolik minut ${theme.does} ${name} ${formatPieces(allPieces, theme)}`, NOT_KNOWN_YET),
        wrong(`Kolik ${theme.many} ${theme.does} ${name} za ${formatMinutes(minutes)}`, `To už víme ze zadání: ${formatPieces(pieces, theme)}.`, draw(theme, [timeRow(work, 1, 'To už víme')]))),
      ...askMinutes(work),
    ]),
    ...inPart('Zkouška', checkBack(work, allMinutes, minutes, formatMinutes)),
  ];
}

function guideTwo({ theme, minutes, parts, unit, times }) {
  const split = createSplit(theme, minutes, parts, unit, {
    label: 'Dohromady', name: 'dohromady', workers: 'Oba stroje', countQuestion: 'Jak zjistíme, kolik dílů je to dohromady?',
  });
  return [
    ...inPart('Otázka a)', splitSteps(split, 'a)')),
    ...inPart('Otázka b)', [
      step('Na co se ptá otázka b)?', drawFirstDone(split),
        ['Hledáme', `${split.secondName}, ${formatMinutes(multiply(minutes, times))}, ? ${theme.many}`],
        right(`Kolik ${theme.many} ${theme.does} ${split.secondName} za ${formatMinutes(multiply(minutes, times))}`, NOT_KNOWN_YET),
        wrong(`Kolik ${theme.many} ${theme.does} ${split.firstName} za ${formatMinutes(minutes)}`,
          `To už víme: ${formatPieces(split.first, theme)}.`, drawPieces(split, theme.first))),
      ...secondSteps(split),
      ...askPieces({
        theme, name: split.secondName, minutes, pieces: split.second, times,
        allMinutes: multiply(minutes, times), allPieces: multiply(split.second, times),
      }),
    ]),
    ...inPart('Zkouška', checkSplit(split)),
  ];
}

function guideThree({ theme, minutes, times, parts, unit, slow, split: divisor, count }) {
  const firstTwo = theme.firstTwo.toLowerCase();
  // Stroje jsou tři, „dohromady“ a „oba“ by tu bylo nepřesné.
  const split = createSplit(theme, minutes, parts, unit, {
    label: theme.firstTwo, name: firstTwo, workers: theme.firstTwo, countQuestion: `Jak zjistíme, kolik dílů mají ${firstTwo}?`,
  });
  const { both, second, secondName } = split;
  const allMinutes = multiply(minutes, times);
  const bothLonger = multiply(both, times);
  const all = multiply(add(both, slow), times);
  const third = subtract(all, bothLonger);
  const thirdName = theme.third.toLowerCase();
  const threeRow = row(`${theme.three} za ${formatMinutes(allMinutes)}`, [block(5, formatNumber(all))]);
  const twoRow = row(`${theme.firstTwo} za ${formatMinutes(minutes)}`, [block(5 * both / all, formatNumber(both))]);
  const twoLongerRow = row(`${theme.firstTwo} za ${formatMinutes(allMinutes)}`, [block(5 * bothLonger / all, formatNumber(bothLonger))]);
  const restRow =
    row(`${theme.third} za ${formatMinutes(allMinutes)}: ?`, [block(5 * bothLonger / all, '', 'ghost'), block(5 * third / all, '', 'extra')]);
  const partMinutes = divide(minutes, divisor);
  const partPieces = divide(second, divisor);
  const wanted = multiply(partPieces, count);
  const secondTime = { theme, name: secondName, minutes, pieces: second, times: 1 };
  const wholeTime = row(formatMinutes(minutes), [block(5, `${minutes} min`)]);
  const partBlock = block(5 / divisor, `${partMinutes} min`);
  const scale = 5 / Math.max(second, wanted);
  return [
    ...inPart('Otázka a)', [
      step('Na co se ptá otázka a)?', draw(theme, [threeRow]), ['Hledáme', `${thirdName}, ${formatMinutes(allMinutes)}, ? ${theme.many}`],
        right(`Kolik ${theme.many} ${theme.does} ${thirdName} za ${formatMinutes(allMinutes)}`, NOT_KNOWN_YET),
        wrong(`Kolik ${theme.many} ${theme.do} všechny stroje za ${formatMinutes(allMinutes)}`,
          `To už víme ze zadání: ${formatPieces(all, theme)}.`, draw(theme, [row('To už víme ze zadání', [block(5, formatNumber(all))])]))),
      step(`O všech víme, co zvládnou za ${formatMinutes(allMinutes)}. ${theme.firstTwo} známe jen za ${formatMinutes(minutes)}. Co zjistíme teď?`,
        draw(theme, [threeRow, twoRow]), [theme.firstTwo, `? ${theme.many} za ${formatMinutes(allMinutes)}`],
        right(`Kolik ${theme.many} ${theme.do} ${firstTwo} za ${formatMinutes(allMinutes)}`, 'Obě čísla pak budou za stejně dlouhou dobu a půjdou odečíst.'),
        wrong(`Odečteme hned: ${formatNumber(all)} − ${formatNumber(both)}`,
          'Každé číslo je za jinak dlouhou dobu. Odčítat můžeme, až když bude doba stejná.', draw(theme, [threeRow, row(`Chybí ${theme.firstTwo.toLowerCase()} po zbytek doby`, [block(5 * both / all, formatNumber(both)), block(5 * (bothLonger - both) / all, '?', 'ghost')])]))),
      ...askPieces({ theme, name: firstTwo, minutes, pieces: both, times, allMinutes, allPieces: bothLonger, does: theme.do }),
      withCalculations(step(`Jak zjistíme, kolik ${theme.many} ${theme.does} ${thirdName}?`, draw(theme, [threeRow, twoLongerRow]),
        [theme.third, `${formatNumber(all)} − ${formatNumber(bothLonger)} = ${formatPieces(third, theme)}`],
        right(`Odečteme práci prvních dvou: ${formatNumber(all)} − ${formatNumber(bothLonger)}`, `Co nezvládnou ${firstTwo}, to udělá ${thirdName}.`),
        wrong(`Sečteme: ${formatNumber(all)} + ${formatNumber(bothLonger)}`,
          'Práce prvních dvou už je ve společném počtu. Započítali bychom ji podruhé.', draw(theme, [threeRow, row('Práce prvních dvou dvakrát', [
            block(5 * bothLonger / all, formatNumber(bothLonger)), block(5 * third / all), block(5 * bothLonger / all, formatNumber(bothLonger), 'extra')])]))),
      calculation(`${formatNumber(all)} − ${formatNumber(bothLonger)}`, third, draw(theme, [threeRow, twoLongerRow, restRow]))),
    ]),
    ...inPart('Otázka b)', splitSteps(split, 'b)')),
    ...inPart('Otázka c)', [
      step('Na co se ptá otázka c)?', drawFirstDone(split),
        ['Hledáme', `${secondName}, ${formatPieces(wanted, theme)}, ? minut`],
        right(`Za kolik minut ${theme.does} ${secondName} ${formatPieces(wanted, theme)}`, NOT_KNOWN_YET),
        wrong(`Kolik ${theme.many} ${theme.does} ${secondName} za ${formatMinutes(minutes)}`, 'Otázka c) chce čas v minutách.', drawPieces(split, theme.second))),
      ...secondSteps(split),
      step(`Beze zbytku nevyjde ${formatNumber(wanted)} : ${formatNumber(second)}. Co nám pomůže?`,
        draw(theme, [row(`${theme.second} za ${formatMinutes(minutes)}`, [block(scale * second, formatNumber(second))]),
          row(`Chceme ${formatPieces(wanted, theme)}`, [block(scale * wanted, formatNumber(wanted), 'ghost')])]),
        ['Kratší doba', '? minut'],
        right(`Zjistit, kolik ${theme.many} ${theme.does} ${secondName} za kratší dobu`, 'Z menších částí pak složíme přesně tolik, kolik chceme.'),
        wrong(`Vzít rovnou ${formatMinutes(minutes)}`, `Za tu dobu zvládne ${formatNumber(second)}. My chceme ${formatNumber(wanted)}.`,
          draw(theme, [timeRow(secondTime, 1, `Za ${formatMinutes(minutes)}`)])),
        wrong(`Zjistit, kolik ${theme.many} ${theme.does} ${split.firstName}`, `Otázka c) se ptá, co zvládne ${secondName}.`, drawPieces(split, theme.first))),
      step(`Jakou kratší dobu vezmeme, aby šlo ${formatMinutes(minutes)} rozdělit na stejné části?`, draw(theme, [wholeTime]),
        ['Kratší doba', formatMinutes(partMinutes)],
        right(formatMinutes(partMinutes), `Beze zbytku vyjde ${minutes} : ${partMinutes}, části proto budou stejně dlouhé.`),
        ...[3, 4].map(value => wrong(formatMinutes(value), `Beze zbytku nevyjde ${minutes} : ${value}.`,
          draw(theme, [row(`${formatMinutes(minutes)} po částech`, [
            ...Array(Math.floor(minutes / value)).fill(block(value / 2, `${value} min`)), block(minutes % value / 2, '', 'extra')])])))),
      withCalculations(step(`Jak zjistíme, kolikrát se ${formatMinutes(partMinutes)} ${plural(partMinutes, '', 'vejdou', 'vejde')} do ${formatMinutes(minutes)}?`,
        draw(theme, [wholeTime, row('Kratší doba', [partBlock])]), ['Počet částí', `${minutes} : ${partMinutes} = ${divide(minutes, partMinutes)}`],
        right(`Vydělíme: ${minutes} : ${partMinutes}`, 'Dělením zjistíme, kolik stejných částí se do celé doby vejde.'),
        wrong(`Odečteme: ${minutes} − ${partMinutes}`, 'Odčítáním zjistíme, kolik minut zbude, ne kolik částí to je.',
          draw(theme, [row('Jedna část a zbytek', [partBlock, block(5 - 5 / divisor, 'zbytek', 'extra')])]))),
      calculation(`${minutes} : ${partMinutes}`, divisor,
        draw(theme, [wholeTime, row('Počítáme části', [block(5 / divisor, '1.'), block(5 - 5 / divisor, '?', 'ghost')])]))),
      withCalculations(step(`Jak zjistíme, kolik ${theme.many} ${theme.does} ${secondName} za ${formatMinutes(partMinutes)}?`,
        draw(theme, [drawWholeTime(secondTime), row('Kratší doba', [timeBlock(5 / divisor, partMinutes, '?')])]),
        [`Za ${formatMinutes(partMinutes)}`, `${formatNumber(second)} : ${divisor} = ${formatPieces(partPieces, theme)}`],
        right(`Rozdělíme je na stejné části jako čas: ${formatNumber(second)} : ${divisor}`, 'V každé stejně dlouhé části udělá stejně práce.'),
        wrong(`Vynásobíme: ${formatNumber(second)} · ${divisor}`, 'Za kratší dobu jich musí být méně, ne více.',
          draw(theme, [timeRow(secondTime, divisor, 'Násobením by práce přibylo')]))),
      calculation(`${formatNumber(second)} : ${divisor}`, partPieces, drawShorter(secondTime, divisor, partMinutes))),
      ...askMinutes({
        theme, name: secondName, minutes: partMinutes, pieces: partPieces, times: count,
        allMinutes: multiply(partMinutes, count), allPieces: wanted,
      }),
    ]),
    ...inPart('Zkouška', checkSplit(split)),
  ];
}

// ---------- Delší doba ----------

// Známe delší dobu, hledáme počet kusů.
function askPieces({ does, ...work }) {
  const { theme, name, minutes, pieces, times, allMinutes, allPieces } = work;
  const label = `${name[0].toUpperCase()}${name.slice(1)} za ${formatMinutes(allMinutes)}`;
  const verb = does ?? theme.does;
  return [
    ...findTimes(work, formatMinutes, minutes, allMinutes, 'Doba'),
    step(`Doba je ${times}krát delší. Kolik ${theme.many} ${verb} ${name}?`, draw(theme, [timeRow(work, times, '', '?')]),
      [label, `${times}krát více než ${formatNumber(pieces)}`],
      right(`Také ${times}krát více`, 'Rychlost je pořád stejná. Kolikrát delší je doba, tolikrát více je práce.'),
      wrong('Pořád stejně', 'Práce pokračuje celou dobu, kusy proto přibývají.', draw(theme, [row('Pak by se dál nepracovalo', [{ span: 1, lines: [`${minutes} min`, formatNumber(pieces)], kind: '' }, ...Array(times - 1).fill({ span: 1, lines: [`${minutes} min`, '0'], kind: 'ghost' })])])),
      wrong(`${times}krát méně`, 'Za delší dobu jich nemůže být méně.', drawFraction(work))),
    withCalculations(step('Jak to spočítáme?', draw(theme, [timeRow(work, times)]), [label, `${formatNumber(pieces)} · ${times} = ${formatPieces(allPieces, theme)}`],
      right(`Vynásobíme: ${formatNumber(pieces)} · ${times}`, `Totéž se zopakuje ${times}krát, proto násobíme.`),
      wrong(`Sečteme: ${formatNumber(pieces)} + ${times}`, `Kolikrát se práce zopakuje, říká číslo ${times}. Nejsou to kusy.`,
        drawAdded(work, String(times)))),
    calculation(`${formatNumber(pieces)} · ${times}`, allPieces, drawGrowing(work, true))),
  ];
}

// Známe větší počet kusů, hledáme dobu.
function askMinutes(work) {
  const { theme, minutes, pieces, times, allMinutes, allPieces } = work;
  const formatCount = count => formatPieces(count, theme);
  return [
    ...findTimes(work, formatCount, pieces, allPieces, 'Práce'),
    step(`Práce je ${times}krát více. Jak dlouho bude trvat?`, draw(theme, [timeRow(work, times, '', undefined, '?')]),
      ['Hledaná doba', `${times}krát delší než ${formatMinutes(minutes)}`],
      right(`Také ${times}krát déle`, 'Rychlost je pořád stejná. Kolikrát více je práce, tolikrát delší je doba.'),
      wrong('Stejně dlouho', 'Více práce za stejnou dobu nestihne, pracuje pořád stejně rychle.', draw(theme, [timeRow(work, 1, 'To by se muselo zrychlit', formatNumber(allPieces))])),
      wrong(`${times}krát kratší dobu`, 'Více práce nemůže trvat kratší dobu.', drawFraction(work))),
    withCalculations(step('Jak to spočítáme?', draw(theme, [timeRow(work, times)]), ['Hledaná doba', `${minutes} · ${times} = ${formatMinutes(allMinutes)}`],
      right(`Vynásobíme: ${minutes} · ${times}`, `Totéž se zopakuje ${times}krát, proto násobíme.`),
      wrong(`Sečteme: ${minutes} + ${times}`, `Kolikrát se práce zopakuje, říká číslo ${times}. Nejsou to minuty.`,
        drawAdded(work, `${times} min`))),
    calculation(`${minutes} · ${times}`, allMinutes, drawGrowing(work, false))),
  ];
}

// Kolikrát se menší číslo vejde do většího.
function findTimes(work, format, small, large, label) {
  const { theme, times } = work;
  const smallText = formatNumber(small);
  const largeText = formatNumber(large);
  const smallRow = row(`Známe ${format(small)}`, [block(5 / times)]);
  const largeRow = row(`Chceme ${format(large)}`, [block(5)]);
  // Rozdíl místo počtu opakování.
  const difference = draw(theme, [row(`O kolik je ${largeText} více než ${smallText}`, [block(5 / times, smallText), block(5 - 5 / times, 'rozdíl', 'extra')])]);
  return [
    step(`Známe ${format(small)} a chceme ${format(large)}. Co potřebujeme zjistit?`, draw(theme, [smallRow, row(largeRow.label, [block(5, '?', 'ghost')])]), [label, `${format(small)} → ${format(large)}`],
      right(`Kolikrát je ${largeText} více než ${smallText}`, 'Stejná práce se opakuje a my potřebujeme vědět kolikrát.'),
      wrong(`O kolik je ${largeText} více než ${smallText}`, 'Práce se opakuje pořád stejně. Potřebujeme vědět, kolikrát se zopakuje.', difference)),
    withCalculations(step(`Jak zjistíme, kolikrát je ${largeText} více než ${smallText}?`, draw(theme, [smallRow, largeRow]),
      [label, `${largeText} : ${smallText} = ${times}, tedy ${times}krát více`],
      right(`Vydělíme: ${largeText} : ${smallText}`, 'Dělením zjistíme, kolikrát se menší číslo vejde do většího.'),
      wrong(`Odečteme: ${largeText} − ${smallText}`, 'Odčítáním zjistíme, o kolik je to více, ne kolikrát.', difference)),
    calculation(`${largeText} : ${smallText}`, times,
      draw(theme, [largeRow, row(`Počítáme po ${smallText}`, [block(5 / times, '1.'), block(5 - 5 / times, '?', 'ghost')])]))),
  ];
}

function checkBack({ theme, times, ...work }, result, expected, format) {
  const resultText = formatNumber(result);
  // Minuty mají jednotku, u kusů ji nahradí obrázek.
  const formatBlock = value => (format === formatMinutes ? `${value} min` : formatNumber(value));
  const drawParts = text => draw(theme, [row('Výsledek po částech', Array(times).fill(block(1, text)))]);
  const steps = [
    withCalculations(step('Jak uděláme zkoušku?', draw(theme, [row(`Vyšlo ${format(result)}`, [block(5, formatBlock(result))])]),
      ['Zkouška', `${resultText} : ${times} = ${format(expected)}`],
      right(`Vrátíme se zpátky: ${resultText} : ${times}`, 'Výsledek jsme dostali násobením, zpátky se jde dělením.'),
      wrong(`Budeme pokračovat: ${resultText} · ${times}`, 'Zkouška jde od výsledku zpátky k zadání, proto dělíme.', draw(theme, [row('Výsledek', [block(5 / times, formatBlock(result))]), row('Pokračovali bychom dál od zadání', [block(5, '', 'extra')])]))),
    calculation(`${resultText} : ${times}`, expected, drawParts(format === formatMinutes ? '? min' : '?'))),
    step(`Vyšlo ${format(expected)}. Sedí to se zadáním?`, drawParts(formatBlock(expected)), ['Sedí', `${format(expected)} je i v zadání`],
      right('Ano, stejné číslo je v zadání', 'Vrátili jsme se tam, kde úloha začala. Výsledek je správně.'),
      wrong('Ne, v zadání je jiné číslo', `Přečti si zadání ještě jednou, je v něm ${format(expected)}.`, draw(theme, [timeRow(work, 1, 'V zadání')]))),
  ];
  return withDonePicture(steps, draw(theme, [
    row(`${work.name[0].toUpperCase()}${work.name.slice(1)}`, Array(times).fill(timeBlock(5 / times, work.minutes, formatNumber(work.pieces)))),
    row(`Dohromady ${format(result)}`, [block(5, formatBlock(result))]),
  ]));
}

// ---------- Rozdělení na díly ----------

// together říká, jak se mluví o prvních dvou strojích.
function createSplit(theme, minutes, parts, unit, together) {
  return {
    together, theme, minutes, parts, unit, ...splitWork(theme, minutes, parts, unit),
    secondParts: add(parts, 1),
    allParts: add(parts, add(parts, 1)),
    firstName: theme.first.toLowerCase(),
    secondName: theme.second.toLowerCase(),
  };
}

function splitSteps(split, question) {
  const { together, theme, minutes, parts, unit, secondParts, allParts, both, firstName, secondName } = split;
  const part = PART_NAMES[parts];
  const partName = PART_NOMINATIVES[parts];
  const bothText = formatNumber(both);
  const time = formatMinutes(minutes);
  const whole = row(theme.first, [block(parts)]);
  const wholeSecond = row(theme.second, [block(parts), block(1, '', 'extra')]);
  const rowsOf = (firstCount, secondCount, text = () => '') => draw(theme, [
    row(theme.first, Array.from({ length: firstCount }, (_, i) => block(1, text(i)))),
    row(theme.second, Array.from({ length: secondCount }, (_, i) => block(1, text(firstCount + i), i === secondCount - 1 && secondCount > firstCount ? 'extra' : ''))),
  ]);
  // Díly obou řad v jedné.
  const joined = (label, text = () => '') =>
    row(label, Array.from({ length: allParts }, (_, i) => block(1, text(i), i === allParts - 1 ? 'extra' : '')));
  const allRow = label => row(label, [block(5, bothText)]);
  return [
    step(`Na co se ptá otázka ${question}?`, draw(theme, [allRow(together.label)]), ['Hledáme', `${firstName}, ${time}, ? ${theme.many}`],
      right(`Kolik ${theme.many} ${theme.does} ${firstName} za ${time}`, NOT_KNOWN_YET),
      wrong(`Kolik ${theme.many} ${theme.do} ${together.name} za ${time}`, `To už víme ze zadání: ${formatPieces(both, theme)}.`,
        draw(theme, [allRow('To už víme ze zadání')]))),
    step(`Co znamená, že ${secondName} ${theme.does} o ${part} více než první?`, draw(theme, [whole, row(theme.second, [block(secondParts, '?')])]),
      [theme.second, `tolik co první a ještě ${partName}`],
      right(`Tolik co první a k tomu ještě ${part} z toho`, `Slovo „více“ říká, že se k práci ${theme.firstOf} něco přidá.`),
      wrong(`Jen ${part} toho, co první`, `Sama ${partName} je méně než práce ${theme.firstOf}. My ale hledáme více.`,
        draw(theme, [whole, row(`Jen ${partName}`, [block(1, '', 'extra')]), row(`O ${part} více`, [block(parts), block(1, '', 'extra')])])),
      wrong(`Tolik co první a k tomu ${part} ze všech ${theme.many}`, `Počítáme ${part} jen z práce ${theme.firstOf}, ne ze všech ${theme.many}.`,
        draw(theme, [row(`Všechno a z toho ${partName}`, [block(5 / parts, '', 'extra'), block(5 - 5 / parts)]),
          row(`${theme.first} a z toho ${partName}`, [block(5 / allParts, '', 'extra'), block(5 * (parts - 1) / allParts)])]))),
    step(`Potřebujeme ${part}. Na kolik stejných dílů rozdělíme práci ${theme.firstOf}?`, draw(theme, [whole, wholeSecond]),
      [theme.first, formatParts(parts)],
      right(`Na ${formatParts(parts)}`, `1 díl je pak přesně ${partName}, a tu potřebujeme.`),
      ...[parts === 2 ? 3 : parts - 1, parts === 2 ? 4 : parts + 1].map(count => wrong(`Na ${formatParts(count)}`,
        `1 díl je pak ${PART_NOMINATIVES[count]}. My potřebujeme ${part}.`,
        draw(theme, [row(theme.first, Array(count).fill(block(parts / count))), wholeSecond])))),
    withCalculations(step(`${theme.second} má stejné díly a ještě ${part} navíc. Jak zjistíme, kolik dílů to je?`, draw(theme, [row(theme.first, Array(parts).fill(block())), wholeSecond]),
      [theme.second, `${parts} + 1 = ${formatParts(secondParts)}`],
      right(`Přidáme 1 díl: ${parts} + 1`, `1 díl je ${partName}, a právě tu má ${secondName} navíc.`),
      wrong(`Nepřidáme nic: ${parts}`, `Tolik má ${firstName}. ${theme.second} má ještě ${part} navíc.`, rowsOf(parts, parts)),
      wrong('Vezmeme jen 1 díl', `To je jen ta část navíc. ${theme.second} zvládne i tolik co první.`, rowsOf(parts, 1))),
    calculation(`${parts} + 1`, secondParts, rowsOf(parts, secondParts))),
    withCalculations(step(together.countQuestion, rowsOf(parts, secondParts, i => `${i < parts ? i + 1 : i - parts + 1}.`), ['Všechny díly', `${parts} + ${secondParts} = ${allParts}`],
      right(`Sečteme díly: ${parts} + ${secondParts}`, 'Chceme všechny díly, proto obě řady spojíme.'),
      wrong(`Odečteme díly: ${secondParts} − ${parts}`, 'Odčítáním zjistíme jen rozdíl. My chceme všechny díly.', rowsOf(0, 1)),
      wrong(`Vynásobíme díly: ${parts} · ${secondParts}`, 'Tolik dílů na obrázku není. Stačí spočítat obě řady.',
        draw(theme, [row('Tolik dílů by to bylo', Array.from({ length: parts * secondParts }, (_, i) => block(1, `${i + 1}.`)))]))),
    calculation(`${parts} + ${secondParts}`, allParts, draw(theme, [joined('Všechny díly')]))),
    step(`Všech ${formatParts(allParts)} je ${formatPieces(both, theme)}. Co zjistíme teď?`, draw(theme, [joined('Všechny díly', i => `${i + 1}.`)]),
      ['1 díl', `? ${theme.many}`],
      right(`Kolik ${theme.many} je 1 díl`, 'Když známe jeden díl, spočítáme z něj každou řadu.'),
      wrong('Kolik minut trvá 1 díl', `${together.workers} pracují celou dobu zároveň. Čas na díly nedělíme.`, rowsOf(parts, secondParts, () => `${minutes} min`)),
      wrong(`Kolik je ${theme.many} a dílů dohromady`, `Díly nejsou nic navíc, ${theme.few} jsou v nich.`,
        draw(theme, [allRow(formatPieces(both, theme)), joined('A k tomu díly')]))),
    withCalculations(step(`Jak zjistíme, kolik ${theme.many} je 1 díl?`, rowsOf(parts, secondParts, () => '?'), ['1 díl', `${bothText} : ${allParts} = ${formatPieces(unit, theme)}`],
      right(`Rozdělíme je na všechny díly: ${bothText} : ${allParts}`, 'Všechny díly jsou stejně velké, na každý proto vyjde stejně.'),
      wrong(`Rozdělíme je jen na díly ${theme.firstOf}: ${bothText} : ${parts}`, `${formatPieces(both, theme)} zvládnou ${together.workers.toLowerCase()} dohromady. Patří sem i druhá řada.`,
        draw(theme, [row(theme.first, Array(parts).fill(block(1, '?'))), row(theme.second, Array(secondParts).fill(block(1, '', 'ghost')))])),
      wrong(`Vynásobíme: ${bothText} · ${allParts}`, `1 díl je jen část, musí to být méně než ${bothText}.`,
        rowsOf(parts, secondParts, () => bothText))),
    calculation(`${bothText} : ${allParts}`, unit, draw(theme, [allRow(together.label), joined('Rozdělíme na díly', () => '?')]))),
    ...partsToPieces(split, theme.first, parts, split.first),
  ];
}

function secondSteps(split) {
  return partsToPieces(split, split.theme.second, split.secondParts, split.second);
}

// Z počtu dílů jednoho stroje spočítá jeho kusy.
function partsToPieces(split, title, count, result) {
  const { theme, minutes, unit, parts, secondParts } = split;
  const name = title.toLowerCase();
  const other = count === parts ? secondParts : parts;
  const unitText = formatNumber(unit);
  return [
    withCalculations(step(`Jak zjistíme, kolik ${theme.many} ${theme.does} ${name} za ${formatMinutes(minutes)}?`, drawPieces(split), [title, `${formatParts(count)}, ${count} · ${unitText} = ${formatPieces(result, theme)}`],
      right(`Vezmeme ${formatParts(count)}: ${count} · ${unitText}`, `Tolik dílů má ${name} a všechny jsou stejně velké.`),
      wrong(`Vezmeme ${formatParts(other)}: ${other} · ${unitText}`, `${title} má ${formatParts(count)}.`, drawPieces(split, count === parts ? theme.second : theme.first)),
      wrong(`Vezmeme jen 1 díl: ${unitText}`, `${title} má ${formatParts(count)}.`, draw(theme, [row(title, [block(1, unitText)])]))),
    calculation(`${count} · ${unitText}`, result, drawPieces(split, title))),
  ];
}

function checkSplit(split) {
  const { together, theme, minutes, parts, unit, secondParts, first, second, both, secondName } = split;
  const part = PART_NAMES[parts];
  const partName = PART_NOMINATIVES[parts];
  const [firstText, secondText, bothText, unitText] = [first, second, both, unit].map(formatNumber);
  const firstRow = row(theme.first, [block(parts, firstText)]);
  const results = draw(theme, [firstRow, row(theme.second, [block(secondParts, secondText)])]);
  const third = `${partName[0].toUpperCase()}${partName.slice(1)} z čísla ${firstText}`;
  const sum = `${firstText} + ${secondText}`;
  const more = `${firstText} + ${unitText}`;
  const steps = [
    withCalculations(step('Jak uděláme zkoušku?', results, ['Zkouška součtu', `${sum} = ${bothText}`],
      right(`Sečteme práci ${theme.bothOf} za ${formatMinutes(minutes)}: ${sum}`, 'Když jsme počítali správně, vyjde počet ze zadání.'),
      wrong(`Sečteme díly: ${parts} + ${secondParts}`, `Tak zjistíme jen počet dílů. Zkouška má ověřit ${theme.few}.`, draw(theme, [
        row(theme.first, Array(parts).fill(block(1))), row(theme.second, Array(secondParts).fill(block(1)))])),
      wrong('Spočítáme všechno stejně ještě jednou', 'Stejnou chybu bychom mohli udělat znovu.', results)),
    calculation(sum, both, draw(theme, [row(together.label, [block(5 * first / both, firstText), block(5 * second / both, secondText)])]))),
    step(`Vyšlo ${formatPieces(both, theme)}. Sedí to se zadáním?`, draw(theme, [row(together.label, [block(5, bothText)])]), ['Součet sedí', `${formatPieces(both, theme)} je i v zadání`],
      right('Ano, stejné číslo je v zadání', 'Součet vyšel, jak měl. Zadání ale říká ještě něco.'),
      wrong('Ne, v zadání je jiné číslo', `Přečti si zadání ještě jednou, je v něm ${formatPieces(both, theme)}.`, draw(theme, [row('V zadání', [block(5, bothText)])]))),
    step('Co ještě musí platit podle zadání?', results, ['Zkouška rozdílu', `${secondText} je o ${part} více než ${firstText}?`],
      right(`${secondText} je o ${part} více než ${firstText}`, 'I to stojí v zadání, výsledky to proto musí splnit.'),
      wrong(`${firstText} je o ${part} více než ${secondText}`, `${firstText} je méně než ${secondText}. Více má ${secondName}.`, draw(theme, [row(`Tolik je ${secondText}`, Array(secondParts).fill(block(1, unitText))), row(`Tolik je ${firstText}`, Array(parts).fill(block(1, unitText)))])),
      wrong('Obě čísla jsou stejná', `Podle zadání má ${secondName} více.`, draw(theme, [theme.first, theme.second].map(label => row(label, Array(parts).fill(block(1, unitText))))))),
    step(`Jak ověříme, že ${secondText} je o ${part} více než ${firstText}?`, draw(theme, [firstRow, row(`O ${part} více než ${firstText}`, [block(secondParts, '?', 'ghost')])]),
      ['Zkouška rozdílu', `${firstText} + ${partName} z čísla ${firstText}`],
      right(`Přidáme ${part} z čísla ${firstText}`, `O ${part} více znamená celé číslo a k tomu ještě jeho ${part}.`),
      wrong(`Přidáme celé číslo ${firstText}`, `To by bylo dvakrát tolik, ne o ${part} více.`,
        draw(theme, [row('Dvakrát tolik', [...Array(parts).fill(block(1, unitText)), ...Array(parts).fill(block(1, unitText, 'extra'))])])),
      wrong(`Ubereme ${part} z čísla ${firstText}`, 'Vyšlo by méně, a my ověřujeme, že je to více.',
        draw(theme, [row(`O ${part} méně`, [...Array(parts - 1).fill(block(1, unitText)), block(1, '', 'ghost')])]))),
    withCalculations(step(`Jak spočítáme ${part} z čísla ${firstText}?`, draw(theme, [row(`Číslo ${firstText}`, [block(parts, firstText)]), row(third, [block(1, '?', 'extra')])]),
      ['Zkouška rozdílu', `${firstText} : ${parts} = ${unitText}, ${more} = ${secondText}`],
      right(`Vydělíme: ${firstText} : ${parts}`, `Když číslo rozdělíme na ${formatParts(parts)}, ${partName} je jeden z nich.`),
      wrong(`Vynásobíme: ${firstText} · ${parts}`, `Sama ${partName} je jen část, musí to být méně než ${firstText}.`,
        draw(theme, [row('Násobením by přibylo', Array(parts).fill(block(1, firstText)))]))),
    calculation(`${firstText} : ${parts}`, unit, draw(theme, [row(`Po částech číslo ${firstText}`, Array(parts).fill(block(1, '?')))])),
    calculation(more, second, draw(theme, [row(`Přidáme ${part}`, [block(parts, firstText), block(1, unitText, 'extra')])]))),
  ];
  return withDonePicture(steps, results);
}

// ---------- Kroky ----------

function step(question, picture, known, ...choices) {
  return { question, picture, known, choices, calculations: [] };
}

function right(text, reason) {
  return { text, reason };
}

function wrong(text, reason, picture) {
  return { text, reason, picture };
}

function withCalculations(item, ...calculations) {
  return { ...item, calculations };
}

function calculation(expression, result, picture) {
  return { expression, result, picture };
}

function withDonePicture(steps, donePicture) {
  return [...steps.slice(0, -1), { ...steps.at(-1), donePicture }];
}

function inPart(part, steps) {
  return steps.map((item, i) => ({ ...item, part, position: `krok ${i + 1}/${steps.length}` }));
}

// ---------- Obrázky ----------

const UNIT = 54;
const COLUMNS = 5;
const BLOCK_HEIGHT = 44;

// Dílek široký span sloupců, kind je '' (práce), 'extra' (navíc) nebo 'ghost' (prázdné místo).
function block(span = 1, text = '', kind = '') {
  return { span, lines: text === '' ? [] : [text], kind };
}

function row(label, blocks) {
  return { label, blocks };
}

function timeRow({ name, minutes, pieces }, count, label = '', piecesText = formatNumber(pieces), minutesText = String(minutes)) {
  return row(label || `${name[0].toUpperCase()}${name.slice(1)}`,
    Array(count).fill({ span: 1, lines: [`${minutesText} min`, piecesText], kind: '' }));
}

function drawPieces({ theme, parts, secondParts, unit }, title = null) {
  const createRow = (label, count) =>
    row(label, Array(count).fill(block(1, formatNumber(unit), title === null || title === label ? '' : 'ghost')));
  return draw(theme, [createRow(theme.first, parts), createRow(theme.second, secondParts)]);
}

// Práce prvního stroje je spočítaná, druhý má zatím díly.
function drawFirstDone({ theme, parts, secondParts, unit, first }) {
  return draw(theme, [row(theme.first, [block(parts, formatNumber(first))]), row(theme.second, Array(secondParts).fill(block(1, formatNumber(unit))))]);
}

// Opakování s průběžnými součty, poslední hledané číslo chybí.
function drawGrowing({ theme, minutes, pieces, times }, isPiecesAsked) {
  const getText = (value, i, isAsked) => (isAsked && i === times ? '?' : formatNumber(multiply(value, i)));
  return draw(theme, [row(`Přičítáme po ${isPiecesAsked ? formatNumber(pieces) : `${minutes} min`}`, Array.from({ length: times }, (_, i) => ({
    span: 1, lines: [`${getText(minutes, i + 1, !isPiecesAsked)} min`, getText(pieces, i + 1, isPiecesAsked)], kind: '',
  })))]);
}

// Celá doba přes celou šířku, její části jsou pak ve správném poměru.
function drawWholeTime({ name, minutes, pieces }) {
  return row(`${name[0].toUpperCase()}${name.slice(1)}`, [timeBlock(5, minutes, formatNumber(pieces))]);
}

function timeBlock(span, minutes, piecesText) {
  return { span, lines: [`${minutes} min`, piecesText], kind: '' };
}

function drawShorter(work, divisor, partMinutes) {
  return draw(work.theme, [
    drawWholeTime(work),
    row(`Po částech za ${formatMinutes(partMinutes)}`, Array(divisor).fill(timeBlock(5 / divisor, partMinutes, '?'))),
  ]);
}

// Jen část první doby, tolik by zbylo po dělení místo násobení.
function drawFraction(work) {
  return draw(work.theme, [timeRow(work, 1), row('Zbyla by jen část', [block(1 / work.times, '', 'extra'), block(1 - 1 / work.times, '', 'ghost')])]);
}

function drawAdded(work, text) {
  return draw(work.theme, [row('Tohle bychom sečetli', [...timeRow(work, 1).blocks, block(1, text, 'extra')])]);
}

// Přibližná šířka textu v obrázku, tečka a mezera jsou úzké.
function getTextWidth(text) {
  return [...text].reduce((sum, char) => sum + (/[.\s]/.test(char) ? 4 : 8), 0);
}

// Řádky dílků pod sebou, u každého stroj. Dílky se zalomí po pěti, stejně velké zůstanou vždy.
// Číslo, které se do dílku nevejde, je v popisku řádku.
export function draw(theme, rows) {
  let top = 0;
  const parts = rows.map(({ label, blocks }) => {
    let x = 0;
    let y = top + 22;
    const hidden = new Set();
    const shapes = blocks.map(({ span, lines, kind }) => {
      if (x + span > COLUMNS + 0.01) {
        x = 0;
        y += BLOCK_HEIGHT + 4;
      }
      const left = 38 + x * UNIT;
      // I velmi malá část musí být vidět.
      const width = Math.max(span * UNIT - 3, 4);
      x += span;
      const middle = left + width / 2;
      const fill = { '': '#e6ebff', extra: '#ffe3a3', ghost: 'none' }[kind];
      const isPieces = lines.length > 0 && /^[\d\u00a0]+$|^\?$/.test(lines.at(-1)) && width > 30;
      const texts = lines.map((line, i) => {
        if (getTextWidth(line) > width) {
          if (!label.includes(line)) hidden.add(line);
          return '';
        }
        return `<text x="${middle}" y="${y + (lines.length === 2 ? 14 + i * 24 : BLOCK_HEIGHT - 6)}" text-anchor="middle"${kind === 'ghost' ? ' fill="#5a6380"' : ''}>${line}</text>`;
      });
      return `<rect x="${left}" y="${y}" width="${width}" height="${BLOCK_HEIGHT}" rx="5" fill="${fill}" stroke="#2f4bb8"${kind === 'ghost' ? ' stroke-dasharray="4 4"' : ''}/>`
        + (isPieces && kind !== 'ghost' && lines.length === 1 ? icon(theme.piece, middle - 10, y + 3, 20) : '') + texts.join('');
    });
    const start = top;
    top = y + BLOCK_HEIGHT + 6;
    const title = [label, ...hidden].join(' · ');
    return `<text x="38" y="${start + 16}" font-weight="600">${title}</text>${icon(theme.machine, 2, start + 28, 30)}${shapes.join('')}`;
  });
  return `<svg viewBox="0 0 310 ${top}" width="340" font-size="14" fill="#1d2440" aria-hidden="true">${parts.join('')}</svg>`;
}

function icon(content, x, y, size) {
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24">${content}</svg>`;
}
