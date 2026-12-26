// Průběh lekce, výběr další lekce a losování úloh, které se neopakují.
import { canRaise, getTypeStars, isDue } from './progress.js';
import { pick, plural } from './tasks/helpers.js';

export const LESSON_SIZE = 3;
const DRAW_ATTEMPTS = 5000;

// Fronta úloh, null je úloha, která se vylosuje až při zobrazení.
export function createLesson() {
  return { queue: Array(LESSON_SIZE).fill(null), answered: 0 };
}

// Správná úloha z fronty vypadne, chybná jde na konec. Prázdná fronta = hotová lekce.
export function answerLesson(lesson, isCorrect) {
  const [task, ...rest] = lesson.queue;
  return { ...lesson, queue: isCorrect ? rest : [...rest, task], answered: lesson.answered + 1 };
}

export function describeLesson({ queue, answered }) {
  const left = queue.length;
  return `Splněno ${LESSON_SIZE - left} ze ${LESSON_SIZE} · ${plural(left, 'zbývá', 'zbývají', 'zbývá')} ${left} · zodpovězeno ${answered}`;
}

// Téma a obtížnost pro tlačítko Další lekce.
export function chooseNext(stars, typeIds, today, random) {
  const all = [0, 1, 2].flatMap(level => typeIds.map(typeId => ({ typeId, level })));
  const getStar = ({ typeId, level }) => getTypeStars(stars, typeId)[level];
  const lowest = Math.min(...all.map(item => getStar(item).color));
  const next = all.find(item => getStar(item).color === lowest && isDue(getStar(item), today));
  // Lekce hvězdu nezmění, vyšší barva se tak nerozdá mimo pořadí.
  return next ?? pick(random, all.filter(({ typeId, level }) => !canRaise(stars, typeIds, typeId, level, today)));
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
