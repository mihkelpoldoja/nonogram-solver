// Nonogram solver â€” make.fun "Build the best nonogram solver, 2 December 2026".
//
// Per puzzle: probing search (line propagation + probing + backtracking) under a
// fixed work budget. The budget is counted in line solves, never in time, so the
// two grading executions write identical bytes.
//
// The budget is sized so the puzzles probing can crack finish with room to spare,
// while the largest ones cannot run away: a run whose budget is exhausted falls
// back to the line-solved grid, which still answers the instance in the stated
// format.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildPuzzle, propagateLines, searchPuzzle, FILLED } from './engine.mjs';

const IN = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

interface Puzzle {
  width: number;
  height: number;
  rows: number[][];
  cols: number[][];
}

function readPuzzle(text: string): Puzzle {
  const lines = text.trim().split('\n');
  const [width, height] = lines[0]!.split(' ').map(Number);
  const clue = (s: string): number[] => {
    const t = s.trim();
    if (t === '0' || t === '') return [];
    return t.split(/\s+/).map(Number);
  };
  const rows: number[][] = [];
  for (let y = 0; y < height!; y++) rows.push(clue(lines[1 + y]!));
  const cols: number[][] = [];
  for (let x = 0; x < width!; x++) cols.push(clue(lines[1 + height! + x]!));
  return { width: width!, height: height!, rows, cols };
}

const AREA_FACTOR = 60;
const MIN_BUDGET = 6000;
const MAX_BUDGET = 150000;
/** Puzzles at or below this area are the ones probing can finish: give them room. */
const SMALL_AREA = 2600;
/** Larger puzzles are not cracked by probing at any measured budget, so cap them. */
const BIG_BUDGET = 20000;

function budgetFor(area: number): number {
  if (area <= SMALL_AREA) return Math.max(MIN_BUDGET, Math.min(MAX_BUDGET, area * AREA_FACTOR));
  return BIG_BUDGET;
}

for (const id of readdirSync(IN).sort()) {
  let text = '';
  try {
    const p = readPuzzle(readFileSync(join(IN, id, 'puzzle.txt'), 'utf8'));
    const area = p.width * p.height;
    const budget = budgetFor(area);

    const result = searchPuzzle(buildPuzzle(p.width, p.height, p.rows, p.cols), {
      limit: 1,
      budget,
      probing: true,
    });

    let grid: Int8Array;
    if (result.solutions.length > 0) {
      grid = result.solutions[0]!;
    } else {
      // Budget spent without a solution: answer with what line propagation settled.
      grid = new Int8Array(area);
      propagateLines(buildPuzzle(p.width, p.height, p.rows, p.cols), grid, 5_000_000);
    }

    const out: string[] = [];
    for (let y = 0; y < p.height; y++) {
      let row = '';
      for (let x = 0; x < p.width; x++) row += grid[y * p.width + x] === FILLED ? '#' : '.';
      out.push(row);
    }
    text = out.join('\n') + '\n';
  } catch {
    text = '';
  }
  mkdirSync(join(OUT, id), { recursive: true });
  writeFileSync(join(OUT, id, 'solution.txt'), text);
}
