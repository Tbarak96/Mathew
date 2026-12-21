import { describe, expect, it } from 'vitest';
import { splitMath } from './mathText';

const maths = (s: string) =>
  splitMath(s)
    .filter((x) => x.math)
    .map((x) => x.text);

describe('splitMath', () => {
  it('isolates ratios, equations and fractions, keeping sentence punctuation outside', () => {
    expect(maths('היחס בין ספרי עיון לספרי קריאה הוא 5:8. יש 52 בסך הכול.')).toEqual(['5:8']);
    expect(maths('a:b = 2:3 ו-b:c = 4:5. מה היחס a:c?')).toEqual(['a:b = 2:3', 'b:c = 4:5', 'a:c']);
    expect(maths('במפה בקנה מידה 1:5000, המרחק')).toEqual(['1:5000']);
    expect(maths('ענית 63, וזו התוצאה של 7 × 9 = 63: עובדה סמוכה')).toEqual(['7 × 9 = 63']);
    expect(maths('כתוב כשבר (למשל 3/4).')).toEqual(['3/4']);
  });

  it('leaves plain numbers and words alone and keeps the text intact', () => {
    const s = 'מחיר עלה מ-220 ל-275. בכמה אחוזים הוא עלה?';
    expect(maths(s)).toEqual([]);
    for (const t of ['a:b = 2:3 ו-b:c = 4:5. מה היחס a:c?', s, 'ענית 63, וזו התוצאה של 7 × 9 = 63.'])
      expect(
        splitMath(t)
          .map((x) => x.text)
          .join(''),
      ).toBe(t);
  });

  it('leaves very long text untouched (bounded work on imported data)', () => {
    const long = '('.repeat(50_000);
    expect(splitMath(long)).toEqual([{ text: long, math: false }]);
  });
});
