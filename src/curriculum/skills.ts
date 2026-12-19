import type { SkillId } from '../math/item';

export interface Skill {
  id: SkillId;
  /** Hebrew display name. */
  name: string;
  /** Short LTR example shown next to the name. */
  example: string;
  prerequisites: SkillId[];
  generators: string[];
  /** Fluency target: median response time on correct answers. */
  targetMedianMs: number;
  mastery: { accuracy: number; minAttempts: number };
}

export const SKILLS: readonly Skill[] = [
  {
    id: 'A.ADD.1',
    name: 'חיבור דו-ספרתי וחד-ספרתי',
    example: '47 + 8',
    prerequisites: [],
    generators: ['add.2d1d'],
    targetMedianMs: 2500,
    mastery: { accuracy: 0.95, minAttempts: 30 },
  },
  {
    id: 'A.ADD.2',
    name: 'חיבור דו-ספרתי',
    example: '47 + 38',
    prerequisites: ['A.ADD.1'],
    generators: ['add.2d2d'],
    targetMedianMs: 4000,
    mastery: { accuracy: 0.95, minAttempts: 30 },
  },
  {
    id: 'A.SUB.1',
    name: 'חיסור עד 100',
    example: '83 \u2212 29',
    prerequisites: ['A.ADD.1'],
    generators: ['sub.2d'],
    targetMedianMs: 4000,
    mastery: { accuracy: 0.95, minAttempts: 30 },
  },
  {
    id: 'A.MUL.1',
    name: 'לוח הכפל עד 12',
    example: '7 \u00d7 8',
    prerequisites: [],
    generators: ['mul.facts'],
    targetMedianMs: 2500,
    mastery: { accuracy: 0.97, minAttempts: 50 },
  },
  {
    id: 'A.DIV.1',
    name: 'חילוק (הפוך ללוח הכפל)',
    example: '56 \u00f7 8',
    prerequisites: ['A.MUL.1'],
    generators: ['div.facts'],
    targetMedianMs: 3000,
    mastery: { accuracy: 0.97, minAttempts: 40 },
  },
  {
    id: 'A.MUL.2',
    name: 'כפל דו-ספרתי בחד-ספרתי',
    example: '47 \u00d7 6',
    prerequisites: ['A.MUL.1', 'A.ADD.2'],
    generators: ['mul.2d1d'],
    targetMedianMs: 6000,
    mastery: { accuracy: 0.95, minAttempts: 30 },
  },
  {
    id: 'A.SQR.1',
    name: 'ריבועים עד 25',
    example: '17\u00b2',
    prerequisites: ['A.MUL.1'],
    generators: ['sqr.1to25'],
    targetMedianMs: 3000,
    mastery: { accuracy: 0.95, minAttempts: 30 },
  },
];

export function getSkill(id: SkillId): Skill {
  const s = SKILLS.find((x) => x.id === id);
  if (!s) throw new Error(`unknown skill: ${id}`);
  return s;
}

/** Returns a list of problems; empty means the graph is valid. */
export function validateCurriculum(skills: readonly Skill[], generatorIds: readonly string[]): string[] {
  const problems: string[] = [];
  const ids = new Set(skills.map((s) => s.id));
  if (ids.size !== skills.length) problems.push('duplicate skill ids');
  for (const s of skills) {
    if (!/^[A-Z]+\.[A-Z]+\.\d+$/.test(s.id)) problems.push(`${s.id}: bad id format`);
    if (s.generators.length === 0) problems.push(`${s.id}: no generators`);
    for (const g of s.generators)
      if (!generatorIds.includes(g)) problems.push(`${s.id}: unknown generator ${g}`);
    for (const p of s.prerequisites) if (!ids.has(p)) problems.push(`${s.id}: unknown prerequisite ${p}`);
    if (s.targetMedianMs <= 0) problems.push(`${s.id}: non-positive target`);
    if (s.mastery.accuracy <= 0 || s.mastery.accuracy > 1) problems.push(`${s.id}: bad accuracy threshold`);
  }
  // cycle detection (DFS)
  const state = new Map<string, 'visiting' | 'done'>();
  const byId = new Map(skills.map((s) => [s.id, s]));
  const visit = (id: string): boolean => {
    if (state.get(id) === 'done') return false;
    if (state.get(id) === 'visiting') return true;
    state.set(id, 'visiting');
    const cyc = (byId.get(id)?.prerequisites ?? []).some(visit);
    state.set(id, 'done');
    return cyc;
  };
  if (skills.some((s) => visit(s.id))) problems.push('prerequisite cycle');
  return problems;
}
