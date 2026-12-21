import { openDB, type IDBPDatabase } from 'idb';
import type { AttemptEvent, HistoryData, SessionEvent } from './events';
import { isJournalEvent, type JournalEvent } from './journal';
import { migrateAttempt, migrateSession } from './migrate';

export interface ImportCounts {
  attempts: number;
  sessions: number;
  journal: number;
}

/** Small device-local settings. Not events, not exported. */
export const SETTING_KEYS = ['studyTimerStart', 'weeklyTargetHours'] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

/** Persistence port. The attempt log is append-only. */
export interface HistoryStore {
  appendAttempt(a: AttemptEvent): Promise<void>;
  appendSession(s: SessionEvent): Promise<void>;
  appendJournal(e: JournalEvent): Promise<void>;
  /** Always returns `journal` (possibly empty). */
  loadAll(): Promise<Required<HistoryData>>;
  /** Adds events whose ids are not stored yet. Returns how many were added. */
  importData(data: HistoryData): Promise<ImportCounts>;
  /** The learner's full reset: removes every event and setting, keeps the last backup time (CLAUDE.md rule 4 exception). */
  clear(): Promise<void>;
  getSetting(key: SettingKey): Promise<string | null>;
  /** null removes the setting. */
  setSetting(key: SettingKey, value: string | null): Promise<void>;
  /** When the learner last saved a backup file (ISO time), or null. Not part of the event log. */
  getLastBackup(): Promise<string | null>;
  setLastBackup(iso: string): Promise<void>;
}

const DB_NAME = 'mathew';
/**
 * v1: attempts + sessions. v2: adds a small `meta` store (last backup time).
 * v3: adds the append-only `journal` store (v0.5.0). Existing stores unchanged.
 */
const DB_VERSION = 3;

export async function openIndexedDbStore(name = DB_NAME): Promise<HistoryStore> {
  const db: IDBPDatabase = await openDB(name, DB_VERSION, {
    upgrade(d, oldVersion) {
      if (oldVersion < 1) {
        const attempts = d.createObjectStore('attempts', { keyPath: 'id' });
        attempts.createIndex('ts', 'ts');
        attempts.createIndex('sessionId', 'sessionId');
        d.createObjectStore('sessions', { keyPath: 'id' });
      }
      if (oldVersion < 2) d.createObjectStore('meta');
      if (oldVersion < 3) d.createObjectStore('journal', { keyPath: 'id' }).createIndex('ts', 'ts');
    },
  });

  const addMissing = async (
    storeName: 'attempts' | 'sessions' | 'journal',
    items: { id: string }[],
  ): Promise<number> => {
    const tx = db.transaction(storeName, 'readwrite');
    let added = 0;
    for (const item of items) {
      if ((await tx.store.getKey(item.id)) === undefined) {
        await tx.store.add(item);
        added++;
      }
    }
    await tx.done;
    return added;
  };

  return {
    async appendAttempt(a) {
      await db.add('attempts', a);
    },
    async appendSession(s) {
      await db.add('sessions', s);
    },
    async appendJournal(e) {
      await db.add('journal', e);
    },
    async loadAll() {
      const [attempts, sessions, journal] = await Promise.all([
        db.getAllFromIndex('attempts', 'ts'),
        db.getAll('sessions'),
        db.getAllFromIndex('journal', 'ts'),
      ]);
      // Stored events are never rewritten; older schema versions are upgraded on read.
      return {
        attempts: attempts.map((a: Record<string, unknown>) => migrateAttempt(a) as unknown as AttemptEvent),
        sessions: sessions.map((x: Record<string, unknown>) => migrateSession(x) as unknown as SessionEvent),
        journal: (journal as unknown[]).filter(isJournalEvent),
      };
    },
    async importData(data) {
      return {
        sessions: await addMissing('sessions', data.sessions),
        attempts: await addMissing('attempts', data.attempts),
        journal: await addMissing('journal', data.journal ?? []),
      };
    },
    async clear() {
      await db.clear('attempts');
      await db.clear('sessions');
      await db.clear('journal');
      for (const k of SETTING_KEYS) await db.delete('meta', k);
    },
    async getSetting(key) {
      const v: unknown = await db.get('meta', key);
      return typeof v === 'string' ? v : null;
    },
    async setSetting(key, value) {
      if (value === null) await db.delete('meta', key);
      else await db.put('meta', value, key);
    },
    async getLastBackup() {
      const v: unknown = await db.get('meta', 'lastBackup');
      return typeof v === 'string' ? v : null;
    },
    async setLastBackup(iso) {
      await db.put('meta', iso, 'lastBackup');
    },
  };
}

/** In-memory implementation for tests and as a fallback when IndexedDB is unavailable. */
export function createMemoryStore(): HistoryStore {
  const attempts = new Map<string, AttemptEvent>();
  const sessions = new Map<string, SessionEvent>();
  const journal = new Map<string, JournalEvent>();
  const settings = new Map<SettingKey, string>();
  let lastBackup: string | null = null;
  const addOnce = <T extends { id: string }>(m: Map<string, T>, x: T): void => {
    if (m.has(x.id)) throw new Error(`duplicate id ${x.id}`);
    m.set(x.id, x);
  };
  return {
    async appendAttempt(a) {
      addOnce(attempts, a);
    },
    async appendSession(s) {
      addOnce(sessions, s);
    },
    async appendJournal(e) {
      addOnce(journal, e);
    },
    async loadAll() {
      return {
        attempts: [...attempts.values()].sort(byTs),
        sessions: [...sessions.values()],
        journal: [...journal.values()].sort(byTs),
      };
    },
    async importData(data) {
      let a = 0;
      let s = 0;
      let j = 0;
      for (const x of data.journal ?? []) {
        if (journal.has(x.id)) continue;
        journal.set(x.id, x);
        j++;
      }
      for (const x of data.sessions) {
        if (sessions.has(x.id)) continue;
        sessions.set(x.id, x);
        s++;
      }
      for (const x of data.attempts) {
        if (attempts.has(x.id)) continue;
        attempts.set(x.id, x);
        a++;
      }
      return { attempts: a, sessions: s, journal: j };
    },
    async clear() {
      attempts.clear();
      sessions.clear();
      journal.clear();
      settings.clear();
    },
    async getSetting(key) {
      return settings.get(key) ?? null;
    },
    async setSetting(key, value) {
      if (value === null) settings.delete(key);
      else settings.set(key, value);
    },
    async getLastBackup() {
      return lastBackup;
    },
    async setLastBackup(iso) {
      lastBackup = iso;
    },
  };
}

function byTs(a: { ts: string }, b: { ts: string }): number {
  return a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0;
}
