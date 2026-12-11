import { ArrowLeftRight, Bot, QrCode, RotateCcw, Users, Volume2, VolumeX, FileSpreadsheet, Play } from 'lucide-react';
import { motion } from 'motion/react';
import type { CellValue, GameMode, Mark, MatchRecord, WinningResult } from '../types/game';
import { getWinningLineCoords } from '../lib/gameLogic';

interface GameBoardProps {
  board: CellValue[];
  turn: Mark;
  mode: GameMode;
  playerXName: string;
  playerOName: string;
  result: WinningResult | null;
  isBotThinking: boolean;
  muted: boolean;
  seriesScore: { xWins: number; oWins: number; draws: number };
  lastMatch: MatchRecord | null;
  canSaveToSheet: boolean;
  onCellClick: (index: number) => void;
  onModeChange: (mode: GameMode) => void;
  onPlayerXNameChange: (name: string) => void;
  onPlayerONameChange: (name: string) => void;
  onSwapPlayers: () => void;
  onNewRound: () => void;
  onResetSeries: () => void;
  onToggleMute: () => void;
  onSaveLastMatch: (match: MatchRecord) => void;
  onOpenShareQR: () => void;
}

function MarkX({ ghost = false }: { ghost?: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`h-12 w-12 sm:h-14 sm:w-14 ${ghost ? 'text-rose-500/25' : 'text-rose-600'}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M16 16L48 48M48 16L16 48"
        stroke="currentColor"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MarkO({ ghost = false }: { ghost?: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`h-12 w-12 sm:h-14 sm:w-14 ${ghost ? 'text-blue-600/25' : 'text-blue-600'}`}
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="32"
        cy="32"
        r="17"
        stroke="currentColor"
        strokeWidth="6.5"
      />
    </svg>
  );
}

export function GameBoard({
  board,
  turn,
  mode,
  playerXName,
  playerOName,
  result,
  isBotThinking,
  muted,
  seriesScore,
  lastMatch,
  canSaveToSheet,
  onCellClick,
  onModeChange,
  onPlayerXNameChange,
  onPlayerONameChange,
  onSwapPlayers,
  onNewRound,
  onResetSeries,
  onToggleMute,
  onSaveLastMatch,
  onOpenShareQR,
}: GameBoardProps) {
  const effectiveX = playerXName.trim() || 'Player X';
  const effectiveO =
    mode === 'bot' ? playerOName.trim() || 'Computer' : playerOName.trim() || 'Player O';

  const lineCoords = result?.line ? getWinningLineCoords(result.line) : null;
  const winSet = new Set(result?.line ?? []);

  const turnStatusText = result
    ? result.winner === 'DRAW'
      ? 'Round ended in a draw'
      : `${result.winner === 'X' ? effectiveX : effectiveO} wins the round`
    : isBotThinking
      ? `${effectiveO} is thinking...`
      : `${turn === 'X' ? effectiveX : effectiveO}'s turn (${turn})`;

  return (
    <section
      id="arena"
      aria-label="Tic-Tac-Toe Game Arena"
      className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm"
    >
      {/* Top Toolbar: Mode Switch & Audio Control */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => onModeChange('pvp')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'pvp'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>2 Players</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange('bot')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'bot'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            <span>vs Computer</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenShareQR}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Phone QR</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
            )}
            <span>{muted ? 'Muted' : 'Sound On'}</span>
          </button>
          <button
            type="button"
            onClick={onResetSeries}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Score</span>
          </button>
        </div>
      </div>

      {/* Player Names Input Row */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <div>
          <label
            htmlFor="player-x-name"
            className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700"
          >
            <span>Player X</span>
            <span className="font-mono text-rose-600">Mark X</span>
          </label>
          <input
            id="player-x-name"
            type="text"
            maxLength={28}
            value={playerXName}
            onChange={(e) => onPlayerXNameChange(e.target.value)}
            placeholder="Enter Player X name"
            className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
              !result && turn === 'X'
                ? 'border-rose-300 ring-rose-100 focus:border-rose-500 focus:ring-rose-200'
                : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
            }`}
          />
        </div>

        <button
          type="button"
          onClick={onSwapPlayers}
          title="Swap Player X and Player O names"
          aria-label="Swap Player X and Player O names"
          className="inline-flex h-[42px] w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 sm:w-[42px]"
        >
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <div>
          <label
            htmlFor="player-o-name"
            className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700"
          >
            <span>{mode === 'bot' ? 'Computer (O)' : 'Player O'}</span>
            <span className="font-mono text-blue-600">Mark O</span>
          </label>
          <input
            id="player-o-name"
            type="text"
            maxLength={28}
            value={playerOName}
            onChange={(e) => onPlayerONameChange(e.target.value)}
            placeholder={mode === 'bot' ? 'Computer' : 'Enter Player O name'}
            className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
              !result && turn === 'O'
                ? 'border-blue-300 ring-blue-100 focus:border-blue-500 focus:ring-blue-200'
                : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'
            }`}
          />
        </div>
      </div>

      {/* Session Scoreboard */}
      <div className="mt-5 grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70">
        <div
          className={`px-4 py-3 text-center transition-colors ${
            !result && turn === 'X' ? 'bg-rose-50/70' : ''
          }`}
        >
          <p className="truncate text-xs font-medium text-slate-600">
            {effectiveX} (X)
          </p>
          <p className="mt-0.5 font-mono text-2xl font-semibold text-rose-600 tabular-nums">
            {seriesScore.xWins}
          </p>
        </div>
        <div className="px-4 py-3 text-center">
          <p className="text-xs font-medium text-slate-600">Draws</p>
          <p className="mt-0.5 font-mono text-2xl font-semibold text-slate-800 tabular-nums">
            {seriesScore.draws}
          </p>
        </div>
        <div
          className={`px-4 py-3 text-center transition-colors ${
            !result && turn === 'O' ? 'bg-blue-50/70' : ''
          }`}
        >
          <p className="truncate text-xs font-medium text-slate-600">
            {effectiveO} (O)
          </p>
          <p className="mt-0.5 font-mono text-2xl font-semibold text-blue-600 tabular-nums">
            {seriesScore.oWins}
          </p>
        </div>
      </div>

      {/* Turn / Status Line */}
      <div className="mt-5 flex items-center justify-between gap-3">
        <p
          aria-live="polite"
          className={`text-sm font-semibold ${
            result
              ? result.winner === 'X'
                ? 'text-rose-700'
                : result.winner === 'O'
                  ? 'text-blue-700'
                  : 'text-slate-800'
              : turn === 'X'
                ? 'text-rose-700'
                : 'text-blue-700'
          }`}
        >
          {turnStatusText}
        </p>
        <span className="text-xs text-slate-500 tabular-nums">
          Move {board.filter(Boolean).length} of 9
        </span>
      </div>

      {/* 3x3 Interactive Board */}
      <div className="relative mx-auto mt-4 w-full max-w-[360px]">
        <div
          role="grid"
          aria-label="Tic-Tac-Toe 3 by 3 board"
          className="grid grid-cols-3 gap-3 rounded-2xl bg-slate-100 p-3"
        >
          {board.map((cell, idx) => {
            const row = Math.floor(idx / 3) + 1;
            const col = (idx % 3) + 1;
            const isWinningCell = winSet.has(idx);
            const isPlayable = !cell && !result && !isBotThinking;

            return (
              <button
                key={idx}
                type="button"
                disabled={!isPlayable}
                onClick={() => onCellClick(idx)}
                aria-label={`Row ${row} Column ${col}, ${cell ? `marked ${cell}` : 'empty'}`}
                className={`group relative flex aspect-square min-h-[92px] sm:min-h-[100px] touch-manipulation items-center justify-center rounded-xl border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isWinningCell
                    ? result?.winner === 'X'
                      ? 'border-rose-300 bg-rose-50 shadow-sm'
                      : 'border-blue-300 bg-blue-50 shadow-sm'
                    : cell
                      ? 'border-slate-200 bg-white shadow-xs'
                      : isPlayable
                        ? 'cursor-pointer border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/90 active:scale-[0.98]'
                        : 'cursor-default border-slate-200/80 bg-white/80'
                }`}
              >
                {cell === 'X' && (
                  <motion.div
                    initial={{ scale: 0.65, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <MarkX />
                  </motion.div>
                )}
                {cell === 'O' && (
                  <motion.div
                    initial={{ scale: 0.65, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <MarkO />
                  </motion.div>
                )}
                {!cell && isPlayable && (
                  <span className="opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                    {turn === 'X' ? <MarkX ghost /> : <MarkO ghost />}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Winning Line Overlay */}
        {lineCoords && result?.winner !== 'DRAW' && (
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 h-full w-full p-3"
            aria-hidden="true"
          >
            <motion.line
              x1={lineCoords.x1}
              y1={lineCoords.y1}
              x2={lineCoords.x2}
              y2={lineCoords.y2}
              stroke={result?.winner === 'X' ? '#E11D48' : '#2563EB'}
              strokeWidth="2.8"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 0.9 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            />
          </svg>
        )}
      </div>

      {/* Round Actions / Result Callout */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        {result && lastMatch ? (
          <>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                {lastMatch.outcome === 'DRAW'
                  ? 'Draw Match Recorded'
                  : `${lastMatch.winnerName} Wins`}
              </p>
              <p className="text-xs text-slate-500">
                {lastMatch.syncedToSheet
                  ? 'Saved to Google Sheets'
                  : canSaveToSheet
                    ? 'Ready to save to Google Sheets'
                    : 'Stored in session · Connect Google Sheets to save'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {!lastMatch.syncedToSheet && canSaveToSheet && (
                <button
                  type="button"
                  onClick={() => onSaveLastMatch(lastMatch)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                  <span>Save to Google Sheets</span>
                </button>
              )}
              <button
                type="button"
                onClick={onNewRound}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Play Again</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-xs text-slate-500">
              Click any empty square to place <span className="font-semibold text-slate-700">{turn}</span>.
            </p>
            <button
              type="button"
              onClick={onNewRound}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Board</span>
            </button>
          </>
        )}
      </div>
    </section>
  );
}
