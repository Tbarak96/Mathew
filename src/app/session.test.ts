import { describe, expect, it } from 'vitest';
import { PracticeSession, type Clock, type SessionDeps } from './session';
import { createMemoryStore } from '../storage/store';
import { summarizeSession } from '../analytics/stats';
import { SKILLS } from '../curriculum/skills';
import { formatAnswer } from '../math';

class FakeClock implements Clock {
  t = Date.UTC(2027, 0, 1, 10);
  now() {
    return this.t;
  }
  advance(ms: number) {
    this.t += ms;
  }
}

function deps(over: Partial<SessionDeps> = {}) {
  let n = 0;
  const clock = new FakeClock();
  const store = createMemoryStore();
  return {
    clock,
    store,
    deps: {
      store,
      clock,
      seed: 123,
      newId: () => `id${n++}`,
      device: 'desktop',
      appVersion: 'test',
      ...over,
    } as SessionDeps,
  };
}

describe('PracticeSession', () => {
  it('runs a fixed-length session, persisting every attempt before the next item (AC6)', async () => {
    const { store, deps: d } = deps();
    const s = await PracticeSession.start({ mode: 'practice', skillIds: ['A.MUL.1'], itemCount: 3 }, d);
    for (let i = 0; i < 3; i++) {
      const item = s.next()!;
      const r = await s.submit(String(item.answer.num));
      expect(r.kind === 'answered' && r.correct && r.done).toBe(true);
      expect((await store.loadAll()).attempts).toHaveLength(i + 1);
    }
    expect(s.next()).toBeNull();
    expect(s.isFinished()).toBe(true);
    const all = await store.loadAll();
    expect(all.sessions[0]).toMatchObject({ id: s.id, plannedItems: 3, mode: 'practice' });
  });

  it('AC5: response time is measured from showing the item to submit', async () => {
    const { clock, deps: d } = deps();
    const s = await PracticeSession.start({ mode: 'practice', skillIds: ['A.ADD.1'], itemCount: 1 }, d);
    clock.advance(5000); // time before the item is shown does not count
    s.next();
    clock.advance(1234);
    const r = await s.submit('-1');
    expect(r.kind === 'answered' && r.attempt.responseMs).toBe(1234);
    expect(r.kind === 'answered' && r.correct).toBe(false);
    // the next try is timed from the previous wrong answer
    clock.advance(700);
    const r2 = await s.submit(String(s.currentItem!.answer.num));
    expect(r2.kind === 'answered' && r2.attempt.responseMs).toBe(700);
  });

  it('wrong answers keep the item open for another try; tries share an itemKey', async () => {
    const { store, deps: d } = deps();
    const s = await PracticeSession.start({ mode: 'practice', skillIds: ['A.MUL.1'], itemCount: 2 }, d);
    const item = s.next()!;
    const r1 = await s.submit('0');
    expect(r1).toMatchObject({ kind: 'answered', correct: false, done: false, tryIndex: 1 });
    expect(r1.kind === 'answered' && r1.attempt.errorTags.length).toBeGreaterThan(0);
    expect(s.currentItem).toBe(item);
    expect(s.canSkip()).toBe(false);
    const r2 = await s.submit(String(item.answer.num));
    expect(r2).toMatchObject({ correct: true, done: true, tryIndex: 2 });
    expect(s.completedItems).toBe(1);
    const all = (await store.loadAll()).attempts;
    expect(all.map((a) => a.tryIndex)).toEqual([1, 2]);
    expect(new Set(all.map((a) => a.itemKey)).size).toBe(1);
  });

  it('skip is offered only after 2 wrong tries and finishes the item', async () => {
    const { deps: d } = deps();
    const s = await PracticeSession.start({ mode: 'practice', skillIds: ['A.SQR.1'], itemCount: 1 }, d);
    s.next();
    expect(() => s.skip()).toThrow();
    await s.submit('0');
    await s.submit('0');
    expect(s.canSkip()).toBe(true);
    s.skip();
    expect(s.next()).toBeNull();
    expect(s.attempts).toHaveLength(2);
  });

  it('the answer can be revealed only after a wrong try; the item then counts as not solved', async () => {
    const { deps: d } = deps();
    const s = await PracticeSession.start({ mode: 'practice', skillIds: ['A.SQR.1'], itemCount: 2 }, d);
    const item = s.next()!;
    expect(s.canReveal()).toBe(false);
    expect(() => s.reveal()).toThrow();
    await s.submit('0');
    expect(s.canReveal()).toBe(true);
    expect(s.reveal()).toEqual({ item, answer: String(item.answer.num) });
    expect(s.completedItems).toBe(1);
    expect(s.attempts.every((a) => !a.correct)).toBe(true);
    expect(s.next()).not.toBe(item);
  });

  it('never offers the answer in a diagnostic', async () => {
    const { deps: d } = deps();
    const s = await PracticeSession.start({ mode: 'diagnostic', skillIds: ['A.SQR.1'], itemsPerSkill: 1 }, d);
    s.next();
    expect(s.canReveal()).toBe(false);
  });

  it('rejects unparseable input without recording an attempt', async () => {
    const { store, deps: d } = deps();
    const s = await PracticeSession.start({ mode: 'practice', skillIds: ['A.ADD.1'], itemCount: 1 }, d);
    s.next();
    expect(await s.submit('')).toEqual({ kind: 'invalid', reason: 'empty' });
    expect(await s.submit('abc')).toEqual({ kind: 'invalid', reason: 'invalid' });
    expect((await store.loadAll()).attempts).toHaveLength(0);
    expect(s.currentItem).not.toBeNull();
  });

  it('next() is idempotent while an item is open; submit without item throws', async () => {
    const { deps: d } = deps();
    const s = await PracticeSession.start({ mode: 'practice', skillIds: ['A.ADD.1'], itemCount: 1 }, d);
    await expect(s.submit('1')).rejects.toThrow();
    expect(s.next()).toBe(s.next());
  });

  it('timed session ends after the duration, finishing the open item', async () => {
    const { clock, deps: d } = deps();
    const s = await PracticeSession.start({ mode: 'practice', skillIds: ['A.MUL.1'], durationMs: 10_000 }, d);
    let answered = 0;
    let item;
    while ((item = s.next())) {
      clock.advance(3000);
      await s.submit(String(item.answer.num));
      answered++;
    }
    expect(answered).toBe(4);
    expect(s.totalItems).toBeNull();
  });

  it('AC4: no immediate repeats; ≤5% duplicates in 40 items (mixed, many seeds)', async () => {
    for (let seed = 0; seed < 50; seed++) {
      const { deps: d } = deps({ seed });
      const s = await PracticeSession.start(
        { mode: 'practice', skillIds: SKILLS.map((k) => k.id), itemCount: 40 },
        d,
      );
      const prompts: string[] = [];
      let item;
      while ((item = s.next())) {
        prompts.push(item.prompt);
        await s.submit(formatAnswer(item, item.answer));
      }
      for (let i = 1; i < prompts.length; i++) expect(prompts[i]).not.toBe(prompts[i - 1]);
      expect(prompts.length - new Set(prompts).size).toBeLessThanOrEqual(2);
    }
  });

  it('diagnostic: fixed items per skill in skill order', async () => {
    const { store, deps: d } = deps();
    const skills = ['A.ADD.1', 'A.MUL.1'];
    const s = await PracticeSession.start({ mode: 'diagnostic', skillIds: skills, itemsPerSkill: 2 }, d);
    expect(s.totalItems).toBe(4);
    const seen: string[] = [];
    let item;
    while ((item = s.next())) {
      seen.push(item.skillId);
      const r = await s.submit('1'); // diagnostic: one try, even when wrong
      expect(r.kind === 'answered' && r.done).toBe(true);
    }
    expect(seen).toEqual(['A.ADD.1', 'A.ADD.1', 'A.MUL.1', 'A.MUL.1']);
    const all = await store.loadAll();
    expect(all.attempts.every((a) => a.mode === 'diagnostic')).toBe(true);
    expect(all.sessions[0]?.plannedItems).toBe(4);
  });

  it('AC9: summary numbers match the stored events', async () => {
    const { clock, store, deps: d } = deps();
    const s = await PracticeSession.start(
      { mode: 'practice', skillIds: ['A.SQR.1', 'A.DIV.1'], itemCount: 20 },
      d,
    );
    let i = 0;
    let item;
    while ((item = s.next())) {
      clock.advance(500 + i * 100);
      if (i % 4 === 0) await s.submit('0'); // one wrong try first
      await s.submit(String(item.answer.num));
      i++;
    }
    const stored = (await store.loadAll()).attempts.filter((a) => a.sessionId === s.id);
    expect(summarizeSession(s.attempts)).toEqual(summarizeSession(stored));
    expect(summarizeSession(stored).accuracy).toBe(15 / 20);
  });

  it('rejects unknown or empty skills', async () => {
    const { deps: d } = deps();
    await expect(PracticeSession.start({ mode: 'practice', skillIds: [] }, d)).rejects.toThrow();
    await expect(PracticeSession.start({ mode: 'practice', skillIds: ['X.Y.1'] }, d)).rejects.toThrow();
  });

  it('smart session picks skills by weight and never picks a zero-weight skill', async () => {
    const { deps: d } = deps();
    const s = await PracticeSession.start(
      {
        mode: 'practice',
        skillIds: ['A.MUL.1', 'A.ADD.1', 'A.SQR.1'],
        skillWeights: { 'A.MUL.1': 0.8, 'A.ADD.1': 0.2, 'A.SQR.1': 0 },
        itemCount: 200,
      },
      d,
    );
    const counts: Record<string, number> = {};
    for (let i = 0; i < 200; i++) {
      const item = s.next()!;
      counts[item.skillId] = (counts[item.skillId] ?? 0) + 1;
      await s.submit('0');
      if (s.currentItem) {
        await s.submit('1');
        s.skip();
      }
    }
    expect(counts['A.SQR.1']).toBeUndefined();
    expect(counts['A.MUL.1']!).toBeGreaterThan(130);
    expect(counts['A.ADD.1']!).toBeGreaterThan(20);
  });

  it('rejects weights that give every skill zero', async () => {
    const { deps: d } = deps();
    await expect(
      PracticeSession.start({ mode: 'practice', skillIds: ['A.MUL.1'], skillWeights: { 'A.MUL.1': 0 } }, d),
    ).rejects.toThrow();
  });

  describe('frustration control', () => {
    /** Finishes one item: wrong first (then right) when `miss`, else right at once. */
    async function play(s: PracticeSession, miss: boolean) {
      const item = s.next()!;
      const right = String(Number(item.answer.num));
      if (miss) await s.submit('0');
      await s.submit(right);
      return item.skillId;
    }

    it('flags a skill after 3 misses in its last 4 items, once per session', async () => {
      const { deps: d } = deps();
      const s = await PracticeSession.start({ mode: 'practice', skillIds: ['A.MUL.2'], itemCount: 20 }, d);
      await play(s, true);
      await play(s, false);
      await play(s, true);
      expect(s.takeStruggle()).toBeNull();
      await play(s, true);
      expect(s.takeStruggle()).toBe('A.MUL.2');
      expect(s.takeStruggle()).toBeNull(); // consumed
      for (let i = 0; i < 4; i++) await play(s, true);
      expect(s.takeStruggle()).toBeNull(); // not again in the same session
    });

    it('easing off moves practice to the easier prerequisite skills', async () => {
      const { deps: d } = deps();
      const s = await PracticeSession.start({ mode: 'practice', skillIds: ['A.MUL.2'], itemCount: 40 }, d);
      s.easeOff('A.MUL.2');
      expect(s.activeSkillIds.sort()).toEqual(['A.ADD.2', 'A.MUL.1']);
      const seen = new Set<string>();
      for (let i = 0; i < 20; i++) seen.add(await play(s, false));
      expect(seen.has('A.MUL.2')).toBe(false);
    });

    it('a root skill hands its share to the other skills; alone, it stays', async () => {
      const { deps: d } = deps();
      const s = await PracticeSession.start(
        { mode: 'practice', skillIds: ['A.MUL.1', 'A.ADD.1'], itemCount: 10 },
        d,
      );
      s.easeOff('A.MUL.1');
      expect(s.activeSkillIds).toEqual(['A.ADD.1']);
      const { deps: d2 } = deps();
      const alone = await PracticeSession.start(
        { mode: 'practice', skillIds: ['A.MUL.1'], itemCount: 10 },
        d2,
      );
      alone.easeOff('A.MUL.1');
      expect(alone.activeSkillIds).toEqual(['A.MUL.1']);
    });

    it('never interrupts a diagnostic', async () => {
      const { deps: d } = deps();
      const s = await PracticeSession.start(
        { mode: 'diagnostic', skillIds: ['A.MUL.1'], itemsPerSkill: 5 },
        d,
      );
      for (let i = 0; i < 5; i++) {
        s.next();
        await s.submit('0');
      }
      expect(s.takeStruggle()).toBeNull();
    });
  });
});
