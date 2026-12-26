// Obrazovky a obsluha tlačítek. Jediné místo, které sahá na stránku, úložiště, čas a náhodu.
import {
  LESSON_SIZE, PARAMETERS_VERSION, addSeen, answerLesson, chooseNext, createLesson, describeLesson, drawParameters, findUnfinished,
  hasFailedRepair, removeUnfinished,
} from './lesson.js';
import {
  applyLesson, canRaise, dayStreak, getTypeStars, hasColorEverywhere, isDue, isUnlocked, masterRank, skipLesson, toDateKey,
} from './progress.js';
import { modules } from './modules.js';
import { exportState, getSchedule, importState, loadModuleId, loadState, saveModuleId, saveState } from './state.js';
import { parseSchedule } from './schedule.js';
import { formatNumber, plural } from './tasks/helpers.js';

const COLOR_NAMES = ['zatím nezískaná', 'bronzová', 'stříbrná', 'zlatá'];
const NEXT_COLOR_NAMES = ['bronz', 'stříbro', 'zlato'];
const MASTER_NAMES = ['', 'Mistr', 'Stříbrný mistr', 'Zlatý mistr'];

// Výpočet v textu úlohy, např. „2 · (5 + 3) = 16“, i s příponou nebo tečkou hned za ním.
const CALCULATION = /(\(?\d[\d\u00a0]*\)?(?: [+−·:=] \(?\d[\d\u00a0]*\)?)+(?: =$)?\S*)/;

const main = document.querySelector('main');
// Vybraný modul, null před prvním výběrem.
let module = modules.find(({ id }) => id === loadModuleId(localStorage)) ?? null;
// Postup vybraného modulu z úložiště, null, když nejde přečíst. Jiné okno ho může změnit, před každým použitím se proto načte znovu.
let state = null;
// Události rozvrhu a témata, která se s ním dají nabídnout. Platí pro načtený postup.
let events = [];
let taskTypes = [];
let typeIds = [];
// Probíhající lekce, mimo ni null.
let lesson = null;

if (module) showOverview();
else showModuleChoice();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');

// ---------- Obrazovky ----------

function showModuleChoice() {
  show('modules', element('h1', {}, 'Co chceš trénovat?'), ...createModuleButtons());
}

function showSettings() {
  // Bez čitelného postupu zůstane Nastavení dostupné, jen bez rozvrhu.
  loadCurrentState();
  show('settings', backButton(), element('h1', {}, 'Nastavení'), element('h2', {}, 'Co chceš trénovat?'), ...createModuleButtons(),
    ...(module.hasSchedule && state ? createSchedule() : []));
}

// Textové pole s rozvrhem. Uloží se jen celý bez chyby.
function createSchedule() {
  const text = element('textarea', { value: getSchedule(state), rows: 14, ariaLabel: 'Rozvrh dne', spellcheck: false });
  const message = element('p', { role: 'alert' });
  const showError = reason => {
    message.className = 'bad';
    message.textContent = `${reason} Rozvrh zůstal beze změny.`;
  };
  const save = newText => {
    try {
      parseSchedule(newText);
    } catch (error) {
      showError(error.message);
      return;
    }
    if (!readState()) return;
    state.schedule = newText;
    saveState(localStorage, state);
    selectTypes();
    text.value = newText;
    const missing = module.taskTypes.filter(type => !taskTypes.includes(type)).map(type => type.title);
    message.className = 'good';
    message.textContent = `Rozvrh je uložený.${missing.length > 0
      ? ` Témata, která se teď nenabízejí: ${missing.join(', ')}. Potřebují aspoň 5 různých časů, na ručičkách jsou 7:00 a 19:00 stejné.` : ''}`;
  };
  return [
    element('h2', {}, 'Rozvrh dne'),
    element('p', { className: 'note' }, 'Na každý řádek jedna činnost, třeba „6:30 vstávání“. Témata s činnostmi potřebují aspoň 5 různých časů.'),
    text,
    message,
    button('Uložit rozvrh', () => save(text.value), 'primary'),
    button('Stáhnout rozvrh', () => downloadFile('hodiny-rozvrh.txt', text.value, 'text/plain')),
    ...createFileButton('Nahrát rozvrh', '.txt,text/plain', save, () => showError('Soubor nejde přečíst.')),
  ];
}

function createModuleButtons() {
  return modules.map(item => {
    const node = button(item.title, () => {
      saveModuleId(localStorage, item.id);
      module = item;
      showOverview();
    });
    if (item === module) node.append(element('span', { className: 'note' }, 'Právě vybráno'));
    return node;
  });
}

function showLoadError() {
  show('error',
    element('h1', {}, 'Uložený postup nejde přečíst'),
    element('p', {}, 'Postup v tomto zařízení je poškozený. Aplikace ho nechala beze změny.'),
    ...createImport(),
    button('Nastavení', showSettings));
}

function showOverview() {
  lesson = null;
  if (!readState()) return;
  const today = getToday();
  const streak = dayStreak(state.days, today);
  show('overview',
    element('h1', {}, module.heading),
    element('p', {}, `Řada: ${streak} ${plural(streak, 'den', 'dny', 'dní')}`),
    button('Další lekce', startNextLesson, 'primary'),
    ...(chooseNext(state.stars, typeIds, today, Math.random) ? []
      : [element('p', {}, 'Další lekce bude zítra. Přeskočenou jde spustit výběrem tématu.')]),
    ...createRepetition(today),
    element('div', { className: 'cards' }, ...taskTypes.map(createCard)),
    button('Uložit postup do souboru', downloadProgress),
    ...createImport(),
    button('Nastavení', showSettings));
}

// Hvězdy, které jde ručně zvýšit na vyšší barvu, po řádcích podle obtížnosti.
function createRepetition(today) {
  const lines = module.levelNames.flatMap((levelName, level) => {
    const types = taskTypes.filter(({ id }) =>
      getTypeStars(state.stars, id)[level].color > 0 && canRaise(state.stars, typeIds, id, level, today));
    if (types.length === 0) return [];
    // V jedné obtížnosti jde zvýšit vždy jen jedna barva.
    const { color } = getTypeStars(state.stars, types[0].id)[level];
    return [element('p', {}, `${levelName} na ${NEXT_COLOR_NAMES[color]}: ${types.map(type => type.title).join(', ')}`)];
  });
  if (lines.length === 0) return [];
  return [element('div', { className: 'panel' }, element('h2', {}, 'Jde opakovat na vyšší barvu'), ...lines)];
}

function createCard(type) {
  const typeStars = getTypeStars(state.stars, type.id);
  const rank = masterRank(typeStars);
  const card = button('', () => showLevels(type), typeStars.some(star => star.skipped) ? 'skipped' : '');
  const today = getToday();
  const createNote = (title, isIncluded) => {
    const names = module.levelNames.filter((name, level) => isIncluded(level));
    return names.length > 0 ? [element('span', { className: 'note' }, `${title}: ${names.join(', ')}`)] : [];
  };
  card.append(
    element('span', { className: 'name' }, type.title),
    element('span', {}, ...typeStars.map((star, level) => createStar(star, level))),
    ...(rank > 0 ? [element('span', { className: 'master' }, MASTER_NAMES[rank])] : []),
    ...createNote('Přeskočeno', level => typeStars[level].skipped),
    ...createNote('Rozdělaná lekce', level => findUnfinished(getLessons(), type.id, level, today)));
  return card;
}

function showLevels(type) {
  if (!readState()) return;
  const today = getToday();
  const typeStars = getTypeStars(state.stars, type.id);
  show('levels',
    backButton(),
    element('h1', {}, type.title),
    ...typeStars.map((star, level) => {
      const item = button('', () => {
        if (readState()) startLesson(type, level, false);
      }, star.skipped ? 'skipped' : '');
      const unfinished = findUnfinished(getLessons(), type.id, level, today);
      item.disabled = !isUnlocked(typeStars, level);
      item.append(
        element('span', { className: 'name' }, module.levelNames[level]),
        element('span', {}, createStar(star, level)),
        element('span', { className: 'note' }, describeStar(type, level, today)),
        ...(star.skipped ? [element('span', { className: 'note' }, 'Přeskočeno')] : []),
        ...(unfinished ? [element('span', { className: 'note' }, `Rozdělaná lekce: ${describeLesson(unfinished)}`)] : []));
      return item;
    }));
}

function describeStar(type, level, today) {
  const typeStars = getTypeStars(state.stars, type.id);
  // Lekce zamčené obtížnosti jde dokončit, když ji zamkne až postup načtený v jiném okně.
  if (!isUnlocked(typeStars, level)) return `Zamčeno: nejdřív získej bronz v obtížnosti ${module.levelNames[level - 1]}.`;
  const star = typeStars[level];
  if (star.color === 3) return 'Hvězda je zlatá, lekce ji už nezmění.';
  const next = NEXT_COLOR_NAMES[star.color];
  if (canRaise(state.stars, typeIds, type.id, level, today)) {
    return `Jde získat ${next}: ${star.color === 0 ? '3 úlohy, chyby jdou opravit' : '3 správné napoprvé'}.`;
  }
  const from = isDue(star, today) ? '' : ` od ${formatDate(star.from)}`;
  const condition = hasColorEverywhere(state.stars, typeIds, level, star.color) ? ''
    : `, až bude mít obtížnost ${module.levelNames[level]} ${NEXT_COLOR_NAMES[star.color - 1]} ve všech tématech`;
  return `Hvězda se teď nezmění, ${next} jde získat${from}${condition}.`;
}

function startNextLesson() {
  if (!readState()) return;
  const next = chooseNext(state.stars, typeIds, getToday(), Math.random);
  if (!next) {
    showOverview();
    return;
  }
  const { typeId, level } = next;
  startLesson(taskTypes.find(type => type.id === typeId), level, true);
}

// isNext = lekce z tlačítka Další lekce, počítá se do řady vždy.
function startLesson(type, level, isNext) {
  const unfinished = findUnfinished(getLessons(), type.id, level, getToday());
  lesson = unfinished && canBuild(type, unfinished)
    ? { ...unfinished, type, isNext: isNext || unfinished.isNext }
    : { ...createLesson(), type, level, isNext };
  showTask();
}

// Pojistka pro změnu generátoru bez nového čísla verze: úloha, která nejde sestavit, lekci nezablokuje.
function canBuild(type, { level, queue }) {
  try {
    for (const task of queue) if (task) type.build(level, task.parameters);
    return true;
  } catch {
    return false;
  }
}

function getLessons() {
  return state.lessons ?? [];
}

// Zapíše do postupu rozdělanou lekci. Lekce bez odpovědi se neukládá.
function keepUnfinished() {
  const { type, level, isNext, queue, answered, repairEnd } = lesson;
  if (answered === 0) return;
  const today = getToday();
  state.lessons = [...removeUnfinished(getLessons(), type.id, level, today),
    { typeId: type.id, level, isNext, queue, answered, repairEnd, day: today, parametersVersion: PARAMETERS_VERSION }];
}

// Volba přeskočit: po prvním opravném kole s chybou, u dříve přeskočeného tématu hned v každé obtížnosti.
function createSkipButton() {
  const { type, level } = lesson;
  if (!hasFailedRepair(lesson) && !getTypeStars(state.stars, type.id).some(star => star.skipped)) return [];
  return [button('Toto téma nezvládám, pokračovat na jiných tématech', () => {
    if (!readState()) return;
    const today = getToday();
    const hasMistake = lesson.answered > LESSON_SIZE - lesson.queue.length;
    state.stars[type.id] = skipLesson(state.stars, typeIds, type.id, level, hasMistake, today);
    state.lessons = removeUnfinished(getLessons(), type.id, level, today);
    saveState(localStorage, state);
    startNextLesson();
  })];
}

function showTask() {
  if (!readState()) return;
  const { type, level, queue } = lesson;
  // Jiné okno mohlo rozvrh zkrátit tak, že se téma už nenabízí.
  if (!queue[0] && !taskTypes.includes(type)) {
    showOverview();
    return;
  }
  const seen = state.seen[type.id] ?? [[], [], []];
  queue[0] ??= drawParameters(type, level, seen[level], Math.random, events);
  state.seen[type.id] = seen.map((keys, i) => (i === level ? addSeen(keys, queue[0].key) : keys));
  keepUnfinished();
  saveState(localStorage, state);

  const task = type.build(level, queue[0].parameters);
  const progress = element('p', { className: 'note' }, describeLesson(lesson));
  const questions = task.questions.map(createQuestion);
  const submit = element('button', { type: 'submit', className: 'primary', disabled: true }, 'Zkontrolovat');
  const actions = element('div', {}, submit, ...createSkipButton());
  const form = element('form', { noValidate: true, autocomplete: 'off' },
    ...questions.map(question => question.block), actions);
  form.addEventListener('input', () => {
    submit.disabled = questions.some(question => question.read() === null);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    actions.remove();
    const results = questions.map(question => question.showResult());
    showResult(task, results.every(Boolean), progress);
  });

  const picture = element('div', {});
  // Obrázek je vlastní SVG z generátoru, ne cizí vstup.
  picture.innerHTML = task.picture ?? '';
  show('task',
    backButton(),
    element('h1', {}, type.title),
    element('p', { className: 'note' }, `Obtížnost: ${module.levelNames[level]}`),
    progress,
    element('p', {}, ...createText(task.text)),
    picture,
    form);
}

// Otázka umí přečíst odpověď (null, dokud není vyplněná) a po kontrole ukázat výsledek.
function createQuestion(question, index) {
  const { block, inputs, read } = question.choices
    ? createChoiceQuestion(question, index)
    : createNumberQuestion(question, index);
  return {
    block,
    read,
    showResult() {
      const isCorrect = read() === question.answer;
      for (const input of inputs) input.disabled = true;
      block.append(isCorrect
        ? element('p', { className: 'good' }, '✓ Správně')
        : element('p', { className: 'bad' }, `✗ Chybně, správná odpověď: ${formatAnswer(question)}`));
      return isCorrect;
    },
  };
}

function createNumberQuestion(question, index) {
  const input = element('input', { type: 'text', inputMode: 'numeric', id: `answer-${index}` });
  const block = element('div', { className: 'question' },
    element('label', { className: 'text', htmlFor: input.id }, ...createText(question.label)),
    input, question.unit ?? '');
  const read = () => {
    const text = input.value.replace(/\s/g, '');
    return /^\d+$/.test(text) ? Number(text) : null;
  };
  return { block, inputs: [input], read };
}

function createChoiceQuestion(question, index) {
  const inputs = question.choices.map(choice =>
    element('input', { type: 'radio', name: `answer-${index}`, value: choice }));
  const block = element('fieldset', { className: question.pictures ? 'question pictures' : 'question' },
    element('legend', {}, ...createText(question.label)),
    ...question.choices.map((choice, i) =>
      createChoice(question, choice, inputs[i])));
  return { block, inputs, read: () => inputs.find(input => input.checked)?.value ?? null };
}

function createChoice(question, choice, input) {
  const node = element('label', { className: 'choice' }, input, formatChoice(question, choice));
  // Obrázek je vlastní SVG z generátoru, ne cizí vstup.
  if (question.pictures) node.insertAdjacentHTML('beforeend', question.pictures[question.choices.indexOf(choice)]);
  return node;
}

function formatChoice({ choices, pictures }, choice) {
  const letter = 'ABCDE'[choices.indexOf(choice)];
  if (pictures) return `${letter})`;
  return choices.length > 2 ? `${letter}) ${choice}` : choice;
}

function formatAnswer(question) {
  if (question.choices) return formatChoice(question, question.answer);
  return [formatNumber(question.answer), question.unit].filter(Boolean).join(' ');
}

function showResult(task, isCorrect, progress) {
  if (!readState()) return;
  const { choices } = lesson.queue[0].parameters;
  // V opravném kole mají možnosti jiné pořadí.
  if (!isCorrect && choices) choices.push(choices.shift());
  lesson = answerLesson(lesson, isCorrect);
  progress.textContent = describeLesson(lesson);
  if (lesson.queue.length > 0) {
    keepUnfinished();
    saveState(localStorage, state);
  }
  const solution = element('div', { className: 'panel' },
    element('h2', {}, 'Postup řešení'),
    element('ul', { className: 'solution' }, ...task.solution.map(step => element('li', {}, ...createText(step)))));

  const result = element('section', { className: 'result' },
    element('h2', {}, isCorrect ? 'Správně!' : 'Tentokrát chybně'),
    // Přesune se sem z horní části úlohy, která po posunu stránky není na mobilu vidět.
    progress,
    ...(lesson.queue.length === 0 ? [...finishLesson(), solution] : [
      ...(isCorrect ? [] : [element('p', {}, 'Úloha se na konci lekce vrátí.')]),
      solution,
      button('Další úloha', showTask, 'primary'),
      ...createSkipButton(),
    ]));
  main.append(result);
  result.scrollIntoView({ block: 'nearest' });
}

// Zapíše dokončenou lekci a vrátí prvky pro její závěr.
function finishLesson() {
  const { type, level, answered, isNext } = lesson;
  const today = getToday();
  const before = getTypeStars(state.stars, type.id);
  const couldRaise = canRaise(state.stars, typeIds, type.id, level, today);
  const after = applyLesson(state.stars, typeIds, type.id, level, answered > LESSON_SIZE, today);
  state.stars[type.id] = after;
  state.lessons = removeUnfinished(getLessons(), type.id, level, today);
  if (isNext || isDue(before[level], today)) state.days[today] = (state.days[today] ?? 0) + 1;
  saveState(localStorage, state);

  const gained = after
    .map((star, i) => ({ type, level: i, color: star.color }))
    .filter(({ level: i, color }) => color > before[i].color);
  return [
    element('h2', {}, 'Lekce je splněná!'),
    ...(gained.length > 0
      ? createCongratulation(type, before, after, gained)
      : [element('p', {}, describeStar(type, level, today))]),
    ...(couldRaise && gained.length === 0 ? [element('p', {}, 'Vyšší barva je jen za 3 správné napoprvé.')] : []),
    button('Další lekce', startNextLesson, 'primary'),
  ];
}

function createCongratulation(type, before, after, gained) {
  const rank = masterRank(after);
  return [element('div', { className: 'panel congratulation' },
    element('p', {}, 'Gratulace!'),
    ...gained.map(createGainedStar),
    ...(rank > masterRank(before) ? [element('p', {}, `${MASTER_NAMES[rank]} v typu ${type.title}!`)] : []))];
}

function createGainedStar({ type, level, color }) {
  return element('p', {},
    element('span', { className: `star color-${color}`, ariaHidden: 'true' }, '★'),
    ` ${type.title}, ${module.levelNames[level]}: ${COLOR_NAMES[color]} hvězda`);
}

// ---------- Přenos postupu ----------

function downloadProgress() {
  if (!readState()) return;
  downloadFile(`${module.fileName}-${getToday()}.json`, exportState(state), 'application/json');
}

function downloadFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  element('a', { href: url, download: name }).click();
  // Stahování se spouští až po kliknutí, adresa proto musí chvíli platit.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function createImport() {
  const message = element('p', { className: 'bad', role: 'alert' });
  const showError = error => {
    message.textContent = error.isOtherModule
      ? 'Soubor obsahuje postup jiného modulu, nic se nezměnilo.'
      : 'Soubor neobsahuje platný postup, nic se nezměnilo.';
  };
  const load = text => {
    try {
      showImport(importState(text, module.id));
    } catch (error) {
      showError(error);
    }
  };
  return [...createFileButton('Načíst postup ze souboru', '.json,application/json', load, showError), message];
}

// Tlačítko, které předá text vybraného souboru, nebo chybu, když soubor nejde přečíst.
function createFileButton(title, accept, onLoad, onError) {
  const input = element('input', { type: 'file', accept, hidden: true });
  input.addEventListener('change', async () => {
    const [file] = input.files;
    // Jinak by nešlo vybrat znovu stejný soubor.
    input.value = '';
    await file.text().then(onLoad, onError);
  });
  return [button(title, () => input.click()), input];
}

function showImport(imported) {
  // Při nečitelném postupu zůstane state null, porovnání to ukáže.
  readState();
  show('import',
    element('h1', {}, 'Nahradit postup v tomto zařízení?'),
    element('div', { className: 'panel' }, element('h2', {}, 'V souboru'), ...describeState(imported)),
    element('div', { className: 'panel' }, element('h2', {}, 'V tomto zařízení'), ...describeState(state)),
    button('Nahradit postup', () => {
      saveState(localStorage, imported);
      showOverview();
    }, 'primary'),
    button('Zrušit', showOverview));
}

function describeState(described) {
  if (!described) return [element('p', {}, 'Postup nejde přečíst.')];
  const count = Object.values(described.stars).flat().filter(star => star.color > 0).length;
  const lastDay = Object.keys(described.days).sort().at(-1);
  return [
    element('p', {}, `${count} ${plural(count, 'hvězda', 'hvězdy', 'hvězd')}`),
    element('p', {}, `Poslední den v řadě: ${lastDay ? formatDate(lastDay) : 'zatím žádný'}`),
    ...(module.hasSchedule ? [element('p', {}, `Rozvrh: ${described.schedule === undefined ? 'vzorový' : 'vlastní'}`)] : []),
  ];
}

// ---------- Pomocné funkce ----------

// Načte postup z úložiště. Když nejde přečíst, ukáže to a vrátí false.
function readState() {
  if (loadCurrentState()) return true;
  showLoadError();
  return false;
}

// Načte postup z úložiště bez chybové obrazovky. Vrátí, zda jde přečíst.
function loadCurrentState() {
  try {
    state = loadState(localStorage, module.id);
    selectTypes();
    return true;
  } catch {
    state = null;
    return false;
  }
}

function selectTypes() {
  events = parseSchedule(getSchedule(state));
  taskTypes = module.taskTypes.filter(type => type.isAvailable?.(events) ?? true);
  typeIds = taskTypes.map(type => type.id);
}

function getToday() {
  return toDateKey(new Date());
}

function formatDate(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return `${day}. ${month}. ${year}`;
}

// Výpočty dá do vlastních prvků. Mezery v nich jsou pevné, zalomit jdou jen před =, + a −.
function createText(text) {
  return text.split(CALCULATION).map((part, i) => (i % 2 === 0
    ? part
    : element('span', { className: 'calculation' }, part.replace(/ (?![=+−])/g, '\u00a0'))));
}

function createStar(star, level) {
  const node = element('span', { className: `star color-${star.color}`, role: 'img' }, '★');
  node.ariaLabel = `${module.levelNames[level]}: ${COLOR_NAMES[star.color]}`;
  return node;
}

function backButton() {
  return button('← Zpět na přehled', showOverview, 'back');
}

function button(text, onClick, className = '') {
  const node = element('button', { type: 'button', className }, text);
  node.addEventListener('click', onClick);
  return node;
}

function element(tag, properties, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

function show(className, ...children) {
  main.className = className;
  main.replaceChildren(...children);
  window.scrollTo(0, 0);
}
