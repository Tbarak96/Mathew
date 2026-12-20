import type { SkillId } from '../math/item';

/** A sub-topic of the syllabus: the skills that already exist, plus the ones still to be built. */
export interface Topic {
  id: string;
  /** Hebrew display name. */
  name: string;
  skillIds: SkillId[];
  /** Hebrew names of sub-topics not built yet. */
  planned: string[];
}

export interface Domain {
  id: string;
  name: string;
  /** Release that brings most of this domain (see ROADMAP). */
  release: string;
  topics: Topic[];
}

/**
 * The syllabus as the learner sees it: domains → topics → skills. It describes mathematics, not an
 * exam (PRD P12); mirrors docs/CURRICULUM.md.
 */
export const SYLLABUS: readonly Domain[] = [
  {
    id: 'D1',
    name: 'חשבון ותחושת מספר',
    release: 'v0.1–v0.3',
    topics: [
      {
        id: 'D1.ADDSUB',
        name: 'חיבור וחיסור',
        skillIds: ['A.ADD.1', 'A.ADD.2', 'A.SUB.1'],
        planned: ['חיבור וחיסור תלת-ספרתי'],
      },
      {
        id: 'D1.MULDIV',
        name: 'כפל וחילוק',
        skillIds: ['A.MUL.1', 'A.DIV.1', 'A.MUL.2'],
        planned: ['כפל דו-ספרתי בדו-ספרתי', 'חילוק ארוך ושארית'],
      },
      {
        id: 'D1.POW',
        name: 'ריבועים וחזקות',
        skillIds: ['A.SQR.1'],
        planned: ['חזקות של 2, 3 ו-5, חזקות שלישיות'],
      },
      {
        id: 'D1.SENSE',
        name: 'אומדן וסדר פעולות',
        skillIds: [],
        planned: ['אומדן וסדרי גודל', 'סדר פעולות ומספרים שליליים'],
      },
    ],
  },
  {
    id: 'D2',
    name: 'שברים, עשרוניים, אחוזים ויחסים',
    release: 'v0.4',
    topics: [
      {
        id: 'D2.PCT',
        name: 'אחוזים',
        skillIds: ['P.PCT.1', 'P.PCT.2', 'P.PCT.3'],
        planned: ['בעיות מילוליות באחוזים', 'טבלאות וגרפים עם אחוזים'],
      },
      {
        id: 'D2.FRAC',
        name: 'שברים ועשרוניים',
        skillIds: ['F.FRC.1', 'F.FRC.2'],
        planned: ['כפל וחילוק שברים', 'השוואת שברים'],
      },
      {
        id: 'D2.RATIO',
        name: 'יחס ופרופורציה',
        skillIds: ['R.RAT.1'],
        planned: ['פרופורציה ושינוי קנה מידה'],
      },
    ],
  },
  {
    id: 'D3',
    name: 'תכונות של מספרים',
    release: 'v0.5',
    topics: [
      { id: 'D3.DIV', name: 'התחלקות וראשוניים', skillIds: [], planned: ['כללי התחלקות', 'פירוק לראשוניים'] },
      { id: 'D3.GCD', name: 'מחלק וכפולה משותפים', skillIds: [], planned: ['ממ"מ וכמ"מ'] },
      { id: 'D3.REM', name: 'שאריות וזוגיות', skillIds: [], planned: ['שאריות', 'זוגי ואי-זוגי'] },
      { id: 'D3.EXP', name: 'חזקות ושורשים', skillIds: [], planned: ['חוקי חזקות', 'ספרת אחדות'] },
    ],
  },
  {
    id: 'D4',
    name: 'אלגברה',
    release: 'v0.6',
    topics: [
      {
        id: 'D4.LIN',
        name: 'משוואות ומערכות',
        skillIds: [],
        planned: ['משוואה ליניארית', 'מערכת של שתי משוואות'],
      },
      {
        id: 'D4.INEQ',
        name: 'אי-שוויונות וערך מוחלט',
        skillIds: ['I.INEQ.1'],
        planned: ['אי-שוויון כפול', 'ערך מוחלט'],
      },
      {
        id: 'D4.QUAD',
        name: 'משוואות ריבועיות',
        skillIds: [],
        planned: ['פירוק לגורמים', 'נוסחאות כפל מקוצר'],
      },
      { id: 'D4.FUNC', name: 'פונקציות וסדרות', skillIds: [], planned: ['סימון פונקציות', 'סדרות'] },
    ],
  },
  {
    id: 'D5',
    name: 'בעיות מילוליות',
    release: 'משולב בכל נושא',
    topics: [
      { id: 'D5.RATE', name: 'קצב ועבודה', skillIds: [], planned: ['מהירות ודרך', 'הספק עבודה'] },
      {
        id: 'D5.MONEY',
        name: 'תערובות, ריבית ורווח',
        skillIds: [],
        planned: ['תערובות', 'ריבית', 'רווח והפסד'],
      },
      { id: 'D5.SETS', name: 'קבוצות חופפות', skillIds: [], planned: ['קבוצות חופפות'] },
      { id: 'D5.TRANS', name: 'מטקסט למשוואה', skillIds: [], planned: ['תרגום טקסט למשוואה'] },
    ],
  },
  {
    id: 'D6',
    name: 'סטטיסטיקה, קומבינטוריקה והסתברות',
    release: 'v0.7',
    topics: [
      {
        id: 'D6.STAT',
        name: 'סטטיסטיקה',
        skillIds: [],
        planned: ['ממוצע, חציון וטווח', 'ממוצע משוקלל', 'סטיית תקן'],
      },
      { id: 'D6.COMB', name: 'קומבינטוריקה', skillIds: [], planned: ['תמורות וצירופים'] },
      { id: 'D6.PROB', name: 'הסתברות', skillIds: [], planned: ['הסתברות בסיסית', 'משלים, "וגם" ו"או"'] },
    ],
  },
  {
    id: 'D7',
    name: 'Data Insights (החלק הכמותי)',
    release: 'משולב בנושאים',
    topics: [
      { id: 'D7.DS', name: 'Data Sufficiency', skillIds: [], planned: ['לוגיקת מספיקות'] },
      { id: 'D7.DATA', name: 'טבלאות וגרפים', skillIds: [], planned: ['ניתוח טבלאות', 'קריאת גרפים'] },
      { id: 'D7.TPA', name: 'ניתוח דו-חלקי', skillIds: [], planned: ['ניתוח דו-חלקי'] },
    ],
  },
];

/** The domain a skill belongs to (e.g. 'D1'), or undefined if it is not in the syllabus. */
export function domainOf(skillId: SkillId, syllabus: readonly Domain[] = SYLLABUS): string | undefined {
  return syllabus.find((d) => d.topics.some((t) => t.skillIds.includes(skillId)))?.id;
}

/** Mental arithmetic: a short warm-up, not the focus of smart practice (PM decision, v0.4.0). */
export const WARMUP_DOMAIN = 'D1';

/** Returns a list of problems; empty means every skill sits in exactly one topic and ids are unique. */
export function validateSyllabus(syllabus: readonly Domain[], skillIds: readonly SkillId[]): string[] {
  const problems: string[] = [];
  const topicIds = syllabus.flatMap((d) => d.topics.map((t) => t.id));
  if (new Set(topicIds).size !== topicIds.length) problems.push('duplicate topic ids');
  if (new Set(syllabus.map((d) => d.id)).size !== syllabus.length) problems.push('duplicate domain ids');
  const placed = syllabus.flatMap((d) => d.topics.flatMap((t) => t.skillIds));
  for (const id of skillIds) {
    const n = placed.filter((p) => p === id).length;
    if (n !== 1) problems.push(`${id}: in ${n} topics`);
  }
  for (const id of placed) if (!skillIds.includes(id)) problems.push(`${id}: unknown skill`);
  for (const d of syllabus)
    for (const t of d.topics)
      if (t.skillIds.length === 0 && t.planned.length === 0) problems.push(`${t.id}: empty topic`);
  return problems;
}
