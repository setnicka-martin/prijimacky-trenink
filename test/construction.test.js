import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build, drawParameters } from '../js/tasks/construction.js';
import { checkCzech } from './czech-texts.js';
import { createRandom } from './random.js';

const KINDS = [
  ['triangle', 'rectangle'],
  ['equilateralSide', 'equilateralMiddle', 'squareSide', 'squareDiagonal'],
  ['rectanglePoint', 'rectangleVertex', 'triangleDouble', 'triangleRight'],
];
const SIDE_NOTE = 'Tahle strana spojuje dva známé body, hledaný bod nenajde. Zkus jinou čáru.';
const COLORS = { '#2f4bb8': 'done', '#1d2440': 'given', '#b3261e': 'bad', '#5a6380': 'ghost' };
// Kolik různých úloh každého druhu se zkouší. Každá projde jiným náhodným pořadím správných vět.
const SAMPLES = 25;

// ---------- Měření v hotovém obrázku, nezávisle na výpočtu v generátoru ----------

const distance = ([ax, ay], [bx, by]) => Math.hypot(ax - bx, ay - by);
const checkEqual = (a, b, message, tolerance = 0.1) => assert.ok(Math.abs(a - b) < tolerance, `${message}: ${a} a ${b}`);

// Obrázek zpátky na čísla: body a přímky podle písmen, čáry podle barvy a úsečky s popsanou délkou.
function readPicture(picture) {
  const matchAll = pattern => [...picture.matchAll(new RegExp(pattern.replaceAll('#', '(-?[\\d.]+)'), 'g'))]
    .map(([, ...values]) => values.map(value => (value === undefined || Number.isNaN(Number(value)) ? value : Number(value))));
  const [, width, height] = picture.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
  const lines = matchAll('<path d="M# #L# #" stroke="([^"]+)"[^>]*/>(?:<text [^>]*font-style="italic"[^>]*>(\\w)</text>)?')
    .map(([x1, y1, x2, y2, color, name]) => ({ from: [x1, y1], to: [x2, y2], kind: COLORS[color], name }));
  const circles = matchAll('<circle cx="#" cy="#" r="#" fill="none" stroke="([^"]+)" stroke-width="2"')
    .map(([x, y, radius, color]) => ({ center: [x, y], radius, kind: COLORS[color] }));
  return {
    width,
    height,
    points: Object.fromEntries(matchAll('<g class="point"><path d="M# #l8 8[^>]*/><text[^>]*>([^<]+)</text>').map(([x, y, name]) => [name, [x + 4, y + 4]])),
    lines: Object.fromEntries(lines.filter(({ name }) => name).map(line => [line.name, line])),
    shapes: [...lines, ...circles],
    lengths: matchAll('<g class="length"><line x1="#" y1="#" x2="#" y2="#"[^>]*/><text[^>]*>(\\d+) cm</text>')
      .map(([x1, y1, x2, y2, number]) => ({ length: distance([x1, y1], [x2, y2]), number })),
  };
}

const getDirection = ({ from, to }) => [0, 1].map(axis => (to[axis] - from[axis]) / distance(from, to));
const getSpace = (shape, at) => (shape.center
  ? Math.abs(distance(shape.center, at) - shape.radius)
  : Math.abs(getDirection(shape)[0] * (at[1] - shape.from[1]) - getDirection(shape)[1] * (at[0] - shape.from[0])));

function checkOn(line, ...points) {
  for (const at of points) assert.ok(getSpace(line, at) < 0.1, 'Bod neleží na přímce');
}

function checkRightAngle(a, vertex, b) {
  const product = (a[0] - vertex[0]) * (b[0] - vertex[0]) + (a[1] - vertex[1]) * (b[1] - vertex[1]);
  assert.ok(Math.abs(product) / distance(a, vertex) / distance(b, vertex) < 0.005, 'Pravý úhel');
}

function checkRectangle(...corners) {
  corners.forEach((vertex, i) => checkRightAngle(corners.at(i - 1), vertex, corners[(i + 1) % 4]));
}

function checkInside(point, from, to) {
  checkEqual(distance(from, point) + distance(point, to), distance(from, to), 'Bod uvnitř strany');
  assert.ok(Math.min(distance(from, point), distance(point, to)) > 14, 'Bod je moc blízko konce strany');
}

function checkEquilateral(...corners) {
  corners.forEach((corner, i) => checkEqual(distance(corners.at(i - 1), corner), distance(corners[0], corners[1]), 'Strana rovnostranného trojúhelníku'));
}

// Hotový obrázek splňuje všechny podmínky zadání. get vrátí bod podle písmene nebo přímku podle jména.
const CHECKS = {
  triangle(get, { letters: [A, B, C], ab, bc, ac }, scale) {
    checkEqual(distance(get(A), get(B)), ab * scale, 'AB');
    checkEqual(distance(get(B), get(C)), bc * scale, 'BC');
    checkEqual(distance(get(A), get(C)), ac * scale, 'AC');
  },
  rectangle(get, { letters, ab, ad }, scale) {
    const [a, b, , d] = [...letters].map(get);
    checkRectangle(...[...letters].map(get));
    checkEqual(distance(a, b), ab * scale, 'AB');
    checkEqual(distance(a, d), ad * scale, 'AD');
  },
  equilateralSide(get, { letters: [A, B, C] }) {
    for (const i of '₁₂') checkEquilateral(get(A), get(B), get(C + i));
  },
  equilateralMiddle(get, { letters: [A, B, C], extra }) {
    for (const i of '₁₂') checkEquilateral(get(A), get(B), get(C + i));
    checkOn({ from: get(A), to: get(B) }, get(extra));
    checkEqual(distance(get(A), get(extra)), distance(get(extra), get(B)), 'Střed strany');
  },
  squareSide(get, { letters: [E, F, G, H], lines }) {
    for (const i of '₁₂') {
      checkRectangle(get(E), get(F + i), get(G + i), get(H));
      checkEqual(distance(get(E), get(F + i)), distance(get(E), get(H)), 'Strany čtverce');
      checkOn(get(lines), get(E), get(F + i));
    }
  },
  squareDiagonal(get, { letters, extra, lines }) {
    const [e, f, g, h] = [...letters].map(get);
    checkRectangle(e, f, g, h);
    checkEqual(distance(e, f), distance(f, g), 'Strany čtverce');
    checkOn(get(lines), e, g, get(extra));
    checkInside(get(extra), f, h);
  },
  rectanglePoint(get, { letters, extra, lines: [p, k] }) {
    const [e, f, g, h] = [...letters].map(get);
    checkRectangle(e, f, g, h);
    checkOn(get(p), e, f);
    checkOn(get(k), g);
    checkEqual(distance(e, get(extra)), distance(e, f), 'ET a EF');
    checkInside(get(extra), e, h);
  },
  rectangleVertex(get, { letters, lines: [p, k] }) {
    const [e, f, g, h] = [...letters].map(get);
    checkRectangle(e, f, g, h);
    checkOn(get(p), e, f);
    checkOn(get(k), g);
  },
  triangleDouble(get, { letters: [A, B, C], extra }) {
    for (const i of '₁₂') {
      checkEquilateral(get(A), get(extra), get(C + i));
      checkEqual(distance(get(B + i), get(C + i)), 2 * distance(get(A), get(C + i)), 'BC a AC');
      checkInside(get(extra), get(B + i), get(C + i));
    }
  },
  triangleRight(get, { letters: [A, B, C], extra }) {
    checkOn({ from: get(A), to: get(extra) }, get(B));
    for (const i of '₁₂') {
      checkEquilateral(get(A), get(extra), get(C + i));
      checkRightAngle(get(A), get(C + i), get(B));
    }
  },
};

// ---------- Průchod úlohou ----------

function getSentences({ tools }) {
  return tools.flatMap(({ id, slots: [first, second] }) => first.words.flatMap(a => second.words.map(b => [id, a, b])));
}

// Projde úlohu do konce, větu pokaždé vybere náhodně ze všech, které aplikace uzná. Vrátí kroky a obrázek na konci.
function walk(task, random) {
  const history = [];
  const steps = [];
  for (;;) {
    const step = task.getStep(history);
    if (!step.question) return { steps, donePicture: step.donePicture };
    assert.ok(history.length < 15, 'Úloha nekončí');
    if (step.tools) {
      step.answers = getSentences(step).map(step.draw).filter(Boolean);
      const right = step.answers.filter(answer => answer.preview && !answer.picture);
      step.next = right[Math.floor(random() * right.length)];
      assert.ok(step.next, 'Žádná věta není správná');
      assert.equal(step.draw(step.help).picture, undefined, 'Nápověda je chybná');
    } else step.answers = step.choices ?? [];
    history.push(step.next?.words);
    steps.push(step);
  }
}

function getPictures({ steps, donePicture }) {
  return [...steps.flatMap(({ picture, answers, calculations }) =>
    [picture, ...calculations.map(item => item.picture), ...answers.flatMap(answer => [answer.preview, answer.picture].filter(Boolean))]), donePicture];
}

// Náhled věty ukazuje přesně to, co věta říká. Měří se v obrázku podle písmen ve větě.
function checkSentence([tool, first, second], shape, { points, lines }) {
  const getPoints = name => name.match(/[A-Z][₁₂]?/g).map(item => points[item]);
  if (tool === 'circle') {
    const times = first && second.startsWith('polovina') ? 0.5 : second.startsWith('dvojnásobek') ? 2 : 1;
    checkEqual(distance(shape.center, points[first]), 0, 'Střed kružnice');
    checkEqual(shape.radius, times * distance(...getPoints(second)), `Poloměr ${second}`);
    return;
  }
  checkOn(shape, points[second]);
  if (tool === 'line') {
    checkOn(shape, points[first]);
    return;
  }
  const [from, to] = lines[first] ? [lines[first].from, lines[first].to] : getPoints(first);
  const [[ax, ay], [bx, by]] = [getDirection(shape), getDirection({ from, to })];
  checkEqual(tool === 'parallel' ? ax * by - ay * bx : ax * bx + ay * by, 0, `Směr ${tool}`, 0.002);
}

// Strany mezi body, které už v obrázku jsou, včetně stran pomocného trojúhelníku ze zadání.
function getKnownSides({ kind, letters, extra }, points) {
  const shapes = [letters, ...(['triangleDouble', 'triangleRight'].includes(kind) ? [letters[0] + extra + letters[2]] : [])];
  return shapes.flatMap(shape => [...shape].flatMap((from, i) => ['', '₁', '₂'].flatMap(a => ['', '₁', '₂']
    // Vrcholy s různým číslem patří k různým řešením.
    .filter(b => !a || !b || a === b)
    .map(b => [points[from + a], points[shape.at(i - 1) + b]]))))
    .filter(([from, to]) => from && to);
}

// Kolik čáry je v obrázku vidět.
function getVisibleLength({ center, radius, from, to }, { width, height }) {
  const count = 100;
  const places = Array.from({ length: count }, (_, i) => (center
    ? [center[0] + radius * Math.cos(2 * Math.PI * i / count), center[1] + radius * Math.sin(2 * Math.PI * i / count)]
    : [0, 1].map(axis => from[axis] + (to[axis] - from[axis]) * i / count)));
  const visible = places.filter(([x, y]) => x > 0 && x < width && y > 0 && y < height).length;
  return visible * (center ? 2 * Math.PI * radius : distance(from, to)) / count;
}

// Úlohy projdou jednou, všechny testy obtížnosti kontrolují tytéž průchody.
const walked = [[], [], []];

function getWalked(level) {
  if (walked[level].length > 0) return walked[level];
  const random = createRandom(430);
  const counts = Object.fromEntries(KINDS[level].map(kind => [kind, 0]));
  while (Object.values(counts).some(count => count < SAMPLES)) {
    const parameters = drawParameters(level, random);
    if (counts[parameters.kind]++ >= SAMPLES) continue;
    const task = build(level, parameters);
    walked[level].push([parameters, walk(task, random), task]);
  }
  return walked[level];
}

function forEachTask(level, check) {
  for (const [parameters, result, task] of getWalked(level)) {
    try {
      check(parameters, result, task);
    } catch (error) {
      error.message += ` ${JSON.stringify(parameters)}`;
      throw error;
    }
  }
}

for (const level of [0, 1, 2]) {
  test(`rýsování, obtížnost ${level}: délky v obrázcích odpovídají číslům a hotová konstrukce zadání`, () => {
    forEachTask(level, (parameters, result) => {
      // Všechny obrázky úlohy mají jedno měřítko, odpovídá mu každá popsaná délka i poloměr, který dítě píše.
      const lengths = getPictures(result).flatMap(picture => readPicture(picture).lengths);
      assert.equal(lengths.length > 0, level === 0);
      const scale = lengths.length > 0 ? lengths[0].length / lengths[0].number : null;
      for (const { length, number } of lengths) checkEqual(length, number * scale, `Délka ${number} cm`);
      for (const { label, result: radius, picture } of result.steps.flatMap(({ calculations }) => calculations)) {
        if (label !== 'Poloměr v cm =') continue;
        const ghosts = readPicture(picture).shapes.filter(({ kind }) => kind === 'ghost');
        assert.equal(ghosts.length, 1);
        checkEqual(ghosts[0].radius, radius * scale, `Poloměr ${radius} cm`);
      }

      const { points, lines, width, height } = readPicture(result.donePicture);
      const get = name => {
        assert.ok(points[name] ?? lines[name], `V obrázku chybí ${name}`);
        return points[name] ?? lines[name];
      };
      CHECKS[parameters.kind](get, parameters, scale);
      // Body jsou celé v obrázku a dost daleko od sebe, aby se písmena nepřekryla.
      const all = Object.values(points);
      for (const [x, y] of all) assert.ok(x >= 47 && x <= width - 47 && y >= 29 && y <= height - 29, 'Bod mimo obrázek');
      all.forEach((a, i) => all.slice(i + 1).forEach(b => assert.ok(distance(a, b) > 20, 'Body jsou moc blízko')));
    });
  });

  test(`rýsování, obtížnost ${level}: náhled odpovídá větě a uznaná je právě ta, která vede některým ze zbývajících vrcholů`, () => {
    forEachTask(level, (parameters, { steps, donePicture }) => {
      const done = Object.entries(readPicture(donePicture).points);
      for (const { question, picture, tools, answers } of steps.filter(step => step.tools || step.choices)) {
        const now = readPicture(picture);
        // Zbývající body jsou ty, které v obrázku ještě nejsou, i když se na ně ptá až pozdější krok. Neuznaná věta nevede
        // žádným z nich, později se proto uznat nemůže. Hledané jsou ty z nich, které říká otázka.
        const labels = tools ? question.match(/^Hledáme (?:vrcholy?|body|střed) (.+)\. Co/)[1].split(', ') : [];
        const missing = done.filter(([, at]) => Object.values(now.points).every(other => distance(at, other) > 1));
        const wanted = missing.filter(([name]) => labels.includes(name[0]));
        assert.ok(!tools || wanted.length > 0);
        for (const { words, text, note, preview, picture: badPicture } of answers) {
          if (note) continue;
          const [after, bad] = [preview, badPicture].map(item => item && readPicture(item));
          const ghosts = after.shapes.filter(({ kind }) => kind === 'ghost');
          assert.ok(!preview.includes('#b3261e'), `Náhled prozrazuje chybu: ${text}`);
          assert.notEqual(preview, picture, `Náhled nic neukazuje: ${text}`);
          for (const shape of ghosts) assert.ok(getVisibleLength(shape, after) > 40, `Náhled není vidět: ${text}`);
          if (!tools) continue;
          assert.equal(ghosts.length, 1);
          checkSentence(words, ghosts[0], now);
          const space = Math.min(...(bad ? missing : wanted).map(([, at]) => getSpace(ghosts[0], at)));
          if (bad) {
            assert.ok(space > 3, `Neuznaná věta zbývajícím bodem vede: ${text}, ${space}`);
            assert.equal(badPicture.replaceAll('#b3261e', '#5a6380'), preview, 'Chyba ukazuje něco jiného než náhled');
          } else assert.ok(space < 0.1, `Uznaná věta hledaným bodem nevede: ${text}, ${space}`);
        }
      }
    });
  });

  test(`rýsování, obtížnost ${level}: strana mezi dvěma známými body není chyba`, () => {
    let count = 0;
    forEachTask(level, (parameters, { steps }) => {
      for (const step of steps.filter(({ tools }) => tools)) {
        const { points } = readPicture(step.picture);
        const sides = getKnownSides(parameters, points);
        const isSide = shape => !shape.center && sides.some(side => side.every(at => getSpace(shape, at) < 0.1));
        for (const { text, picture } of step.answers.filter(answer => answer.picture)) {
          assert.ok(!isSide(readPicture(picture).shapes.find(({ kind }) => kind === 'bad')), `Strana je hodnocená jako chyba: ${text}`);
        }
        for (const [tool, first, second] of getSentences(step)) {
          const answer = step.draw([tool, first, second]);
          if (answer?.note !== SIDE_NOTE) continue;
          count++;
          assert.equal(answer.preview, undefined);
          if (tool === 'line') assert.ok(isSide({ from: points[first], to: points[second] }), `Není to strana: ${answer.text}`);
        }
      }
    });
    assert.equal(count > 0, level > 0);
  });

  test(`rýsování, obtížnost ${level}: popisky se nepřekrývají a jsou celé v obrázku`, () => {
    forEachTask(level, (parameters, result) => {
      for (const picture of new Set(getPictures(result))) {
        assert.doesNotMatch(picture, /undefined|NaN|Infinity|null/);
        const { width, height, points } = readPicture(picture);
        const texts = [...picture.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"[^>]*>([^<]+)</g)].map(([, x, y, text]) => ({ x: Number(x), y: Number(y), text }));
        texts.forEach(({ x, y, text }, i) => {
          assert.ok(x >= 8 && x <= width - 8 && y >= 12 && y <= height - 2, `Popisek ${text} mimo obrázek`);
          for (const other of texts.slice(i + 1)) assert.ok(Math.abs(x - other.x) > 11 || Math.abs(y - other.y) > 13, `Popisky ${text} a ${other.text}`);
          for (const [name, at] of Object.entries(points)) assert.ok(distance([x, y - 6], at) > 9, `Popisek ${text} přes bod ${name}`);
        });
      }
    });
  });

  test(`rýsování, obtížnost ${level}: texty kroků`, () => {
    forEachTask(level, (parameters, { steps }, { text }) => {
      checkCzech(text);
      for (const { question, position, known = [], choices, calculations, answers } of steps) {
        if (choices) {
          assert.equal(new Set(choices.map(choice => choice.text)).size, 3, question);
          assert.deepEqual(choices.map(choice => Boolean(choice.picture)), [false, true, true]);
        }
        for (const { result } of calculations) assert.ok(Number.isInteger(result) && result > 0);
        for (const item of [question, position, ...known, ...calculations.flatMap(({ label, answer }) => [label, answer]),
          ...answers.flatMap(answer => [answer.text, answer.note ?? answer.reason, ...(answer.known ?? [])])]) {
          assert.ok(item?.trim(), question);
          assert.doesNotMatch(item, /undefined|NaN|null|\[object/);
          checkCzech(item);
        }
      }
    });
  });
}

test('rýsování, výběr průsečíku: po volbě obou bodů zčervená jen nevyhovující, náhled má oba neutrální', () => {
  const getRings = picture => [...picture.matchAll(/<circle class="ring" cx="([\d.-]+)" cy="([\d.-]+)"[^>]* stroke="([^"]+)"/g)]
    .map(([, x, y, color]) => ({ at: [Number(x), Number(y)], kind: COLORS[color] }));
  forEachTask(2, ({ kind }, { steps }) => {
    if (kind !== 'rectanglePoint') return;
    const { picture, choices: [right, , both] } = steps.find(({ choices }) => choices);
    const rightPoint = readPicture(picture).points[right.text.replace('Bod ', '')];
    assert.deepEqual(getRings(both.preview).map(ring => ring.kind), ['ghost', 'ghost']);
    const rings = getRings(both.picture);
    assert.equal(rings.length, 2);
    for (const ring of rings) assert.equal(ring.kind, distance(ring.at, rightPoint) < 1 ? 'ghost' : 'bad');
  });
});
