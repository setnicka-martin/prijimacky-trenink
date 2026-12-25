// Uložený postup: načtení, uložení a přenos souborem.

const STORAGE_KEY = 'prijimacky-trenink-2';
const VERSION = 2;

export function createState() {
  return { version: VERSION, stars: {}, days: {}, seen: {} };
}

export function loadState(storage) {
  const text = storage.getItem(STORAGE_KEY);
  return text === null ? createState() : importState(text);
}

export function saveState(storage, state) {
  storage.setItem(STORAGE_KEY, exportState(state));
}

export function exportState(state) {
  return JSON.stringify(state);
}

export function importState(text) {
  const state = JSON.parse(text);
  const isValid = isObject(state)
    && state.version === VERSION
    && isObject(state.stars)
    && Object.values(state.stars).every(isTypeStars)
    && isObject(state.days)
    && Object.entries(state.days).every(([day, count]) => isDateKey(day) && Number.isInteger(count) && count > 0)
    && isObject(state.seen)
    && Object.values(state.seen).every(isTypeSeen);
  if (!isValid) throw new Error('Neplatný postup');
  return state;
}

function isTypeStars(typeStars) {
  return Array.isArray(typeStars) && typeStars.length === 3 && typeStars.every(isStar);
}

function isStar(star) {
  return isObject(star)
    && isIntegerBetween(star.color, 0, 3)
    && (star.from === null || isDateKey(star.from));
}

function isTypeSeen(typeSeen) {
  return Array.isArray(typeSeen) && typeSeen.length === 3
    && typeSeen.every(keys => Array.isArray(keys) && keys.every(key => typeof key === 'string'));
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIntegerBetween(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function isDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  // Neexistující den (30. 2.) se buď nenačte, nebo se posune na jiné datum.
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
