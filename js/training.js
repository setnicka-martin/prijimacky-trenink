// Výběr další úlohy pro Dnešní trénink.
import { createTypeStars, isDue, isUnlocked } from './progress.js';

export const TRAINING_MINUTES = 15;
export const WRONG_WEIGHT = 3;

export function chooseNext(state, typeIds, today, lastTypeId, random) {
  const unlocked = typeIds.flatMap(typeId => {
    const typeStars = state.stars[typeId] ?? createTypeStars();
    return typeStars
      .map((star, level) => ({ typeId, level, star }))
      .filter(({ level }) => isUnlocked(typeStars, level));
  });
  const due = unlocked.filter(({ star }) => isDue(star, today));
  const all = due.length > 0 ? due : unlocked;
  const otherTypes = all.filter(({ typeId }) => typeId !== lastTypeId);
  const candidates = otherTypes.length > 0 ? otherTypes : all;

  const weight = ({ star }) => (star.wrong ? WRONG_WEIGHT : 1);
  let rest = random() * candidates.reduce((sum, candidate) => sum + weight(candidate), 0);
  const chosen = candidates.find(candidate => (rest -= weight(candidate)) < 0) ?? candidates.at(-1);
  return { typeId: chosen.typeId, level: chosen.level };
}
