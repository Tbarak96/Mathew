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
  // D2 — percents, fractions, ratios; and early inequalities (v0.4.0). Roots have no prerequisites on
  // purpose: these are the learner's priority topics and should not wait for arithmetic fluency.
  {
    id: 'P.PCT.1',
    name: 'אחוז ממספר',
    example: '35% מ-80',
    prerequisites: [],
    generators: ['pct.of'],
    targetMedianMs: 15000,
    mastery: { accuracy: 0.9, minAttempts: 30 },
  },
  {
    id: 'P.PCT.2',
    name: 'אחוז שינוי',
    example: '80 → 100',
    prerequisites: ['P.PCT.1'],
    generators: ['pct.change'],
    targetMedianMs: 30000,
    mastery: { accuracy: 0.9, minAttempts: 30 },
  },
  {
    id: 'P.PCT.3',
    name: 'אחוזים עוקבים',
    example: '+20% ואז −20%',
    prerequisites: ['P.PCT.2'],
    generators: ['pct.successive'],
    targetMedianMs: 60000,
    mastery: { accuracy: 0.9, minAttempts: 20 },
  },
  {
    id: 'F.FRC.1',
    name: 'שבר ↔ אחוז',
    example: '3/8 = 37.5%',
    prerequisites: [],
    generators: ['frac.percent'],
    targetMedianMs: 15000,
    mastery: { accuracy: 0.9, minAttempts: 30 },
  },
  {
    id: 'F.FRC.2',
    name: 'חיבור וחיסור שברים',
    example: '2/3 + 1/4',
    prerequisites: ['F.FRC.1'],
    generators: ['frac.add'],
    targetMedianMs: 40000,
    mastery: { accuracy: 0.9, minAttempts: 30 },
  },
  {
    id: 'R.RAT.1',
    name: 'יחס: חלק מתוך שלם',
    example: '3:5, סה״כ 40',
    prerequisites: [],
    generators: ['ratio.parts'],
    targetMedianMs: 45000,
    mastery: { accuracy: 0.9, minAttempts: 20 },
  },
  {
    id: 'I.INEQ.1',
    name: 'אי-שוויון ליניארי',
    example: '−3x + 4 < 10',
    prerequisites: [],
    generators: ['ineq.linear'],
    targetMedianMs: 45000,
    mastery: { accuracy: 0.9, minAttempts: 20 },
  },
  // v0.4.5: the rest of D1 and D2, so both chapters are complete.
  {
    id: 'A.ADD.3',
    name: 'חיבור וחיסור תלת-ספרתי',
    example: '487 + 356',
    prerequisites: ['A.ADD.2', 'A.SUB.1'],
    generators: ['add.3d'],
    targetMedianMs: 8000,
    mastery: { accuracy: 0.95, minAttempts: 30 },
  },
  {
    id: 'A.MUL.3',
    name: 'כפל דו-ספרתי בדו-ספרתי',
    example: '47 \u00d7 23',
    prerequisites: ['A.MUL.2'],
    generators: ['mul.2d2d'],
    targetMedianMs: 15000,
    mastery: { accuracy: 0.9, minAttempts: 30 },
  },
  {
    id: 'A.DIV.2',
    name: 'חילוק ושארית',
    example: '247 \u00f7 7 → שארית',
    prerequisites: ['A.DIV.1'],
    generators: ['div.rem'],
    targetMedianMs: 12000,
    mastery: { accuracy: 0.9, minAttempts: 30 },
  },
  {
    id: 'A.POW.1',
    name: 'חזקות של 2, 3 ו-5, חזקות שלישיות',
    example: '2\u2077, 5\u00b3',
    prerequisites: ['A.SQR.1'],
    generators: ['pow.small'],
    targetMedianMs: 3000,
    mastery: { accuracy: 0.95, minAttempts: 30 },
  },
  {
    id: 'A.EST.1',
    name: 'אומדן וסדרי גודל',
    example: '\u2248 487 \u00d7 21',
    prerequisites: ['A.MUL.2'],
    generators: ['est.mag'],
    targetMedianMs: 8000,
    mastery: { accuracy: 0.9, minAttempts: 20 },
  },
  {
    id: 'A.ORD.1',
    name: 'סדר פעולות ומספרים שליליים',
    example: '7 \u2212 3 \u00d7 4',
    prerequisites: ['A.MUL.1', 'A.SUB.1'],
    generators: ['ord.ops'],
    targetMedianMs: 15000,
    mastery: { accuracy: 0.9, minAttempts: 30 },
  },
  {
    id: 'P.PCT.4',
    name: 'בעיות מילוליות באחוזים',
    example: 'הנחה, מחיר מקורי',
    prerequisites: ['P.PCT.2'],
    generators: ['pct.word'],
    targetMedianMs: 45000,
    mastery: { accuracy: 0.9, minAttempts: 20 },
  },
  {
    id: 'P.PCT.5',
    name: 'טבלאות עם אחוזים',
    example: 'חלק מהסך, שינוי',
    prerequisites: ['P.PCT.1'],
    generators: ['pct.table'],
    targetMedianMs: 60000,
    mastery: { accuracy: 0.9, minAttempts: 20 },
  },
  {
    id: 'F.FRC.3',
    name: 'כפל וחילוק שברים',
    example: '2/3 \u00f7 4/9',
    prerequisites: ['F.FRC.1'],
    generators: ['frac.muldiv'],
    targetMedianMs: 30000,
    mastery: { accuracy: 0.9, minAttempts: 30 },
  },
  {
    id: 'F.FRC.4',
    name: 'השוואת שברים',
    example: '5/8 או 3/5?',
    prerequisites: ['F.FRC.1'],
    generators: ['frac.compare'],
    targetMedianMs: 45000,
    mastery: { accuracy: 0.9, minAttempts: 20 },
  },
  {
    id: 'R.RAT.2',
    name: 'פרופורציה וקנה מידה',
    example: 'a:b, b:c → a:c',
    prerequisites: ['R.RAT.1'],
    generators: ['ratio.prop'],
    targetMedianMs: 60000,
    mastery: { accuracy: 0.9, minAttempts: 20 },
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
