// Moduly aplikace. Každý má vlastní témata a postup, lekce a pravidla hvězd jsou společné.
import { taskTypes as examTypes } from './tasks/index.js';

export const modules = [
  {
    heading: 'Trénink na přijímačky',
    levelNames: ['Lehká', 'Střední', 'Úroveň zkoušky'],
    fileName: 'prijimacky-postup',
    taskTypes: examTypes,
    typeIds: examTypes.map(type => type.id),
  },
];
