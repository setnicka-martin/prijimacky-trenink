// Průběh lekce, výběr další lekce a losování úloh, které se neopakují.
import { canRaise, getTypeStars, isDue } from './progress.js';
import { pick, plural } from './tasks/helpers.js';

export const LESSON_SIZE = 3;
const DRAW_ATTEMPTS = 5000;
// Kolik posledních prvních pokusů se pamatuje pro téma a obtížnost.
export const FIRST_ATTEMPTS_KEPT = 12;
// Lekce bez výsledků se losuje jako lekce se 3 chybami, jinak by zapadla za lekcemi, které už chyby mají.
const WEIGHT_WITHOUT_RESULTS = 4;
// Zvyš při každé změně parametrů úloh nebo jejich významu. Lekce rozdělaná s jiným číslem začne znovu.
export const PARAMETERS_VERSION = 1;

// Fronta úloh, null je úloha, která se vylosuje až při zobrazení.
export function createLesson() {
  return { queue: Array(LESSON_SIZE).fill(null), answered: 0 };
}

// Správná úloha z fronty vypadne, chybná jde na konec. Prázdná fronta = hotová lekce.
export function answerLesson(lesson, isCorrect) {
  const [task, ...rest] = lesson.queue;
  const queue = isCorrect ? rest : [...rest, task];
  const answered = lesson.answered + 1;
  // Po prvních třech odpovědích jsou ve frontě právě úlohy prvního opravného kola.
  const repairEnd = answered === LESSON_SIZE ? answered + queue.length : lesson.repairEnd;
  return { ...lesson, queue, answered, repairEnd };
}

// Zůstala po prvním opravném kole aspoň jedna úloha chybně?
export function hasFailedRepair({ queue, answered, repairEnd }) {
  return queue.length > 0 && answered >= repairEnd;
}

// Rozdělaná lekce platí jen v den posledního uložení a se stejnou verzí parametrů.
export function findUnfinished(lessons, typeId, level, today) {
  return lessons.find(lesson => lesson.typeId === typeId && lesson.level === level
    && lesson.day === today && lesson.parametersVersion === PARAMETERS_VERSION);
}

// Odebere rozdělanou lekci a s ní všechny z jiných dnů.
export function removeUnfinished(lessons, typeId, level, today) {
  return lessons.filter(lesson => lesson.day === today && !(lesson.typeId === typeId && lesson.level === level));
}

export function describeLesson({ queue, answered }) {
  const left = queue.length;
  return `Splněno ${LESSON_SIZE - left} ze ${LESSON_SIZE} · ${plural(left, 'zbývá', 'zbývají', 'zbývá')} ${left} · zodpovězeno ${answered}`;
}

// Téma a obtížnost pro tlačítko Další lekce, undefined, když jsou dnes přeskočená všechna témata.
export function chooseNext(stars, firstAttempts, typeIds, today, random) {
  const all = [0, 1, 2].flatMap(level => typeIds.map(typeId => ({ typeId, level })));
  const getStar = ({ typeId, level }) => getTypeStars(stars, typeId)[level];
  const lowest = Math.min(...all.map(item => getStar(item).color));
  // Přeskočená lekce vyřadí na ten den celé téma, ve všech obtížnostech.
  const offered = all.filter(({ typeId }) => !getTypeStars(stars, typeId).some(star => star.skipped === today));
  const next = offered.find(item => getStar(item).color === lowest && isDue(getStar(item), today));
  if (next) return next;
  // Lekce hvězdu nezmění, vyšší barva se tak nerozdá mimo pořadí.
  const candidates = offered.filter(({ typeId, level }) => !canRaise(stars, typeIds, typeId, level, today));
  // Každá lekce je v seznamu tolikrát, kolik je její váha.
  return pick(random, candidates.flatMap(item => Array(getWeight(firstAttempts[item.typeId]?.[item.level] ?? [])).fill(item)));
}

function getWeight(results) {
  return results.length === 0 ? WEIGHT_WITHOUT_RESULTS : 1 + results.filter(isCorrect => !isCorrect).length;
}

export function addFirstAttempt(firstAttempts, typeId, level, isCorrect) {
  const typeAttempts = firstAttempts[typeId] ?? [[], [], []];
  return {
    ...firstAttempts,
    [typeId]: typeAttempts.map((results, i) => (i === level ? [...results, isCorrect].slice(-FIRST_ATTEMPTS_KEPT) : results)),
  };
}

export function addFinishedLesson(finishedLessons, typeId, level) {
  const counts = finishedLessons[typeId] ?? [0, 0, 0];
  return { ...finishedLessons, [typeId]: counts.map((count, i) => (i === level ? count + 1 : count)) };
}

// Vylosuje úlohu, která ještě nebyla. Když žádná nepřijde, vrátí z vylosovaných tu nejdávnější.
export function drawParameters(type, level, seen, random, events) {
  let oldest = null;
  for (let i = 0; i < DRAW_ATTEMPTS; i++) {
    const parameters = type.drawParameters(level, random, events);
    const key = getKey(parameters);
    const index = seen.indexOf(key);
    if (index < 0) return { parameters, key };
    if (oldest === null || index < oldest.index) oldest = { parameters, key, index };
  }
  return { parameters: oldest.parameters, key: oldest.key };
}

// Zapíše úlohu na konec historie, předchozí výskyt odebere.
export function addSeen(seen, key) {
  return [...seen.filter(item => item !== key), key];
}

// Parametry wrong a choices jsou jen nabídnuté možnosti, s jinými jde o tutéž úlohu.
function getKey(parameters) {
  return JSON.stringify({ ...parameters, wrong: undefined, choices: undefined });
}
