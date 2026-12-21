import { expect, test } from '@playwright/test';
import { answer, answerCorrectly, respond, solve, solveTopic, startPractice } from './helpers';

/** Answers the remaining items of an n-item session correctly; the last one ends on the summary. */
async function finish(page: import('@playwright/test').Page, n: number, check?: () => Promise<void>) {
  for (let i = 0; i < n; i++) {
    if (check) await check();
    if (i < n - 1) await answerCorrectly(page);
    else await answer(page, await solve(page));
  }
  await expect(page.getByRole('heading', { name: 'סיכום' })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mathew' })).toBeVisible();
});

test('syllabus shows topics, states and what unlocks each skill', async ({ page }) => {
  await page.getByRole('button', { name: 'סילבוס והתקדמות' }).click();
  await expect(page.getByRole('heading', { name: 'סילבוס והתקדמות' })).toBeVisible();
  await expect(page.getByTestId('skill-A.MUL.1')).toContainText('טרם נבדק');
  await expect(page.getByTestId('skill-A.DIV.1')).toContainText('נעול');
  await expect(page.getByTestId('skill-A.DIV.1')).toContainText(
    'ייפתח כשלוח הכפל עד 12: דיוק 80% ומעלה וקצב בתוך היעד',
  );
  await expect(page.getByTestId('domain-D3')).toContainText('צפוי בגרסה v0.5');
  await expect(page.getByTestId('domain-D3')).toContainText('בקרוב');
  await expect(page.getByRole('heading', { name: 'כפל וחילוק' })).toBeVisible();
});

test('accuracy ≥ 80% and on-pace opens the next level, shown in the summary and the syllabus', async ({
  page,
}) => {
  await startPractice(page, /לוח הכפל עד 12/);
  await finish(page, 10);
  await expect(page.getByTestId('unlocked')).toContainText('נפתחה רמה חדשה');
  await expect(page.getByTestId('unlocked')).toContainText('ריבועים עד 25');
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await page.getByRole('button', { name: 'סילבוס והתקדמות' }).click();
  await expect(page.getByTestId('skill-A.MUL.1')).toContainText('בתרגול');
  await expect(page.getByTestId('skill-A.MUL.1').getByTestId('accuracy')).toContainText('100%');
  await expect(page.getByTestId('skill-A.MUL.1').getByTestId('pace')).toContainText('יעד 2.5');
  await expect(page.getByTestId('skill-A.DIV.1')).toContainText('טרם נבדק');
});

test('smart practice for a new learner draws only from the open exam topics', async ({ page }) => {
  await page.getByRole('button', { name: 'תרגול', exact: true }).click();
  await expect(page.getByLabel(/תרגול חכם/)).toBeChecked();
  await page.getByLabel('10 תרגילים').check();
  await page.getByRole('button', { name: 'התחלה' }).click();
  // Open roots: percent of a number, fraction ↔ percent, ratio parts, linear inequality.
  const openRoots =
    /^(\d+% of \d+|\d+\/\d+ = \?%|[\d.]+% = \?\/\?|\d+:\d+, \d+ \u2192 \?|.*x.* [<>\u2264\u2265] .*)$/;
  for (let i = 0; i < 10; i++) {
    await expect(page.getByTestId('item')).toHaveAttribute('data-prompt', openRoots);
    await respond(page);
    if (i < 9) {
      await expect(page.getByTestId('feedback')).toHaveText('נכון!');
      await expect(page.getByTestId('feedback')).toBeEmpty();
    }
  }
  await expect(page.getByRole('heading', { name: 'סיכום' })).toBeVisible();
  await expect(page.getByTestId('summary-accuracy')).toHaveText('100%');
});

test('arithmetic warm-up is a 5-minute session of mental math', async ({ page }) => {
  await page.getByRole('button', { name: /חימום חשבון/ }).click();
  await expect(page.getByTestId('progress')).toHaveText(/נותרו [45]:\d\d/);
  for (let i = 0; i < 3; i++) {
    await expect(page.getByTestId('prompt')).toHaveText(/^\d+ [+\u00d7] \d+/);
    await answerCorrectly(page);
  }
});

test('multiple choice: a wrong choice is ruled out without revealing the answer', async ({ page }) => {
  await startPractice(page, /אי-שוויון ליניארי/);
  await expect(page.getByTestId('stem')).toHaveText('פתור את אי-השוויון:');
  await expect(page.locator('.choice')).toHaveCount(5);
  const prompt = (await page.getByTestId('item').getAttribute('data-prompt'))!;
  const right = solveTopic(prompt);
  if (!('choice' in right)) throw new Error('expected a choice item');
  const wrong = page
    .locator('.choice')
    .filter({ hasNot: page.getByText(right.choice, { exact: true }) })
    .first();
  await wrong.click();
  await expect(page.getByTestId('feedback')).toHaveText('לא נכון, נסה שוב');
  await expect(wrong).toBeDisabled();
  await expect(page.getByTestId('failed-tries')).toHaveText('ניסיון אחד שגוי');
  await respond(page);
  await expect(page.getByTestId('feedback')).toHaveText('נכון!');
});

test('typed fractions are accepted for percent and fraction items', async ({ page }) => {
  await startPractice(page, /אחוז ממספר/);
  await expect(page.getByTestId('stem')).toContainText('כמה זה');
  await expect(page.getByRole('textbox', { name: 'תשובה' })).toHaveAttribute('inputmode', 'text');
  await answer(page, '3,5');
  await expect(page.getByTestId('feedback')).toContainText('שבר');
  await respond(page);
  await expect(page.getByTestId('feedback')).toHaveText('נכון!');
});

test('table questions show the data as a table and accept the typed percent', async ({ page }) => {
  await startPractice(page, /טבלאות עם אחוזים/);
  await expect(page.getByTestId('item-table').getByRole('row')).toHaveCount(5);
  await respond(page);
  await expect(page.getByTestId('feedback')).toHaveText('נכון!');
});

test('order of operations takes a negative answer on the phone keypad (text input)', async ({ page }) => {
  await startPractice(page, /סדר פעולות ומספרים שליליים/);
  await expect(page.getByRole('textbox', { name: 'תשובה' })).toHaveAttribute('inputmode', 'text');
  await respond(page);
  await expect(page.getByTestId('feedback')).toHaveText('נכון!');
});

test('the syllabus has no planned sub-topics left in the first two chapters', async ({ page }) => {
  await page.getByRole('button', { name: 'סילבוס והתקדמות' }).click();
  for (const d of ['domain-D1', 'domain-D2']) await expect(page.getByTestId(d)).not.toContainText('בקרוב');
});

test('ratios inside Hebrew text keep their order (5:8 never shows as 8:5)', async ({ page }) => {
  await startPractice(page, /יחס: חלק מתוך שלם/);
  const prompt = (await page.getByTestId('item').getAttribute('data-prompt'))!;
  const ratio = prompt.match(/^(\d+:\d+),/)![1]!;
  const bdi = page.getByTestId('stem').locator('bdi[dir="ltr"]');
  await expect(bdi).toHaveText(ratio);
  // Visually: the first number of the ratio sits to the left of the second.
  const box = await bdi.boundingBox();
  const [a, b] = ratio.split(':');
  const xs = await bdi.evaluate(
    (el, [x, y]) => {
      const r = document.createRange();
      const t = el.firstChild!;
      const s = t.textContent!;
      const pos = (needle: string, from: number) => {
        const i = s.indexOf(needle, from);
        r.setStart(t, i);
        r.setEnd(t, i + needle.length);
        return r.getBoundingClientRect().left;
      };
      return [pos(x!, 0), pos(y!, s.indexOf(':'))];
    },
    [a, b],
  );
  expect(box).not.toBeNull();
  expect(xs[0]!).toBeLessThan(xs[1]!);
});
