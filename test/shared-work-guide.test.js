import assert from 'node:assert/strict';
import { test } from 'node:test';
import { THEMES, build, drawParameters, drawSimilar } from '../js/tasks/shared-work.js';
import { buildGuide, draw } from '../js/tasks/shared-work-guide.js';
import { checkCzech } from './czech-texts.js';
import { createRandom } from './random.js';

const STEP_COUNTS = [7, 19, 30];
const toNumbers = text => text.replaceAll('\u00a0', '');
const getPictureTexts = picture => [...picture.matchAll(/>([^<>]+)<\/text>/g)].map(match => match[1]);
const getWidths = picture => [...picture.matchAll(/<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="44"/g)].map(match => Number(match[1]) + 3);

const checked = new Set();

// Výpočty v textu musí platit, záměrně chybné volby mají výpočet bez výsledku.
function checkCalculations(text) {
  for (const [found, a, sign, b, result] of toNumbers(text).matchAll(/(\d+) ([+−·:]) (\d+) = (\d+)/g)) {
    const value = { '+': a - -b, '−': a - b, '·': a * b, ':': a / b }[sign];
    assert.equal(value, Number(result), found);
  }
}

for (const level of [0, 1, 2]) {
  test(`průvodce, obtížnost ${level}: 300 náhodných úloh`, () => {
    const random = createRandom(418);
    // Kolikrát má obrázek výpočtu v sobě i výsledek, podle druhu otázky a výpočtu.
    const revealed = new Map();
    for (let i = 0; i < 300; i++) {
      const parameters = drawParameters(level, random);
      const steps = buildGuide(level, parameters);
      assert.equal(steps.length, STEP_COUNTS[level]);
      const rows = steps.map(({ known }) => known.join(': '));
      assert.equal(new Set(rows).size, rows.length, `Dva hotové kroky mají stejné shrnutí: ${rows}`);
      let before = null;
      for (const [index, { question, picture, choices, calculations, known, part, position }] of steps.entries()) {
        for (const shown of [picture, ...calculations.map(item => item.picture)]) {
          assert.match(shown, /^<svg/);
          assert.doesNotMatch(shown, /undefined|NaN|width="-/);
          assert.notEqual(shown, before, `Obrázek se nezměnil: ${question}`);
          before = shown;
        }
        for (const { expression, result, picture: shown } of calculations) {
          assert.ok(Number.isInteger(result) && result > 0 && result < 1_000_000);
          assert.match(toNumbers(expression), /^\d+ [+−·:] \d+$/);
          checkCalculations(`${expression} = ${result}`);
          assert.ok(toNumbers(known[1]).includes(`${toNumbers(expression)} = ${result}`), `Výpočet chybí ve shrnutí: ${expression}`);
          if (getPictureTexts(shown).map(toNumbers).includes(String(result))) {
            const key = `${parameters.ask} ${index + 1}. ${expression.replaceAll(/\d+/g, '#')}`;
            revealed.set(key, (revealed.get(key) ?? 0) + 1);
          }
        }
        const texts = [question, part, position, ...known, ...calculations.map(item => item.expression), ...choices.flatMap(choice => [choice.text, choice.reason])];
        for (const text of texts) {
          assert.ok(text?.trim(), `Chybí text nebo vysvětlení: ${question}`);
          assert.doesNotMatch(text, /undefined|NaN|null|\[object|Infinity|-\d/);
          if (level === 2) assert.doesNotMatch(text, /oba stroje|oba výsledky|vytisknou dohromady|^Dohromady/i);
          // Stejný text stačí zkontrolovat jednou.
          if (checked.has(text)) continue;
          checked.add(text);
          checkCzech(text);
          checkCalculations(text);
        }
        assert.ok(choices.length === 2 || choices.length === 3, question);
        assert.equal(new Set(choices.map(choice => choice.text)).size, choices.length, question);
        const [right, ...wrongs] = choices;
        assert.equal(right.picture, undefined);
        // Vysvětlení se ukáže před výpočtem, výsledek v něm být nesmí.
        assert.doesNotMatch(right.reason, /=/);
        for (const wrong of wrongs) {
          assert.match(wrong.picture, /^<svg/);
          assert.doesNotMatch(wrong.picture, /undefined|NaN|width="-/);
          if (wrong.text !== 'Spočítáme všechno stejně ještě jednou') assert.notEqual(wrong.picture, picture, `${question} ${wrong.text}`);
        }
        // Doba rozdělená na části je stejně dlouhá jako vcelku.
        if (question.endsWith('?') && calculations[0]?.picture.includes('Po částech za ')) {
          const [whole, ...pieces] = getWidths(calculations[0].picture);
          assert.ok(Math.abs(pieces.reduce((sum, width) => sum + width) - whole) < 0.01, question);
        }
        // Klíčový krok a jeho zkouška: druhý pás je o polovinu, třetinu nebo čtvrtinu delší než první.
        if (/^(Co znamená, že|Jak ověříme, že)/.test(question)) {
          const [first, second] = getWidths(picture);
          assert.ok(Math.abs(second / first - (parameters.parts + 1) / parameters.parts) < 0.001, `Pásy ${first} a ${second}, díly ${parameters.parts}`);
        }
      }
      assert.match(steps.at(-1).donePicture, /^<svg/);
      assert.notEqual(steps.at(-1).donePicture, before);
      if (level === 0) assert.match(toNumbers(steps.at(-1).donePicture), new RegExp(`>Dohromady ${build(level, parameters).questions[0].answer}[^<]*<`));
      // Všechny výsledky úlohy průvodce spočítal.
      const known = rows.map(toNumbers).join('\n');
      for (const { answer } of build(level, parameters).questions) assert.match(known, new RegExp(`= ${answer} `));
    }
    // Shoda s jiným číslem v obrázku je náhoda, vyzrazený výsledek by byl u každé úlohy.
    for (const [key, count] of revealed) assert.ok(count < 100, `Obrázek prozrazuje výsledek: ${key} (${count}×)`);
  });

  test(`stejná úloha s jinými čísly, obtížnost ${level}`, () => {
    const random = createRandom(418);
    for (let i = 0; i < 300; i++) {
      const parameters = drawParameters(level, random);
      const similar = drawSimilar(level, parameters, random);
      assert.deepEqual([similar.theme, similar.ask], [parameters.theme, parameters.ask]);
      build(level, similar);
    }
  });
}

test('číslo, které se do dílku nevejde, je v popisku řádku', () => {
  const theme = { ...THEMES[0], machine: '', piece: '' };
  for (const line of ['7', '12.', '12 min', '1\u00a0400', 'rozdíl']) {
    for (let span = 0.1; span <= 5; span += 0.1) {
      const texts = getPictureTexts(draw(theme, [{ label: 'Řádek', blocks: [{ span, lines: [line], kind: '' }] }]));
      assert.equal(texts.filter(text => text.includes(line)).length, 1, `${line}, šířka ${span}`);
    }
  }
});
