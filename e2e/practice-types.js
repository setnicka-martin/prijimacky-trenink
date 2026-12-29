// Cvičné typy úloh se známou odpovědí, ve scénářích nahrazují js/tasks/index.js.
// Správně je vždy číslo 42 a možnost „správná“.

function createType(number, questions) {
  return {
    id: `practice-${number}`,
    title: `Cvičný typ ${number}`,
    drawParameters: (level, random) => ({ number: 1 + Math.floor(random() * 5) }),
    build: (level, parameters) => ({
      text: `Cvičná úloha ${number}, obtížnost ${level}, zadání ${parameters.number}`,
      questions,
      solution: ['První krok postupu', 'Druhý krok postupu'],
    }),
  };
}

const numberQuestion = { label: 'Kolik to je?', unit: 'cm²', answer: 42 };
const choiceQuestion = {
  label: 'Která možnost platí?',
  choices: ['první', 'druhá', 'správná', 'čtvrtá', 'pátá'],
  answer: 'správná',
};

export const taskTypes = [
  ...[1, 2, 3, 4, 5, 6].map(number => createType(number, [numberQuestion])),
  { ...createType(7, [choiceQuestion]), streakLevels: [2] },
  createType(8, [numberQuestion, choiceQuestion]),
];
