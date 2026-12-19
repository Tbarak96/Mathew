import { describe, expect, it } from 'vitest';
import { PracticeSession, type Clock, type SessionDeps } from './session';
import { createMemoryStore } from '../storage/store';
import { summarizeSession } from '../analytics/stats';
import { SKILLS } from '../curriculum/skills';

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
      expect(r.kind === 'answered' && r.correct).toBe(true);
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
    while (s.next()) {
      clock.advance(3000);
      await s.submit('0');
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
        await s.submit('0');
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
      await s.submit('1');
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
      await s.submit(i % 4 === 0 ? '0' : String(item.answer.num));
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
});
