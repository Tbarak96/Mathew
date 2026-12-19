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
    expect(diagnose(xs)).toEqual({ findings: [], unclassified: 0 });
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
      { cause: 'speed', count: 1, topTag: null, examples: [], skillIds: ['A.MUL.1'] },
    ]);
  });

  it('counts unclassified errors and survives unknown generator versions', () => {
    const i = find('mul.2d1d', (x) => x.features.a === 47 && x.features.b === 6); // 282
    const odd = tries(i, [150]);
    const stale = tries(i, [7]).map((a) => ({ ...a, generatorVersion: 99 }));
    const d = diagnose([...odd, ...stale]);
    expect(d.unclassified).toBe(2);
  });
});
