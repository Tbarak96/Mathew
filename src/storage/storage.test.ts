import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createMemoryStore, openIndexedDbStore, type HistoryStore } from './store';
import { CSV_COLUMNS, parseExportJson, toCsv, toExportJson } from './exporter';
import { attempt, session } from '../test-fixtures';

let dbCounter = 0;
const factories: [string, () => Promise<HistoryStore>][] = [
  ['memory', async () => createMemoryStore()],
  ['indexeddb', () => openIndexedDbStore(`test-${dbCounter++}`)],
];

describe.each(factories)('%s store', (_, make) => {
  it('appends and loads attempts sorted by time', async () => {
    const store = await make();
    await store.appendSession(session());
    await store.appendAttempt(attempt({ id: 'b', ts: '2027-01-02T00:00:00Z' }));
    await store.appendAttempt(attempt({ id: 'a', ts: '2027-01-01T00:00:00Z' }));
    const all = await store.loadAll();
    expect(all.attempts.map((x) => x.id)).toEqual(['a', 'b']);
    expect(all.sessions).toHaveLength(1);
  });

  it('remembers the last backup time, and keeps it across a history reset', async () => {
    const store = await make();
    expect(await store.getLastBackup()).toBeNull();
    await store.setLastBackup('2027-01-02T10:00:00.000Z');
    await store.setLastBackup('2027-01-03T10:00:00.000Z');
    await store.clear();
    expect(await store.getLastBackup()).toBe('2027-01-03T10:00:00.000Z');
  });

  it('refuses to overwrite an existing event (append-only)', async () => {
    const store = await make();
    await store.appendAttempt(attempt());
    await expect(store.appendAttempt(attempt({ correct: false }))).rejects.toThrow();
  });

  it('AC7: export → clear → import reproduces the log; import is idempotent', async () => {
    const store = await make();
    await store.appendSession(session());
    for (let i = 0; i < 5; i++)
      await store.appendAttempt(
        attempt({ id: `x${i}`, ts: `2027-01-01T10:00:0${i}.000Z`, responseMs: i * 100 }),
      );
    const before = await store.loadAll();
    const json = toExportJson(before, '0.1.0', '2027-01-02T00:00:00Z');
    await store.clear();
    expect((await store.loadAll()).attempts).toHaveLength(0);
    const parsed = parseExportJson(json);
    if (!parsed.ok) throw new Error(parsed.error);
    expect(await store.importData(parsed.data)).toEqual({ attempts: 5, sessions: 1, journal: 0 });
    expect(await store.loadAll()).toEqual(before);
    expect(await store.importData(parsed.data)).toEqual({ attempts: 0, sessions: 0, journal: 0 });
    expect(await store.loadAll()).toEqual(before);
  });
});

describe('export file validation', () => {
  it.each([
    ['not json', 'not valid JSON'],
    ['{"format":"other"}', 'not a Mathew export file'],
    ['{"format":"mathew-history","schemaVersion":99}', 'unsupported schema version 99'],
    ['{"format":"mathew-history","schemaVersion":2}', 'missing data'],
    [
      '{"format":"mathew-history","schemaVersion":2,"attempts":[{}],"sessions":[]}',
      'invalid attempt at index 0',
    ],
    [
      '{"format":"mathew-history","schemaVersion":2,"attempts":[],"sessions":[{}]}',
      'invalid session at index 0',
    ],
  ])('rejects %s', (text, error) => {
    expect(parseExportJson(text)).toEqual({ ok: false, error });
  });
});

describe('import validation (field level)', () => {
  const file = (a: object) =>
    JSON.stringify({ format: 'mathew-history', schemaVersion: 2, sessions: [], attempts: [a] });
  it.each([
    ['mode', { mode: 'hacked' }],
    ['device', { device: 'tv' }],
    ['responseMs NaN', { responseMs: 'x' }],
    ['responseMs negative', { responseMs: -1 }],
    ['seed', { seed: null }],
    ['errorTags element', { errorTags: [1] }],
    ['hintsUsed', { hintsUsed: '0' }],
    ['appVersion', { appVersion: 3 }],
    ['itemKey', { itemKey: 5 }],
    ['tryIndex zero', { tryIndex: 0 }],
    ['tryIndex fraction', { tryIndex: 1.5 }],
  ])('rejects bad %s', (_, over) => {
    expect(parseExportJson(file({ ...attempt(), ...over })).ok).toBe(false);
  });
  it('accepts a valid attempt', () => {
    expect(parseExportJson(file(attempt())).ok).toBe(true);
  });
  it('rejects a session with a bad mode or non-string skill ids', () => {
    const f = (s: object) =>
      JSON.stringify({ format: 'mathew-history', schemaVersion: 2, attempts: [], sessions: [s] });
    expect(parseExportJson(f({ ...session(), mode: 'x' })).ok).toBe(false);
    expect(parseExportJson(f({ ...session(), skillIds: [1] })).ok).toBe(false);
  });
});

describe('CSV (AC8)', () => {
  it('has BOM, header and one row per attempt, escaped', () => {
    const csv = toCsv([
      attempt({ id: '2', ts: '2027-01-02T00:00:00Z', prompt: 'a,"b"' }),
      attempt({ id: '1', ts: '2027-01-01T00:00:00Z', correct: false }),
    ]);
    expect(csv.startsWith('\ufeff')).toBe(true);
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe(CSV_COLUMNS.join(','));
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain(',0,'); // first by time, incorrect
    expect(lines[2]).toContain('"a,""b"""');
    expect(lines[1]!.split(',')).toHaveLength(CSV_COLUMNS.length);
  });

  it('neutralizes spreadsheet formulas but keeps negative numbers', () => {
    const csv = toCsv([attempt({ prompt: '=HYPERLINK("x")', userAnswer: '-7', correctAnswer: '@SUM(1)' })]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(',-7,');
    expect(csv).toContain("'@SUM(1)");
  });
});

describe('schema migration v1 → v2', () => {
  const v1 = () => {
    const { itemKey: _k, tryIndex: _t, ...rest } = attempt({ id: 'old' });
    void _k;
    void _t;
    return { ...rest, schemaVersion: 1 };
  };

  it('imports a v1 export file, treating each attempt as the only try of its item', () => {
    const { schemaVersion: _s, ...sess } = session();
    void _s;
    const text = JSON.stringify({
      format: 'mathew-history',
      schemaVersion: 1,
      attempts: [v1()],
      sessions: [{ ...sess, schemaVersion: 1 }],
    });
    const r = parseExportJson(text);
    if (!r.ok) throw new Error(r.error);
    expect(r.data.attempts[0]).toMatchObject({ schemaVersion: 2, itemKey: 'old', tryIndex: 1 });
    expect(r.data.sessions[0]?.schemaVersion).toBe(2);
  });

  it('upgrades v1 records stored in IndexedDB on read, without rewriting them', async () => {
    const name = `migrate-${dbCounter++}`;
    const { openDB } = await import('idb');
    const store = await openIndexedDbStore(name);
    const db = await openDB(name);
    await db.add('attempts', v1());
    const loaded = await store.loadAll();
    expect(loaded.attempts[0]).toMatchObject({ schemaVersion: 2, itemKey: 'old', tryIndex: 1 });
    expect((await db.get('attempts', 'old')).schemaVersion).toBe(1);
    db.close();
  });

  it('upgrades an existing v1 database to v2 without touching stored events', async () => {
    const name = `upgrade-${dbCounter++}`;
    const { openDB } = await import('idb');
    const old = await openDB(name, 1, {
      upgrade(d) {
        const a = d.createObjectStore('attempts', { keyPath: 'id' });
        a.createIndex('ts', 'ts');
        a.createIndex('sessionId', 'sessionId');
        d.createObjectStore('sessions', { keyPath: 'id' });
      },
    });
    await old.add('attempts', attempt({ id: 'kept' }));
    old.close();
    const store = await openIndexedDbStore(name);
    expect((await store.loadAll()).attempts.map((a) => a.id)).toEqual(['kept']);
    await store.setLastBackup('2027-01-01T00:00:00.000Z');
    expect(await store.getLastBackup()).toBe('2027-01-01T00:00:00.000Z');
  });
});
