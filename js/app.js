// Obrazovky a obsluha tlačítek. Jediné místo, které sahá na stránku, úložiště, čas a náhodu.
import {
  NEEDED_STREAK, applyAnswer, createTypeStars, dayStreak, isDue, isUnlocked, masterRank, toDateKey,
} from './progress.js';
import { exportState, importState, loadState, saveState } from './state.js';
import { formatNumber, plural } from './tasks/helpers.js';
import { taskTypes } from './tasks/index.js';
import { TRAINING_MINUTES, chooseNext } from './training.js';

const LEVEL_NAMES = ['Lehká', 'Střední', 'Úroveň zkoušky'];
const COLOR_NAMES = ['zatím nezískaná', 'bronzová', 'stříbrná', 'zlatá'];
const NEXT_COLOR_NAMES = ['bronz', 'stříbro', 'zlato'];
const MASTER_NAMES = ['', 'Mistr', 'Stříbrný mistr', 'Zlatý mistr'];

// Výpočet v textu úlohy, např. „2 · (5 + 3) = 16“, i s příponou nebo tečkou hned za ním.
const CALCULATION = /(\(?\d[\d\u00a0]*\)?(?: [+−·:=] \(?\d[\d\u00a0]*\)?)+(?: =$)?\S*)/;

const main = document.querySelector('main');
// Zůstane prázdný, když uložený postup nejde přečíst.
let state = null;
// Probíhající Dnešní trénink, ve volném výběru null.
let training = null;

start();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');

function start() {
  try {
    state = loadState(localStorage);
  } catch {
    showLoadError();
    return;
  }
  showOverview();
}

// ---------- Obrazovky ----------

function showLoadError() {
  show('error',
    element('h1', {}, 'Uložený postup nejde přečíst'),
    element('p', {}, 'Postup v tomto zařízení je poškozený. Aplikace ho nechala beze změny.'),
    ...createImport());
}

function showOverview() {
  training = null;
  const today = getToday();
  const streak = dayStreak(state.days, today);
  show('overview',
    element('h1', {}, 'Trénink na přijímačky'),
    element('p', {}, `Řada: ${streak} ${plural(streak, 'den', 'dny', 'dní')}`),
    button('Dnešní trénink', startTraining, 'primary'),
    element('div', { className: 'cards' }, ...taskTypes.map(type => createCard(type, today))),
    button('Uložit postup do souboru', downloadProgress),
    ...createImport());
}

function createCard(type, today) {
  const typeStars = getTypeStars(type.id);
  const rank = masterRank(typeStars);
  const card = button('', () => showLevels(type));
  card.append(
    element('span', { className: 'name' }, type.title),
    element('span', {}, ...typeStars.map((star, level) => createStar(star, level))),
    ...(rank > 0 ? [element('span', { className: 'master' }, MASTER_NAMES[rank])] : []),
    element('span', { className: 'note' }, describeNextColor(typeStars, today)));
  return card;
}

function describeNextColor(typeStars, today) {
  const open = typeStars
    .map((star, level) => ({ star, level }))
    .filter(({ star, level }) => star.color < 3 && isUnlocked(typeStars, level));
  if (open.length === 0) return 'Všechny hvězdy jsou zlaté.';
  const due = open.filter(({ star }) => isDue(star, today));
  if (due.length > 0) {
    return `Dnes jde získat: ${due.map(({ star, level }) => `${LEVEL_NAMES[level]} (${NEXT_COLOR_NAMES[star.color]})`).join(', ')}`;
  }
  const next = open.reduce((first, item) => (item.star.from < first.star.from ? item : first));
  return `Další barva od ${formatDate(next.star.from)}: ${LEVEL_NAMES[next.level]} (${NEXT_COLOR_NAMES[next.star.color]})`;
}

function showLevels(type) {
  const today = getToday();
  const typeStars = getTypeStars(type.id);
  show('levels',
    backButton(),
    element('h1', {}, type.title),
    ...typeStars.map((star, level) => {
      const isLocked = !isUnlocked(typeStars, level);
      const item = button('', () => showTask(type, level));
      item.disabled = isLocked;
      item.append(
        element('span', { className: 'name' }, LEVEL_NAMES[level]),
        element('span', {}, createStar(star, level)),
        element('span', { className: 'note' }, isLocked
          ? `Zamčeno: nejdřív získej bronz v obtížnosti ${LEVEL_NAMES[level - 1]}.`
          : describeStar(star, today)));
      return item;
    }));
}

function describeStar(star, today) {
  if (star.color === 3) return 'Hvězda je zlatá, trénink ji už nezmění.';
  if (!isDue(star, today)) {
    return `Hvězda se teď nezmění, ${NEXT_COLOR_NAMES[star.color]} jde získat od ${formatDate(star.from)}.`;
  }
  return `Jde získat ${NEXT_COLOR_NAMES[star.color]}: ${star.streak} ze ${NEEDED_STREAK} správně v řadě.`;
}

function startTraining() {
  training = { startedAt: Date.now(), count: 0, correct: 0, gained: [], lastTypeId: null };
  showNextTrainingTask();
}

function showNextTrainingTask() {
  const typeIds = taskTypes.map(type => type.id);
  const { typeId, level } = chooseNext(state, typeIds, getToday(), training.lastTypeId, Math.random);
  training.lastTypeId = typeId;
  showTask(taskTypes.find(type => type.id === typeId), level);
}

function showTask(type, level) {
  const task = type.build(level, type.drawParameters(level, Math.random));
  const questions = task.questions.map(createQuestion);
  const submit = element('button', { type: 'submit', className: 'primary', disabled: true }, 'Zkontrolovat');
  const form = element('form', { noValidate: true, autocomplete: 'off' },
    ...questions.map(question => question.block), submit);
  form.addEventListener('input', () => {
    submit.disabled = questions.some(question => question.read() === null);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    submit.remove();
    const results = questions.map(question => question.showResult());
    showResult(type, level, task, results.every(Boolean));
  });

  const picture = element('div', {});
  // Obrázek je vlastní SVG z generátoru, ne cizí vstup.
  picture.innerHTML = task.picture ?? '';
  show('task',
    backButton(),
    element('h1', {}, type.title),
    element('p', { className: 'note' }, `Obtížnost: ${LEVEL_NAMES[level]}`),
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
  const block = element('fieldset', { className: 'question' },
    element('legend', {}, ...createText(question.label)),
    ...question.choices.map((choice, i) =>
      element('label', { className: 'choice' }, inputs[i], formatChoice(question, choice))));
  return { block, inputs, read: () => inputs.find(input => input.checked)?.value ?? null };
}

function formatChoice({ choices }, choice) {
  return choices.length > 2 ? `${'ABCDE'[choices.indexOf(choice)]}) ${choice}` : choice;
}

function formatAnswer(question) {
  if (question.choices) return formatChoice(question, question.answer);
  return [formatNumber(question.answer), question.unit].filter(Boolean).join(' ');
}

function showResult(type, level, task, isCorrect) {
  const today = getToday();
  const before = getTypeStars(type.id);
  const after = applyAnswer(before, level, isCorrect, today);
  state.stars[type.id] = after;
  state.days[today] = (state.days[today] ?? 0) + 1;
  saveState(localStorage, state);

  const gained = after
    .map((star, i) => ({ type, level: i, color: star.color }))
    .filter(({ level: i, color }) => color > before[i].color);
  if (training) {
    training.count++;
    if (isCorrect) training.correct++;
    training.gained.push(...gained);
  }

  const result = element('section', { className: 'result' },
    element('h2', {}, isCorrect ? 'Správně!' : 'Tentokrát chybně'),
    ...createCongratulation(type, before, after, gained),
    element('p', {}, describeProgress(before[level], after[level], isCorrect, today)),
    element('div', { className: 'panel' },
      element('h2', {}, 'Postup řešení'),
      element('ul', { className: 'solution' }, ...task.solution.map(step => element('li', {}, ...createText(step))))),
    createNextButton(type, level));
  main.append(result);
  result.scrollIntoView({ block: 'nearest' });
}

function createCongratulation(type, before, after, gained) {
  if (gained.length === 0) return [];
  const rank = masterRank(after);
  return [element('div', { className: 'panel congratulation' },
    element('p', {}, 'Gratulace!'),
    ...gained.map(createGainedStar),
    ...(rank > masterRank(before) ? [element('p', {}, `${MASTER_NAMES[rank]} v typu ${type.title}!`)] : []))];
}

function createGainedStar({ type, level, color }) {
  return element('p', {},
    element('span', { className: `star color-${color}`, ariaHidden: 'true' }, '★'),
    ` ${type.title}, ${LEVEL_NAMES[level]}: ${COLOR_NAMES[color]} hvězda`);
}

function describeProgress(before, after, isCorrect, today) {
  if (!isDue(before, today)) return describeStar(before, today);
  if (after.color > before.color) return `${NEEDED_STREAK} ze ${NEEDED_STREAK} správně v řadě.`;
  const progress = `${after.streak} ze ${NEEDED_STREAK} správně v řadě.`;
  return !isCorrect && after.color > 0
    ? `${progress} Barva hvězdy zůstává, ${NEXT_COLOR_NAMES[after.color]} můžeš zkusit znovu zítra.`
    : progress;
}

function createNextButton(type, level) {
  if (!training) return button('Další úloha', () => showTask(type, level), 'primary');
  return Date.now() - training.startedAt >= TRAINING_MINUTES * 60_000
    ? button('Souhrn', showSummary, 'primary')
    : button('Další úloha', showNextTrainingTask, 'primary');
}

function showSummary() {
  const { count, correct, gained } = training;
  const closest = findClosestStar();
  show('summary',
    element('h1', {}, 'Dnešní trénink je hotový'),
    element('p', {}, `Vyřešené úlohy: ${count}, z toho správně: ${correct}`),
    element('h2', {}, 'Získané hvězdy'),
    ...(gained.length > 0 ? gained.map(createGainedStar) : [element('p', {}, 'Dnes žádná nová, příště to vyjde.')]),
    ...(closest ? [
      element('h2', {}, 'Nejblíž je'),
      element('p', {}, `${closest.type.title}, ${LEVEL_NAMES[closest.level]}: ${describeMissing(closest.star)}`),
    ] : []),
    button('Zpět na přehled', showOverview, 'primary'));
}

function findClosestStar() {
  const stars = taskTypes.flatMap(type =>
    getTypeStars(type.id).map((star, level) => ({ type, level, star })));
  const closest = stars.reduce((best, item) => (item.star.streak > best.star.streak ? item : best));
  return closest.star.streak > 0 ? closest : null;
}

function describeMissing({ streak }) {
  const missing = NEEDED_STREAK - streak;
  return `chybí ${missing} ${plural(missing, 'správná úloha', 'správné úlohy', 'správných úloh')}`;
}

// ---------- Přenos postupu ----------

function downloadProgress() {
  const url = URL.createObjectURL(new Blob([exportState(state)], { type: 'application/json' }));
  element('a', { href: url, download: `prijimacky-postup-${getToday()}.json` }).click();
  // Stahování se spouští až po kliknutí, adresa proto musí chvíli platit.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function createImport() {
  const input = element('input', { type: 'file', accept: '.json,application/json', hidden: true });
  const message = element('p', { className: 'bad', role: 'alert' });
  input.addEventListener('change', async () => {
    try {
      showImport(importState(await input.files[0].text()));
    } catch {
      message.textContent = 'Soubor neobsahuje platný postup, nic se nezměnilo.';
      // Jinak by nešlo vybrat znovu stejný soubor.
      input.value = '';
    }
  });
  return [button('Načíst postup ze souboru', () => input.click()), input, message];
}

function showImport(imported) {
  show('import',
    element('h1', {}, 'Nahradit postup v tomto zařízení?'),
    element('div', { className: 'panel' }, element('h2', {}, 'V souboru'), ...describeState(imported)),
    element('div', { className: 'panel' }, element('h2', {}, 'V tomto zařízení'), ...describeState(state)),
    button('Nahradit postup', () => {
      state = imported;
      saveState(localStorage, state);
      showOverview();
    }, 'primary'),
    button('Zrušit', state ? showOverview : showLoadError));
}

function describeState(described) {
  if (!described) return [element('p', {}, 'Postup nejde přečíst.')];
  const count = Object.values(described.stars).flat().filter(star => star.color > 0).length;
  const lastDay = Object.keys(described.days).sort().at(-1);
  return [
    element('p', {}, `${count} ${plural(count, 'hvězda', 'hvězdy', 'hvězd')}`),
    element('p', {}, `Poslední trénink: ${lastDay ? formatDate(lastDay) : 'zatím žádný'}`),
  ];
}

// ---------- Pomocné funkce ----------

function getToday() {
  return toDateKey(new Date());
}

function getTypeStars(typeId) {
  return state.stars[typeId] ?? createTypeStars();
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
  node.ariaLabel = `${LEVEL_NAMES[level]}: ${COLOR_NAMES[star.color]}`;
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
