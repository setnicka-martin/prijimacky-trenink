// Seznam typů úloh. Pořadí určuje pořadí karet na přehledu i pořadí lekcí.
import * as orderOfOperations from './order-of-operations.js';
import * as digitCounting from './digit-counting.js';
import * as columnChart from './column-chart.js';
import * as fractionOfNumber from './fraction-of-number.js';
import * as gridArea from './grid-area.js';
import * as timeWordProblem from './time-word-problem.js';
import * as figureSequence from './figure-sequence.js';
import * as sharedWork from './shared-work.js';

export const taskTypes = [
  orderOfOperations,
  digitCounting,
  columnChart,
  fractionOfNumber,
  gridArea,
  timeWordProblem,
  figureSequence,
  sharedWork,
];
