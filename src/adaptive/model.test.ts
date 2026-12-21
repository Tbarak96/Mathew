import { describe, expect, it } from 'vitest';
import { attempt } from '../test-fixtures';
import { groupItems } from '../analytics/stats';
import { SKILLS as ALL_SKILLS } from '../curriculum/skills';

/** These tests reason about the arithmetic (D1) graph only. */
const SKILLS = ALL_SKILLS.filter((s) => s.id.startsWith('A.'));
import {
  learnerModel as learnerModelAll,
  MEASURE_WINDOW,
  MIX,
  gap,
  measureItems,
  meetsUnlock,
  newlyUnlocked,
  smartMix,
} from './model';

let n = 0;
/** `count` one-try items in a skill; the first `wrong` are wrong. */
function items(skillId: string, count: number, opts: { wrong?: number; ms?: number; day?: number } = {}) {
  return Array.from({ length: count }, (_, i) => {
    n++;
    return attempt({
      id: `x${n}`,
      itemKey: `k${n}`,
      skillId,
      correct: i >= (opts.wrong ?? 0),
      responseMs: opts.ms ?? 1000,
      ts: new Date(Date.UTC(2027, 0, opts.day ?? 1, 0, 0, i)).toISOString(),
    });
  });
}
/** Enough correct items over two sessions three days apart: passes the bar and the retention check. */
const mastered = (skillId: string, lastDay = 4) => [
  ...items(skillId, 40, { day: 1 }),
  ...items(skillId, 10, { day: lastDay }),
];
const DAY = 24 * 60 * 60 * 1000;
const at = (day: number) => Date.UTC(2027, 0, day, 12);
const learnerModel_ = (log: Parameters<typeof learnerModelAll>[0]) => learnerModelAll(log, SKILLS);
const measure = (...a: Parameters<typeof items>) => measureItems(groupItems(items(...a)), 2500);

describe('measureItems', () => {
  it('needs at least 5 items before measuring (diagnose first)', () => {
    expect(measure('A.MUL.1', 4)).toBeNull();
    expect(measure('A.MUL.1', 5)).toEqual({ accuracy: 1, medianCorrectMs: 1000, pace: 0.4, window: 5 });
  });

  it('keeps accuracy and pace separate', () => {
    const m = measure('A.MUL.1', 10, { wrong: 2, ms: 5000 })!;
    expect(m.accuracy).toBe(0.8);
    expect(m.pace).toBe(2);
    expect(measure('A.MUL.1', 5, { wrong: 5 })!.pace).toBeNull();
  });

  it(`uses only the last ${MEASURE_WINDOW} items`, () => {
    const old = items('A.MUL.1', 30, { wrong: 30, day: 1 });
    const recent = items('A.MUL.1', MEASURE_WINDOW, { day: 2 });
    expect(measureItems(groupItems([...recent, ...old]), 2500)?.accuracy).toBe(1);
  });

  it('counts only the first try of an item', () => {
    const a = items('A.MUL.1', 5, { wrong: 1 });
    const retry = attempt({ ...a[0]!, id: 'retry', tryIndex: 2, correct: true });
    expect(measureItems(groupItems([...a, retry]), 2500)?.accuracy).toBe(0.8);
  });

  it('unlock needs accuracy ≥ 80% AND pace within target', () => {
    expect(meetsUnlock(measure('A.MUL.1', 10, { wrong: 2 }))).toBe(true);
    expect(meetsUnlock(measure('A.MUL.1', 10, { wrong: 3 }))).toBe(false); // 70%
    expect(meetsUnlock(measure('A.MUL.1', 10, { ms: 2600 }))).toBe(false); // slow
    expect(meetsUnlock(measure('A.MUL.1', 10, { ms: 2500 }))).toBe(true); // exactly on target
    expect(meetsUnlock(null)).toBe(false);
  });
});

describe('learnerModel', () => {
  it('fresh learner: roots unassessed, everything else locked', () => {
    const m = learnerModel_([]);
    for (const s of SKILLS) expect(m[s.id]!.state).toBe(s.prerequisites.length ? 'locked' : 'unassessed');
    expect(m['A.MUL.2']!.blockedBy).toEqual(['A.MUL.1', 'A.ADD.2']);
  });

  it('opens the next level when the prerequisite is accurate and on pace', () => {
    const inaccurate = learnerModel_(items('A.MUL.1', 10, { wrong: 3 }));
    expect(inaccurate['A.MUL.1']!.state).toBe('learning');
    expect(inaccurate['A.DIV.1']!.state).toBe('locked');
    const slow = learnerModel_(items('A.MUL.1', 10, { ms: 4000 }));
    expect(slow['A.MUL.1']!.state).toBe('learning');
    expect(slow['A.DIV.1']!.state).toBe('locked');
    const ready = learnerModel_(items('A.MUL.1', 10, { wrong: 2 }));
    expect(ready['A.MUL.1']!.state).toBe('practicing');
    expect(ready['A.DIV.1']!.state).toBe('unassessed');
    expect(ready['A.MUL.2']!.state).toBe('locked'); // still needs A.ADD.2
    expect(newlyUnlocked(inaccurate, ready).sort()).toEqual(['A.DIV.1', 'A.SQR.1']);
  });

  it("mastery needs the skill's own accuracy bar, pace and enough items", () => {
    expect(learnerModel_(items('A.MUL.1', 20))['A.MUL.1']!.state).toBe('practicing'); // too few
    expect(learnerModel_(mastered('A.MUL.1'))['A.MUL.1']!.state).toBe('mastered');
    expect(learnerModel_(items('A.MUL.1', 50, { ms: 3000 }))['A.MUL.1']!.state).toBe('learning');
  });

  it('a skill can be locked and still show measures (e.g. from the diagnostic)', () => {
    const m = learnerModel_(items('A.DIV.1', 5));
    expect(m['A.DIV.1']!.state).toBe('locked');
    expect(m['A.DIV.1']!.measures?.accuracy).toBe(1);
  });
});

describe('retention and refresh', () => {
  it('a same-day streak at the bar is not mastered until it holds on a later day', () => {
    const sameDay = learnerModel_(items('A.MUL.1', 50))['A.MUL.1']!;
    expect(sameDay).toMatchObject({ state: 'practicing', awaitingRetention: true });
    const nextDay = learnerModel_([...items('A.MUL.1', 45, { day: 1 }), ...items('A.MUL.1', 5, { day: 2 })]);
    expect(nextDay['A.MUL.1']!.state).toBe('practicing'); // under 2 days apart
    const later = learnerModel_(mastered('A.MUL.1'))['A.MUL.1']!;
    expect(later).toMatchObject({ state: 'mastered', awaitingRetention: false });
  });

  it('a failed retention check (below 80% on the later day) keeps it out of mastered', () => {
    const log = [...items('A.MUL.1', 45, { day: 1 }), ...items('A.MUL.1', 5, { day: 5, wrong: 2 })];
    expect(learnerModel_(log)['A.MUL.1']!.state).not.toBe('mastered');
  });

  it('a mastered skill needs a refresh after 7 days without practice, and returns after one', () => {
    const log = mastered('A.MUL.1'); // last practised on day 4
    expect(learnerModelAll(log, SKILLS, at(4) + 6 * DAY)['A.MUL.1']!.state).toBe('mastered');
    const stale = learnerModelAll(log, SKILLS, at(4) + 8 * DAY)['A.MUL.1']!;
    expect(stale).toMatchObject({ state: 'needs_refresh', refreshAfterDays: 7 });
    // Prerequisites stay met: a stale skill never re-locks what it opened.
    expect(learnerModelAll(log, SKILLS, at(4) + 8 * DAY)['A.DIV.1']!.state).not.toBe('locked');
    const refreshed = [...log, ...items('A.MUL.1', 5, { day: 13 })];
    const after = learnerModelAll(refreshed, SKILLS, at(13) + DAY)['A.MUL.1']!;
    expect(after).toMatchObject({ state: 'mastered', refreshAfterDays: 14 }); // interval expands
  });

  it('without a clock no skill is considered stale', () => {
    expect(learnerModel_(mastered('A.MUL.1'))['A.MUL.1']!.state).toBe('mastered');
  });
});

describe('smartMix', () => {
  it('a skill that needs a refresh is reviewed ahead of mastered ones', () => {
    const log = [...mastered('A.MUL.1', 4), ...mastered('A.ADD.1', 20)];
    const w = smartMix(learnerModelAll(log, SKILLS, at(20) + 2 * DAY));
    expect(w['A.MUL.1']!).toBeCloseTo(3 * w['A.ADD.1']!);
  });

  const sum = (w: Record<string, number>) => Object.values(w).reduce((a, b) => a + b, 0);

  it('fresh learner: only the open root skills', () => {
    const w = smartMix(learnerModel_([]));
    expect(Object.keys(w).sort()).toEqual(['A.ADD.1', 'A.MUL.1']);
    expect(sum(w)).toBeCloseTo(1);
  });

  it('mixes focus, next level and review in the planned shares', () => {
    const log = [
      ...mastered('A.MUL.1'), // mastered → review; opens DIV.1 and SQR.1 (next)
      ...items('A.ADD.1', 10, { wrong: 2 }), // practicing → focus; opens ADD.2 and SUB.1 (next)
    ];
    const w = smartMix(learnerModel_(log));
    expect(w['A.MUL.1']).toBeCloseTo(MIX.review);
    expect(w['A.ADD.1']).toBeCloseTo(MIX.focus);
    for (const id of ['A.DIV.1', 'A.SQR.1', 'A.ADD.2', 'A.SUB.1']) expect(w[id]).toBeCloseTo(MIX.next / 4);
    expect(w['A.MUL.2']).toBeUndefined(); // locked
    expect(sum(w)).toBeCloseTo(1);
  });

  it('skills further from the bar come up more often', () => {
    const m = learnerModel_([...items('A.ADD.1', 10, { wrong: 5 }), ...items('A.MUL.1', 10, { wrong: 1 })]);
    const w = smartMix(m);
    expect(w['A.ADD.1']!).toBeGreaterThan(w['A.MUL.1']!);
  });

  it('gap is 0 at the bar and grows with either shortfall', () => {
    expect(gap(null)).toBe(1);
    expect(gap({ accuracy: 0.9, pace: 0.5, medianCorrectMs: 1, window: 5 })).toBe(0);
    expect(gap({ accuracy: 0.4, pace: 0.5, medianCorrectMs: 1, window: 5 })).toBeCloseTo(0.5);
    expect(gap({ accuracy: 0.9, pace: 1.5, medianCorrectMs: 1, window: 5 })).toBeCloseTo(0.5);
    expect(gap({ accuracy: 0, pace: null, medianCorrectMs: null, window: 5 })).toBe(2);
  });
});
