import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createMemoryStore, openIndexedDbStore, type HistoryStore } from './store';
import { parseExportJson, toExportJson } from './exporter';
import { isJournalEvent, questionKey } from './journal';
import { attempt, mock, official, session, study } from '../test-fixtures';

let n = 0;
const factories: [string, () => Promise<HistoryStore>][] = [
  ['memory', async () => createMemoryStore()],
  ['indexeddb', () => openIndexedDbStore(`journal-${n++}`)],
];

describe.each(factories)('%s store: journal', (_, make) => {
  it('appends journal events, loads them by time, refuses overwrites', async () => {
    const store = await make();
    await store.appendJournal(official({ id: 'b', ts: '2027-01-02T00:00:00.000Z' }));
    await store.appendJournal(study({ id: 'a', ts: '2027-01-01T00:00:00.000Z' }));
    expect((await store.loadAll()).journal.map((e) => e.id)).toEqual(['a', 'b']);
    await expect(store.appendJournal(official({ id: 'b', outcome: 'wrong' }))).rejects.toThrow();
  });

  it('export → reset → import round-trips the journal losslessly and idempotently', async () => {
    const store = await make();
    await store.appendSession(session());
    await store.appendAttempt(attempt());
    await store.appendJournal(official({ outcome: 'wrong', errorType: 'concept', note: 'אחוז ממה?' }));
    await store.appendJournal(study());
    await store.appendJournal(mock({ correct: 9 }));
    const before = await store.loadAll();
    const parsed = parseExportJson(toExportJson(before, '0.5.0', '2027-01-02T00:00:00Z'));
    if (!parsed.ok) throw new Error(parsed.error);
    await store.clear();
    expect((await store.loadAll()).journal).toEqual([]);
    expect(await store.importData(parsed.data)).toEqual({ attempts: 1, sessions: 1, journal: 3 });
    expect(await store.loadAll()).toEqual(before);
    expect(await store.importData(parsed.data)).toEqual({ attempts: 0, sessions: 0, journal: 0 });
  });

  it('keeps device settings, and removes one when set to null', async () => {
    const store = await make();
    expect(await store.getSetting('studyTimerStart')).toBeNull();
    await store.setSetting('studyTimerStart', '2027-01-01T10:00:00.000Z');
    await store.setSetting('weeklyTargetHours', '9');
    expect(await store.getSetting('studyTimerStart')).toBe('2027-01-01T10:00:00.000Z');
    await store.setSetting('studyTimerStart', null);
    expect(await store.getSetting('studyTimerStart')).toBeNull();
    expect(await store.getSetting('weeklyTargetHours')).toBe('9');
    await store.setLastBackup('2027-01-01T00:00:00.000Z');
    await store.clear();
    expect(await store.getSetting('weeklyTargetHours')).toBeNull();
    expect(await store.getLastBackup()).toBe('2027-01-01T00:00:00.000Z');
  });
});

describe('database upgrade v2 → v3', () => {
  it('adds the journal store and keeps every stored event', async () => {
    const name = `upgrade3-${n++}`;
    const { openDB } = await import('idb');
    const old = await openDB(name, 2, {
      upgrade(d) {
        const a = d.createObjectStore('attempts', { keyPath: 'id' });
        a.createIndex('ts', 'ts');
        a.createIndex('sessionId', 'sessionId');
        d.createObjectStore('sessions', { keyPath: 'id' });
        d.createObjectStore('meta');
      },
    });
    await old.add('attempts', attempt({ id: 'kept' }));
    await old.add('sessions', session());
    await old.put('meta', '2027-01-01T00:00:00.000Z', 'lastBackup');
    old.close();
    const store = await openIndexedDbStore(name);
    const all = await store.loadAll();
    expect(all.attempts.map((a) => a.id)).toEqual(['kept']);
    expect(all.sessions).toHaveLength(1);
    expect(all.journal).toEqual([]);
    expect(await store.getLastBackup()).toBe('2027-01-01T00:00:00.000Z');
    await store.appendJournal(official());
    expect((await store.loadAll()).journal).toHaveLength(1);
  });
});

describe('export file versions', () => {
  it('writes version 3 with a journal', () => {
    const file = JSON.parse(toExportJson({ attempts: [], sessions: [] }, '0.5.0', 'x'));
    expect(file.schemaVersion).toBe(3);
    expect(file.journal).toEqual([]);
  });

  it('still imports a version 2 file (no journal)', () => {
    const r = parseExportJson(
      JSON.stringify({ format: 'mathew-history', schemaVersion: 2, attempts: [attempt()], sessions: [] }),
    );
    expect(r.ok && r.data.journal).toEqual([]);
  });

  it('rejects a version 3 file with a missing or invalid journal', () => {
    const base = { format: 'mathew-history', schemaVersion: 3, attempts: [], sessions: [] };
    expect(parseExportJson(JSON.stringify(base))).toEqual({ ok: false, error: 'missing journal' });
    expect(parseExportJson(JSON.stringify({ ...base, journal: [{ kind: 'official' }] }))).toEqual({
      ok: false,
      error: 'invalid journal entry at index 0',
    });
  });
});

describe('journal validation', () => {
  it.each([
    ['unknown kind', { kind: 'x' }],
    ['empty reference', { questionRef: '  ' }],
    ['long reference', { questionRef: 'x'.repeat(41) }],
    ['bad source', { source: 'web' }],
    ['negative time', { timeSec: -1 }],
    ['fractional time', { timeSec: 1.5 }],
    ['wrong without a reason', { outcome: 'wrong', errorType: null }],
    ['bad reason', { outcome: 'wrong', errorType: 'bad-luck' }],
    ['note too long (no copying questions)', { note: 'x'.repeat(281) }],
    ['schema version', { schemaVersion: 2 }],
    ['bad time stamp', { ts: 'yesterday' }],
    ['huge id', { id: 'x'.repeat(101) }],
    ['huge topic', { topicId: 'x'.repeat(41) }],
  ])('rejects an official entry with %s', (_, over) => {
    expect(isJournalEvent({ ...official(), ...over })).toBe(false);
  });

  it('accepts valid entries of every kind', () => {
    expect(isJournalEvent(official())).toBe(true);
    expect(isJournalEvent(official({ outcome: 'guessed', errorType: 'time', timeSec: null }))).toBe(true);
    expect(isJournalEvent(study({ startedAt: '2027-01-01T10:00:00.000Z' }))).toBe(true);
    expect(isJournalEvent(mock({ correct: 21 }))).toBe(true);
  });

  it.each([
    ['zero minutes', study({ minutes: 0 })],
    ['more than a day', study({ minutes: 1441 })],
    ['bad date', study({ date: '1/1/2027' })],
    ['bad timer start', study({ startedAt: 'soon' })],
    ['score below scale', mock({ quantScore: 59 })],
    ['score above scale', mock({ quantScore: 91 })],
    ['more than 21 correct', mock({ correct: 22 })],
  ])('rejects %s', (_, e) => {
    expect(isJournalEvent(e)).toBe(false);
  });

  it('identifies a question across retries regardless of case and spacing', () => {
    expect(questionKey(official({ questionRef: ' ps  12 ' }))).toBe(
      questionKey(official({ questionRef: 'PS 12' })),
    );
    expect(questionKey(official({ source: 'other' }))).not.toBe(questionKey(official()));
  });
});
