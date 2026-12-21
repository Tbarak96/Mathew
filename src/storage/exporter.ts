import { SCHEMA_VERSION, type AttemptEvent, type HistoryData, type SessionEvent } from './events';
import { isJournalEvent, type JournalEvent } from './journal';
import { SUPPORTED_SCHEMA_VERSIONS, migrateAttempt, migrateSession } from './migrate';

/**
 * Version of the export *file*. 1 and 2 followed the attempt schema; 3 (v0.5.0) adds `journal`.
 * Attempts and sessions inside a v3 file are attempt-schema v2.
 */
export const EXPORT_VERSION = 3 as const;
export const SUPPORTED_EXPORT_VERSIONS: readonly number[] = [...SUPPORTED_SCHEMA_VERSIONS, EXPORT_VERSION];

export interface ExportFile extends Required<HistoryData> {
  format: 'mathew-history';
  schemaVersion: typeof EXPORT_VERSION;
  appVersion: string;
  exportedAt: string;
}

export function toExportJson(data: HistoryData, appVersion: string, exportedAt: string): string {
  const file: ExportFile = {
    format: 'mathew-history',
    schemaVersion: EXPORT_VERSION,
    appVersion,
    exportedAt,
    sessions: [...data.sessions].sort(byKey('startedAt')),
    attempts: [...data.attempts].sort(byKey('ts')),
    journal: [...(data.journal ?? [])].sort(byKey('ts')),
  };
  return JSON.stringify(file, null, 2);
}

const byKey =
  <T, K extends keyof T>(k: K) =>
  (a: T, b: T): number =>
    a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0;

export type ImportResult = { ok: true; data: HistoryData } | { ok: false; error: string };

/** Parse and validate an export file. Older schema versions are migrated first. */
export function parseExportJson(text: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not valid JSON' };
  }
  if (!isObject(raw) || raw.format !== 'mathew-history')
    return { ok: false, error: 'not a Mathew export file' };
  if (!SUPPORTED_EXPORT_VERSIONS.includes(raw.schemaVersion as number))
    return { ok: false, error: `unsupported schema version ${String(raw.schemaVersion)}` };
  if (!Array.isArray(raw.attempts) || !Array.isArray(raw.sessions))
    return { ok: false, error: 'missing data' };
  const attempts: unknown[] = raw.attempts.map((a: unknown) => (isObject(a) ? migrateAttempt(a) : a));
  const sessions: unknown[] = raw.sessions.map((x: unknown) => (isObject(x) ? migrateSession(x) : x));
  const badAttempt = attempts.findIndex((a) => !isAttempt(a));
  if (badAttempt >= 0) return { ok: false, error: `invalid attempt at index ${badAttempt}` };
  const badSession = sessions.findIndex((x) => !isSession(x));
  if (badSession >= 0) return { ok: false, error: `invalid session at index ${badSession}` };
  let journal: unknown[] = [];
  if (raw.schemaVersion === EXPORT_VERSION) {
    if (!Array.isArray(raw.journal)) return { ok: false, error: 'missing journal' };
    journal = raw.journal;
    const badEntry = journal.findIndex((e) => !isJournalEvent(e));
    if (badEntry >= 0) return { ok: false, error: `invalid journal entry at index ${badEntry}` };
  }
  return {
    ok: true,
    data: {
      attempts: attempts as AttemptEvent[],
      sessions: sessions as SessionEvent[],
      journal: journal as JournalEvent[],
    },
  };
}

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

const MODES = ['practice', 'diagnostic'];
const DEVICES = ['desktop', 'mobile'];
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string');

function isAttempt(x: unknown): x is AttemptEvent {
  return (
    isObject(x) &&
    x.schemaVersion === SCHEMA_VERSION &&
    MODES.includes(x.mode as string) &&
    DEVICES.includes(x.device as string) &&
    typeof x.appVersion === 'string' &&
    isFiniteNumber(x.hintsUsed) &&
    isStringArray(x.errorTags) &&
    isFiniteNumber(x.responseMs) &&
    x.responseMs >= 0 &&
    isFiniteNumber(x.seed) &&
    isFiniteNumber(x.generatorVersion) &&
    typeof x.itemKey === 'string' &&
    Number.isInteger(x.tryIndex) &&
    (x.tryIndex as number) >= 1 &&
    typeof x.id === 'string' &&
    typeof x.sessionId === 'string' &&
    typeof x.ts === 'string' &&
    typeof x.skillId === 'string' &&
    typeof x.generatorId === 'string' &&
    typeof x.prompt === 'string' &&
    typeof x.correctAnswer === 'string' &&
    typeof x.userAnswer === 'string' &&
    typeof x.correct === 'boolean'
  );
}

function isSession(x: unknown): x is SessionEvent {
  return (
    isObject(x) &&
    x.schemaVersion === SCHEMA_VERSION &&
    typeof x.id === 'string' &&
    typeof x.startedAt === 'string' &&
    MODES.includes(x.mode as string) &&
    DEVICES.includes(x.device as string) &&
    typeof x.appVersion === 'string' &&
    isStringArray(x.skillIds)
  );
}

export const CSV_COLUMNS = [
  'ts',
  'session_id',
  'mode',
  'skill_id',
  'prompt',
  'correct_answer',
  'user_answer',
  'correct',
  'response_ms',
  'generator_id',
  'generator_version',
  'seed',
  'device',
  'app_version',
  'attempt_id',
  'item_key',
  'try_index',
] as const;

function csvCell(v: string | number | boolean): string {
  let s = String(v);
  // Neutralize spreadsheet formulas (CSV injection) in text cells, e.g. from an imported file.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && !/^-\d+$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** One row per attempt. Starts with a UTF-8 BOM so Excel opens Hebrew/Unicode correctly. */
export function toCsv(attempts: readonly AttemptEvent[]): string {
  const rows = [...attempts]
    .sort(byKey('ts'))
    .map((a) =>
      [
        a.ts,
        a.sessionId,
        a.mode,
        a.skillId,
        a.prompt,
        a.correctAnswer,
        a.userAnswer,
        a.correct ? 1 : 0,
        a.responseMs,
        a.generatorId,
        a.generatorVersion,
        a.seed,
        a.device,
        a.appVersion,
        a.id,
        a.itemKey,
        a.tryIndex,
      ]
        .map(csvCell)
        .join(','),
    );
  return '\ufeff' + [CSV_COLUMNS.join(','), ...rows].join('\r\n') + '\r\n';
}
