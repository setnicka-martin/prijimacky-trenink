// Rozvrh dne: text, na každém řádku jedna událost ve tvaru „6:30 vstávání“.

export const DEFAULT_SCHEDULE = `6:30 vstávání
6:45 snídaně
7:30 cesta do školy
8:00 začátek školy
10:00 svačina
12:30 oběd
13:15 cesta domů
15:00 hraní venku
18:00 večeře
19:15 koupání
20:30 spaní
`;

// Vrátí události { hour, minute, name }. Chybný řádek ohlásí výjimkou s textem pro uživatele.
export function parseSchedule(text) {
  const events = [];
  for (const [i, line] of text.split('\n').entries()) {
    // Stránka ukáže víc mezer jako jednu, názvy by se lišily jen zdánlivě.
    const normalized = line.trim().replace(/\s+/g, ' ');
    if (normalized) events.push(parseLine(normalized, i + 1, events));
  }
  return events;
}

function parseLine(line, number, previous) {
  const [, hourText, minuteText, name] = /^(\d{1,2}):(\d{2})\s+(.+)$/.exec(line) ?? [];
  const [hour, minute] = [Number(hourText), Number(minuteText)];
  const fail = reason => { throw new Error(`Řádek ${number}: ${reason}`); };
  if (!name) fail('událost musí mít tvar „6:30 vstávání“.');
  if (hour > 23 || minute > 59) fail(`čas ${hourText}:${minuteText} neexistuje.`);
  if (minute % 5 !== 0) fail('minuty musí být po pěti, třeba 6:30 nebo 6:35.');
  // Dva časy téže činnosti by v jedné otázce byly oba správně.
  if (previous.some(event => event.name.toLowerCase() === name.toLowerCase())) {
    fail(`činnost „${name}“ už v rozvrhu je, pojmenuj ji jinak.`);
  }
  return { hour, minute, name };
}
