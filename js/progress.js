// Pravidla hvězd a řady. Bez přístupu ke stránce, úložišti a aktuálnímu času.
// Datum je všude text RRRR-MM-DD v místním čase, porovnává se jako text.

// Odstup ve dnech po získání bronzu (1) a stříbra (2).
export const WAIT_DAYS = { 1: 7, 2: 21 };

const GOLD = 3;

// Mince za splněnou lekci a za hvězdu, která při ní získala barvu (index = barva).
export const LESSON_MONEY = 10;
const STAR_MONEY = [0, 10, 20, 30];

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

export function getTypeStars(stars, typeId) {
  return stars[typeId] ?? [0, 1, 2].map(() => ({ color: 0, from: null }));
}

export function isUnlocked(typeStars, level) {
  return level === 0 || typeStars[level - 1].color > 0;
}

export function isDue(star, today) {
  return star.color < GOLD && (star.from === null || star.from <= today);
}

// Mají všechna témata v dané obtížnosti aspoň tuto barvu?
export function hasColorEverywhere(stars, typeIds, level, color) {
  return typeIds.every(typeId => getTypeStars(stars, typeId)[level].color >= color);
}

// Jediné místo, které říká, zda jde hvězda právě teď zvýšit.
export function canRaise(stars, typeIds, typeId, level, today) {
  const typeStars = getTypeStars(stars, typeId);
  const star = typeStars[level];
  return isUnlocked(typeStars, level) && isDue(star, today)
    && hasColorEverywhere(stars, typeIds, level, star.color);
}

// Vrátí nové hvězdy tématu po dokončené lekci.
export function applyLesson(stars, typeIds, typeId, level, hasMistake, today) {
  const typeStars = getTypeStars(stars, typeId).map(star => ({ ...star }));
  delete typeStars[level].skipped;
  if (!canRaise(stars, typeIds, typeId, level, today)) return typeStars;

  const star = typeStars[level];
  if (star.color > 0 && hasMistake) {
    star.from = addDays(today, 1);
    return typeStars;
  }
  raiseColor(star, today);
  if (star.color > 1) {
    // Potvrzení těžší hvězdy potvrdí i lehčí, které jde právě teď zvýšit.
    for (let easier = 0; easier < level; easier++) {
      if (canRaise(stars, typeIds, typeId, easier, today)) raiseColor(typeStars[easier], today);
    }
  }
  return typeStars;
}

// Mince vynese jen hvězda obtížnosti, kterou lekce cvičila, ne lehčí hvězdy, které se tím potvrdí.
export function getStarMoney(before, after, level) {
  const { color } = after[level];
  return color > before[level].color ? STAR_MONEY[color] : 0;
}

// Vrátí nové hvězdy tématu po přeskočení lekce. Datum přeskočení zmizí, až když je lekce splněná.
// Po chybě jde vyšší barva získat až zítra, stejně jako po lekci dokončené s chybou.
export function skipLesson(stars, typeIds, typeId, level, hasMistake, today) {
  const typeStars = getTypeStars(stars, typeId).map(star => ({ ...star }));
  const star = typeStars[level];
  star.skipped = today;
  if (hasMistake && star.color > 0 && canRaise(stars, typeIds, typeId, level, today)) star.from = addDays(today, 1);
  return typeStars;
}

function raiseColor(star, today) {
  star.color++;
  star.from = star.color === GOLD ? null : addDays(today, WAIT_DAYS[star.color]);
}

// 0 = není mistr, 1 = mistr, 2 = stříbrný mistr, 3 = zlatý mistr
export function masterRank(typeStars) {
  return Math.min(...typeStars.map(star => star.color));
}

export function dayStreak(days, today) {
  const isCounted = day => days[day] > 0;
  // Dnešek bez lekce řadu ještě nepřeruší.
  let day = isCounted(today) ? today : addDays(today, -1);
  let count = 0;
  while (isCounted(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}
