import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '../storage/store';
import { attempt } from '../test-fixtures';
import { diagnosticConfig, loadProgress, smartConfig, unlockedBy } from './progress';

const mul = (i: number, correct = true) =>
  attempt({
    id: `m${i}`,
    itemKey: `m${i}`,
    correct,
    ts: `2027-01-01T10:00:${String(i).padStart(2, '0')}.000Z`,
  });

describe('progress service', () => {
  it('fresh learner: warm-up draws from open arithmetic roots, smart practice from open study topics', async () => {
    const warm = await smartConfig(createMemoryStore(), { durationMs: 300_000 }, 'warmup');
    expect(warm.skillIds.sort()).toEqual(['A.ADD.1', 'A.MUL.1']);
    const c = await smartConfig(createMemoryStore(), { itemCount: 10 });
    expect(c.skillIds.sort()).toEqual(['F.FRC.1', 'I.INEQ.1', 'P.PCT.1', 'R.RAT.1']);
    expect(c.itemCount).toBe(10);
    expect(c.mode).toBe('practice');
  });

  it('reports the skills a session opened', async () => {
    const store = createMemoryStore();
    const earlier = [0, 1, 2].map((i) => mul(i));
    const session = [3, 4, 5, 6].map((i) => mul(i));
    for (const a of [...earlier, ...session]) await store.appendAttempt(a);
    expect((await unlockedBy(store, session)).sort()).toEqual(['A.DIV.1', 'A.SQR.1']);
    expect(await unlockedBy(store, [])).toEqual([]);
    expect((await loadProgress(store))['A.MUL.1']!.state).toBe('practicing');
  });

  it('the opening diagnostic covers only open skills that are not mastered yet', async () => {
    const fresh = await diagnosticConfig(createMemoryStore());
    expect(fresh.skillIds.sort()).toEqual([
      'A.ADD.1',
      'A.MUL.1',
      'F.FRC.1',
      'I.INEQ.1',
      'P.PCT.1',
      'R.RAT.1',
    ]);
    expect(fresh).toMatchObject({ mode: 'diagnostic', itemsPerSkill: 5 });
    const store = createMemoryStore();
    for (let i = 0; i < 7; i++) await store.appendAttempt(mul(i));
    const after = await diagnosticConfig(store);
    expect(after.skillIds).toEqual(expect.arrayContaining(['A.DIV.1', 'A.SQR.1', 'A.MUL.1']));
  });
});
