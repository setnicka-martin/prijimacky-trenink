// Seznam typů úloh. Pořadí určuje pořadí karet na přehledu.
import * as orderOfOperations from './order-of-operations.js';
import * as sharedWork from './shared-work.js';
import * as gridArea from './grid-area.js';
import * as columnChart from './column-chart.js';
import * as digitCounting from './digit-counting.js';
import * as timeWordProblem from './time-word-problem.js';
import * as fractionOfNumber from './fraction-of-number.js';
import * as figureSequence from './figure-sequence.js';

export const taskTypes = [
  orderOfOperations,
  sharedWork,
  gridArea,
  columnChart,
  digitCounting,
  timeWordProblem,
  fractionOfNumber,
  figureSequence,
];
