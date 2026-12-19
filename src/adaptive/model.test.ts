import { describe, expect, it } from 'vitest';
import { attempt } from '../test-fixtures';
import { groupItems } from '../analytics/stats';
import { SKILLS } from '../curriculum/skills';
import {
  MASTERY_SCORE,
  MIX,
  SCORE_WINDOW,
  UNLOCK_SCORE,
  learnerModel,
  newlyUnlocked,
  scoreItems,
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

describe('scoreItems', () => {
  it('needs at least 5 items before giving a score (diagnose first)', () => {
    expect(scoreItems(groupItems(items('A.MUL.1', 4)), 2500)).toBeNull();
    expect(scoreItems(groupItems(items('A.MUL.1', 5)), 2500)?.score).toBe(100);
  });

  it('reads as accuracy, discounted up to 25% for slowness', () => {
    expect(scoreItems(groupItems(items('A.MUL.1', 10, { wrong: 2 })), 2500)?.score).toBe(80);
    // twice the target time: factor 0.75 + 0.25 × 0.5
    expect(scoreItems(groupItems(items('A.MUL.1', 10, { ms: 5000 })), 2500)?.score).toBe(88);
    // very slow never drops below 75% of accuracy
    expect(scoreItems(groupItems(items('A.MUL.1', 10, { ms: 1e7 })), 2500)?.score).toBe(75);
    expect(scoreItems(groupItems(items('A.MUL.1', 5, { wrong: 5 })), 2500)?.score).toBe(0);
  });

  it(`uses only the last ${SCORE_WINDOW} items`, () => {
    const old = items('A.MUL.1', 30, { wrong: 30, day: 1 });
    const recent = items('A.MUL.1', SCORE_WINDOW, { day: 2 });
    expect(scoreItems(groupItems([...recent, ...old]), 2500)?.score).toBe(100);
  });

  it('counts only the first try of an item', () => {
    const a = items('A.MUL.1', 5, { wrong: 1 });
    const retry = attempt({ ...a[0]!, id: 'retry', tryIndex: 2, correct: true });
    expect(scoreItems(groupItems([...a, retry]), 2500)?.accuracy).toBe(0.8);
  });
});

describe('learnerModel', () => {
  it('fresh learner: roots unassessed, everything else locked', () => {
    const m = learnerModel([]);
    for (const s of SKILLS) expect(m[s.id]!.state).toBe(s.prerequisites.length ? 'locked' : 'unassessed');
    expect(m['A.MUL.2']!.blockedBy).toEqual(['A.MUL.1', 'A.ADD.2']);
  });

  it(`opens the next level when the prerequisite reaches ${UNLOCK_SCORE}`, () => {
    const below = learnerModel(items('A.MUL.1', 10, { wrong: 4 })); // 60
    expect(below['A.MUL.1']!.state).toBe('learning');
    expect(below['A.DIV.1']!.state).toBe('locked');
    const at = learnerModel(items('A.MUL.1', 10, { wrong: 3 })); // 70
    expect(at['A.MUL.1']!.state).toBe('practicing');
    expect(at['A.DIV.1']!.state).toBe('unassessed');
    expect(at['A.SQR.1']!.state).toBe('unassessed');
    expect(at['A.MUL.2']!.state).toBe('locked'); // still needs A.ADD.2
    expect(newlyUnlocked(below, at).sort()).toEqual(['A.DIV.1', 'A.SQR.1']);
  });

  it(`mastery needs score ≥ ${MASTERY_SCORE} and enough items in total`, () => {
    expect(learnerModel(items('A.MUL.1', 20))['A.MUL.1']!.state).toBe('practicing');
    expect(learnerModel(items('A.MUL.1', 50))['A.MUL.1']!.state).toBe('mastered');
  });

  it('a skill can be locked and still show a score (e.g. from the diagnostic)', () => {
    const m = learnerModel(items('A.DIV.1', 5));
    expect(m['A.DIV.1']!.state).toBe('locked');
    expect(m['A.DIV.1']!.score?.score).toBe(100);
  });
});

describe('smartMix', () => {
  const sum = (w: Record<string, number>) => Object.values(w).reduce((a, b) => a + b, 0);

  it('fresh learner: only the open root skills', () => {
    const w = smartMix(learnerModel([]));
    expect(Object.keys(w).sort()).toEqual(['A.ADD.1', 'A.MUL.1']);
    expect(sum(w)).toBeCloseTo(1);
  });

  it('mixes focus, next level and review in the planned shares', () => {
    const log = [
      ...items('A.MUL.1', 50), // mastered → review; opens DIV.1 and SQR.1 (next)
      ...items('A.ADD.1', 10, { wrong: 2 }), // 80 → focus; opens ADD.2 and SUB.1 (next)
    ];
    const m = learnerModel(log);
    const w = smartMix(m);
    expect(w['A.MUL.1']).toBeCloseTo(MIX.review);
    expect(w['A.ADD.1']).toBeCloseTo(MIX.focus);
    const next = ['A.DIV.1', 'A.SQR.1', 'A.ADD.2', 'A.SUB.1'];
    for (const id of next) expect(w[id]).toBeCloseTo(MIX.next / 4);
    expect(w['A.MUL.2']).toBeUndefined(); // locked
    expect(sum(w)).toBeCloseTo(1);
  });

  it('weaker focus skills come up more often', () => {
    const m = learnerModel([...items('A.ADD.1', 10, { wrong: 3 }), ...items('A.MUL.1', 10, { wrong: 1 })]);
    const w = smartMix(m);
    expect(w['A.ADD.1']!).toBeGreaterThan(w['A.MUL.1']!);
  });
});
