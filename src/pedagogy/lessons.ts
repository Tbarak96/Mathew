import type { SkillId } from '../math/item';

/**
 * A short learning card per skill (B-047): one idea, a few steps, one worked example and one habit to
 * build over time. Kept deliberately brief: read in under a minute, then practise.
 */
export interface Lesson {
  skillId: SkillId;
  /** The technique in one sentence. */
  idea: string;
  steps: string[];
  /** Worked example, shown left-to-right. */
  example: string;
  /** The long-term habit this skill should build. */
  habit: string;
}

export const LESSONS: readonly Lesson[] = [
  {
    skillId: 'A.ADD.1',
    idea: 'משלימים לעשרת הקרובה, ואז מוסיפים את מה שנשאר.',
    steps: ['כמה חסר עד העשרת הבאה?', 'מוסיפים את זה ומגיעים למספר עגול.', 'מוסיפים את השארית.'],
    example: '47 + 8 = 47 + 3 + 5 = 50 + 5 = 55',
    habit: 'לפני כל חיבור, לחפש קודם את העשרת הקרובה.',
  },
  {
    skillId: 'A.ADD.2',
    idea: 'מחברים משמאל לימין: קודם עשרות, אחר כך אחדות.',
    steps: ['מחברים את העשרות.', 'מחברים את האחדות.', 'מצרפים את שתי התוצאות.'],
    example: '47 + 38 = (40 + 30) + (7 + 8) = 70 + 15 = 85',
    habit: 'להעריך את סדר הגודל לפני החישוב, למשל 50 + 40 ≈ 90, ולבדוק שהתשובה קרובה.',
  },
  {
    skillId: 'A.SUB.1',
    idea: 'מעגלים את המספר שמחסירים, ואחר כך מתקנים.',
    steps: ['מעגלים את המחוסר לעשרת הקרובה.', 'מחסירים את המספר העגול.', 'מתקנים בהפרש.'],
    example: '83 − 29 = 83 − 30 + 1 = 53 + 1 = 54',
    habit: 'להפוך חיסור "לא נוח" לחיסור של מספר עגול ותיקון קטן.',
  },
  {
    skillId: 'A.MUL.1',
    idea: 'נשענים על עובדות עוגן (×2, ×5, ×10) וגוזרים מהן את השאר.',
    steps: ['מוצאים עוגן קרוב.', 'מוסיפים או מורידים כפולה אחת.', 'בפעם הבאה מנסים לשלוף מהזיכרון.'],
    example: '7 × 8 = 7 × 10 − 7 × 2 = 70 − 14 = 56',
    habit: 'סבבים קצרים ותכופים, 5 דקות ביום, עדיפים על סבב ארוך אחד. המטרה היא שליפה, לא חישוב.',
  },
  {
    skillId: 'A.DIV.1',
    idea: 'כל חילוק הוא שאלה הפוכה בלוח הכפל.',
    steps: ['שואלים: כמה פעמים המחלק נכנס?', 'מחפשים את עובדת הכפל המתאימה.'],
    example: '56 ÷ 8 → 8 × ? = 56 → 7',
    habit: 'לחזק את לוח הכפל. כל שיפור שם משפר גם את החילוק.',
  },
  {
    skillId: 'A.MUL.2',
    idea: 'מפרקים לעשרות ואחדות, כופלים כל חלק ומחברים.',
    steps: ['מעריכים קודם: עגלו ל-50 × 6 = 300.', 'עשרות × המספר.', 'אחדות × המספר.', 'מחברים.'],
    example: '47 × 6 = 40 × 6 + 7 × 6 = 240 + 42 = 282',
    habit: 'תמיד להעריך לפני שמחשבים. הערכה תופסת טעויות בסדר גודל.',
  },
  {
    skillId: 'A.SQR.1',
    idea: 'זוכרים בעל-פה עד 15², ומעבר לזה מחשבים מריבוע קרוב.',
    steps: [
      'בוחרים מרחק d לעשרת עגולה.',
      'n² = (n + d)(n − d) + d².',
      'מחשבים את המכפלה העגולה ומוסיפים d².',
    ],
    example: '17² = 20 × 14 + 3² = 280 + 9 = 289',
    habit: 'ריבועים עד 25 חוזרים כל הזמן ב-GMAT. שווה לשנן אותם עד שהם נשלפים מיד.',
  },
];

export function getLesson(skillId: string): Lesson | undefined {
  return LESSONS.find((l) => l.skillId === skillId);
}
