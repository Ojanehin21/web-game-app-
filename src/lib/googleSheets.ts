import type {
  MatchRecord,
  PlayerStanding,
  SheetRowData,
  SpreadsheetInfo,
} from '../types/game';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const EXPECTED_HEADERS = [
  'Match #',
  'Played At',
  'Player X',
  'Player O',
  'Winner',
  'Outcome',
  'Moves',
  'Winning Line',
];

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

export function extractSpreadsheetId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

async function parseGoogleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Google Sheets request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error?.message) {
        message = body.error.message;
      }
    } catch {
      // ignore json parse errors
    }
    throw new SheetsApiError(message, res.status);
  }
  return res.json() as Promise<T>;
}

export async function fetchSpreadsheetInfo(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetInfo> {
  const fields =
    'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,index)';
  const res = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=${encodeURIComponent(fields)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const data = await parseGoogleResponse<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: { sheetId?: number; title?: string; index?: number };
    }>;
  }>(res);

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheets: (data.sheets || [])
      .map((s) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title || 'Sheet',
        index: s.properties?.index ?? 0,
      }))
      .sort((a, b) => a.index - b.index),
  };
}

export async function createMatchSpreadsheet(
  accessToken: string,
  spreadsheetTitle = 'Tic-Tac-Toe Match Results'
): Promise<SpreadsheetInfo> {
  const res = await fetch(SHEETS_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: spreadsheetTitle,
      },
      sheets: [
        {
          properties: {
            title: 'Match Results',
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const created = await parseGoogleResponse<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: { sheetId?: number; title?: string; index?: number };
    }>;
  }>(res);

  const tabTitle = created.sheets?.[0]?.properties?.title || 'Match Results';
  const sheetId = created.sheets?.[0]?.properties?.sheetId ?? 0;

  // Initialize header row
  await writeHeaderRow(accessToken, created.spreadsheetId, tabTitle);

  // Format header row cleanly with bold text and light slate fill
  await fetch(`${SHEETS_API_BASE}/${encodeURIComponent(created.spreadsheetId)}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        {
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: 0,
              endRowIndex: 1,
              startColumnIndex: 0,
              endColumnIndex: EXPECTED_HEADERS.length,
            },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.94, green: 0.96, blue: 0.98 },
                textFormat: {
                  bold: true,
                  foregroundColor: { red: 0.06, green: 0.09, blue: 0.16 },
                },
              },
            },
            fields: 'userEnteredFormat(backgroundColor,textFormat)',
          },
        },
      ],
    }),
  });

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title || spreadsheetTitle,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    sheets: [
      {
        sheetId,
        title: tabTitle,
        index: 0,
      },
    ],
  };
}

function formatA1Range(sheetTitle: string, range: string): string {
  const escapedTitle = sheetTitle.replace(/'/g, "''");
  return `'${escapedTitle}'!${range}`;
}

export async function readSheetRows(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<{ headers: string[]; rows: SheetRowData[]; isEmpty: boolean }> {
  const range = formatA1Range(sheetTitle, 'A1:H500');
  const res = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const data = await parseGoogleResponse<{ values?: string[][] }>(res);
  const values = data.values || [];

  if (values.length === 0) {
    return { headers: [], rows: [], isEmpty: true };
  }

  const firstRow = values[0] || [];
  const hasHeader =
    firstRow[0]?.toLowerCase().includes('match') ||
    firstRow[2]?.toLowerCase().includes('player');

  const headers = hasHeader ? firstRow : EXPECTED_HEADERS;
  const dataRows = hasHeader ? values.slice(1) : values;

  const rows: SheetRowData[] = dataRows
    .filter((r) => r.some((cell) => cell !== undefined && String(cell).trim() !== ''))
    .map((r, idx) => ({
      rowNumber: (hasHeader ? 2 : 1) + idx,
      matchNumber: r[0] ?? String(idx + 1),
      playedAt: r[1] ?? '',
      playerX: r[2] ?? '',
      playerO: r[3] ?? '',
      winner: r[4] ?? '',
      outcome: r[5] ?? '',
      totalMoves: r[6] ?? '',
      winningLine: r[7] ?? '',
    }));

  return { headers, rows, isEmpty: false };
}

export async function writeHeaderRow(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<void> {
  const range = formatA1Range(sheetTitle, 'A1:H1');
  const res = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      range
    )}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [EXPECTED_HEADERS],
      }),
    }
  );
  await parseGoogleResponse(res);
}

export async function appendMatchesToSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  matches: MatchRecord[],
  needsHeader: boolean
): Promise<void> {
  if (needsHeader) {
    await writeHeaderRow(accessToken, spreadsheetId, sheetTitle);
  }

  const rowsToAppend = matches.map((m) => [
    m.matchNumber,
    m.playedAt,
    m.playerX,
    m.playerO,
    m.winnerName,
    m.outcomeLabel,
    m.totalMoves,
    m.winningLineLabel,
  ]);

  const range = formatA1Range(sheetTitle, 'A:H');
  const res = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      range
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        majorDimension: 'ROWS',
        values: rowsToAppend,
      }),
    }
  );

  await parseGoogleResponse(res);
}

export async function clearSheetDataRows(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<void> {
  const range = formatA1Range(sheetTitle, 'A2:H1000');
  const res = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      range
    )}:clear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  await parseGoogleResponse(res);
}

export function computePlayerStandings(rows: SheetRowData[]): PlayerStanding[] {
  const map = new Map<string, { wins: number; draws: number; losses: number }>();

  const ensurePlayer = (name: string) => {
    const clean = name.trim();
    if (!clean) return null;
    if (!map.has(clean)) {
      map.set(clean, { wins: 0, draws: 0, losses: 0 });
    }
    return map.get(clean)!;
  };

  for (const row of rows) {
    const pX = ensurePlayer(row.playerX);
    const pO = ensurePlayer(row.playerO);
    if (!pX || !pO) continue;

    const outcomeNorm = row.outcome.toLowerCase();
    const winnerNorm = row.winner.trim().toLowerCase();

    if (outcomeNorm.includes('draw') || winnerNorm === 'draw' || winnerNorm === 'tie') {
      pX.draws += 1;
      pO.draws += 1;
    } else if (
      outcomeNorm.includes('x win') ||
      winnerNorm === row.playerX.trim().toLowerCase()
    ) {
      pX.wins += 1;
      pO.losses += 1;
    } else if (
      outcomeNorm.includes('o win') ||
      winnerNorm === row.playerO.trim().toLowerCase()
    ) {
      pO.wins += 1;
      pX.losses += 1;
    }
  }

  return Array.from(map.entries())
    .map(([name, stats]) => {
      const played = stats.wins + stats.draws + stats.losses;
      return {
        name,
        played,
        wins: stats.wins,
        draws: stats.draws,
        losses: stats.losses,
        winRate: played > 0 ? Math.round((stats.wins / played) * 100) : 0,
      };
    })
    .sort((a, b) => b.wins - a.wins || b.winRate - a.winRate || a.name.localeCompare(b.name));
}
