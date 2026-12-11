import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { LogOut, QrCode } from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { GameBoard } from './components/GameBoard';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { ShareQRCard, ShareQRModal } from './components/ShareQRPanel';
import { SheetsLedgerPanel } from './components/SheetsLedgerPanel';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/firebaseAuth';
import {
  evaluateBoard,
  getBestBotMove,
  getWinningLineLabel,
} from './lib/gameLogic';
import {
  appendMatchesToSheet,
  clearSheetDataRows,
  computePlayerStandings,
  createMatchSpreadsheet,
  extractSpreadsheetId,
  fetchSpreadsheetInfo,
  readSheetRows,
  SheetsApiError,
} from './lib/googleSheets';
import { playDrawTone, playMoveTone, playWinChime } from './lib/soundFx';
import type {
  CellValue,
  GameMode,
  Mark,
  MatchRecord,
  SheetRowData,
  SpreadsheetInfo,
} from './types/game';

const SAVED_SHEET_STORAGE_KEY = 'ttt_connected_spreadsheet_id';
const SAVED_TAB_STORAGE_KEY = 'ttt_connected_sheet_tab';

type PendingConfirmAction =
  | { type: 'CREATE_SHEET'; title: string }
  | { type: 'APPEND_MATCHES'; matches: MatchRecord[] }
  | { type: 'CLEAR_SHEET' };

const EMPTY_BOARD: CellValue[] = Array(9).fill(null);

function getInitialUrlPreset(): {
  mode: GameMode;
  playerX: string;
  playerO: string;
} {
  if (typeof window === 'undefined') {
    return { mode: 'pvp', playerX: 'Player 1', playerO: 'Player 2' };
  }
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode') === 'bot' ? 'bot' : 'pvp';
  const px = params.get('px')?.trim().slice(0, 28) || 'Player 1';
  const po =
    params.get('po')?.trim().slice(0, 28) ||
    (modeParam === 'bot' ? 'Computer' : 'Player 2');
  return { mode: modeParam, playerX: px, playerO: po };
}

export default function App() {
  const initialPreset = useMemo(() => getInitialUrlPreset(), []);

  // Game state
  const [board, setBoard] = useState<CellValue[]>(EMPTY_BOARD);
  const [turn, setTurn] = useState<Mark>('X');
  const [mode, setMode] = useState<GameMode>(initialPreset.mode);
  const [playerXName, setPlayerXName] = useState(initialPreset.playerX);
  const [playerOName, setPlayerOName] = useState(initialPreset.playerO);
  const [seriesScore, setSeriesScore] = useState({ xWins: 0, oWins: 0, draws: 0 });
  const [sessionMatches, setSessionMatches] = useState<MatchRecord[]>([]);
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  // Auth state
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [pendingUserLabel, setPendingUserLabel] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Google Sheets state
  const [spreadsheetInfo, setSpreadsheetInfo] = useState<SpreadsheetInfo | null>(null);
  const [selectedSheetTitle, setSelectedSheetTitle] = useState('');
  const [sheetRows, setSheetRows] = useState<SheetRowData[]>([]);
  const [isSheetEmpty, setIsSheetEmpty] = useState(false);
  const [isLoadingSheet, setIsLoadingSheet] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);

  // Confirmation modal state for mutating Google Sheets API calls
  const [confirmAction, setConfirmAction] = useState<PendingConfirmAction | null>(null);
  const [isSubmittingMutation, setIsSubmittingMutation] = useState(false);

  const matchCounterRef = useRef(1);
  const recordedBoardRef = useRef<boolean>(false);

  const result = useMemo(() => evaluateBoard(board), [board]);
  const standings = useMemo(() => computePlayerStandings(sheetRows), [sheetRows]);
  const lastMatch = sessionMatches[0] ?? null;

  const loadSheetData = useCallback(
    async (token: string, spreadsheetId: string, preferredTab?: string) => {
      setIsLoadingSheet(true);
      setSheetError(null);
      try {
        const info = await fetchSpreadsheetInfo(token, spreadsheetId);
        if (info.sheets.length === 0) {
          throw new Error('This spreadsheet has no worksheet tabs.');
        }

        const tabExists = preferredTab && info.sheets.some((s) => s.title === preferredTab);
        const activeTab = tabExists ? preferredTab! : info.sheets[0].title;

        setSpreadsheetInfo(info);
        setSelectedSheetTitle(activeTab);
        localStorage.setItem(SAVED_SHEET_STORAGE_KEY, info.spreadsheetId);
        localStorage.setItem(SAVED_TAB_STORAGE_KEY, activeTab);

        const data = await readSheetRows(token, info.spreadsheetId, activeTab);
        setSheetRows(data.rows);
        setIsSheetEmpty(data.isEmpty);

        const maxNum = data.rows.reduce((max, r) => {
          const parsed = Number.parseInt(r.matchNumber, 10);
          return Number.isFinite(parsed) && parsed > max ? parsed : max;
        }, 0);
        matchCounterRef.current = Math.max(matchCounterRef.current, maxNum + 1);
      } catch (err) {
        if (err instanceof SheetsApiError && err.status === 401) {
          clearAccessToken();
          setNeedsAuth(true);
          setSheetError('Your Google session expired. Please sign in again.');
          return;
        }
        setSheetError(
          err instanceof Error ? err.message : 'Could not load spreadsheet data.'
        );
      } finally {
        setIsLoadingSheet(false);
      }
    },
    []
  );

  // Initialize Firebase auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setPendingUserLabel(null);
        setNeedsAuth(false);
        const savedId = localStorage.getItem(SAVED_SHEET_STORAGE_KEY);
        const savedTab = localStorage.getItem(SAVED_TAB_STORAGE_KEY) || undefined;
        if (savedId) {
          loadSheetData(token, savedId, savedTab);
        }
      },
      (currentUser) => {
        setUser(null);
        setPendingUserLabel(currentUser?.displayName || currentUser?.email || null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, [loadSheetData]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const signed = await googleSignIn();
      setUser(signed.user);
      setPendingUserLabel(null);
      setNeedsAuth(false);
      const savedId = localStorage.getItem(SAVED_SHEET_STORAGE_KEY);
      const savedTab = localStorage.getItem(SAVED_TAB_STORAGE_KEY) || undefined;
      if (savedId) {
        await loadSheetData(signed.accessToken, savedId, savedTab);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In did not complete.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setPendingUserLabel(null);
    setNeedsAuth(true);
    setSpreadsheetInfo(null);
    setSheetRows([]);
  };

  // Record finished round once into session state
  useEffect(() => {
    if (!result) {
      recordedBoardRef.current = false;
      return;
    }
    if (recordedBoardRef.current) return;
    recordedBoardRef.current = true;

    const effectiveX = playerXName.trim() || 'Player X';
    const effectiveO =
      mode === 'bot' ? playerOName.trim() || 'Computer' : playerOName.trim() || 'Player O';

    if (result.winner === 'X') {
      playWinChime(muted);
      setSeriesScore((s) => ({ ...s, xWins: s.xWins + 1 }));
    } else if (result.winner === 'O') {
      playWinChime(muted);
      setSeriesScore((s) => ({ ...s, oWins: s.oWins + 1 }));
    } else {
      playDrawTone(muted);
      setSeriesScore((s) => ({ ...s, draws: s.draws + 1 }));
    }

    const totalMoves = board.filter(Boolean).length;
    const nowFormatted = new Date().toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

    const newMatch: MatchRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      matchNumber: matchCounterRef.current++,
      playedAt: nowFormatted,
      playerX: effectiveX,
      playerO: effectiveO,
      winnerName:
        result.winner === 'DRAW'
          ? 'Draw'
          : result.winner === 'X'
            ? effectiveX
            : effectiveO,
      outcomeLabel:
        result.winner === 'DRAW' ? 'Draw' : result.winner === 'X' ? 'X Win' : 'O Win',
      outcome:
        result.winner === 'DRAW' ? 'DRAW' : result.winner === 'X' ? 'X_WIN' : 'O_WIN',
      totalMoves,
      winningLineLabel: getWinningLineLabel(result.line),
      syncedToSheet: false,
    };

    setSessionMatches((prev) => [newMatch, ...prev]);
  }, [result, board, mode, playerXName, playerOName, muted]);

  // Bot move effect when playing vs Computer
  useEffect(() => {
    if (mode !== 'bot' || turn !== 'O' || result) {
      setIsBotThinking(false);
      return;
    }

    setIsBotThinking(true);
    const timer = window.setTimeout(() => {
      const moveIdx = getBestBotMove(board, 'O');
      if (moveIdx !== null) {
        setBoard((prev) => {
          if (prev[moveIdx] !== null) return prev;
          const next = [...prev];
          next[moveIdx] = 'O';
          return next;
        });
        playMoveTone('O', muted);
        setTurn('X');
      }
      setIsBotThinking(false);
    }, 550);

    return () => {
      window.clearTimeout(timer);
    };
  }, [mode, turn, result, board, muted]);

  const handleCellClick = (index: number) => {
    if (board[index] !== null || result || isBotThinking) return;
    const nextBoard = [...board];
    nextBoard[index] = turn;
    setBoard(nextBoard);
    playMoveTone(turn, muted);
    setTurn(turn === 'X' ? 'O' : 'X');
  };

  const handleModeChange = (nextMode: GameMode) => {
    setMode(nextMode);
    setBoard(EMPTY_BOARD);
    setTurn('X');
    setIsBotThinking(false);
    if (nextMode === 'bot' && (playerOName === 'Player 2' || !playerOName.trim())) {
      setPlayerOName('Computer');
    } else if (nextMode === 'pvp' && playerOName === 'Computer') {
      setPlayerOName('Player 2');
    }
  };

  const handleSwapPlayers = () => {
    setPlayerXName(playerOName);
    setPlayerOName(playerXName);
  };

  const handleNewRound = () => {
    setBoard(EMPTY_BOARD);
    setTurn('X');
    setIsBotThinking(false);
  };

  const handleResetSeries = () => {
    setSeriesScore({ xWins: 0, oWins: 0, draws: 0 });
    setBoard(EMPTY_BOARD);
    setTurn('X');
    setIsBotThinking(false);
  };

  const handleConnectExistingSheet = async (urlOrId: string) => {
    const id = extractSpreadsheetId(urlOrId);
    if (!id) {
      throw new Error('Could not find a valid Google Spreadsheet ID in that link.');
    }
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      throw new Error('Please sign in with Google first.');
    }
    await loadSheetData(token, id);
  };

  const handleSelectSheetTab = async (tabTitle: string) => {
    if (!spreadsheetInfo) return;
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setSelectedSheetTitle(tabTitle);
    localStorage.setItem(SAVED_TAB_STORAGE_KEY, tabTitle);
    setIsLoadingSheet(true);
    setSheetError(null);
    try {
      const data = await readSheetRows(token, spreadsheetInfo.spreadsheetId, tabTitle);
      setSheetRows(data.rows);
      setIsSheetEmpty(data.isEmpty);
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Failed to load tab.');
    } finally {
      setIsLoadingSheet(false);
    }
  };

  const handleRefreshSheet = async () => {
    if (!spreadsheetInfo) return;
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    await loadSheetData(token, spreadsheetInfo.spreadsheetId, selectedSheetTitle);
  };

  const handleDisconnectSheet = () => {
    localStorage.removeItem(SAVED_SHEET_STORAGE_KEY);
    localStorage.removeItem(SAVED_TAB_STORAGE_KEY);
    setSpreadsheetInfo(null);
    setSelectedSheetTitle('');
    setSheetRows([]);
    setSheetError(null);
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    const token = await getAccessToken();
    if (!token) {
      setConfirmAction(null);
      setNeedsAuth(true);
      return;
    }

    setIsSubmittingMutation(true);
    setSheetError(null);
    try {
      if (confirmAction.type === 'CREATE_SHEET') {
        const created = await createMatchSpreadsheet(token, confirmAction.title);
        setSpreadsheetInfo(created);
        const firstTab = created.sheets[0]?.title || 'Match Results';
        setSelectedSheetTitle(firstTab);
        localStorage.setItem(SAVED_SHEET_STORAGE_KEY, created.spreadsheetId);
        localStorage.setItem(SAVED_TAB_STORAGE_KEY, firstTab);
        setSheetRows([]);
        setIsSheetEmpty(false);
      } else if (confirmAction.type === 'APPEND_MATCHES') {
        if (!spreadsheetInfo) return;
        const chronological = [...confirmAction.matches].reverse();
        await appendMatchesToSheet(
          token,
          spreadsheetInfo.spreadsheetId,
          selectedSheetTitle,
          chronological,
          isSheetEmpty
        );
        const savedIds = new Set(chronological.map((m) => m.id));
        setSessionMatches((prev) =>
          prev.map((m) => (savedIds.has(m.id) ? { ...m, syncedToSheet: true } : m))
        );
        await loadSheetData(token, spreadsheetInfo.spreadsheetId, selectedSheetTitle);
      } else if (confirmAction.type === 'CLEAR_SHEET') {
        if (!spreadsheetInfo) return;
        await clearSheetDataRows(token, spreadsheetInfo.spreadsheetId, selectedSheetTitle);
        await loadSheetData(token, spreadsheetInfo.spreadsheetId, selectedSheetTitle);
      }
      setConfirmAction(null);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        clearAccessToken();
        setNeedsAuth(true);
      }
      setSheetError(
        err instanceof Error ? err.message : 'Google Sheets update failed. Please try again.'
      );
      setConfirmAction(null);
    } finally {
      setIsSubmittingMutation(false);
    }
  };

  const confirmModalProps = useMemo(() => {
    if (!confirmAction) return null;
    if (confirmAction.type === 'CREATE_SHEET') {
      return {
        title: 'Create New Google Sheet?',
        targetLabel: 'Google Sheets · New Spreadsheet',
        description: `This will create a new Google Sheet named "${confirmAction.title}" in your Google account with a formatted "Match Results" header row.`,
        details: [
          { label: 'Spreadsheet Title', value: confirmAction.title },
          { label: 'Initial Tab', value: 'Match Results' },
          { label: 'Columns', value: 'Match #, Played At, Player X, Player O, Winner, Outcome, Moves' },
        ],
        confirmLabel: 'Create Sheet',
        destructive: false,
      };
    }
    if (confirmAction.type === 'APPEND_MATCHES') {
      const count = confirmAction.matches.length;
      const first = confirmAction.matches[0];
      return {
        title:
          count === 1
            ? 'Save Match Result to Google Sheets?'
            : `Save ${count} Match Results to Google Sheets?`,
        targetLabel: `${spreadsheetInfo?.title ?? 'Google Sheet'} · Tab: ${selectedSheetTitle}`,
        description:
          count === 1
            ? `This will append 1 new match row to "${selectedSheetTitle}" in your Google Sheet.`
            : `This will append ${count} match rows to "${selectedSheetTitle}" in your Google Sheet.`,
        details:
          count === 1 && first
            ? [
                { label: 'Matchup', value: `${first.playerX} (X) vs ${first.playerO} (O)` },
                { label: 'Winner', value: first.winnerName },
                { label: 'Outcome', value: `${first.outcomeLabel} (${first.totalMoves} moves)` },
                { label: 'Timestamp', value: first.playedAt },
              ]
            : [
                { label: 'Rows to Append', value: `${count} matches` },
                { label: 'Target Sheet Tab', value: selectedSheetTitle },
              ],
        confirmLabel: count === 1 ? 'Save Row' : `Save ${count} Rows`,
        destructive: false,
      };
    }
    return {
      title: 'Clear All Match Rows from Sheet?',
      targetLabel: `${spreadsheetInfo?.title ?? 'Google Sheet'} · Tab: ${selectedSheetTitle}`,
      description: `This will permanently clear ${sheetRows.length} match row(s) from "${selectedSheetTitle}" (cells A2:H1000) while keeping the header row intact. This cannot be undone from the app.`,
      details: [
        { label: 'Rows Affected', value: `${sheetRows.length} data rows` },
        { label: 'Range', value: `${selectedSheetTitle}!A2:H1000` },
      ],
      confirmLabel: 'Clear Rows',
      destructive: true,
    };
  }, [confirmAction, spreadsheetInfo, selectedSheetTitle, sheetRows.length]);

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-slate-900">
      {/* Strict 3-Zone Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-6 py-3.5 lg:px-10">
          {/* Zone 1: Single-line Brand Title */}
          <a
            href="#arena"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Tic-Tac-Toe Ledger
          </a>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex"
          >
            <a
              href="#arena"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Game Board
            </a>
            <a
              href="#ledger"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Google Sheet
            </a>
            <a
              href="#standings"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Standings
            </a>
            <a
              href="#share"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Share QR
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {needsAuth ? (
              <GoogleSignInButton
                onClick={handleLogin}
                disabled={isLoggingIn}
                label={isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
              />
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
              >
                <span className="max-w-[140px] truncate">
                  {user?.displayName || user?.email || 'Account'}
                </span>
                <LogOut className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1320px] px-6 py-8 lg:px-10">
        {/* Compact Hero Header */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              Play X &amp; O and track every match in Google Sheets
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Enter player names, play rounds head-to-head or against the computer, and save
              results directly to a live Google Sheet.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              <QrCode className="h-4 w-4 text-blue-600" aria-hidden="true" />
              <span>Share Phone QR</span>
            </button>
          </div>
        </div>

        {/* 2-Column Workspace Split */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <GameBoard
              board={board}
              turn={turn}
              mode={mode}
              playerXName={playerXName}
              playerOName={playerOName}
              result={result}
              isBotThinking={isBotThinking}
              muted={muted}
              seriesScore={seriesScore}
              lastMatch={lastMatch}
              canSaveToSheet={!needsAuth && Boolean(spreadsheetInfo)}
              onCellClick={handleCellClick}
              onModeChange={handleModeChange}
              onPlayerXNameChange={setPlayerXName}
              onPlayerONameChange={setPlayerOName}
              onSwapPlayers={handleSwapPlayers}
              onNewRound={handleNewRound}
              onResetSeries={handleResetSeries}
              onToggleMute={() => setMuted((m) => !m)}
              onSaveLastMatch={(match) =>
                setConfirmAction({ type: 'APPEND_MATCHES', matches: [match] })
              }
              onOpenShareQR={() => setShareModalOpen(true)}
            />
          </div>

          <div className="lg:col-span-7">
            <SheetsLedgerPanel
              needsAuth={needsAuth}
              isLoggingIn={isLoggingIn}
              authUserLabel={pendingUserLabel}
              authError={authError}
              spreadsheetInfo={spreadsheetInfo}
              selectedSheetTitle={selectedSheetTitle}
              sheetRows={sheetRows}
              standings={standings}
              sessionMatches={sessionMatches}
              isLoadingSheet={isLoadingSheet}
              sheetError={sheetError}
              onLogin={handleLogin}
              onSelectSheetTab={handleSelectSheetTab}
              onRefreshSheet={handleRefreshSheet}
              onDisconnectSheet={handleDisconnectSheet}
              onRequestCreateSheet={(title) =>
                setConfirmAction({ type: 'CREATE_SHEET', title })
              }
              onConnectExistingSheet={handleConnectExistingSheet}
              onRequestSaveMatches={(matches) =>
                setConfirmAction({ type: 'APPEND_MATCHES', matches })
              }
              onRequestClearSheet={() => setConfirmAction({ type: 'CLEAR_SHEET' })}
            />
          </div>
        </div>

        {/* Phone QR Share Section */}
        <div className="mt-8">
          <ShareQRCard
            playerXName={playerXName}
            playerOName={playerOName}
            mode={mode}
            onExpandModal={() => setShareModalOpen(true)}
          />
        </div>

        {/* Simple How It Works Section */}
        <section
          id="guide"
          aria-label="How It Works"
          className="mt-8 grid grid-cols-1 gap-6 border-t border-slate-200 pt-8 md:grid-cols-3"
        >
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              01. Enter Player Names
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Type names for Player X and Player O above the board, or switch to computer mode
              for solo matches.
            </p>
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              02. Connect Your Google Sheet
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Sign in with Google to create a brand-new results spreadsheet or link an existing
              Google Sheets URL.
            </p>
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              03. Save &amp; View Standings
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Confirm each match row before it is written, inspect live sheet rows, and review
              player win rates anytime.
            </p>
          </div>
        </section>
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-slate-500 lg:px-10">
          <span>Tic-Tac-Toe Sheets Ledger</span>
          <span>Match records are only written to Google Sheets after your confirmation.</span>
        </div>
      </footer>

      {confirmModalProps && (
        <ConfirmDialog
          open={Boolean(confirmAction)}
          title={confirmModalProps.title}
          targetLabel={confirmModalProps.targetLabel}
          description={confirmModalProps.description}
          details={confirmModalProps.details}
          confirmLabel={confirmModalProps.confirmLabel}
          destructive={confirmModalProps.destructive}
          isSubmitting={isSubmittingMutation}
          onConfirm={executeConfirmedAction}
          onCancel={() => setConfirmAction(null)}
        />
      )}

      <ShareQRModal
        open={shareModalOpen}
        playerXName={playerXName}
        playerOName={playerOName}
        mode={mode}
        onClose={() => setShareModalOpen(false)}
      />
    </div>
  );
}
