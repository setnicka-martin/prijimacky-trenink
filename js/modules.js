// Moduly aplikace. Každý má vlastní témata a postup, lekce a pravidla hvězd jsou společné.
import { taskTypes as clockTypes } from './tasks/clock.js';
import { taskTypes as examTypes } from './tasks/index.js';

export const modules = [
  {
    id: 'exams',
    title: 'Přijímačky',
    heading: 'Trénink na přijímačky',
    levelNames: ['Lehká', 'Střední', 'Úroveň zkoušky'],
    fileName: 'prijimacky-postup',
    taskTypes: examTypes,
    typeIds: examTypes.map(type => type.id),
  },
  {
    id: 'clock',
    title: 'Hodiny',
    heading: 'Trénink hodin',
    levelNames: ['Lehká', 'Střední', 'Těžká'],
    fileName: 'hodiny-postup',
    taskTypes: clockTypes,
    typeIds: clockTypes.map(type => type.id),
  },
];
