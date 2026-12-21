import { describe, expect, it } from 'vitest';
import { diagnose } from './diagnose';
import { MVP_GENERATORS, makeItem, toString, type Item } from '../math';
import { attempt } from '../test-fixtures';
import type { AttemptEvent } from '../storage/events';

let n = 0;
function tries(item: Item, answers: (number | 'ok')[], ms = 1000): AttemptEvent[] {
  const key = `k${n++}`;
  return answers.map((a, idx) =>
    attempt({
      id: `${key}-${idx}`,
      itemKey: key,
      tryIndex: idx + 1,
      skillId: item.skillId,
      generatorId: item.generatorId,
      generatorVersion: item.generatorVersion,
      seed: item.seed,
      prompt: item.prompt,
      correctAnswer: toString(item.answer),
      userAnswer: a === 'ok' ? toString(item.answer) : String(a),
      correct: a === 'ok',
      responseMs: ms,
    }),
  );
}
const gen = (id: string) => MVP_GENERATORS.find((g) => g.id === id)!;
function find(id: string, pred: (i: Item) => boolean): Item {
  for (let s = 0; ; s++) {
    const i = makeItem(gen(id), s);
    if (pred(i)) return i;
  }
}

describe('diagnose', () => {
  it('no errors and fast ⇒ no findings', () => {
    const xs = Array.from({ length: 6 }, (_, s) => tries(makeItem(gen('mul.facts'), s), ['ok'])).flat();
    expect(diagnose(xs)).toEqual({ findings: [], unclassified: 0, unclassifiedItems: [], wrongItems: 0 });
  });

  it('ranks fact-recall errors first and names the skill to practise', () => {
    const facts = [0, 1, 2].map((s) => {
      const i = makeItem(gen('mul.facts'), s);
      const a = i.features.a as number;
      const b = i.features.b as number;
      return tries(i, [a * (b + 1), 'ok']);
    });
    const carry = find('add.2d2d', (i) => (i.features.carries as number) > 0);
    const xs = [...facts.flat(), ...tries(carry, [Number(carry.answer.num) - 10, 'ok'])];
    const d = diagnose(xs);
    expect(d.findings[0]).toMatchObject({
      cause: 'facts',
      count: 3,
      topTag: 'fact_neighbor',
      skillIds: ['A.MUL.1'],
    });
    expect(d.findings[0]!.examples).toHaveLength(3);
    expect(d.findings.find((x) => x.cause === 'technique')).toMatchObject({
      topTag: 'carry',
      skillIds: ['A.ADD.2'],
    });
  });

  it('flags speed when accurate but slower than target', () => {
    const xs = Array.from({ length: 6 }, (_, s) => tries(makeItem(gen('mul.facts'), s), ['ok'], 9000)).flat();
    expect(diagnose(xs).findings).toEqual([
      expect.objectContaining({
        cause: 'speed',
        count: 1,
        skillIds: ['A.MUL.1'],
        nextStep: 'fluency',
        slow: [{ skillId: 'A.MUL.1', medianMs: 9000, targetMs: 2500 }],
      }),
    ]);
  });

  it('counts unclassified errors and survives unknown generator versions', () => {
    const i = find('mul.2d1d', (x) => x.features.a === 47 && x.features.b === 6); // 282
    const odd = tries(i, [150]);
    const stale = tries(i, [7]).map((a) => ({ ...a, generatorVersion: 99 }));
    const d = diagnose([...odd, ...stale]);
    expect(d.unclassified).toBe(2);
  });

  it('explains each wrong item with its own numbers, without revealing the answer', () => {
    const i = find('mul.facts', (x) => x.features.a === 7 && x.features.b === 8);
    const d = diagnose(tries(i, [63, 'ok']));
    expect(d.wrongItems).toBe(1);
    expect(d.findings[0]!.evidence).toEqual([
      {
        skillId: 'A.MUL.1',
        prompt: '7 × 8',
        given: '63',
        tag: 'fact_neighbor',
        detail: { fact: '7 × 9 = 63' },
        selfCorrected: true,
      },
    ]);
    expect(d.findings[0]!.nextStep).toBe('drill');
  });

  it('errors fixed alone on retry point at haste; unfixed ones at a missing technique', () => {
    const carryItems = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]
      .map((s) => makeItem(gen('add.2d2d'), s))
      .filter((x) => (x.features.carries as number) > 0)
      .slice(0, 3);
    expect(carryItems).toHaveLength(3);
    const fixed = carryItems.flatMap((x) => tries(x, [Number(x.answer.num) - 10, 'ok']));
    const notFixed = carryItems.flatMap((x) =>
      tries(x, [Number(x.answer.num) - 10, Number(x.answer.num) - 10]),
    );
    const a = diagnose(fixed).findings.find((f) => f.cause === 'technique')!;
    const b = diagnose(notFixed).findings.find((f) => f.cause === 'technique')!;
    expect(a).toMatchObject({ selfCorrected: 3, nextStep: 'slow_down' });
    expect(b).toMatchObject({ selfCorrected: 0, nextStep: 'lesson', lessonSkillId: 'A.ADD.2' });
  });

  it('a cause seen in earlier sessions counts as a recurring pattern and escalates to the lesson', () => {
    const carry = (s: number) => find('add.2d2d', (x) => (x.features.carries as number) > 0 && x.seed >= s);
    const past = [100, 200, 300].flatMap((s) => {
      const x = carry(s);
      return tries(x, [Number(x.answer.num) - 10, 'ok']);
    });
    const now = carry(400);
    const session = tries(now, [Number(now.answer.num) - 10, 'ok']);
    const alone = diagnose(session).findings[0]!;
    const withHistory = diagnose(session, [...past, ...session]).findings[0]!;
    expect(alone).toMatchObject({ recurring: 0, nextStep: 'slow_down' });
    expect(withHistory).toMatchObject({ recurring: 3, nextStep: 'lesson' });
  });

  it('lists unclassified wrong items instead of hiding them', () => {
    const i = find('mul.2d1d', (x) => x.features.a === 47 && x.features.b === 6);
    const d = diagnose(tries(i, [150]));
    expect(d.unclassifiedItems).toEqual([
      expect.objectContaining({ prompt: i.prompt, given: '150', tag: 'other' }),
    ]);
  });
});
