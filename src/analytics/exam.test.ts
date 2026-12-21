import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  coverage,
  dayNumber,
  dayString,
  errorTypeCounts,
  mockExams,
  officialQuestions,
  predictorReadiness,
  PREDICTOR_MIN_MOCKS,
  PREDICTOR_MIN_OFFICIAL,
  timerMinutes,
  transferByTopic,
  weekStart,
  weeklyHours,
  wilson,
} from './exam';
import { attempt, mock, official, study } from '../test-fixtures';

/** Treat ISO times as UTC days in tests (the UI passes the device's local day). */
const utcDay = (iso: string) => iso.slice(0, 10);

describe('calendar arithmetic', () => {
  it('day numbers round-trip and match known dates', () => {
    expect(dayNumber('1970-01-01')).toBe(0);
    expect(dayNumber('2000-03-01')).toBe(11017);
    expect(dayString(dayNumber('2028-02-29'))).toBe('2028-02-29');
    fc.assert(fc.property(fc.integer({ min: -50_000, max: 100_000 }), (n) => dayNumber(dayString(n)) === n));
  });

  it('weeks start on Sunday', () => {
    expect(weekStart('2026-12-21')).toBe('2026-12-20'); // Monday → Sunday before
    expect(weekStart('2026-12-20')).toBe('2026-12-20'); // Sunday
    expect(weekStart('2026-12-26')).toBe('2026-12-20'); // Saturday
    expect(weekStart('2027-01-01')).toBe('2026-12-27'); // across a year
  });
});

describe('weeklyHours', () => {
  const today = '2026-12-23'; // week of Sunday 2026-12-20

  it('sums Mathew answering time and logged study per week, oldest first', () => {
    const rows = weeklyHours(
      [
        attempt({ id: 'a', ts: '2026-12-21T10:00:00.000Z', responseMs: 90_000 }),
        attempt({ id: 'b', ts: '2026-12-14T10:00:00.000Z', responseMs: 30_000 }),
      ],
      [study({ date: '2026-12-22', minutes: 45 }), study({ id: 's2', date: '2026-12-01', minutes: 999 })],
      today,
      utcDay,
      3,
    );
    expect(rows.map((r) => r.weekStart)).toEqual(['2026-12-06', '2026-12-13', '2026-12-20']);
    expect(rows[2]).toMatchObject({ appMinutes: 1.5, loggedMinutes: 45 });
    expect(rows[1]).toMatchObject({ appMinutes: 0.5, loggedMinutes: 0 });
    expect(rows[0]).toMatchObject({ appMinutes: 0, loggedMinutes: 0 }); // 2026-12-01 is out of range
  });

  it('does not count Mathew time twice while the study timer was running', () => {
    const rows = weeklyHours(
      [
        attempt({ id: 'in', ts: '2026-12-21T10:30:00.000Z', responseMs: 60_000 }),
        attempt({ id: 'out', ts: '2026-12-21T12:00:00.000Z', responseMs: 60_000 }),
      ],
      [
        study({
          date: '2026-12-21',
          minutes: 60,
          startedAt: '2026-12-21T10:00:00.000Z',
          ts: '2026-12-21T11:00:00.000Z',
        }),
      ],
      today,
      utcDay,
      1,
    );
    expect(rows[0]).toMatchObject({ appMinutes: 1, loggedMinutes: 60 });
  });

  it('timer minutes are rounded, at least 1 and at most a day', () => {
    expect(timerMinutes(0, 10_000)).toBe(1);
    expect(timerMinutes(0, 45 * 60_000 + 20_000)).toBe(45);
    expect(timerMinutes(0, 3 * 86_400_000)).toBe(1440);
  });
});

describe('official questions', () => {
  const log = [
    official({
      id: '1',
      ts: '2027-01-01T10:00:00Z',
      questionRef: 'PS 1',
      outcome: 'wrong',
      errorType: 'concept',
    }),
    official({ id: '2', ts: '2027-01-03T10:00:00Z', questionRef: 'ps 1', outcome: 'correct' }),
    official({
      id: '3',
      ts: '2027-01-02T10:00:00Z',
      questionRef: 'PS 2',
      outcome: 'guessed',
      errorType: 'time',
    }),
    official({
      id: '4',
      ts: '2027-01-02T11:00:00Z',
      questionRef: 'PS 3',
      topicId: 'D4.INEQ',
      outcome: 'wrong',
      errorType: 'concept',
    }),
    study(),
  ];

  it('groups retries of the same question; only an unsolved latest try goes on the redo list', () => {
    const qs = officialQuestions(log);
    expect(qs.map((q) => [q.tries.map((x) => x.id), q.toRedo])).toEqual([
      [['1', '2'], false],
      [['4'], true],
      [['3'], true],
    ]);
  });

  it('counts error reasons over all tries, most frequent first', () => {
    expect(errorTypeCounts(log)).toEqual([
      { type: 'concept', count: 2 },
      { type: 'time', count: 1 },
    ]);
  });

  it('measures transfer on first tries only, guesses count as correct, weakest topic first', () => {
    const rows = transferByTopic(log, utcDay);
    expect(rows.map((r) => [r.topicId, r.n, r.correct])).toEqual([
      ['D4.INEQ', 1, 0],
      ['D2.PCT', 2, 1], // PS 1 first try wrong (the later correct retry is not unseen), PS 2 guessed
    ]);
    expect(rows[1]!.medianSec).toBe(120);
  });

  it('can restrict transfer to questions first seen since a day', () => {
    expect(transferByTopic(log, utcDay, '2027-01-02').map((r) => r.n)).toEqual([1, 1]);
  });
});

describe('wilson interval', () => {
  it('is wide with little data and narrows with more', () => {
    const small = wilson(3, 5);
    const big = wilson(60, 100);
    expect(small.high - small.low).toBeGreaterThan(big.high - big.low);
    expect(wilson(0, 0)).toEqual({ low: 0, high: 1 });
  });

  it('always contains the observed rate and stays in [0, 1]', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 500 }), fc.integer({ min: 0, max: 500 }), (n, k0) => {
        const k = k0 % (n + 1);
        const { low, high } = wilson(k, n);
        return low >= 0 && high <= 1 && low <= k / n + 1e-12 && high >= k / n - 1e-12;
      }),
    );
  });
});

describe('practice exams and predictor', () => {
  it('orders practice exams by date', () => {
    const ms = mockExams([
      mock({ id: 'b', date: '2027-02-01' }),
      mock({ id: 'a', date: '2027-01-01' }),
      study(),
    ]);
    expect(ms.map((m) => m.id)).toEqual(['a', 'b']);
  });

  it('is not ready (shows no number) until enough exams and official questions exist', () => {
    const mocks = Array.from({ length: PREDICTOR_MIN_MOCKS }, (_, i) => mock({ id: `m${i}` }));
    const qs = Array.from({ length: PREDICTOR_MIN_OFFICIAL }, (_, i) =>
      official({ id: `q${i}`, questionRef: `PS ${i}` }),
    );
    expect(predictorReadiness([...mocks.slice(1), ...qs]).ready).toBe(false);
    expect(predictorReadiness([...mocks, ...qs.slice(1)]).ready).toBe(false);
    expect(predictorReadiness([...mocks, ...qs])).toEqual({
      ready: true,
      mocks: PREDICTOR_MIN_MOCKS,
      official: PREDICTOR_MIN_OFFICIAL,
    });
  });
});

describe('coverage', () => {
  it('counts built skills by state and planned sub-topics as not built', () => {
    const c = coverage(
      [
        { skillIds: ['a', 'b', 'c'], planned: ['x'] },
        { skillIds: ['d', 'e'], planned: ['y', 'z'] },
      ],
      { a: 'mastered', b: 'practicing', c: 'locked', d: 'unassessed', e: 'needs_refresh' },
    );
    expect(c).toEqual({ total: 8, mastered: 1, inProgress: 2, notStarted: 2, planned: 3 });
  });
});
