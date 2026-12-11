export type Mark = 'X' | 'O';
export type CellValue = Mark | null;
export type GameMode = 'pvp' | 'bot';
export type MatchOutcome = 'X_WIN' | 'O_WIN' | 'DRAW';

export interface WinningResult {
  winner: Mark | 'DRAW';
  line: [number, number, number] | null;
}

export interface MatchRecord {
  id: string;
  matchNumber: number;
  playedAt: string;
  playerX: string;
  playerO: string;
  winnerName: string;
  outcomeLabel: string;
  outcome: MatchOutcome;
  totalMoves: number;
  winningLineLabel: string;
  syncedToSheet: boolean;
}

export interface SheetTab {
  sheetId: number;
  title: string;
  index: number;
}

export interface SpreadsheetInfo {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTab[];
}

export interface SheetRowData {
  rowNumber: number;
  matchNumber: string;
  playedAt: string;
  playerX: string;
  playerO: string;
  winner: string;
  outcome: string;
  totalMoves: string;
  winningLine: string;
}

export interface PlayerStanding {
  name: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
}
