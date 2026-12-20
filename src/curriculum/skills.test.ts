import { describe, expect, it } from 'vitest';
import { SKILLS, getSkill, validateCurriculum, type Skill } from './skills';
import { ALL_GENERATORS as MVP_GENERATORS } from '../math';

const genIds = MVP_GENERATORS.map((g) => g.id);

describe('curriculum', () => {
  it('MVP curriculum is valid (DAG, references resolve, every skill has a generator)', () => {
    expect(validateCurriculum(SKILLS, genIds)).toEqual([]);
  });

  it('every generator belongs to the skill that lists it', () => {
    for (const s of SKILLS)
      for (const g of s.generators) expect(MVP_GENERATORS.find((x) => x.id === g)?.skillId).toBe(s.id);
  });

  it('detects cycles, unknown references and bad values', () => {
    const base: Skill = { ...SKILLS[0]!, id: 'X.A.1', prerequisites: ['X.B.1'], generators: ['add.2d1d'] };
    const bad: Skill[] = [
      base,
      { ...base, id: 'X.B.1', prerequisites: ['X.A.1'] },
      { ...base, id: 'bad', prerequisites: ['NOPE.X.1'], generators: [], targetMedianMs: 0 },
      {
        ...base,
        id: 'X.C.1',
        prerequisites: [],
        generators: ['nope'],
        mastery: { accuracy: 2, minAttempts: 1 },
      },
      { ...base, id: 'X.C.1', prerequisites: [] },
    ];
    const problems = validateCurriculum(bad, genIds).join('\n');
    for (const p of [
      'prerequisite cycle',
      'bad id format',
      'no generators',
      'unknown prerequisite',
      'non-positive target',
      'unknown generator',
      'bad accuracy',
      'duplicate',
    ])
      expect(problems).toContain(p);
  });

  it('getSkill', () => {
    expect(getSkill('A.MUL.1').name).toBeTruthy();
    expect(() => getSkill('Z.Z.9')).toThrow();
  });
});
