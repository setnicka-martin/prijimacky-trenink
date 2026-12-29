// Rýsování: konstrukce po krocích. V lehké obtížnosti dítě vybírá z hotových vět, v ostatních větu, co narýsovat, skládá ze slov.
// Souřadnice jsou v centimetrech, osa y míří nahoru. Obrázek má v celé úloze jedno měřítko, délky proto odpovídají číslům.
import { createGenerator, drawUntil, pick, randomInt } from './helpers.js';

export const id = 'construction';
export const title = 'Rýsování';
export const streakLevels = [0, 1, 2];

export const { drawParameters, build } = createGenerator([
  {
    triangle: { draw: drawTriangle, build: buildTriangle },
    rectangle: { draw: drawRectangle, build: buildRectangle },
  },
  {
    equilateralSide: { draw: random => ({ ...drawLetters(random, TRIANGLES), ...drawTwoPoints(random) }), build: buildEquilateralSide },
    equilateralMiddle: { draw: random => ({ ...drawLetters(random, TRIANGLES, 1), ...drawTwoPoints(random) }), build: buildEquilateralMiddle },
    squareSide: { draw: random => ({ ...drawLetters(random, QUADRILATERALS, 0, 1), ...drawSquare(random) }), build: buildSquareSide },
    squareDiagonal: { draw: random => ({ ...drawLetters(random, QUADRILATERALS, 1, 1), ...drawSquare(random), order: pick(random, ORDERS) }), build: buildSquareDiagonal },
  },
  {
    rectanglePoint: { draw: random => ({ ...drawLetters(random, QUADRILATERALS, 1, 2), ...drawTwoLines(random) }), build: buildRectanglePoint },
    rectangleVertex: { draw: random => ({ ...drawLetters(random, QUADRILATERALS, 0, 2), ...drawTwoLines(random) }), build: buildRectangleVertex },
    triangleDouble: { draw: random => ({ ...drawLetters(random, TRIANGLES, 1), ...drawTwoPoints(random) }), build: buildTriangleDouble },
    triangleRight: { draw: random => ({ ...drawLetters(random, TRIANGLES, 1), ...drawTwoPoints(random) }), build: buildTriangleRight },
  },
]);

// ---------- Losování ----------

const TRIANGLES = ['ABC', 'DEF', 'KLM', 'PQR'];
const QUADRILATERALS = ['ABCD', 'EFGH', 'KLMN', 'CDEF'];
// Pomocné body a přímky, žádné písmeno není mezi vrcholy.
const EXTRAS = ['S', 'T', 'X'];
const LINES = ['p', 'q', 'r'];
const ORDERS = [[1, 2, 3], [1, 3, 2], [2, 3, 1]];

function drawLetters(random, sets, extraCount = 0, lineCount = 0) {
  const lines = drawUntil(() => LINES.slice(0, lineCount).map(() => pick(random, LINES)), list => new Set(list).size === list.length);
  return { letters: pick(random, sets), ...(extraCount && { extra: pick(random, EXTRAS) }), ...(lineCount && { lines: lines.join('') }) };
}

function drawTriangle(random) {
  return drawUntil(() => ({
    ...drawLetters(random, TRIANGLES),
    angle: 5 * randomInt(random, -4, 4), ab: randomInt(random, 5, 8), bc: randomInt(random, 3, 7), ac: randomInt(random, 3, 7),
  }), ({ ab, bc, ac }) => new Set([ab, bc, ac]).size === 3 && bc + ac >= ab + 2 && Math.max(bc, ac) < ab);
}

function drawRectangle(random) {
  return drawUntil(() => ({
    ...drawLetters(random, QUADRILATERALS), angle: 5 * randomInt(random, -4, 4), ab: randomInt(random, 4, 8), ad: randomInt(random, 2, 6),
  }), ({ ab, ad }) => ab !== ad);
}

function drawTwoPoints(random) {
  return { angle: 5 * randomInt(random, 0, 71), distance: randomInt(random, 5, 8) / 2 };
}

function drawSquare(random) {
  return { angle: 5 * randomInt(random, -6, 6), side: randomInt(random, 5, 9) / 2 };
}

// near je délka strany na přímce p, far strany k ní kolmé, cross vzdálenost jejich společného vrcholu od průsečíku přímek.
function drawTwoLines(random) {
  return drawUntil(() => ({
    angle: 5 * randomInt(random, -5, 5), isRight: pick(random, [true, false]),
    near: randomInt(random, 5, 8) / 2, far: randomInt(random, 8, 12) / 2, cross: randomInt(random, 2, 6) / 2,
  // Násobek strany near nesmí vyjít skoro stejně jako strana far nebo úhlopříčka a přímky nesmí svírat takový úhel,
  // že by chybná kružnice nebo kolmice vedla hledaným bodem jen shodou čísel.
  }), ({ near, far, cross }) => [2 * near - far, 2 * near - Math.hypot(near, far), 1.5 * near - far].every(space => Math.abs(space) > 0.2) && near + cross !== far && far - near >= 1.5 && far - near <= 2.5 && far * (near - cross) >= 1.5 * (near + cross));
}

// ---------- Lehká ----------

function buildTriangle({ letters: [A, B, C], angle, ab, bc, ac }) {
  const place = createPlace(angle);
  const x = (ab * ab + ac * ac - bc * bc) / (2 * ab);
  const [a, b, c] = [place(0, 0), place(ab, 0), place(x, Math.sqrt(ac * ac - x * x))];
  return createTask({
    text: `Sestroj trojúhelník ${A}${B}${C} se stranami ${A}${B} = ${ab} cm, ${B}${C} = ${bc} cm a ${A}${C} = ${ac} cm. Strana ${A}${B} je narýsovaná, vrchol ${C} leží nad ní.`,
    corners: [a, b, c],
    given: [length(a, b, ab), point(A, a), point(B, b)],
    stages: [
      choose(`Známe délku strany ${A}${C}. Co narýsuješ?`, ['1. kružnice', `střed ${A}, poloměr ${ac} cm`], [
        option(`Kružnici se středem ${A}`, `Všechny její body jsou od ${A} stejně daleko jako ${C}.`, kind => [circle(a, ac, kind)]),
        option(`Kružnici se středem ${B}`, `Její body jsou stejně daleko od ${B}, ne od ${A}.`, kind => [circle(b, ac, kind)]),
        option(`Kolmici k ${A}${B} bodem ${A}`, `Každý bod kolmice je od ${A} jinak daleko.`, kind => [line(a, place(0, 1), kind)]),
      ], { radius: ac, center: a }),
      choose(`Známe i délku strany ${B}${C}. Co narýsuješ teď?`, ['2. kružnice', `střed ${B}, poloměr ${bc} cm`], [
        option(`Kružnici se středem ${B}`, `Strana ${B}${C} začíná v bodě ${B}, proto do něj zapíchneme kružítko.`, kind => [circle(b, bc, kind)]),
        option(`Další kružnici se středem ${A}`, `Od bodu ${A} už vzdálenost známe. Strana ${B}${C} začíná v bodě ${B}.`, kind => [circle(a, bc, kind)]),
        option(`Kružnici se středem uprostřed ${A}${B}`, `Jak daleko je ${C} od středu strany ${A}${B}, zadání neříká.`, kind => [circle(place(ab / 2, 0), ab / 2, kind)]),
      ], { radius: bc, center: b }),
      choose(`Kde je vrchol ${C}?`, [`Vrchol ${C}`, `průsečík obou kružnic nad ${A}${B}`], [
        option('V průsečíku obou kružnic', 'Jen tam platí obě vzdálenosti zároveň.', kind => [point(`${C}?`, c, kind)]),
        option(`V průsečíku 1. kružnice s přímkou ${A}${B}`, `Od ${A} je daleko správně, od ${B} ale ne.`, kind => [point(`${C}?`, place(ac, 0), kind)]),
        option(`V průsečíku 2. kružnice s přímkou ${A}${B}`, `Od ${B} je daleko správně, od ${A} ale ne.`, kind => [point(`${C}?`, place(ab - bc, 0), kind)]),
      ]),
    ],
    done: [polygon([a, b, c]), point(C, c)],
  });
}

function buildRectangle({ letters: [A, B, C, D], angle, ab, ad }) {
  const place = createPlace(angle);
  const [a, b, c, d] = [place(0, 0), place(ab, 0), place(ab, ad), place(0, ad)];
  const [middle, aboveMiddle] = [place(ab / 2, 0), place(ab / 2, ad)];
  return createTask({
    text: `Sestroj obdélník ${A}${B}${C}${D} se stranami ${A}${B} = ${ab} cm a ${A}${D} = ${ad} cm. Strana ${A}${B} je narýsovaná, vrcholy ${C} a ${D} leží nad ní.`,
    corners: [a, b, c, d],
    given: [length(a, b, ab), point(A, a), point(B, b)],
    stages: [
      choose(`Hledáme vrchol ${D}. Na které čáře leží?`, [`Strana ${A}${D}`, `na kolmici k ${A}${B} bodem ${A}`], [
        option(`Na kolmici k ${A}${B} bodem ${A}`, `Obdélník má u vrcholu ${A} pravý úhel.`, kind => [line(a, d, kind)]),
        option(`Na kolmici k ${A}${B} středem ${A}${B}`, `Strana ${A}${D} začíná v bodě ${A}, ne uprostřed.`, kind => [line(middle, aboveMiddle, kind)]),
        option(`Na kružnici se středem ${B}`, `Zadání říká, jak daleko je ${D} od bodu ${A}, ne od ${B}.`, kind => [circle(b, ad, kind)]),
      ]),
      choose(`Známe délku strany ${A}${D}. Co narýsuješ teď?`,
        [`Vrchol ${D}`, `kružnice, střed ${A}, poloměr ${ad} cm`], [
          option(`Kružnici se středem ${A}`, `Strana ${A}${D} začíná v bodě ${A}, proto do něj zapíchneme kružítko.`, kind => [circle(a, ad, kind)]),
          option(`Kružnici se středem ${B}`, `Strana ${A}${D} v bodě ${B} nezačíná.`, kind => [circle(b, ad, kind)]),
          option(`Kružnici se středem uprostřed ${A}${B}`, `Strana ${A}${D} uprostřed ${A}${B} nezačíná.`, kind => [circle(middle, ad, kind)]),
        ], { radius: ad, center: a, found: [point(D, d)] }),
      // Delší otázka by se na úzkém telefonu zalomila a náhled s tlačítkem by se nevešel na obrazovku.
      choose(`Které dvě přímky určí vrchol ${C}?`, [`Vrchol ${C}`, `průsečík kolmice bodem ${B} a rovnoběžky bodem ${D}`], [
        option(`Kolmice k ${A}${B} bodem ${B} a rovnoběžka s ${A}${B} bodem ${D}`, `U vrcholu ${B} je pravý úhel a protější strany jsou rovnoběžné.`,
          kind => [line(b, c, kind), line(d, c, kind)]),
        option(`Kolmice k ${A}${B} středem ${A}${B} a rovnoběžka s ${A}${B} bodem ${D}`, 'Obdélník by byl jen napůl široký.',
          kind => [line(middle, aboveMiddle, kind), line(d, c, kind)]),
        option(`Kolmice k ${A}${B} bodem ${B} a přímka ${B}${D}`, `Přímka ${B}${D} vede úhlopříčkou a kolmici protne už v bodě ${B}.`,
          kind => [line(b, c, kind), line(b, d, kind)]),
      ]),
    ],
    done: [polygon([a, b, c, d]), point(C, c)],
  });
}

// ---------- Střední ----------

function buildEquilateralSide({ letters: [A, B, C], angle, distance }) {
  const { a, m: b, c1, c2 } = placeTriangles(angle, distance);
  return createTask({
    text: `V rovině leží body ${A}, ${B}. Jsou to vrcholy rovnostranného trojúhelníku ${A}${B}${C}. Sestroj vrchol ${C} a trojúhelník narýsuj. Najdi všechna řešení.`,
    corners: [a, b, c1, c2],
    given: [point(A, a), point(B, b)],
    lines: [`${A}${B}`],
    lengths: getLengths(`${A}${B}`),
    stages: [
      find(...createThirdVertices(A, B, C, a, b, c1, c2)),
      chooseTriangles(A, B, C, a, b, c1, c2),
    ],
    done: [polygon([a, b, c1]), polygon([a, b, c2])],
  });
}

function buildEquilateralMiddle({ letters: [A, B, C], extra: S, angle, distance }) {
  const { a, m: b, c1, c2, middle: s } = placeTriangles(angle, distance);
  return createTask({
    text: `V rovině leží body ${A}, ${S}. Bod ${A} je vrchol rovnostranného trojúhelníku ${A}${B}${C} a bod ${S} je střed jeho strany ${A}${B}. `
      + `Sestroj vrcholy ${B}, ${C} a trojúhelník narýsuj. Najdi všechna řešení.`,
    corners: [a, b, c1, c2],
    given: [point(A, a), point(S, s)],
    lines: [`${A}${S}`],
    lengths: [...getLengths(`${A}${S}`), `${A}${B}`],
    stages: [
      find(
        goal(B, b, B, `Bod ${S} má být uprostřed strany ${A}${B}.`, through(a, s), around(s, distance / 2)),
        ...createThirdVertices(A, B, C, a, b, c1, c2)),
      chooseTriangles(A, B, C, a, b, c1, c2),
    ],
    done: [polygon([a, b, c1]), polygon([a, b, c2])],
  });
}

function buildSquareSide({ letters: [E, F, G, H], lines: [P], angle, side }) {
  const place = createPlace(angle);
  const [e, h] = [place(0, 0), place(0, side)];
  const [f1, f2, g1, g2] = [place(-side, 0), place(side, 0), place(-side, side), place(side, side)];
  const base = through(f1, f2);
  const createBaseVertex = (i, f) => goal(`${F}${i}`, f, F, `Strana ${E}${F} je stejně dlouhá jako ${E}${H}.`, around(e, side));
  const createLastVertex = (i, f, g) => goal(`${G}${i}`, g, G, `Strana ${G}${H} je rovnoběžná s přímkou ${P} a stejně dlouhá jako ${E}${H}.`,
    parallel(base, h), perpendicular(base, f));
  return createTask({
    text: `V rovině leží bod ${H} a přímka ${P}. Na přímce ${P} leží strana ${E}${F} čtverce ${E}${F}${G}${H}. Sestroj vrcholy čtverce ${E}${F}${G}${H} a čtverec narýsuj. Najdi všechna řešení.`,
    corners: [e, h, f1, f2, g1, g2],
    given: [givenLine(P, f1, f2), point(H, h)],
    lines: [P, `${E}${H}`],
    lengths: getLengths(`${E}${H}`),
    stages: [
      find(
        goal(E, e, E, `Strana ${E}${H} je kolmá k přímce ${P}.`, perpendicular(base, h)),
        createBaseVertex(toIndex(1), f1), createBaseVertex(toIndex(2), f2),
        createLastVertex(toIndex(1), f1, g1), createLastVertex(toIndex(2), f2, g2)),
      count(`Kolik čtverců ${E}${F}${G}${H} splňuje zadání?`, 2, 'Zadání splňují 2 čtverce.', 'Počet čtverců'),
    ],
    done: [polygon([e, f1, g1, h]), polygon([e, f2, g2, h])],
  });
}

function buildSquareDiagonal({ letters: [E, F, G, H], extra: S, lines: [P], angle, side, order }) {
  const place = createPlace(angle);
  const half = side * 0.7;
  const [s, f, h, left, right] = [place(0, 0), place(0, half), place(0, -half), place(-half, 0), place(half, 0)];
  const base = through(left, right);
  const names = order.map(String);
  const spots = [left, right, h];
  const createSpot = i => option(`Bod ${names[i]}`, i === 2
    ? `Úhlopříčka ${E}${G} leží na přímce ${P}, vrchol ${H} je proto naproti vrcholu ${F}.`
    : `Tenhle bod leží na přímce ${P}. Tam je úhlopříčka ${E}${G}, ne vrchol ${H}.`, kind => [ring(spots[i], kind), segment(f, spots[i], kind)]);
  return createTask({
    text: `V rovině leží bod ${F} a přímka ${P}. Na přímce ${P} leží úhlopříčka ${E}${G} čtverce ${E}${F}${G}${H}. Sestroj střed čtverce ${S}, zbylé vrcholy a čtverec narýsuj.`,
    corners: [f, h, left, right],
    given: [givenLine(P, left, right), point(F, f)],
    lines: [P, `${F}${S}`],
    lengths: getLengths(`${F}${S}`),
    stages: [
      find({ ...goal(S, s, S, 'Úhlopříčky čtverce jsou na sebe kolmé.', perpendicular(base, f)), noun: 'střed' }),
      find(...spots.map((spot, i) => goal(names[i], spot, [E, G, H][i], `Všechny vrcholy čtverce jsou od středu ${S} stejně daleko.`, around(s, half)))),
      choose(`Body 1, 2, 3 jsou zbylé vrcholy čtverce. Který z nich je ${H}?`, [`Vrchol ${H}`, `bod ${names[2]}`], [2, 0, 1].map(createSpot)),
    ],
    done: [polygon([left, f, right, h])],
    renamed: [[names[0], E], [names[1], G], [names[2], H]],
  });
}

// ---------- Úroveň zkoušky ----------

function placeRectangle({ angle, isRight, near, far, cross }) {
  const place = createPlace(angle);
  const at = (x, y) => place(isRight ? x : -x, y);
  return { at, e: at(0, 0), f: at(near, 0), g: at(near, far), h: at(0, far), crossing: at(-cross, 0) };
}

// Jako úloha 7.1 testu M5A 2026.
function buildRectanglePoint({ letters: [E, F, G, H], extra: T, lines: [P, K], ...size }) {
  const { at, e, f, g, h, crossing } = placeRectangle(size);
  const { isRight, near, far, cross } = size;
  const t = at(0, near);
  // Druhý průsečík kružnice s přímkou p a bod, kde by kolmice v něm protla přímku k.
  const otherF = at(-near, 0);
  const otherG = at(-near, far * (cross - near) / (near + cross));
  const base = through(otherF, f);
  const [number, otherNumber] = isRight ? ['2', '1'] : ['1', '2'];
  const otherReason = `Nevyhovuje bod ${otherNumber}, kolmice v něm protne přímku ${K} až na druhé straně přímky ${P}. Bod ${T} by neležel uvnitř strany ${E}${H}.`;
  // Proč druhý průsečík nevyhovuje, ukáže až vyhodnocení, náhled by správnost prozradil.
  const drawWrongSide = kind => (kind === 'bad' ? [line(otherF, otherG, kind), point(`${G}?`, otherG, kind)] : []);
  return createTask({
    text: `V rovině leží bod ${T} a přímky ${K}, ${P}. Na přímce ${P} leží strana ${E}${F} obdélníku ${E}${F}${G}${H} a bod ${T} leží uvnitř strany ${E}${H}. `
      + `Body ${T} a ${F} mají od vrcholu ${E} stejnou vzdálenost. Na přímce ${K} leží vrchol ${G}. Sestroj vrcholy obdélníku ${E}${F}${G}${H} a obdélník narýsuj.`,
    corners: [e, t, f, g, h, otherF, otherG],
    given: [givenLine(P, f, otherF), givenLine(K, crossing, g), point(T, t)],
    lines: [P, K, `${E}${T}`],
    lengths: [...getLengths(`${E}${T}`), `${F}${G}`],
    stages: [
      find(
        goal(E, e, E, `Strana ${E}${H} s bodem ${T} je kolmá k přímce ${P}.`, perpendicular(base, t)),
        ...[[number, f], [otherNumber, otherF]].map(([name, spot]) =>
          goal(name, spot, F, `Bod ${F} je od ${E} stejně daleko jako ${T}.`, around(e, near)))),
      choose(`Kružnice protla přímku ${P} v bodech 1 a 2. Který z nich je vrchol ${F}?`, [`Vrchol ${F}`, `bod ${number}`], [
        option(`Bod ${number}`, `Kolmice v něm protne přímku ${K} na té straně přímky ${P}, kde leží ${T}.`, kind => [ring(f, kind)]),
        option(`Bod ${otherNumber}`, otherReason, kind => [ring(otherF, kind), ...drawWrongSide(kind)]),
        // Správný bod zůstane i v obrázku s chybou neutrální.
        option('Oba, vyjdou dva obdélníky', otherReason, kind => [ring(f, 'ghost'), ring(otherF, kind), ...drawWrongSide(kind)]),
      ], { renamed: [[number, F], [otherNumber, null]] }),
      find(
        goal(G, g, G, `Strana ${F}${G} je kolmá k přímce ${P} a vrchol ${G} leží na přímce ${K}.`, perpendicular(base, f)),
        goal(H, h, H, `Strana ${G}${H} je rovnoběžná s přímkou ${P}.`, parallel(base, g))),
    ],
    done: [polygon([e, f, g, h])],
  });
}

function buildRectangleVertex({ letters: [E, F, G, H], lines: [P, K], ...size }) {
  const { e, f, g, h, crossing } = placeRectangle(size);
  const base = through(e, f);
  return createTask({
    text: `V rovině leží bod ${H} a přímky ${K}, ${P}. Na přímce ${P} leží strana ${E}${F} obdélníku ${E}${F}${G}${H} a na přímce ${K} leží vrchol ${G}. `
      + `Sestroj vrcholy obdélníku ${E}${F}${G}${H} a obdélník narýsuj. Najdi všechna řešení.`,
    corners: [e, f, g, h, crossing],
    given: [givenLine(P, e, f), givenLine(K, crossing, g), point(H, h)],
    lines: [P, K, `${E}${H}`, `${G}${H}`],
    lengths: [`${E}${H}`, `polovina ${E}${H}`, `${G}${H}`, `polovina ${G}${H}`],
    stages: [
      find(
        goal(E, e, E, `Strana ${E}${H} je kolmá k přímce ${P}.`, perpendicular(base, h)),
        goal(F, f, F, `Strana ${F}${G} je kolmá k přímce ${P}.`, perpendicular(base, g)),
        goal(G, g, G, `Strana ${G}${H} je rovnoběžná s přímkou ${P} a vrchol ${G} leží na přímce ${K}.`, parallel(base, h))),
      count(`Kolik obdélníků ${E}${F}${G}${H} splňuje zadání?`, 1, 'Zadání splňuje 1 obdélník.', 'Počet obdélníků'),
    ],
    done: [polygon([e, f, g, h])],
  });
}

// Jako úloha 7.2 testu M5A 2026.
function buildTriangleDouble({ letters: [A, B, C], extra: M, angle, distance }) {
  const { a, m, c1, c2 } = placeTriangles(angle, distance);
  const [b1, b2] = [c1, c2].map(item => getMirrored(item, m));
  const createLastVertex = (i, b, c) => goal(`${B}${i}`, b, B, `Bod ${M} leží uvnitř strany ${B}${C} a strana ${B}${C} je dvakrát delší než ${A}${C}.`, through(c, m));
  return createTask({
    text: `V rovině leží body ${A}, ${M}. Jsou to vrcholy rovnostranného trojúhelníku ${A}${M}${C}. Body ${A}, ${C} jsou zároveň vrcholy trojúhelníku ${A}${B}${C}. `
      + `Bod ${M} leží uvnitř strany ${B}${C} a strana ${B}${C} je dvakrát delší než strana ${A}${C}. Sestroj vrcholy ${B}, ${C} trojúhelníku ${A}${B}${C} a trojúhelník narýsuj. Najdi všechna řešení.`,
    corners: [a, m, c1, c2, b1, b2],
    given: [point(A, a), point(M, m)],
    lines: getTriangleLines(A, M, C),
    lengths: getLengths(`${A}${M}`),
    stages: [
      find(...createThirdVertices(A, M, C, a, m, c1, c2)),
      count(`Kolik trojúhelníků ${A}${B}${C} splňuje zadání?`, 2, 'Zadání splňují 2 trojúhelníky.', 'Počet trojúhelníků'),
      find(createLastVertex(toIndex(1), b1, c1), createLastVertex(toIndex(2), b2, c2)),
    ],
    done: [polygon([a, b1, c1]), polygon([a, b2, c2])],
    helpers: [polygon([a, m, c1]), polygon([a, m, c2])],
  });
}

function buildTriangleRight({ letters: [A, B, C], extra: M, angle, distance }) {
  const { a, m, c1, c2 } = placeTriangles(angle, distance);
  const b = getMirrored(a, m);
  return createTask({
    text: `V rovině leží body ${A}, ${M}. Jsou to vrcholy rovnostranného trojúhelníku ${A}${M}${C}. Body ${A}, ${C} jsou zároveň vrcholy trojúhelníku ${A}${B}${C} s pravým úhlem u vrcholu ${C}. `
      + `Vrchol ${B} leží na přímce ${A}${M}. Sestroj vrcholy ${B}, ${C} trojúhelníku ${A}${B}${C} a trojúhelník narýsuj. Najdi všechna řešení.`,
    corners: [a, m, c1, c2, b],
    given: [point(A, a), point(M, m)],
    lines: getTriangleLines(A, M, C),
    lengths: getLengths(`${A}${M}`),
    stages: [
      find(...createThirdVertices(A, M, C, a, m, c1, c2),
        goal(B, b, B, `Vrchol ${B} leží na přímce ${A}${M} a u vrcholu ${C} je pravý úhel.`, perpendicular(through(a, c1), c1))),
      count(`Kolik trojúhelníků ${A}${B}${C} splňuje zadání?`, 2, 'Zadání splňují 2 trojúhelníky.', 'Počet trojúhelníků'),
    ],
    done: [polygon([a, b, c1]), polygon([a, b, c2])],
    helpers: [polygon([a, m, c1]), polygon([a, m, c2])],
  });
}

// ---------- Společné části zadání ----------

const toIndex = number => '₀₁₂'[number];
const getLengths = name => [name, `polovina ${name}`, `dvojnásobek ${name}`];
const getTriangleLines = (A, M, C) => [`${A}${M}`, ...[1, 2].flatMap(i => [`${A}${C}${toIndex(i)}`, `${M}${C}${toIndex(i)}`])];

// Oba rovnostranné trojúhelníky se stranou AM.
function placeTriangles(angle, distance) {
  const place = createPlace(angle);
  const height = distance * Math.sqrt(3) / 2;
  return { a: place(0, 0), m: place(distance, 0), c1: place(distance / 2, height), c2: place(distance / 2, -height), middle: place(distance / 2, 0) };
}

// Oba možné třetí vrcholy rovnostranného trojúhelníku, první dva jsou A a B.
function createThirdVertices(A, B, C, a, b, c1, c2) {
  const radius = getDistance(a, b);
  return [c1, c2].map((c, i) => goal(`${C}${toIndex(i + 1)}`, c, C, `Strany ${A}${C} a ${B}${C} mají být stejně dlouhé jako ${A}${B}.`, around(a, radius), around(b, radius)));
}

function chooseTriangles(A, B, C, a, b, c1, c2) {
  const [C1, C2] = [1, 2].map(i => `${C}${toIndex(i)}`);
  return choose('Které trojúhelníky splňují zadání?', ['Řešení', `trojúhelníky ${A}${B}${C1} a ${A}${B}${C2}`], [
    option(`${A}${B}${C1} i ${A}${B}${C2}`, 'Oba jsou rovnostranné a zadání chce všechna řešení.', kind => [polygon([a, b, c1], kind), polygon([a, b, c2], kind)]),
    option(`Jen ${A}${B}${C1}`, `Zadání chce všechna řešení. Rovnostranný je i ${A}${B}${C2}.`, kind => [polygon([a, b, c1], kind)]),
    option(`Jen ${A}${C1}${C2}`, `Strana ${C1}${C2} je delší než ostatní a bod ${B} v něm není vrchol.`, kind => [polygon([a, c1, c2], kind)]),
  ]);
}

// ---------- Kroky ----------

// Volba z hotových vět, první je správná. Se správnou volbou se do obrázku přidá, co ukazoval její náhled.
// radius a center: dítě napíše poloměr kružnice. found jsou body, které tím vyjdou, renamed nová jména bodů.
function choose(question, known, options, { radius, center, found = [], renamed } = {}) {
  return { question, known, options, radius, center, found, renamed };
}

// getItems nakreslí volbu daným druhem čáry: neutrálně jako náhled, nebo červeně jako chybu.
function option(text, reason, getItems) {
  return { text, reason, getItems };
}

function count(question, result, answer, name) {
  return { question, count: { label: question, result, answer }, known: [name, String(result)] };
}

// Hledání bodů: dítě rýsuje, dokud nejsou všechny. Pořadí je na něm.
// Bod, ke kterému už jde vést správnou čáru, patří do téhož hledání. V pozdějším by se jeho čára hodnotila jako chyba.
function find(...goals) {
  return { goals };
}

// Hledaný bod. label je jeho jméno v otázce, hint říká, co o něm víme ze zadání.
// Uzná se každá čára, která jím vede. Bod je nalezený, když jím vedou dvě narýsované čáry.
// shapes jsou čáry, které postupně nabídne nápověda.
function goal(name, at, label, hint, ...shapes) {
  return { name, at, label, hint, shapes };
}

// Úloha řešená po krocích: getStep vrátí podle dosavadních odpovědí další krok, nebo na konci jen donePicture.
// Krok má otázku, obrázek a jedno z:
// - choices: volby { text, reason, preview, picture }, picture mají jen chybné,
// - tools: nástroje, ze kterých se skládá věta, a draw(words) s výsledkem ve stejném tvaru. null = nejde narýsovat,
//   note = proč náhled není a věta se nevyhodnotí. help je správná věta,
// - calculations: čísla k vyplnění { label, result, answer, picture }, samostatně nebo po správné volbě.
// helpers jsou pomocné trojúhelníky ze zadání, které v hotovém obrázku vyznačené nejsou.
function createTask({ text, corners, given, lines = [], lengths = [], stages, done, helpers = [], renamed = [] }) {
  const view = createView(corners);
  const sides = [...done, ...helpers].flatMap(({ points = [] }) => points.map((from, i) => through(from, points.at(i - 1))));
  const draw = items => drawPicture(view, items);
  return {
    text,
    questions: [],
    solution: [],
    getStep(history) {
      const board = createBoard(given, lines, lengths);
      const answers = [...history];
      const position = `krok ${history.length + 1}`;
      for (const stage of stages) {
        if (stage.goals) {
          while (getMissing(board, stage.goals).length > 0) {
            if (answers.length === 0) return { position, ...createDrawingStep(board, stage.goals, sides, view, draw) };
            addShape(board, stage.goals, readSentence(board, answers.shift()));
          }
          continue;
        }
        if (answers.length === 0) return { position, ...(stage.count ? createCountStep(board, stage, draw) : createChoiceStep(board, stage, draw)) };
        answers.shift();
        if (stage.options) board.items.push(...stage.options[0].getItems('').filter(item => item.shape), ...stage.found);
        rename(board, stage.renamed ?? []);
      }
      rename(board, renamed);
      return { donePicture: draw([...board.items, ...done]) };
    },
  };
}

function createCountStep(board, { question, count: item, known }, draw) {
  const picture = draw(board.items);
  return { question, picture, known, calculations: [{ ...item, picture }] };
}

function createChoiceStep(board, { question, known, options, radius, center }, draw) {
  const picture = draw(board.items);
  const drawWith = items => draw([...board.items, ...items]);
  return {
    question,
    picture,
    known,
    choices: options.map(({ text, reason, getItems }, i) => ({
      text, reason, preview: drawWith(getItems('ghost')), ...(i > 0 && { picture: drawWith(getItems('bad')) }),
    })),
    calculations: radius ? [{ label: 'Poloměr v cm =', result: radius, answer: `Poloměr je ${radius} cm.`, picture: drawWith([circle(center, radius, 'ghost')]) }] : [],
  };
}

function createDrawingStep(board, goals, sides, view, draw) {
  const missing = getMissing(board, goals);
  const labels = [...new Set(missing.map(({ label }) => label))].sort();
  const tools = getTools(board);
  // Otázka na tři vrcholy by se na úzkém telefonu zalomila a náhled s tlačítky by se nevešel na obrazovku.
  const noun = missing[0].noun ?? { 1: 'vrchol', 2: 'vrcholy' }[labels.length] ?? 'body';
  // Nápověda i vysvětlení chyby se drží bodu, ke kterému už jde něco narýsovat.
  const [next, help] = findHelp(board, missing, tools);
  return {
    question: `Hledáme ${noun} ${labels.join(', ')}. Co narýsuješ?`,
    picture: draw(board.items),
    tools,
    help,
    calculations: [],
    draw(words) {
      const shape = readSentence(board, words);
      if (!shape) return null;
      const { text, known, meaning } = describe(words);
      if (board.shapes.some(item => isSame(item, shape))) return { text, note: 'Tahle čára už na obrázku je, zkus jinou.' };
      if (!isVisible(shape, view)) return { text, note: 'Tahle kružnice se do obrázku nevejde, zkus jinou.' };
      const drawWith = kind => draw([...board.items, toItem(shape, kind)]);
      const target = missing.find(({ at }) => isOn(shape, at));
      if (!target && sides.some(side => isSame(side, shape) && isKnown(board, side.from) && isKnown(board, side.to))) {
        return { text, note: 'Tahle strana spojuje dva známé body, hledaný bod nenajde. Zkus jinou čáru.' };
      }
      const { noun: name, label, hint } = target ?? next;
      const reason = `${meaning} ${name ? 'Střed' : 'Vrchol'} ${label} na ní ${target ? 'leží' : 'neleží'}. ${hint}`;
      if (!target) return { words, text, preview: drawWith('ghost'), picture: drawWith('bad'), reason };
      const after = copyBoard(board);
      const found = addShape(after, goals, shape).map(({ name }) => name).sort();
      return { words, text, preview: drawWith('ghost'), reason, known: [known[0], `${known[1]}${found.length > 0 ? `, máme ${found.join(', ')}` : ''}`] };
    },
  };
}

// ---------- Rozdělaná konstrukce ----------

// shapes jsou čáry, kterými jde určit bod, items všechno, co je v obrázku.
function createBoard(given, lines, lengths) {
  const board = { items: [], shapes: [], points: new Map(), given: new Map(), lines, lengths };
  for (const item of given) {
    board.items.push(item);
    if (item.name && item.at) board.points.set(item.name, item.at);
    if (item.name && item.shape) {
      board.given.set(item.name, item.shape);
      board.shapes.push(item.shape);
    }
  }
  return board;
}

function copyBoard(board) {
  return { ...board, items: [...board.items], shapes: [...board.shapes], points: new Map(board.points) };
}

function getMissing(board, goals) {
  return goals.filter(({ name }) => !board.points.has(name));
}

function isKnown(board, at) {
  return [...board.points.values()].some(item => getDistance(item, at) < 1e-6);
}

// Narýsuje čáru a vrátí body, které tím vyšly.
function addShape(board, goals, shape) {
  board.shapes.push(shape);
  board.items.push(toItem(shape, ''));
  const found = getMissing(board, goals).filter(({ at }) => board.shapes.filter(item => isOn(item, at)).length > 1);
  for (const { name, at } of found) {
    board.points.set(name, at);
    board.items.push(point(name, at));
  }
  return found;
}

// Přejmenuje body, null bod odebere.
function rename(board, names) {
  for (const [from, to] of names) {
    const at = board.points.get(from);
    board.points.delete(from);
    board.items = board.items.filter(item => item.name !== from);
    if (!to) continue;
    board.points.set(to, at);
    board.items.push(point(to, at));
  }
}

// ---------- Věta ze slov ----------

// Nabídka slov podle toho, co už v obrázku je.
function getTools(board) {
  // Číslovaný průsečík ještě není pojmenovaný vrchol, rýsovat z něj nejde.
  const points = [...board.points.keys()].filter(name => /^[A-Z]/.test(name));
  const lines = board.lines.filter(name => readLine(board, name));
  const lengths = board.lengths.filter(name => readLength(board, name));
  return [
    { id: 'circle', text: 'Kružnici', slots: [{ label: 'střed', words: points }, { label: 'poloměr', words: lengths }] },
    { id: 'perpendicular', text: 'Kolmici', slots: [{ label: 'k přímce', words: lines }, { label: 'bodem', words: points }] },
    { id: 'parallel', text: 'Rovnoběžku', slots: [{ label: 's přímkou', words: lines }, { label: 'bodem', words: points }] },
    { id: 'line', text: 'Přímku', slots: [{ label: 'bodem', words: points }, { label: 'a bodem', words: points }] },
  ].filter(({ slots }) => slots.every(({ words }) => words.length > 0) && (slots[0].words !== slots[1].words || points.length > 1));
}

// Čára, kterou věta [nástroj, slovo, slovo] popisuje. Přímka dvakrát stejným bodem nejde.
function readSentence(board, [tool, first, second]) {
  if (tool === 'circle') return around(board.points.get(first), readLength(board, second));
  if (tool === 'line') return first === second ? null : through(board.points.get(first), board.points.get(second));
  return (tool === 'parallel' ? parallel : perpendicular)(readLine(board, first), board.points.get(second));
}

function describe([tool, first, second]) {
  if (tool === 'circle') {
    return {
      text: `kružnici, střed ${first}, poloměr ${second}`,
      known: ['Kružnice', `střed ${first}, poloměr ${second}`],
      meaning: `Body téhle kružnice jsou od ${first} vzdálené o ${second.replace('polovina', 'polovinu')}.`,
    };
  }
  if (tool === 'line') return { text: `přímku ${first}${second}`, known: ['Přímka', `${first}${second}`], meaning: `Tahle přímka vede body ${first} a ${second}.` };
  if (tool === 'parallel') {
    const value = `s přímkou ${first} bodem ${second}`;
    return { text: `rovnoběžku ${value}`, known: ['Rovnoběžka', value], meaning: `Tahle přímka je rovnoběžná s přímkou ${first} a vede bodem ${second}.` };
  }
  const value = `k přímce ${first} bodem ${second}`;
  return { text: `kolmici ${value}`, known: ['Kolmice', value], meaning: `Tahle přímka je kolmá k přímce ${first} a vede bodem ${second}.` };
}

// První hledaný bod, ke kterému jde něco narýsovat, a věta, která to popisuje.
function findHelp(board, missing, tools) {
  for (const item of missing) {
    for (const shape of item.shapes) {
      if (board.shapes.some(drawn => isSame(drawn, shape))) continue;
      const { slots: [first, second] } = tools.find(tool => tool.id === shape.tool) ?? { slots: [{ words: [] }, {}] };
      const sentence = first.words.flatMap(a => second.words.map(b => [shape.tool, a, b])).find(words => {
        const read = readSentence(board, words);
        return read && isSame(read, shape);
      });
      if (sentence) return [item, sentence];
    }
  }
  throw new Error('Konstrukce nejde dokončit');
}

const getPointNames = name => name.match(/[A-Z][₁₂]?/g) ?? [];

function readLine(board, name) {
  if (board.given.has(name)) return board.given.get(name);
  const [from, to] = getPointNames(name).map(item => board.points.get(item));
  return from && to && through(from, to);
}

function readLength(board, name) {
  const [from, to] = getPointNames(name).map(item => board.points.get(item));
  const times = name.startsWith('polovina') ? 0.5 : name.startsWith('dvojnásobek') ? 2 : 1;
  return from && to && times * getDistance(from, to);
}

// ---------- Geometrie ----------

// Převede souřadnice podél základny a kolmo na ni na pootočené.
function createPlace(angle) {
  const [cos, sin] = [Math.cos(angle * Math.PI / 180), Math.sin(angle * Math.PI / 180)];
  return (x, y) => [x * cos - y * sin, x * sin + y * cos];
}

function getDistance([ax, ay], [bx, by]) {
  return Math.hypot(ax - bx, ay - by);
}

// Bod na opačné straně středu.
function getMirrored([x, y], [centerX, centerY]) {
  return [2 * centerX - x, 2 * centerY - y];
}

// Čára si pamatuje nástroj, kterým se v nápovědě popíše. Tutéž čáru jde narýsovat i jinak.
function around(center, radius) {
  return { tool: 'circle', center, radius };
}

function through(from, to) {
  return { tool: 'line', from, to };
}

function parallel({ from, to }, [x, y]) {
  return { tool: 'parallel', from: [x, y], to: [x + to[0] - from[0], y + to[1] - from[1]] };
}

function perpendicular({ from, to }, [x, y]) {
  return { tool: 'perpendicular', from: [x, y], to: [x - to[1] + from[1], y + to[0] - from[0]] };
}

function isOn({ center, radius, from, to }, at) {
  const distance = center
    ? getDistance(center, at) - radius
    : ((to[0] - from[0]) * (at[1] - from[1]) - (to[1] - from[1]) * (at[0] - from[0])) / getDistance(from, to);
  return Math.abs(distance) < 1e-6;
}

function isSame(first, second) {
  if (first.center && second.center) return getDistance(first.center, second.center) < 1e-6 && Math.abs(first.radius - second.radius) < 1e-6;
  return !first.center && !second.center && isOn(first, second.from) && isOn(first, second.to);
}

// ---------- Obrázky ----------

const WIDTH = 310;
const MAX_HEIGHT = 260;
const MAX_SCALE = 40;
// Místo na písmena kolem krajních bodů.
const PADDING_X = 48;
const PADDING_Y = 30;
// ghost je náhled, o správnosti nic neříká.
const COLORS = { '': '#2f4bb8', given: '#1d2440', bad: '#b3261e', ghost: '#5a6380' };

const round = value => Math.round(value * 100) / 100;

// Měřítko a výřez společné pro všechny obrázky úlohy. Vejdou se do něj dané body, zbytek čar se ořízne.
function createView(points) {
  const [xs, ys] = [0, 1].map(axis => points.map(item => item[axis]));
  const [left, right, bottom, top] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((WIDTH - 2 * PADDING_X) / (right - left), (MAX_HEIGHT - 2 * PADDING_Y) / (top - bottom), MAX_SCALE);
  const height = round((top - bottom) * scale + 2 * PADDING_Y);
  return {
    scale,
    height,
    corners: points,
    project: ([x, y]) => [round(WIDTH / 2 + (x - (left + right) / 2) * scale), round(PADDING_Y + (top - y) * scale)],
  };
}

// Přímka vede vždy bodem v obrázku. Z kružnice musí být vidět aspoň kus.
function isVisible({ center, radius }, { project, height }) {
  if (!center) return true;
  const visible = Array.from({ length: 72 }, (_, i) => project([center[0] + radius * Math.cos(i * Math.PI / 36), center[1] + radius * Math.sin(i * Math.PI / 36)]))
    .filter(([x, y]) => x > 0 && x < WIDTH && y > 0 && y < height);
  return visible.length > 5;
}

function drawPicture(view, items) {
  // Popisky jsou až nad čarami, jinak by je čáry přeškrtly.
  const names = [];
  return `<svg viewBox="0 0 ${WIDTH} ${view.height}" width="340" font-size="16" fill="#1d2440" aria-hidden="true">`
    + `${[...items.filter(item => !item.isLabel), ...items.filter(item => item.isLabel)].map(item => item.draw({ ...view, names })).join('')}</svg>`;
}

function getStroke(kind) {
  return `stroke="${COLORS[kind]}" stroke-width="2"${kind === 'bad' || kind === 'ghost' ? ' stroke-dasharray="6 5"' : ''}`;
}

function toItem(shape, kind) {
  return shape.center ? circle(shape.center, shape.radius, kind) : line(shape.from, shape.to, kind);
}

// Písmeno je na straně odvrácené od středu obrázku, obrys v barvě pozadí stránky ho oddělí od čar.
function point(name, at, kind = 'given') {
  return {
    name,
    at,
    isLabel: true,
    draw({ project, height }) {
      const [x, y] = project(at);
      const [fromCenterX, fromCenterY] = [x - WIDTH / 2, y - height / 2];
      // Uprostřed obrázku a u zkoušeného bodu je písmeno nad bodem.
      const [dx, dy] = kind !== 'given' || Math.hypot(fromCenterX, fromCenterY) < 5 ? [0, -1] : [fromCenterX, fromCenterY];
      const size = Math.hypot(dx, dy);
      return `<g class="point"><path d="M${round(x - 4)} ${round(y - 4)}l8 8m0 -8l-8 8" stroke="${COLORS[kind]}" stroke-width="2"/>`
        + `<text x="${round(x + 17 * dx / size)}" y="${round(y + 6 + 17 * dy / size)}" text-anchor="middle" font-weight="600" fill="${COLORS[kind]}" `
        + `stroke="#f3f5fb" stroke-width="4" paint-order="stroke">${name}</text></g>`;
    },
  };
}

// Kroužek kolem vybraného bodu.
function ring(at, kind) {
  return {
    draw({ project }) {
      const [x, y] = project(at);
      return `<circle class="ring" cx="${x}" cy="${y}" r="9" fill="none" stroke="${COLORS[kind]}" stroke-width="3"/>`;
    },
  };
}

function segment(from, to, kind = '') {
  return {
    draw({ project }) {
      const [[x1, y1], [x2, y2]] = [project(from), project(to)];
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${getStroke(kind)}/>`;
    },
  };
}

// Úsečka ze zadání s popsanou délkou.
function length(from, to, number) {
  return {
    isLabel: true,
    draw(view) {
      const [[x1, y1], [x2, y2]] = [view.project(from), view.project(to)];
      return `<g class="length">${segment(from, to, 'given').draw(view)}<text x="${round((x1 + x2) / 2)}" y="${round((y1 + y2) / 2 + 20)}" text-anchor="middle" `
        + `stroke="#f3f5fb" stroke-width="4" paint-order="stroke">${number} cm</text></g>`;
    },
  };
}

function givenLine(name, from, to) {
  return line(from, to, 'given', name);
}

// Přímka přes celý obrázek.
function line(from, to, kind = '', name = '') {
  return {
    name,
    shape: through(from, to),
    draw(view) {
      const [[x1, y1], [x2, y2]] = [view.project(from), view.project(to)];
      const size = getDistance([x1, y1], [x2, y2]);
      const [dx, dy] = [(x2 - x1) / size, (y2 - y1) / size];
      return `<path d="M${round(x1 - 500 * dx)} ${round(y1 - 500 * dy)}L${round(x1 + 500 * dx)} ${round(y1 + 500 * dy)}" ${getStroke(kind)}/>`
        + (name && drawLineName(view, name, [x1, y1], [dx, dy]));
    },
  };
}

// Název přímky je u konce a na straně, kde má nejdál k bodům úlohy a k názvům ostatních přímek.
function drawLineName({ project, height, corners, names }, name, [x, y], [dx, dy]) {
  const getSpace = place => Math.min(...[...corners.map(project), ...names].map(item => getDistance(item, place)));
  const places = [-1, 1].flatMap(direction => [16, 40, 64].flatMap(margin => {
    const end = Math.min(...[[x, direction * dx, WIDTH], [y, direction * dy, height]].map(([start, step, limit]) =>
      ((step > 0 ? limit - margin : margin) - start) / step));
    return [-14, 14].map(aside => [x + direction * end * dx - aside * dy, y + direction * end * dy + aside * dx]);
  })).filter(([left, top]) => left > 8 && left < WIDTH - 8 && top > 8 && top < height - 8);
  const [left, top] = places.sort((a, b) => getSpace(b) - getSpace(a))[0];
  names.push([left, top]);
  return `<text x="${round(left)}" y="${round(top + 6)}" text-anchor="middle" font-style="italic" stroke="#f3f5fb" stroke-width="4" paint-order="stroke">${name}</text>`;
}

function circle(center, radius, kind = '') {
  return {
    shape: around(center, radius),
    draw({ project, scale }) {
      const [x, y] = project(center);
      return `<circle cx="${x}" cy="${y}" r="${round(radius * scale)}" fill="none" ${getStroke(kind)}/>`;
    },
  };
}

function polygon(points, kind = '') {
  return {
    points,
    draw: ({ project }) => `<polygon points="${points.map(item => project(item).join(',')).join(' ')}" fill="${COLORS[kind]}" fill-opacity="0.12" `
      + `stroke="${COLORS[kind]}" stroke-width="3"/>`,
  };
}
