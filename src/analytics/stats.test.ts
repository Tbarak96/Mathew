import { describe, expect, it } from 'vitest';
import { groupItems, median, skillHistory, summarize, summarizeSession, verdict } from './stats';
import { attempt } from '../test-fixtures';

describe('analytics', () => {
  it('median', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it('groups tries per item, in try order', () => {
    const items = groupItems([
      attempt({ id: 'b', itemKey: 'i1', tryIndex: 2, correct: true }),
      attempt({ id: 'a', itemKey: 'i1', tryIndex: 1, correct: false, responseMs: 4000 }),
      attempt({ id: 'c', itemKey: 'i2', tryIndex: 1 }),
    ]);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      itemKey: 'i1',
      firstTryCorrect: false,
      solved: true,
      failedTries: 1,
      firstTryMs: 4000,
    });
    expect(items[0]!.tries.map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('summarize: first-try accuracy, fluency on first-try correct, failed tries, unsolved', () => {
    const s = summarize([
      attempt({ id: '1', itemKey: 'i1', responseMs: 1000 }),
      attempt({ id: '2', itemKey: 'i2', responseMs: 3000 }),
      attempt({ id: '3', itemKey: 'i3', responseMs: 9000, correct: false }),
      attempt({ id: '4', itemKey: 'i3', tryIndex: 2, responseMs: 500 }),
      attempt({ id: '5', itemKey: 'i4', correct: false }),
      attempt({ id: '6', itemKey: 'i4', tryIndex: 2, correct: false }),
    ]);
    expect(s).toEqual({
      items: 4,
      firstTryCorrect: 2,
      accuracy: 0.5,
      medianCorrectMs: 2000,
      failedTries: 3,
      unsolved: 1,
    });
    expect(summarize([])).toEqual({
      items: 0,
      firstTryCorrect: 0,
      accuracy: null,
      medianCorrectMs: null,
      failedTries: 0,
      unsolved: 0,
    });
  });

  it('verdict combines accuracy and speed', () => {
    const base = { items: 10, firstTryCorrect: 10, failedTries: 0, unsolved: 0 };
    const target = { accuracy: 0.9, targetMedianMs: 3000 };
    expect(verdict({ ...base, accuracy: 0.95, medianCorrectMs: 2000 }, target)).toBe('fluent');
    expect(verdict({ ...base, accuracy: 0.95, medianCorrectMs: 5000 }, target)).toBe('accurate-slow');
    expect(verdict({ ...base, accuracy: 0.5, medianCorrectMs: 2000 }, target)).toBe('fast-inaccurate');
    expect(verdict({ ...base, accuracy: 0.5, medianCorrectMs: 5000 }, target)).toBe('needs-work');
    expect(verdict({ ...base, accuracy: 0, medianCorrectMs: null }, target)).toBe('needs-work');
    expect(verdict({ ...base, items: 3, accuracy: 1, medianCorrectMs: 1 }, target)).toBe('too-few');
  });

  it('session summary: per skill, slowest 3, struggled items', () => {
    const xs = [
      attempt({ id: '1', itemKey: 'i1', responseMs: 1000 }),
      attempt({ id: '2', itemKey: 'i2', responseMs: 5000, skillId: 'A.ADD.1' }),
      attempt({ id: '3', itemKey: 'i3', responseMs: 4000, correct: false }),
      attempt({ id: '3b', itemKey: 'i3', tryIndex: 2, responseMs: 100 }),
      attempt({ id: '4', itemKey: 'i4', responseMs: 3000 }),
    ];
    const s = summarizeSession(xs);
    expect(s.accuracy).toBe(0.75);
    expect(s.slowest.map((i) => i.itemKey)).toEqual(['i2', 'i3', 'i4']);
    expect(s.struggled.map((i) => i.itemKey)).toEqual(['i3']);
    expect(s.bySkill['A.MUL.1']).toMatchObject({ items: 3, firstTryCorrect: 2, medianCorrectMs: 2000 });
    expect(s.bySkill['A.ADD.1']?.items).toBe(1);
  });

  it('skill history trend is per session, oldest first, capped', () => {
    const xs = Array.from({ length: 12 }, (_, i) =>
      attempt({
        id: `a${i}`,
        itemKey: `a${i}`,
        sessionId: `s${i}`,
        ts: `2027-01-${String(i + 1).padStart(2, '0')}T10:00:00Z`,
      }),
    );
    xs.push(attempt({ id: 'other', itemKey: 'other', skillId: 'A.ADD.1' }));
    const h = skillHistory(xs, 'A.MUL.1');
    expect(h.items).toBe(12);
    expect(h.trend).toHaveLength(10);
    expect(h.trend[0]?.sessionId).toBe('s2');
    expect(h.trend.at(-1)?.sessionId).toBe('s11');
  });
});
