// Pomocné funkce generátorů úloh.

const MAX_ATTEMPTS = 10_000;

export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

export function pick(random, list) {
  return list[randomInt(random, 0, list.length - 1)];
}

export function shuffle(random, list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(random, 0, i);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function drawUntil(draw, isValid) {
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const drawn = draw();
    if (isValid(drawn)) return drawn;
  }
  throw new Error('Nepodařilo se vylosovat úlohu');
}

// Tisíce odděluje pevná mezera: 1 600.
export function formatNumber(number) {
  return String(number).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
}

export function plural(number, one, few, many) {
  if (number === 1) return one;
  return number >= 2 && number <= 4 ? few : many;
}

// Generátor tématu, které má v každé obtížnosti víc druhů zadání.
// kinds je pole podle obtížnosti, v něm má každý druh dvojici draw (vylosuje čísla) a build (složí z nich úlohu).
export function createGenerator(kinds) {
  return {
    drawParameters(level, random) {
      const kind = pick(random, Object.keys(kinds[level]));
      return { kind, ...kinds[level][kind].draw(random) };
    },
    build: (level, { kind, ...parameters }) => kinds[level][kind].build(parameters),
  };
}
