// Uložený postup: načtení, uložení a přenos souborem.
import { FIRST_ATTEMPTS_KEPT } from './lesson.js';
import { DEFAULT_SCHEDULE, parseSchedule } from './schedule.js';
import { FIGURES, HAIR_COLORS } from './wardrobe.js';

const MODULE_KEY = 'prijimacky-trenink-modul';
// Přijímačky mají klíč z doby před moduly, dosavadní postup tak zůstal beze změny.
const STORAGE_KEYS = { exams: 'prijimacky-trenink-2', clock: 'prijimacky-trenink-hodiny' };
const VERSION = 2;

// Zařízení s postupem z doby před moduly má vybrané přijímačky.
export function loadModuleId(storage) {
  return storage.getItem(MODULE_KEY) ?? (storage.getItem(STORAGE_KEYS.exams) === null ? null : 'exams');
}

export function saveModuleId(storage, moduleId) {
  storage.setItem(MODULE_KEY, moduleId);
}

export function createState(moduleId) {
  return { version: VERSION, module: moduleId, stars: {}, days: {}, seen: {} };
}

export function loadState(storage, moduleId) {
  const text = storage.getItem(STORAGE_KEYS[moduleId]);
  return text === null ? createState(moduleId) : importState(text, moduleId);
}

export function saveState(storage, state) {
  storage.setItem(STORAGE_KEYS[getModuleId(state)], exportState(state));
}

export function exportState(state) {
  return JSON.stringify(state);
}

// Postup z doby před moduly modul neuvádí, patří přijímačkám.
function getModuleId(state) {
  return state.module ?? 'exams';
}

export function importState(text, moduleId) {
  const state = JSON.parse(text);
  const isValid = isObject(state)
    && state.version === VERSION
    && isObject(state.stars)
    && Object.values(state.stars).every(isTypeStars)
    && isObject(state.days)
    && Object.entries(state.days).every(([day, count]) => isDateKey(day) && Number.isInteger(count) && count > 0)
    && isObject(state.seen)
    && Object.values(state.seen).every(isTypeSeen)
    && (state.lessons === undefined || (Array.isArray(state.lessons) && state.lessons.every(isUnfinishedLesson)))
    && (state.schedule === undefined || isSchedule(state.schedule))
    && (state.money === undefined || (Number.isInteger(state.money) && state.money >= 0))
    && (state.wardrobe === undefined || isWardrobe(state.wardrobe))
    && (state.firstAttempts === undefined
      || (isObject(state.firstAttempts) && Object.values(state.firstAttempts).every(isTypeFirstAttempts)))
    && (state.finishedLessons === undefined
      || (isObject(state.finishedLessons) && Object.values(state.finishedLessons).every(isTypeFinishedLessons)));
  if (!isValid) throw new Error('Neplatný postup');
  if (getModuleId(state) !== moduleId) {
    throw Object.assign(new Error('Postup jiného modulu'), { isOtherModule: true });
  }
  return state;
}

// Bez vlastního rozvrhu platí vzorový.
export function getSchedule(state) {
  return state.schedule ?? DEFAULT_SCHEDULE;
}

function isSchedule(text) {
  if (typeof text !== 'string') return false;
  try {
    parseSchedule(text);
    return true;
  } catch {
    return false;
  }
}

// Mince přibyly až po vydání, dosavadní postup je nemá.
export function getMoney(state) {
  return state.money ?? 0;
}

// Neznámá věc nevadí, stejně jako neznámé téma.
function isWardrobe(wardrobe) {
  return isObject(wardrobe)
    && Object.hasOwn(FIGURES, wardrobe.figure)
    && Object.hasOwn(HAIR_COLORS, wardrobe.hairColor)
    && Array.isArray(wardrobe.owned) && wardrobe.owned.every(id => typeof id === 'string')
    && isObject(wardrobe.worn) && Object.values(wardrobe.worn).every(id => typeof id === 'string');
}

function isTypeStars(typeStars) {
  return Array.isArray(typeStars) && typeStars.length === 3 && typeStars.every(isStar);
}

function isStar(star) {
  return isObject(star)
    && isIntegerBetween(star.color, 0, 3)
    && (star.from === null || isDateKey(star.from))
    && (star.skipped === undefined || isDateKey(star.skipped));
}

function isUnfinishedLesson(lesson) {
  return isObject(lesson)
    && typeof lesson.typeId === 'string'
    && isIntegerBetween(lesson.level, 0, 2)
    && Number.isInteger(lesson.parametersVersion)
    && typeof lesson.isNext === 'boolean'
    && Number.isInteger(lesson.answered) && lesson.answered > 0
    && (lesson.repairEnd === undefined || Number.isInteger(lesson.repairEnd))
    && isDateKey(lesson.day)
    && Array.isArray(lesson.queue) && isIntegerBetween(lesson.queue.length, 1, 3)
    && lesson.queue.every(task => task === null || (isObject(task) && isObject(task.parameters) && typeof task.key === 'string'));
}

function isTypeSeen(typeSeen) {
  return Array.isArray(typeSeen) && typeSeen.length === 3
    && typeSeen.every(keys => Array.isArray(keys) && keys.every(key => typeof key === 'string'));
}

function isTypeFirstAttempts(typeAttempts) {
  return Array.isArray(typeAttempts) && typeAttempts.length === 3
    && typeAttempts.every(results => Array.isArray(results) && results.length <= FIRST_ATTEMPTS_KEPT
      && results.every(isCorrect => typeof isCorrect === 'boolean'));
}

function isTypeFinishedLessons(counts) {
  return Array.isArray(counts) && counts.length === 3 && counts.every(count => Number.isInteger(count) && count >= 0);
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
