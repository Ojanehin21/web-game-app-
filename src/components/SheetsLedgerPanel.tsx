import { useMemo, useState } from 'react';
import {
  ExternalLink,
  FilePlus2,
  FileSpreadsheet,
  Link2,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import type {
  MatchRecord,
  PlayerStanding,
  SheetRowData,
  SpreadsheetInfo,
} from '../types/game';
import { GoogleSignInButton } from './GoogleSignInButton';

type LedgerTab = 'sheet' | 'standings' | 'session';

interface SheetsLedgerPanelProps {
  needsAuth: boolean;
  isLoggingIn: boolean;
  authUserLabel: string | null;
  authError: string | null;
  spreadsheetInfo: SpreadsheetInfo | null;
  selectedSheetTitle: string;
  sheetRows: SheetRowData[];
  standings: PlayerStanding[];
  sessionMatches: MatchRecord[];
  isLoadingSheet: boolean;
  sheetError: string | null;
  onLogin: () => void;
  onSelectSheetTab: (tabTitle: string) => void;
  onRefreshSheet: () => void;
  onDisconnectSheet: () => void;
  onRequestCreateSheet: (title: string) => void;
  onConnectExistingSheet: (urlOrId: string) => Promise<void>;
  onRequestSaveMatches: (matches: MatchRecord[]) => void;
  onRequestClearSheet: () => void;
}

export function SheetsLedgerPanel({
  needsAuth,
  isLoggingIn,
  authUserLabel,
  authError,
  spreadsheetInfo,
  selectedSheetTitle,
  sheetRows,
  standings,
  sessionMatches,
  isLoadingSheet,
  sheetError,
  onLogin,
  onSelectSheetTab,
  onRefreshSheet,
  onDisconnectSheet,
  onRequestCreateSheet,
  onConnectExistingSheet,
  onRequestSaveMatches,
  onRequestClearSheet,
}: SheetsLedgerPanelProps) {
  const [activeTab, setActiveTab] = useState<LedgerTab>('sheet');
  const [newSheetTitle, setNewSheetTitle] = useState('Tic-Tac-Toe Match Results');
  const [existingUrlInput, setExistingUrlInput] = useState('');
  const [isConnectingExisting, setIsConnectingExisting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const unsavedMatches = useMemo(
    () => sessionMatches.filter((m) => !m.syncedToSheet),
    [sessionMatches]
  );

  const filteredSheetRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sheetRows;
    return sheetRows.filter(
      (r) =>
        r.playerX.toLowerCase().includes(q) ||
        r.playerO.toLowerCase().includes(q) ||
        r.winner.toLowerCase().includes(q)
    );
  }, [sheetRows, searchQuery]);

  const filteredStandings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return standings;
    return standings.filter((s) => s.name.toLowerCase().includes(q));
  }, [standings, searchQuery]);

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnectError(null);
    if (!existingUrlInput.trim()) {
      setConnectError('Paste a Google Sheets URL or spreadsheet ID.');
      return;
    }
    setIsConnectingExisting(true);
    try {
      await onConnectExistingSheet(existingUrlInput);
      setExistingUrlInput('');
    } catch (err) {
      setConnectError(
        err instanceof Error ? err.message : 'Unable to open that spreadsheet.'
      );
    } finally {
      setIsConnectingExisting(false);
    }
  };

  return (
    <section
      id="ledger"
      aria-label="Google Sheets Match Ledger"
      className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Google Sheets Match Ledger
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Save player match results and track live standings directly in your Google Sheet.
          </p>
        </div>

        {!needsAuth && spreadsheetInfo && (
          <div className="flex items-center gap-2">
            <a
              href={spreadsheetInfo.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-600 whitespace-nowrap shrink-0"
            >
              <span>Open in Google Sheets</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        )}
      </div>

      {/* Unsaved Session Queue Banner */}
      {unsavedMatches.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
          <p className="text-xs font-medium text-amber-950">
            <span className="font-mono font-semibold tabular-nums">
              {unsavedMatches.length}
            </span>{' '}
            {unsavedMatches.length === 1 ? 'match' : 'matches'} played in this session not yet
            saved to Google Sheets.
          </p>
          {!needsAuth && spreadsheetInfo ? (
            <button
              type="button"
              onClick={() => onRequestSaveMatches(unsavedMatches)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-600 whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save Pending ({unsavedMatches.length})</span>
            </button>
          ) : (
            <span className="text-xs font-medium text-amber-800">
              {needsAuth ? 'Sign in below to save' : 'Connect a sheet below to save'}
            </span>
          )}
        </div>
      )}

      {/* Auth Gate or Spreadsheet Connection */}
      {needsAuth ? (
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-6">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-md">
              <div className="flex items-center gap-2 text-slate-900">
                <FileSpreadsheet className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                <h3 className="font-display text-base font-bold">
                  {authUserLabel
                    ? `Reconnect Google Sheets (${authUserLabel})`
                    : 'Connect your Google account'}
                </h3>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Sign in with Google to create a results spreadsheet, append new Tic-Tac-Toe
                outcomes, and view live standings from your Google Sheet.
              </p>
              {authError && (
                <p className="mt-2 text-xs font-medium text-rose-600" role="alert">
                  {authError}
                </p>
              )}
            </div>
            <div className="shrink-0">
              <GoogleSignInButton
                onClick={onLogin}
                disabled={isLoggingIn}
                label={isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
              />
            </div>
          </div>
        </div>
      ) : !spreadsheetInfo ? (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Option 1: Create New Google Sheet */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-5">
            <div className="flex items-center gap-2 text-slate-900">
              <FilePlus2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <h3 className="font-display text-base font-bold">Create New Sheet</h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Creates a formatted spreadsheet in your Google account with columns for Match #,
              Timestamp, Player X, Player O, Winner, Outcome, and Moves.
            </p>
            <div className="mt-4 space-y-2.5">
              <label htmlFor="new-sheet-title" className="block text-xs font-semibold text-slate-700">
                Spreadsheet Name
              </label>
              <input
                id="new-sheet-title"
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                placeholder="Tic-Tac-Toe Match Results"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
              <button
                type="button"
                onClick={() =>
                  onRequestCreateSheet(newSheetTitle.trim() || 'Tic-Tac-Toe Match Results')
                }
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-600"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span>Create Google Sheet</span>
              </button>
            </div>
          </div>

          {/* Option 2: Connect Existing Google Sheet */}
          <form
            onSubmit={handleConnectSubmit}
            className="rounded-xl border border-slate-200 bg-slate-50/60 p-5"
          >
            <div className="flex items-center gap-2 text-slate-900">
              <Link2 className="h-4 w-4 text-blue-600" aria-hidden="true" />
              <h3 className="font-display text-base font-bold">Connect Existing Sheet</h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Paste a Google Sheets link or spreadsheet ID to read existing match rows and append
              new results to any tab.
            </p>
            <div className="mt-4 space-y-2.5">
              <label htmlFor="existing-sheet-url" className="block text-xs font-semibold text-slate-700">
                Spreadsheet URL or ID
              </label>
              <input
                id="existing-sheet-url"
                type="text"
                value={existingUrlInput}
                onChange={(e) => setExistingUrlInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
              {connectError && (
                <p className="text-xs font-medium text-rose-600" role="alert">
                  {connectError}
                </p>
              )}
              <button
                type="submit"
                disabled={isConnectingExisting}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-60"
              >
                <Link2 className="h-4 w-4" aria-hidden="true" />
                <span>{isConnectingExisting ? 'Connecting...' : 'Connect Spreadsheet'}</span>
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Connected Spreadsheet Controls */
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-bold text-slate-900">
                {spreadsheetInfo.title}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                /
              </span>
              <label htmlFor="sheet-tab-select" className="sr-only">
                Select sheet tab
              </label>
              <select
                id="sheet-tab-select"
                value={selectedSheetTitle}
                onChange={(e) => onSelectSheetTab(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {spreadsheetInfo.sheets.map((tab) => (
                  <option key={tab.sheetId} value={tab.title}>
                    {tab.title}
                  </option>
                ))}
              </select>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {sheetRows.length} {sheetRows.length === 1 ? 'record' : 'records'} synced ·{' '}
              {standings.length} {standings.length === 1 ? 'player' : 'players'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefreshSheet}
              disabled={isLoadingSheet}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingSheet ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onDisconnectSheet}
              className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Switch Sheet
            </button>
          </div>
        </div>
      )}

      {/* Navigation Tabs + Search Filter */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('sheet')}
            className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'sheet'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sheet Rows ({sheetRows.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('standings')}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'standings'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Standings ({standings.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('session')}
            className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'session'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Session ({sessionMatches.length})
          </button>
        </div>

        {(activeTab === 'sheet' || activeTab === 'standings') && spreadsheetInfo && (
          <div className="relative w-full sm:w-52">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter player..."
              aria-label="Filter by player name"
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Error State */}
      {sheetError && (
        <div
          role="alert"
          className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          <span>{sheetError}</span>
          {spreadsheetInfo && (
            <button
              type="button"
              onClick={onRefreshSheet}
              className="font-semibold underline hover:no-underline whitespace-nowrap shrink-0"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Tab Content */}
      <div className="mt-4">
        {activeTab === 'sheet' && (
          <>
            {!spreadsheetInfo ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
                <FileSpreadsheet
                  className="mx-auto h-8 w-8 text-slate-300"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  No Google Sheet connected yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {needsAuth
                    ? 'Sign in with Google above to create or connect a results spreadsheet.'
                    : 'Create a new Google Sheet or paste an existing sheet link above.'}
                </p>
              </div>
            ) : isLoadingSheet ? (
              <div className="space-y-2 py-6" aria-busy="true">
                {[0, 1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-10 animate-pulse rounded-lg bg-slate-100"
                  />
                ))}
              </div>
            ) : filteredSheetRows.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  {sheetRows.length === 0
                    ? `No match results in "${selectedSheetTitle}" yet`
                    : 'No rows match that player filter'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {sheetRows.length === 0
                    ? 'Finish a round on the board and click Save to Google Sheets to add the first row.'
                    : 'Try clearing the player search filter.'}
                </p>
              </div>
            ) : (
              <div>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="px-3 py-2.5 font-semibold tabular-nums">#</th>
                        <th className="px-3 py-2.5 font-semibold">Player X</th>
                        <th className="px-3 py-2.5 font-semibold">Player O</th>
                        <th className="px-3 py-2.5 font-semibold">Winner</th>
                        <th className="px-3 py-2.5 font-semibold">Outcome</th>
                        <th className="px-3 py-2.5 text-right font-semibold tabular-nums">
                          Moves
                        </th>
                        <th className="px-3 py-2.5 font-semibold">Played At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredSheetRows.map((row) => {
                        const isDraw = row.outcome.toLowerCase().includes('draw');
                        const isXWin = row.outcome.toLowerCase().includes('x win');
                        return (
                          <tr
                            key={`${row.rowNumber}-${row.playedAt}`}
                            className="transition-colors hover:bg-slate-50/70"
                          >
                            <td className="px-3 py-2.5 font-mono text-slate-500 tabular-nums">
                              {row.matchNumber}
                            </td>
                            <td className="max-w-[130px] truncate px-3 py-2.5 font-medium text-slate-900">
                              {row.playerX}
                            </td>
                            <td className="max-w-[130px] truncate px-3 py-2.5 font-medium text-slate-900">
                              {row.playerO}
                            </td>
                            <td
                              className={`max-w-[130px] truncate px-3 py-2.5 font-semibold ${
                                isDraw
                                  ? 'text-slate-600'
                                  : isXWin
                                    ? 'text-rose-700'
                                    : 'text-blue-700'
                              }`}
                            >
                              {row.winner}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                              {row.outcome}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                              {row.totalMoves}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-slate-500 tabular-nums">
                              {row.playedAt}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 tabular-nums">
                    Showing {filteredSheetRows.length} of {sheetRows.length} rows from{' '}
                    <span className="font-medium text-slate-700">{selectedSheetTitle}</span>
                  </p>
                  <button
                    type="button"
                    onClick={onRequestClearSheet}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear Sheet Rows</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'standings' && (
          <div id="standings">
            {filteredStandings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
                <Trophy className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  No player standings available
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Standings are calculated automatically from the match rows in your connected
                  Google Sheet.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3 py-2.5 font-semibold">Rank</th>
                      <th className="px-3 py-2.5 font-semibold">Player</th>
                      <th className="px-3 py-2.5 text-right font-semibold tabular-nums">
                        Played
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold tabular-nums">
                        Wins
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold tabular-nums">
                        Draws
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold tabular-nums">
                        Losses
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold tabular-nums">
                        Win Rate
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredStandings.map((player, idx) => (
                      <tr key={player.name} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-mono text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-900">
                          {player.name}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                          {player.played}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                          {player.wins}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                          {player.draws}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                          {player.losses}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {player.winRate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'session' && (
          <div>
            {sessionMatches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No rounds completed yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Play a match on the left board to see session history here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {sessionMatches.map((match) => (
                  <div
                    key={match.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">
                        {match.playerX} (X) vs {match.playerO} (O)
                      </p>
                      <p className="mt-0.5 text-slate-500 tabular-nums">
                        {match.outcome === 'DRAW' ? 'Draw' : `${match.winnerName} won`} ·{' '}
                        {match.totalMoves} moves · {match.playedAt}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {match.syncedToSheet ? (
                        <span className="font-medium text-emerald-700">Saved to Sheet</span>
                      ) : !needsAuth && spreadsheetInfo ? (
                        <button
                          type="button"
                          onClick={() => onRequestSaveMatches([match])}
                          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                        >
                          <Upload className="h-3 w-3" aria-hidden="true" />
                          <span>Save Row</span>
                        </button>
                      ) : (
                        <span className="text-slate-500">Unsaved</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
