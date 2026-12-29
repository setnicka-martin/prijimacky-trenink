// Obrazovky a obsluha tlačítek. Jediné místo, které sahá na stránku, úložiště, čas a náhodu.
import {
  LESSON_SIZE, PARAMETERS_VERSION, addFinishedLesson, addFirstAttempt, addSeen, answerLesson, chooseNext, createLesson,
  describeLesson, drawParameters, findUnfinished, needsStreak, removeUnfinished,
} from './lesson.js';
import {
  applyLesson, dayStreak, getLowestColor, getReward, getStarMoney, getTypeStars, isDue, isUnlocked, masterRank, skipLesson, toDateKey,
} from './progress.js';
import { modules } from './modules.js';
import { exportState, getMoney, getSchedule, importState, loadModuleId, loadState, saveModuleId, saveState } from './state.js';
import { parseSchedule } from './schedule.js';
import { formatNumber, plural, shuffle } from './tasks/helpers.js';
import { COIN, FIGURES, HAIR_COLORS, KINDS, drawFigure, drawItem, getHairstyle, items } from './wardrobe.js';

const COLOR_NAMES = ['zatím nezískaná', 'bronzová', 'stříbrná', 'zlatá'];
const NEXT_COLOR_NAMES = ['bronz', 'stříbro', 'zlato'];
const FIGURE_NAMES = { girl: 'Holka', boy: 'Kluk' };
const HAIR_NAMES = { blond: 'blond', brown: 'hnědé', black: 'černé', red: 'zrzavé' };
const MASTER_NAMES = ['', 'Mistr', 'Stříbrný mistr', 'Zlatý mistr'];
// Prodleva v ms, než tlačítko přeskočení, volby a tlačítka v krocích po zobrazení začnou reagovat.
// Druhé z rychlých klepnutí by jinak přeskočilo i další téma nebo krok.
const TAP_DELAY = 500;
// Čas zobrazení pro tlačítka, která prodlevu nepotřebují.
const NO_DELAY = { at: -TAP_DELAY };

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
    ...createNext(),
    createWardrobeButton(),
    element('div', { className: 'cards' }, ...taskTypes.map(createCard)),
    button('Uložit postup do souboru', downloadProgress),
    ...createImport(),
    button('Nastavení', showSettings));
}

// Tlačítko Další lekce s odměnou. Spustí právě tu lekci, za kterou odměnu ukazuje.
function createNext(shown = NO_DELAY) {
  const next = chooseNext(state.stars, state.firstAttempts ?? {}, typeIds, getToday(), Math.random);
  const offer = next && getOffer(next.typeId, next.level);
  const node = button('Další lekce', event => {
    if (!isReady(event, shown)) return;
    if (!next) showOverview();
    else if (readState()) startLesson(module.taskTypes.find(type => type.id === next.typeId), next.level, offer);
  }, 'primary');
  if (!next) return [node, element('p', {}, 'Další lekce bude zítra. Přeskočenou jde spustit výběrem tématu.')];
  node.append(' ', createMoney(getReward(offer).total));
  return [node];
}

// Mince za hvězdy, které lekce teď nabízí, 0 = není výzva.
// Nikdy to není méně, než slíbila rozdělaná lekce nebo nabídka shown, kterou dítě vidělo.
function getOffer(typeId, level, shown = 0) {
  const today = getToday();
  // Lekce rozdělaná ve starší verzi slib nemá.
  const promised = findUnfinished(getLessons(), typeId, level, today)?.starMoney ?? 0;
  const after = applyLesson(state.stars, typeIds, typeId, level, today);
  return Math.max(getStarMoney(getTypeStars(state.stars, typeId), after), promised, shown);
}

function createWardrobeButton() {
  const node = button('Šatník ', () => showWardrobe());
  node.append(createMoney(getMoney(state)));
  return node;
}

// selected = nekoupená věc vybraná ke koupi, postava ji na sobě nemá.
function showWardrobe(kind = KINDS[0], selected = null) {
  if (!readState()) return;
  const { wardrobe } = state;
  if (!wardrobe) {
    showFigureChoice();
    return;
  }
  // Překreslení po klepnutí nesmí posunout stránku ani ztratit místo při ovládání klávesnicí.
  const top = main.className === 'wardrobe' ? window.scrollY : 0;
  const focusedId = document.activeElement.id;
  show('wardrobe',
    backButton(),
    element('div', { className: 'stage' },
      createPicture(drawFigure(wardrobe)),
      element('div', {},
        element('h1', {}, 'Šatník'),
        element('p', { className: 'balance' }, createMoney(getMoney(state))),
        ...(selected ? createOffer(selected) : []))),
    element('div', { className: 'kinds' }, ...KINDS.map(item => {
      const node = button(item.title, () => showWardrobe(item));
      node.id = `kind-${item.id}`;
      node.ariaPressed = String(item === kind);
      return node;
    })),
    element('div', { className: 'items' },
      ...items.filter(item => item.kind === kind.id).map(item => createItem(item, kind, selected))),
    button('Změnit postavu', showFigureChoice));
  window.scrollTo(0, top);
  document.getElementById(focusedId)?.focus({ preventScroll: true });
}

// Účes zdarma má každé dítě, mezi koupené věci se neukládá.
function isOwned(item) {
  return item.price === 0 || state.wardrobe.owned.includes(item.id);
}

function createItem(item, kind, selected) {
  const { wardrobe } = state;
  const isHair = item.kind === 'hair';
  const canWear = isOwned(item);
  const isWorn = isHair ? getHairstyle(wardrobe) === item : wardrobe.worn[item.kind] === item.id;
  const isActive = canWear ? isWorn : item === selected;
  const node = button('', () => {
    // Bez účesu postava není, klepnutí na vybraný účes proto nic neudělá.
    if (canWear && !(isHair && isActive)) wear(item, !isActive);
    showWardrobe(kind, canWear || isActive ? null : item);
  });
  node.id = `item-${item.id}`;
  node.ariaPressed = String(isActive);
  node.append(
    createPicture(drawItem(item, wardrobe.hairColor)),
    element('span', { className: 'name' }, item.title),
    canWear ? element('span', { className: 'note' }, getWearNote(isHair, isActive)) : createMoney(item.price));
  return node;
}

function getWearNote(isHair, isActive) {
  if (isHair) return isActive ? 'Vybráno' : 'Vybrat';
  return isActive ? 'Sundat' : 'Obléknout';
}

function createOffer(item) {
  const missing = item.price - getMoney(state);
  const node = button(missing > 0 ? 'Chybí ti ' : 'Koupit ', () => buy(item), 'primary');
  node.append(createMoney(missing > 0 ? missing : item.price));
  node.disabled = missing > 0;
  return [element('p', { className: 'name' }, item.title), node];
}

function wear(item, isOn) {
  // Jiné okno mohlo načíst postup bez této věci.
  if (!loadCurrentState() || !state.wardrobe || !isOwned(item)) return;
  if (isOn) state.wardrobe.worn[item.kind] = item.id;
  else delete state.wardrobe.worn[item.kind];
  saveState(localStorage, state);
}

function buy(item) {
  if (!readState()) return;
  const { wardrobe } = state;
  const isBought = wardrobe && !wardrobe.owned.includes(item.id) && getMoney(state) >= item.price;
  if (isBought) {
    state.money = getMoney(state) - item.price;
    wardrobe.owned.push(item.id);
    wardrobe.worn[item.kind] = item.id;
    saveState(localStorage, state);
  }
  // Když mince mezitím utratilo jiné okno, věc zůstane jen vybraná.
  showWardrobe(KINDS.find(({ id }) => id === item.kind), wardrobe?.owned.includes(item.id) ? null : item);
}

function showFigureChoice() {
  show('figures',
    backButton(),
    element('h1', {}, 'Vyber si postavu'),
    element('div', { className: 'items' }, ...Object.keys(HAIR_COLORS).flatMap(hairColor => Object.keys(FIGURES).map(figure => {
      const node = button('', () => {
        if (!readState()) return;
        state.wardrobe = { owned: [], worn: {}, ...state.wardrobe, figure, hairColor };
        saveState(localStorage, state);
        showWardrobe();
      });
      node.append(createPicture(drawFigure({ figure, hairColor, worn: { hair: state.wardrobe?.worn.hair } })));
      node.ariaLabel = `${FIGURE_NAMES[figure]}, ${HAIR_NAMES[hairColor]} vlasy`;
      return node;
    }))));
}

// Obrázek je vlastní SVG aplikace, ne cizí vstup.
function createPicture(svg) {
  const node = element('span', {});
  node.innerHTML = svg;
  return node;
}

// Počet s obrázkem mince, čtečka ho přečte slovy.
function createMoney(count, sign = '') {
  const text = `${sign}${formatNumber(count)}`;
  const node = element('span', { className: 'money', role: 'img' }, text);
  node.insertAdjacentHTML('beforeend', COIN);
  node.ariaLabel = `${text} ${plural(count, 'mince', 'mince', 'mincí')}`;
  return node;
}

function createCard(type) {
  const typeStars = getTypeStars(state.stars, type.id);
  const rank = masterRank(typeStars);
  // Nejvyšší odměna, kterou jde teď v tématu získat.
  const offer = Math.max(...typeStars.map((star, level) => getOffer(type.id, level)));
  const card = button('', () => showLevels(type), getHighlight(offer));
  const today = getToday();
  const createNote = (title, isIncluded) => {
    const names = module.levelNames.filter((name, level) => isIncluded(level));
    return names.length > 0 ? [element('span', { className: 'note' }, `${title}: ${names.join(', ')}`)] : [];
  };
  card.append(
    element('span', { className: 'title' }, element('span', { className: 'name' }, type.title), createMoney(getReward(offer).total)),
    element('span', {}, ...typeStars.map((star, level) => createStar(star, level))),
    ...(rank > 0 ? [element('span', { className: 'master' }, MASTER_NAMES[rank])] : []),
    ...module.levelNames.flatMap((name, level) => {
      const { count, results } = getStatistics(type.id, level);
      return count > 0 || results.length > 0
        ? [element('span', { className: 'note' }, `${name}: ${describeStatistics(type.id, level)}`)] : [];
    }),
    ...createNote('Přeskočeno', level => typeStars[level].skipped),
    ...createNote('Rozdělaná lekce', level => findUnfinished(getLessons(), type.id, level, today)));
  return card;
}

function getHighlight(offer) {
  return offer > 0 ? 'challenge' : '';
}

function describeReward(offer) {
  const { lessonMoney } = getReward(offer);
  return offer > 0 ? `Výzva: ${lessonMoney} mincí + ${offer} ${describeStarMoney(offer)}` : `${lessonMoney} mincí`;
}

// Jedna hvězda vynese nejvýš 30 mincí, víc je vždy za několik hvězd.
function describeStarMoney(starMoney) {
  return starMoney > 30 ? 'za hvězdy' : 'za hvězdu';
}

// Hvězdy, které lekcí získaly barvu, např. „stříbro: Lehká, Střední“. Barvu mají stejnou, žádná = prázdný text.
function describeRaised(before, after) {
  const levels = [0, 1, 2].filter(level => after[level].color > before[level].color);
  return levels.length > 0 ? `${NEXT_COLOR_NAMES[before[levels[0]].color]}: ${levels.map(level => module.levelNames[level]).join(', ')}` : '';
}

function getStatistics(typeId, level) {
  return { count: state.finishedLessons?.[typeId]?.[level] ?? 0, results: state.firstAttempts?.[typeId]?.[level] ?? [] };
}

function describeStatistics(typeId, level) {
  const { count, results } = getStatistics(typeId, level);
  const lessons = `${count} ${plural(count, 'lekce', 'lekce', 'lekcí')}`;
  return results.length === 0 ? lessons : `${lessons}, napoprvé ${results.filter(Boolean).length} z ${results.length}`;
}

function showLevels(type) {
  if (!readState()) return;
  const today = getToday();
  const typeStars = getTypeStars(state.stars, type.id);
  show('levels',
    backButton(),
    element('h1', {}, type.title),
    ...typeStars.map((star, level) => {
      const offer = getOffer(type.id, level);
      const item = button('', () => {
        if (readState()) startLesson(type, level, offer);
      }, getHighlight(offer));
      const unfinished = findUnfinished(getLessons(), type.id, level, today);
      item.disabled = !isUnlocked(typeStars, level);
      item.append(
        element('span', { className: 'name' }, module.levelNames[level]),
        element('span', {}, createStar(star, level)),
        ...(item.disabled ? [] : [element('span', {}, describeReward(offer))]),
        element('span', { className: 'note' }, describeStar(type, level, today)),
        element('span', { className: 'note' }, describeStatistics(type.id, level)),
        ...(star.skipped ? [element('span', { className: 'note' }, 'Přeskočeno')] : []),
        ...(unfinished ? [element('span', { className: 'note' }, `Rozdělaná lekce: ${describeLesson(unfinished, needsStreak(type, level))}`)] : []));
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
  const raised = describeRaised(typeStars, applyLesson(state.stars, typeIds, type.id, level, today));
  if (raised) {
    const repair = star.color === 0 ? 'chyby jdou opravit' : 'místo chybné přijde nová';
    return `Jde získat ${raised}. 3 úlohy${needsStreak(type, level) ? ' správně v řadě' : `, ${repair}`}.`;
  }
  const from = isDue(star, today) ? '' : ` od ${formatDate(star.from)}`;
  const condition = star.color <= getLowestColor(state.stars, typeIds) ? ''
    : `, až bude ${NEXT_COLOR_NAMES[star.color - 1]} ve všech tématech a obtížnostech`;
  return `Hvězda se teď nezmění, ${next} jde získat${from}${condition}.`;
}

// shown = nabídka, kterou dítě vidělo na tlačítku.
function startLesson(type, level, shown) {
  const unfinished = findUnfinished(getLessons(), type.id, level, getToday());
  lesson = {
    ...(unfinished && canBuild(type, unfinished) ? unfinished : createLesson()),
    type, level, starMoney: getOffer(type.id, level, shown),
  };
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
  const { type, level, starMoney, queue, answered } = lesson;
  if (answered === 0) return;
  const today = getToday();
  state.lessons = [...removeUnfinished(getLessons(), type.id, level, today),
    { typeId: type.id, level, starMoney, queue, answered, day: today, parametersVersion: PARAMETERS_VERSION }];
}

function createSkipButton(shown) {
  const { type, level } = lesson;
  return createDelayedButton('Teď přeskočit, chci jiné téma', () => {
    if (!readState()) return;
    const today = getToday();
    state.stars[type.id] = skipLesson(state.stars, type.id, level, today);
    state.lessons = removeUnfinished(getLessons(), type.id, level, today);
    saveState(localStorage, state);
    showSkipped(type, level);
  }, '', shown);
}

function showSkipped(type, level) {
  show('skipped',
    backButton(),
    element('h1', {}, `Přeskočeno: ${type.title}`),
    element('p', {}, `Zítra se vrátí. Nerozumíš mu?${type.buildGuide ? '' : ' Popros rodiče, ať ti ukáže, jak na to.'}`),
    ...createGuideButtons(type, () => {
      if (!readState()) return;
      startLesson(type, level);
      openGuide(0);
    }),
    ...createNext());
}

// Tlačítko průvodce, jen u témat, která ho mají.
function createGuideButtons(type, onClick) {
  return type.buildGuide ? [createDelayedButton('Ukaž mi, jak na to', onClick)] : [];
}

// Otevře průvodce úlohou task a na její místo ve frontě (index) dá podobnou. Zobrazená úloha má 0, jde to proto i hned po startLesson.
function openGuide(index, task = lesson.queue[index]) {
  if (!readState()) return;
  const { type, level, queue } = lesson;
  const { parameters } = task;
  // Úlohu, jejíž řešení průvodce ukáže, nahradí už teď. Zavření aplikace uprostřed ji proto nevrátí.
  queue[index] = drawParameters({ drawParameters: () => type.drawSimilar(level, parameters, Math.random) }, level, state.seen[type.id]?.[level] ?? []);
  keepUnfinished();
  saveState(localStorage, state);
  const steps = type.buildGuide(level, parameters);
  showSteps(type.build(level, parameters), history => steps[history.length] ?? { donePicture: steps.at(-1).donePicture }, {
    createExit: shown => createDelayedButton('Ukončit průvodce', showTask, '', shown),
    createEnd: shown => [
      element('h2', {}, 'Máš to! Zkouška vyšla a úloha je vyřešená.'),
      createDelayedButton('Zkusit další úlohu', showTask, 'primary', shown),
    ],
  });
}

// Úloha řešená po krocích. O výsledku rozhodne první chyba a zapíše se hned, odchodem uprostřed se jí dítě nevyhne.
function showStepTask(task) {
  const { type, level, queue: [answeredTask] } = lesson;
  const progress = element('p', { className: 'note' }, describeLesson(lesson, needsStreak(type, level)));
  let isCorrect = true;
  showSteps(task, task.getStep, {
    header: createTaskHeader(progress),
    createExit: createSkipButton,
    onMistake() {
      if (!isCorrect) return true;
      isCorrect = false;
      return recordAnswer(false, progress);
    },
    createEnd: shown => (!isCorrect || recordAnswer(true, progress) ? [finishTask(task, isCorrect, progress, answeredTask, shown)] : []),
  });
}

// Kroky na jedné stránce: hotové jako řádky, které jde rozkliknout, a pod nimi aktuální. Sama nic neukládá.
// getStep vrátí krok podle odpovědí na předchozí, na konci jen donePicture.
// onMistake se zavolá po každé chybě a vrátí, zda se dá pokračovat.
function showSteps(task, getStep, { header = [], createExit, createEnd, onMistake = () => true }) {
  const history = [];
  let part = null;
  const done = element('div', { className: 'steps' });
  const current = element('div', { className: 'step', tabIndex: -1 });
  // Kdy se naposledy změnil obsah. Tlačítka se tím posunou, prodleva proto běží znovu.
  const shown = { at: 0 };
  // Obrázek je vlastní SVG z průvodce, ne cizí vstup.
  const setPicture = (node, svg) => {
    node.innerHTML = svg;
    return node;
  };
  // Posune stránku na aktuální krok, nad ním zůstane vidět řádek předchozího. Prvek node bude vidět vždy.
  const scrollToStep = node => {
    (done.querySelector('details:last-of-type') ?? main).scrollIntoView();
    node?.scrollIntoView({ block: 'nearest' });
  };

  const showNext = explanation => {
    const step = getStep(history);
    const isNewPart = step.part !== part;
    // Proč byla předchozí volba správná. S další volbou zmizí, aby zbylo místo.
    const praise = element('p', { className: 'good' }, ...createText(explanation));
    if (step.question) {
      if (isNewPart && step.part) done.append(element('h2', {}, step.part));
      part = step.part;
      current.replaceChildren(praise, ...createStep(step, isNewPart, praise));
    } else current.replaceChildren(praise, setPicture(element('div', {}), step.donePicture), ...createEnd(shown));
    shown.at = performance.now();
    // Klávesnice telefonu se zavře a Tab pokračuje v novém kroku.
    current.focus({ preventScroll: true });
    // Na konci musí být vidět i poslední prvek, tlačítko průvodce nebo výsledek úlohy.
    scrollToStep(step.question ? null : current.lastElementChild);
  };

  const createStep = (step, isNewPart, praise) => {
    const picture = setPicture(element('div', {}), step.picture);
    const message = element('p', { className: 'bad', role: 'status' });
    const answers = element('div', {});
    let mistakes = 0;
    // right je správná odpověď, krok jen s číslem k vyplnění ji nemá.
    const finish = (right, explanation) => {
      const [name, value] = right?.known ?? step.known;
      done.append(element('details', {},
        element('summary', {}, `✓ ${name}: `, ...createText(value)),
        setPicture(element('div', {}), step.picture),
        element('p', {}, ...createText(step.question)),
        ...describeRight(right)));
      history.push(right?.words);
      showNext(explanation);
    };

    const describeRight = right => (right ? [
      element('p', { className: 'good' }, '✓ ', ...createText(right.text)),
      element('p', {}, ...createText(right.reason)),
    ] : []);

    // Vyhodnotí volbu nebo složenou větu. Obrázek má jen chybná.
    const respond = answer => {
      praise.remove();
      if (!answer.picture) {
        if (step.calculations.length > 0) showCalculation(0, answer);
        else finish(answer, answer.reason);
        return;
      }
      if (!onMistake()) return;
      mistakes++;
      setPicture(picture, answer.picture);
      message.textContent = answer.reason;
      shown.at = performance.now();
      if (step.help && mistakes === 2) showHelp();
      scrollToStep(message);
    };

    // Po druhé chybně složené větě ukáže správnou, aby dítě neuvízlo.
    const showHelp = () => {
      const right = step.draw(step.help);
      const next = createDelayedButton('Pokračovat', () => respond(right), 'primary', shown);
      answers.replaceChildren(message, element('p', {}, `Tady pomůže narýsovat ${right.text}.`), next);
      next.focus({ preventScroll: true });
    };

    // Číslo napíše dítě samo. Po první chybě dostane radu, po druhé výsledek.
    const showCalculation = (position, right) => {
      const { expression, label, result, answer, picture: svg } = step.calculations[position];
      const proceed = () => (position + 1 < step.calculations.length ? showCalculation(position + 1, right) : finish(right, ''));
      let hasMistake = false;
      setPicture(picture, svg);
      message.textContent = '';
      const { block, inputs: [input], read } = createNumberQuestion({ label: label ?? `${expression} =` }, 0);
      input.maxLength = 6;
      const submit = element('button', { type: 'submit', className: 'primary', disabled: true }, 'Zkontrolovat');
      const form = element('form', { noValidate: true, autocomplete: 'off' }, message, block, submit);
      form.addEventListener('input', () => {
        submit.disabled = read() === null;
      });
      form.addEventListener('submit', event => {
        event.preventDefault();
        const value = read();
        if (value === result) {
          proceed();
          return;
        }
        if (!onMistake()) return;
        shown.at = performance.now();
        if (hasMistake) {
          const next = createDelayedButton('Pokračovat', proceed, 'primary', shown);
          form.replaceWith(element('p', { role: 'status' }, ...createText(answer ?? `Vyjde ${expression} = ${formatNumber(result)}.`)), next);
          next.focus();
          return;
        }
        hasMistake = true;
        message.textContent = `${formatNumber(value)} je ${value > result ? 'moc, zkus menší' : 'málo, zkus větší'} číslo.`;
        // Prázdné pole nejde odeslat, dvojí klepnutí proto není druhá chyba. Klávesnice telefonu zůstane otevřená.
        input.value = '';
        submit.disabled = true;
        form.scrollIntoView({ block: 'nearest' });
        input.focus();
      });
      answers.replaceChildren(...describeRight(right), form);
      shown.at = performance.now();
      // Krok začínající číslem posune na začátek až showNext.
      if (right) scrollToStep(form);
    };

    // Ukáže, co by se narýsovalo. Vyhodnotí to až Zkontrolovat, do té doby jde odpověď měnit.
    let previewed = null;
    const check = createDelayedButton('Zkontrolovat', () => {
      const answer = previewed;
      showPreview(null);
      if (step.choices) for (const node of answers.querySelectorAll('[aria-pressed]')) node.ariaPressed = 'false';
      respond(answer);
    }, 'primary', shown);
    check.disabled = true;
    const showPreview = answer => {
      previewed = answer;
      check.disabled = !answer?.preview;
      setPicture(picture, answer?.preview ?? step.picture);
      message.textContent = answer?.note ?? '';
      shown.at = performance.now();
      if (!answer) return;
      check.scrollIntoView({ block: 'nearest' });
      picture.scrollIntoView({ block: 'nearest' });
    };

    if (step.tools) answers.append(message, ...createSentence(step, showPreview, check));
    else if (step.choices?.[0].preview) answers.append(message, ...createToggles(shuffle(Math.random, step.choices), ({ text }) => text, showPreview), check);
    else if (step.choices) {
      answers.append(message, ...shuffle(Math.random, step.choices).map(choice => {
        const node = createDelayedButton('', () => respond(choice), '', shown);
        node.append(...createText(choice.text));
        return node;
      }));
    } else showCalculation(0);
    return [
      element('p', { className: 'note' }, step.position),
      element('details', { open: isNewPart }, element('summary', {}, 'Zadání'), element('p', {}, ...createText(task.text)),
        ...task.questions.map(({ label }, i) => element('p', {}, ...createText(task.questions.length > 1 ? `${'abc'[i]}) ${label}` : label)))),
      picture,
      // Otázka na počet je popisek pole.
      ...(step.choices || step.tools ? [element('h3', {}, ...createText(step.question))] : []),
      answers,
      createExit(shown),
    ];
  };

  show('guide', backButton(), ...header, done, current);
  showNext('');
}

// Věta složená ze slov: nejdřív nástroj, potom dvě slova, která k němu patří. V obrázku ji ukáže Narýsovat.
function createSentence({ tools, draw }, showPreview, check) {
  let words = [];
  // null, dokud věta není celá nebo ji nejde narýsovat.
  const read = () => (words[1] && words[2] ? draw(words) : null);
  const show = button('Narýsovat', () => showPreview(read()));
  show.disabled = true;
  const slots = element('div', {});
  const choose = newWords => {
    words = newWords;
    showPreview(null);
    show.disabled = !read();
  };
  const createWords = (label, items, getText, onChoose) =>
    element('div', { className: 'words', role: 'group', ariaLabel: label }, element('span', {}, label), ...createToggles(items, getText, onChoose));
  return [
    createWords('Narýsuji', tools, ({ text }) => text, ({ id, slots: [first, second] }) => {
      choose([id]);
      slots.replaceChildren(
        createWords(first.label, first.words, word => word, word => choose([id, word, words[2]])),
        createWords(second.label, second.words, word => word, word => choose([id, words[1], word])));
    }),
    slots,
    element('div', { className: 'actions' }, show, check),
  ];
}

// Tlačítka, z nichž je vybrané nejvýš jedno.
function createToggles(items, getText, onChoose) {
  const nodes = items.map(item => {
    const node = button('', () => {
      for (const other of nodes) other.ariaPressed = String(other === node);
      onChoose(item);
    });
    node.append(...createText(getText(item)));
    node.ariaPressed = 'false';
    return node;
  });
  return nodes;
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
  if (task.getStep) {
    showStepTask(task);
    return;
  }
  const progress = element('p', { className: 'note' }, describeLesson(lesson, needsStreak(type, level)));
  const questions = task.questions.map(createQuestion);
  const submit = element('button', { type: 'submit', className: 'primary', disabled: true }, 'Zkontrolovat');
  const actions = element('div', {}, submit, ...createGuideButtons(type, () => openGuide(0)), createSkipButton());
  const form = element('form', { noValidate: true, autocomplete: 'off' },
    ...questions.map(question => question.block), actions);
  form.addEventListener('input', () => {
    submit.disabled = questions.some(question => question.read() === null);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    actions.remove();
    const results = questions.map(question => question.showResult());
    const isCorrect = results.every(Boolean);
    const [answeredTask] = queue;
    if (!recordAnswer(isCorrect, progress)) return;
    const result = finishTask(task, isCorrect, progress, answeredTask);
    main.append(result);
    result.scrollIntoView({ block: 'nearest' });
  });

  const picture = element('div', {});
  // Obrázek je vlastní SVG z generátoru, ne cizí vstup.
  picture.innerHTML = task.picture ?? '';
  show('task',
    backButton(),
    ...createTaskHeader(progress),
    element('p', {}, ...createText(task.text)),
    picture,
    form);
}

function createTaskHeader(progress) {
  const { type, level } = lesson;
  return [
    element('h1', {}, type.title),
    element('p', { className: 'note' }, `Obtížnost: ${module.levelNames[level]}`),
    progress,
  ];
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

// Zapíše odpověď do lekce a statistiky. Vrátí false, když postup nejde přečíst.
function recordAnswer(isCorrect, progress) {
  if (!readState()) return false;
  const { type, level, queue: [answeredTask] } = lesson;
  const hasBronze = hasLessonBronze();
  const isStreak = needsStreak(type, level);
  const { choices } = answeredTask.parameters;
  // V opravném kole mají možnosti jiné pořadí.
  if (!isCorrect && choices) choices.push(choices.shift());
  // S bronzem a v lekci s řadou je každá úloha nová, jinak jen první tři.
  if (hasBronze || isStreak || lesson.answered < LESSON_SIZE) {
    state.firstAttempts = addFirstAttempt(state.firstAttempts ?? {}, type.id, level, isCorrect);
  }
  lesson = answerLesson(lesson, isCorrect, hasBronze, isStreak);
  progress.textContent = describeLesson(lesson, isStreak);
  if (lesson.queue.length > 0) {
    keepUnfinished();
    saveState(localStorage, state);
  }
  return true;
}

function hasLessonBronze() {
  return getTypeStars(state.stars, lesson.type.id)[lesson.level].color > 0;
}

// Ukončí úlohu zapsanou přes recordAnswer: vrátí výsledek a po poslední úloze zapíše i dokončenou lekci. Volá se jen jednou. shown předá úloha po krocích, její tlačítka mají prodlevu.
function finishTask(task, isCorrect, progress, answeredTask, shown) {
  const { type, level } = lesson;
  const afterMistake = hasLessonBronze() ? 'Místo této úlohy přijde na konci lekce nová.' : 'Úloha se na konci lekce vrátí.';
  // Úloha po krocích postup nemá, zůstávají nad výsledkem hotové kroky.
  const solution = task.getStep ? [] : [element('div', { className: 'panel' },
    element('h2', {}, 'Postup řešení'),
    element('ul', { className: 'solution' }, ...task.solution.map(step => element('li', {}, ...createText(step)))))];

  return element('section', { className: 'result' },
    element('h2', {}, isCorrect ? 'Správně!' : 'Tentokrát chybně'),
    // Přesune se sem z horní části úlohy, která po posunu stránky není na mobilu vidět.
    progress,
    ...(lesson.queue.length === 0 ? [...finishLesson(shown), ...solution] : [
      ...(isCorrect ? [] : [element('p', {}, needsStreak(type, level) ? 'Počítá se znovu od nuly. Lekce skončí po 3 úlohách správně v řadě.' : afterMistake)]),
      ...solution,
      createDelayedButton('Další úloha', showTask, 'primary', shown ?? NO_DELAY),
      // Místo chybné úlohy je na konci fronty.
      ...(isCorrect ? [] : createGuideButtons(type, () => openGuide(lesson.queue.length - 1, answeredTask))),
      createSkipButton(shown),
    ]));
}

// Zapíše dokončenou lekci a vrátí prvky pro její závěr.
function finishLesson(shown) {
  const { type, level } = lesson;
  const today = getToday();
  const before = getTypeStars(state.stars, type.id);
  const starMoney = getOffer(type.id, level, lesson.starMoney);
  const after = applyLesson(state.stars, typeIds, type.id, level, today);
  state.finishedLessons = addFinishedLesson(state.finishedLessons ?? {}, type.id, level);
  state.stars[type.id] = after;
  const lessons = removeUnfinished(getLessons(), type.id, level, today);
  // Mince za získané hvězdy dítě právě dostává, ostatní rozdělané lekce tématu je proto už neslibují.
  const isRaised = getStarMoney(before, after) > 0;
  state.lessons = isRaised ? lessons.map(item => (item.typeId === type.id ? { ...item, starMoney: 0 } : item)) : lessons;
  state.days[today] = (state.days[today] ?? 0) + 1;
  state.money = getMoney(state) + getReward(starMoney).total;
  saveState(localStorage, state);

  return [
    element('h2', {}, 'Lekce je splněná!'),
    createEarned(before, after, starMoney),
    ...(after[level].color > before[level].color ? [] : [element('p', {}, describeStar(type, level, today))]),
    ...createNext(shown),
  ];
}

function createEarned(before, after, starMoney) {
  const { lessonMoney, total } = getReward(starMoney);
  const raised = describeRaised(before, after);
  const rank = masterRank(after);
  return element('div', { className: 'panel earned' },
    element('p', { className: 'total' }, createMoney(total, '+')),
    ...(starMoney > 0 ? [element('p', { className: 'earned-star' },
      ...after.map((star, level) => (star.color > before[level].color ? createStar(star, level) : '')),
      ' ', createMoney(starMoney, '+'), ` ${describeStarMoney(starMoney)}${raised && `, ${raised}`}`)] : []),
    element('p', {}, createMoney(lessonMoney, '+'), ' za lekci'),
    ...(rank > masterRank(before) ? [element('p', { className: 'master' }, `${MASTER_NAMES[rank]} v typu ${lesson.type.title}!`)] : []),
    element('p', {}, 'Celkem máš ', createMoney(state.money)));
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
    element('p', {}, createMoney(getMoney(described)), `, věcí v šatníku: ${described.wardrobe?.owned.length ?? 0}`),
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

// Tlačítko, které chvíli po zobrazení nereaguje, druhé z rychlých klepnutí tak neplatí.
function createDelayedButton(text, onClick, className, shown = { at: performance.now() }) {
  return button(text, event => {
    if (isReady(event, shown)) onClick();
  }, className);
}

function isReady(event, shown) {
  return event.timeStamp - shown.at >= TAP_DELAY;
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
