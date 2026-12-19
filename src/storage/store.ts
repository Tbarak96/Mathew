import { openDB, type IDBPDatabase } from 'idb';
import type { AttemptEvent, HistoryData, SessionEvent } from './events';
import { migrateAttempt, migrateSession } from './migrate';

/** Persistence port. The attempt log is append-only. */
export interface HistoryStore {
  appendAttempt(a: AttemptEvent): Promise<void>;
  appendSession(s: SessionEvent): Promise<void>;
  loadAll(): Promise<HistoryData>;
  /** Adds events whose ids are not stored yet. Returns how many were added. */
  importData(data: HistoryData): Promise<{ attempts: number; sessions: number }>;
  clear(): Promise<void>;
  /** When the learner last saved a backup file (ISO time), or null. Not part of the event log. */
  getLastBackup(): Promise<string | null>;
  setLastBackup(iso: string): Promise<void>;
}

const DB_NAME = 'mathew';
/** v1: attempts + sessions. v2: adds a small `meta` store (last backup time). Event stores unchanged. */
const DB_VERSION = 2;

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
    },
  });

  const addMissing = async (storeName: 'attempts' | 'sessions', items: { id: string }[]): Promise<number> => {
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
    async loadAll() {
      const [attempts, sessions] = await Promise.all([
        db.getAllFromIndex('attempts', 'ts'),
        db.getAll('sessions'),
      ]);
      // Stored events are never rewritten; older schema versions are upgraded on read.
      return {
        attempts: attempts.map((a: Record<string, unknown>) => migrateAttempt(a) as unknown as AttemptEvent),
        sessions: sessions.map((x: Record<string, unknown>) => migrateSession(x) as unknown as SessionEvent),
      };
    },
    async importData(data) {
      return {
        sessions: await addMissing('sessions', data.sessions),
        attempts: await addMissing('attempts', data.attempts),
      };
    },
    async clear() {
      await db.clear('attempts');
      await db.clear('sessions');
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
    async loadAll() {
      return {
        attempts: [...attempts.values()].sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0)),
        sessions: [...sessions.values()],
      };
    },
    async importData(data) {
      let a = 0;
      let s = 0;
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
      return { attempts: a, sessions: s };
    },
    async clear() {
      attempts.clear();
      sessions.clear();
    },
    async getLastBackup() {
      return lastBackup;
    },
    async setLastBackup(iso) {
      lastBackup = iso;
    },
  };
}
