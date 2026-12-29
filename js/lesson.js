// Průběh lekce, výběr další lekce a losování úloh, které se neopakují.
import { canRaise, getTypeStars } from './progress.js';
import { pick, plural } from './tasks/helpers.js';

export const LESSON_SIZE = 3;
const DRAW_ATTEMPTS = 5000;
// Kolik posledních prvních pokusů se pamatuje pro téma a obtížnost.
export const FIRST_ATTEMPTS_KEPT = 12;
// Lekce bez výsledků se losuje jako lekce se 3 chybami, jinak by zapadla za lekcemi, které už chyby mají.
const WEIGHT_WITHOUT_RESULTS = 4;
// Zvyš při každé změně parametrů úloh nebo jejich významu. Lekce rozdělaná s jiným číslem začne znovu.
export const PARAMETERS_VERSION = 5;

// Fronta úloh, null je úloha, která se vylosuje až při zobrazení.
export function createLesson() {
  return { queue: Array(LESSON_SIZE).fill(null), answered: 0 };
}

// Téma, kde má některý druh úlohy výběr z možností, uvádí obtížnosti ve streakLevels. Lekce pak končí až třemi správnými v řadě.
export function needsStreak(type, level) {
  return type.streakLevels?.includes(level) ?? false;
}

// Správná úloha z fronty vypadne. Místo chybné přijde na konec nová, bez bronzu se na konec vrátí ta chybná.
// V lekci s řadou začne po chybě fronta znovu. Prázdná fronta = hotová lekce.
export function answerLesson(lesson, isCorrect, hasBronze, isStreak) {
  if (isStreak && !isCorrect) return { ...lesson, ...createLesson(), answered: lesson.answered + 1 };
  const [task, ...rest] = lesson.queue;
  const queue = isCorrect ? rest : [...rest, hasBronze ? null : task];
  return { ...lesson, queue, answered: lesson.answered + 1 };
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

export function describeLesson({ queue, answered }, isStreak) {
  const left = queue.length;
  return `${isStreak ? 'Správně v řadě' : 'Splněno'} ${LESSON_SIZE - left} ze ${LESSON_SIZE} · ${plural(left, 'zbývá', 'zbývají', 'zbývá')} ${left} · zodpovězeno ${answered}`;
}

// Lekce pro tlačítko Další lekce: první, která zvýší hvězdu, lehké obtížnosti napřed. Když žádná není, losuje.
// Přeskočená lekce vyřadí na ten den celé téma. undefined = přeskočená jsou všechna.
export function chooseNext(stars, firstAttempts, typeIds, today, random) {
  const offeredIds = typeIds.filter(typeId => !getTypeStars(stars, typeId).some(star => star.skipped === today));
  const offered = [0, 1, 2].flatMap(level => offeredIds.map(typeId => ({ typeId, level })));
  return offered.find(({ typeId, level }) => canRaise(stars, typeIds, typeId, level, today))
    // Každá lekce je v seznamu tolikrát, kolik je její váha.
    ?? pick(random, offered.flatMap(item => Array(getWeight(firstAttempts[item.typeId]?.[item.level] ?? [])).fill(item)));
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
