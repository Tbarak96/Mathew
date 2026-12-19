import { describe, expect, it } from 'vitest';
import { median, skillHistory, summarize, summarizeSession } from './stats';
import { attempt } from '../test-fixtures';

describe('analytics', () => {
  it('median', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it('summarize uses correct answers for speed', () => {
    const s = summarize([
      attempt({ id: '1', responseMs: 1000 }),
      attempt({ id: '2', responseMs: 3000 }),
      attempt({ id: '3', responseMs: 9000, correct: false }),
    ]);
    expect(s).toEqual({ attempts: 3, correct: 2, accuracy: 2 / 3, medianCorrectMs: 2000 });
    expect(summarize([])).toEqual({ attempts: 0, correct: 0, accuracy: null, medianCorrectMs: null });
  });

  it('session summary: per skill, slowest 3, errors', () => {
    const xs = [
      attempt({ id: '1', responseMs: 1000 }),
      attempt({ id: '2', responseMs: 5000, skillId: 'A.ADD.1' }),
      attempt({ id: '3', responseMs: 4000, correct: false }),
      attempt({ id: '4', responseMs: 3000 }),
    ];
    const s = summarizeSession(xs);
    expect(s.accuracy).toBe(0.75);
    expect(s.slowest.map((a) => a.id)).toEqual(['2', '3', '4']);
    expect(s.errors.map((a) => a.id)).toEqual(['3']);
    expect(s.bySkill['A.MUL.1']).toEqual({ attempts: 3, correct: 2, accuracy: 2 / 3, medianCorrectMs: 2000 });
    expect(s.bySkill['A.ADD.1']?.attempts).toBe(1);
  });

  it('skill history trend is per session, oldest first, capped', () => {
    const xs = Array.from({ length: 12 }, (_, i) =>
      attempt({ id: `a${i}`, sessionId: `s${i}`, ts: `2027-01-${String(i + 1).padStart(2, '0')}T10:00:00Z` }),
    );
    xs.push(attempt({ id: 'other', skillId: 'A.ADD.1' }));
    const h = skillHistory(xs, 'A.MUL.1');
    expect(h.attempts).toBe(12);
    expect(h.trend).toHaveLength(10);
    expect(h.trend[0]?.sessionId).toBe('s2');
    expect(h.trend.at(-1)?.sessionId).toBe('s11');
  });
});
