import type { CellValue, Mark, WinningResult } from '../types/game';

export const WINNING_LINES: Array<{
  cells: [number, number, number];
  label: string;
  coords: { x1: number; y1: number; x2: number; y2: number };
}> = [
  { cells: [0, 1, 2], label: 'Top Row', coords: { x1: 12, y1: 16.66, x2: 88, y2: 16.66 } },
  { cells: [3, 4, 5], label: 'Middle Row', coords: { x1: 12, y1: 50, x2: 88, y2: 50 } },
  { cells: [6, 7, 8], label: 'Bottom Row', coords: { x1: 12, y1: 83.33, x2: 88, y2: 83.33 } },
  { cells: [0, 3, 6], label: 'Left Column', coords: { x1: 16.66, y1: 12, x2: 16.66, y2: 88 } },
  { cells: [1, 4, 7], label: 'Center Column', coords: { x1: 50, y1: 12, x2: 50, y2: 88 } },
  { cells: [2, 5, 8], label: 'Right Column', coords: { x1: 83.33, y1: 12, x2: 83.33, y2: 88 } },
  { cells: [0, 4, 8], label: 'Main Diagonal', coords: { x1: 13, y1: 13, x2: 87, y2: 87 } },
  { cells: [2, 4, 6], label: 'Anti-Diagonal', coords: { x1: 87, y1: 13, x2: 13, y2: 87 } },
];

export function evaluateBoard(board: CellValue[]): WinningResult | null {
  for (const combo of WINNING_LINES) {
    const [a, b, c] = combo.cells;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return {
        winner: board[a] as Mark,
        line: combo.cells,
      };
    }
  }

  if (board.every((cell) => cell !== null)) {
    return {
      winner: 'DRAW',
      line: null,
    };
  }

  return null;
}

export function getWinningLineLabel(line: [number, number, number] | null): string {
  if (!line) return '—';
  const match = WINNING_LINES.find(
    (w) => w.cells[0] === line[0] && w.cells[1] === line[1] && w.cells[2] === line[2]
  );
  return match?.label ?? '—';
}

export function getWinningLineCoords(line: [number, number, number] | null) {
  if (!line) return null;
  return (
    WINNING_LINES.find(
      (w) => w.cells[0] === line[0] && w.cells[1] === line[1] && w.cells[2] === line[2]
    )?.coords ?? null
  );
}

function minimax(
  board: CellValue[],
  depth: number,
  isMaximizing: boolean,
  botMark: Mark,
  humanMark: Mark
): number {
  const result = evaluateBoard(board);
  if (result) {
    if (result.winner === botMark) return 10 - depth;
    if (result.winner === humanMark) return depth - 10;
    return 0;
  }

  if (isMaximizing) {
    let bestScore = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = botMark;
        bestScore = Math.max(bestScore, minimax(board, depth + 1, false, botMark, humanMark));
        board[i] = null;
      }
    }
    return bestScore;
  } else {
    let bestScore = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = humanMark;
        bestScore = Math.min(bestScore, minimax(board, depth + 1, true, botMark, humanMark));
        board[i] = null;
      }
    }
    return bestScore;
  }
}

export function getBestBotMove(board: CellValue[], botMark: Mark): number | null {
  const available: number[] = [];
  for (let i = 0; i < 9; i++) {
    if (board[i] === null) available.push(i);
  }
  if (available.length === 0) return null;

  // On completely empty board, pick center or a corner for variety
  if (available.length === 9) {
    const openings = [0, 2, 4, 6, 8];
    return openings[Math.floor(Math.random() * openings.length)];
  }

  const humanMark: Mark = botMark === 'X' ? 'O' : 'X';
  let bestScore = -Infinity;
  let bestMoves: number[] = [];

  const copy = [...board];
  for (const idx of available) {
    copy[idx] = botMark;
    const score = minimax(copy, 0, false, botMark, humanMark);
    copy[idx] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [idx];
    } else if (score === bestScore) {
      bestMoves.push(idx);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
