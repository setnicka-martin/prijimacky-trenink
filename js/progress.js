// Pravidla hvězd a řady. Bez přístupu ke stránce, úložišti a aktuálnímu času.
// Datum je všude text RRRR-MM-DD v místním čase, porovnává se jako text.

export const NEEDED_STREAK = 3;
export const MIN_TASKS_PER_DAY = 3;
// Odstup ve dnech po získání bronzu (1) a stříbra (2).
export const WAIT_DAYS = { 1: 7, 2: 21 };

const GOLD = 3;

export function toDateKey(date) {
  // toISOString vrací UTC, po půlnoci by dal včerejšek.
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(dateKey, count) {
  const [year, month, day] = dateKey.split('-').map(Number);
  // Přes UTC, aby neškodil letní čas.
  return new Date(Date.UTC(year, month - 1, day + count)).toISOString().slice(0, 10);
}

export function createTypeStars() {
  return [0, 1, 2].map(() => ({ color: 0, streak: 0, from: null, wrong: false }));
}

export function isUnlocked(typeStars, level) {
  return level === 0 || typeStars[level - 1].color > 0;
}

export function isDue(star, today) {
  return star.color < GOLD && (star.from === null || star.from <= today);
}

export function applyAnswer(typeStars, level, isCorrect, today) {
  const stars = typeStars.map(star => ({ ...star }));
  const star = stars[level];
  if (!isDue(star, today)) return stars;

  if (!isCorrect) {
    star.streak = 0;
    star.wrong = true;
    if (star.color > 0) star.from = addDays(today, 1);
    return stars;
  }

  star.streak++;
  star.wrong = false;
  if (star.streak < NEEDED_STREAK) return stars;

  raiseColor(star, today);
  if (star.color > 1) {
    // Potvrzení těžší hvězdy potvrdí i lehčí, kterým uplynul odstup.
    for (const easier of stars.slice(0, level)) {
      if (isDue(easier, today)) raiseColor(easier, today);
    }
  }
  return stars;
}

function raiseColor(star, today) {
  star.color++;
  star.streak = 0;
  star.from = star.color === GOLD ? null : addDays(today, WAIT_DAYS[star.color]);
}

// 0 = není mistr, 1 = mistr, 2 = stříbrný mistr, 3 = zlatý mistr
export function masterRank(typeStars) {
  return Math.min(...typeStars.map(star => star.color));
}

export function dayStreak(days, today) {
  const isCounted = day => (days[day] ?? 0) >= MIN_TASKS_PER_DAY;
  // Dnešek bez tréninku řadu ještě nepřeruší.
  let day = isCounted(today) ? today : addDays(today, -1);
  let count = 0;
  while (isCounted(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}
