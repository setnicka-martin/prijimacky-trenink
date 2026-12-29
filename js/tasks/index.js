// Seznam typů úloh. Pořadí určuje pořadí karet na přehledu i pořadí lekcí.
import * as orderOfOperations from './order-of-operations.js';
import * as digitCounting from './digit-counting.js';
import * as columnChart from './column-chart.js';
import * as fractionOfNumber from './fraction-of-number.js';
import * as gridArea from './grid-area.js';
import * as timeWordProblem from './time-word-problem.js';
import * as figureSequence from './figure-sequence.js';
import * as sharedWork from './shared-work.js';
import { buildGuide as buildSharedWorkGuide } from './shared-work-guide.js';
import * as coinSums from './coin-sums.js';
import * as directProportion from './direct-proportion.js';
import * as perimeter from './perimeter.js';
import * as smallestNumber from './smallest-number.js';
import * as cubeSolids from './cube-solids.js';
import * as construction from './construction.js';

export const taskTypes = [
  orderOfOperations,
  digitCounting,
  columnChart,
  fractionOfNumber,
  gridArea,
  timeWordProblem,
  figureSequence,
  { ...sharedWork, buildGuide: buildSharedWorkGuide },
  coinSums,
  directProportion,
  perimeter,
  smallestNumber,
  cubeSolids,
  construction,
];
