import { describe, expect, it } from 'vitest';
import { SKILLS } from '../curriculum/skills';
import { LESSONS, getLesson } from './lessons';

/** Tiny arithmetic evaluator for worked examples (+ − × ÷ and parentheses); no eval. */
function calcExample(expr: string): number {
  const tokens = expr
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .match(/\d+|[-+*/()]/g)!;
  let i = 0;
  const atom = (): number => {
    const tok = tokens[i++]!;
    if (tok === '(') {
      const v = sum();
      i++; // ')'
      return v;
    }
    return Number(tok);
  };
  const product = (): number => {
    let v = atom();
    while (tokens[i] === '*' || tokens[i] === '/') v = tokens[i++] === '*' ? v * atom() : v / atom();
    return v;
  };
  const sum = (): number => {
    let v = product();
    while (tokens[i] === '+' || tokens[i] === '-') v = tokens[i++] === '+' ? v + product() : v - product();
    return v;
  };
  return sum();
}

describe('lessons', () => {
  it('every skill has exactly one concise lesson', () => {
    for (const s of SKILLS) expect(LESSONS.filter((l) => l.skillId === s.id)).toHaveLength(1);
    for (const l of LESSONS) {
      expect(l.steps.length).toBeGreaterThan(0);
      expect(l.steps.length).toBeLessThanOrEqual(4);
      expect(l.idea.length).toBeLessThan(80);
      expect(l.habit.length).toBeLessThan(120);
    }
    expect(getLesson('Z.Z.1')).toBeUndefined();
  });

  it('the example checker itself works', () => {
    expect(calcExample('20 × 14 + (3*3)')).toBe(289);
    expect(calcExample('83 − 30 + 1')).toBe(54);
  });

  it('every "=" step of each worked example is arithmetically true', () => {
    for (const l of LESSONS) {
      for (const chain of l.example.replace(/(\d+)²/g, '($1*$1)').split('→')) {
        const sides = chain
          .split('=')
          .map((s) => s.trim())
          .filter((s) => /^[\d\s+\-−×÷*/()]+$/.test(s));
        expect(new Set(sides.map(calcExample)).size, l.skillId).toBeLessThanOrEqual(1);
      }
    }
  });
});
