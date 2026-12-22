import { expect, test } from '@playwright/test';
import { answer, answerCorrectly, respond, solve, startPractice } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mathew' })).toBeVisible();
});

test('AC15: Hebrew RTL UI with LTR math', async ({ page }) => {
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'he');
  await startPractice(page, /לוח הכפל עד 12/);
  await expect(page.getByTestId('prompt')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('textbox', { name: 'תשובה' })).toHaveAttribute('dir', 'ltr');
});

test('full 10-item session with feedback and summary', async ({ page }) => {
  await startPractice(page, /חיבור דו-ספרתי וחד-ספרתי/);
  for (let i = 0; i < 10; i++) {
    await expect(page.getByTestId('progress')).toHaveText(`תרגיל ${i + 1} מתוך 10`);
    if (i === 3) {
      // wrong answer: no answer revealed, field cleared, another try on the same item
      const prompt = await page.getByTestId('prompt').textContent();
      await answer(page, '0');
      await expect(page.getByTestId('feedback')).toHaveText('לא נכון, נסה שוב');
      await expect(page.getByRole('textbox', { name: 'תשובה' })).toHaveValue('');
      await expect(page.getByTestId('failed-tries')).toHaveText('ניסיון אחד שגוי');
      await expect(page.getByTestId('prompt')).toHaveText(prompt!);
      await expect(page.getByRole('button', { name: /דלג/ })).toHaveCount(0);
      await answer(page, await solve(page));
      await expect(page.getByTestId('feedback')).toContainText('נכון!');
      await expect(page.getByTestId('feedback')).toBeEmpty();
    } else {
      await answer(page, await solve(page));
      await expect(page.getByTestId('feedback')).toContainText('נכון!');
      if (i < 9) await expect(page.getByTestId('feedback')).toBeEmpty();
    }
  }
  await expect(page.getByRole('heading', { name: 'סיכום' })).toBeVisible();
  await expect(page.getByTestId('summary-accuracy')).toHaveText('90%');
  await expect(page.getByTestId('summary-failed')).toHaveText('1');
  await expect(page.getByTestId('errors').locator('li')).toHaveCount(1);
  await expect(page.getByTestId('errors')).toContainText('נפתר אחרי 2 ניסיונות');
  await expect(page.getByTestId('summary-skills')).toContainText(/מדויק|מהיר|דורש עבודה/);
});

test('skip appears after two wrong tries and never reveals the answer', async ({ page }) => {
  await startPractice(page, /ריבועים/);
  const correct = await solve(page);
  await answer(page, '0');
  await expect(page.getByTestId('feedback')).toHaveText('לא נכון, נסה שוב');
  await answer(page, '1');
  await expect(page.getByTestId('failed-tries')).toHaveText('2 ניסיונות שגויים');
  await expect(page.locator('main')).not.toContainText(correct);
  await page.getByRole('button', { name: /דלג/ }).click();
  await expect(page.getByTestId('progress')).toHaveText('תרגיל 2 מתוך 10');
  await page.getByRole('button', { name: 'סיום מוקדם' }).click();
  await expect(page.getByTestId('errors')).toContainText('דילגת');
  await expect(page.getByTestId('errors')).not.toContainText(correct);
});

test('invalid input is rejected without counting', async ({ page }) => {
  await startPractice(page, /ריבועים/);
  await answer(page, 'abc');
  await expect(page.getByTestId('feedback')).toContainText('יש להקליד מספר');
  await expect(page.getByTestId('progress')).toHaveText('תרגיל 1 מתוך 10');
});

test('AC6: attempts survive a reload mid-session and appear in history', async ({ page }) => {
  await startPractice(page, /לוח הכפל עד 12/);
  for (let i = 0; i < 3; i++) {
    await answerCorrectly(page);
  }
  await page.reload();
  await expect(page.getByTestId('total-attempts')).toHaveText('3 תרגילים נשמרו עד עכשיו');
  await page.getByRole('button', { name: 'היסטוריה' }).click();
  const row = page.getByTestId('history-table').getByRole('row', { name: /לוח הכפל עד 12/ });
  await expect(row).toContainText('3');
  await expect(row).toContainText('100%');
});

test('diagnostic: 5 items per open skill, without feedback', async ({ page }) => {
  const n = 30; // a new learner: 6 open skills × 5
  await page.getByRole('button', { name: 'אבחון פתיחה' }).click();
  await expect(page.getByText('אבחון: אין משוב עד הסוף')).toBeVisible();
  for (let i = 0; i < n; i++) {
    await expect(page.getByTestId('progress')).toHaveText(`תרגיל ${i + 1} מתוך ${n}`);
    await respond(page);
    if (i < n - 1) await expect(page.getByTestId('progress')).toHaveText(`תרגיל ${i + 2} מתוך ${n}`);
  }
  await expect(page.getByTestId('summary-accuracy')).toHaveText('100%');
});

test('AC7: export JSON, then import into a fresh profile', async ({ page, browser }) => {
  await startPractice(page, /חיסור עד 100/);
  for (let i = 0; i < 2; i++) await answerCorrectly(page);
  await page.getByRole('button', { name: 'סיום מוקדם' }).click();
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await page.getByRole('button', { name: 'ייצוא, ייבוא ואיפוס' }).click();
  const [jsonDl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'ייצוא מלא (JSON)' }).click(),
  ]);
  expect(jsonDl.suggestedFilename()).toMatch(/^mathew-history-\d{4}-\d{2}-\d{2}\.json$/);
  const jsonPath = await jsonDl.path();
  const [csvDl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'ייצוא לגיליון (CSV)' }).click(),
  ]);
  expect(csvDl.suggestedFilename()).toMatch(/\.csv$/);

  const fresh = await browser.newContext();
  const p2 = await fresh.newPage();
  await p2.goto('/');
  await expect(p2.getByTestId('total-attempts')).toHaveText('0 תרגילים נשמרו עד עכשיו');
  await p2.getByRole('button', { name: 'ייצוא, ייבוא ואיפוס' }).click();
  await p2.getByTestId('import-input').setInputFiles(jsonPath);
  await expect(p2.getByTestId('data-message')).toHaveText('יובאו 2 תרגילים ו-1 סבבים חדשים');
  await p2.getByTestId('import-input').setInputFiles([]);
  await p2.getByTestId('import-input').setInputFiles(jsonPath);
  await expect(p2.getByTestId('data-message')).toHaveText('יובאו 0 תרגילים ו-0 סבבים חדשים');
  await fresh.close();
});

test('diagnosis explains fact-recall errors and starts targeted practice', async ({ page }) => {
  await startPractice(page, /לוח הכפל עד 12/);
  for (let i = 0; i < 3; i++) {
    const text = (await page.getByTestId('prompt').textContent())!.replace('=', '').trim();
    const [a, b] = text.split(' \u00d7 ').map(Number);
    await answer(page, String(a! * (b! + 1))); // neighbouring fact
    await expect(page.getByTestId('feedback')).toHaveText('לא נכון, נסה שוב');
    if (i < 2) await answerCorrectly(page);
    else await answer(page, await solve(page));
  }
  // Three first-try misses in a row pause the session (frustration control); carry on as usual.
  await page.getByRole('button', { name: 'להמשיך כרגיל' }).click();
  await expect(page.getByTestId('prompt')).toBeVisible();
  await page.getByRole('button', { name: 'סיום מוקדם' }).click();
  const finding = page.getByTestId('finding-facts');
  await expect(finding).toContainText('שליפת עובדות');
  await expect(finding).toContainText('3 תרגילים');
  // Precise and tailored: each miss is explained with its own numbers, plus what the session showed.
  await expect(finding.getByTestId('evidence').getByRole('listitem')).toHaveCount(3);
  await expect(finding.getByTestId('evidence')).toContainText('עובדה סמוכה');
  await expect(finding.getByTestId('self-corrected')).toHaveText('תיקנת לבד 3 מתוך 3 בניסיון חוזר.');
  await expect(finding.getByTestId('next-step')).toContainText('סבבים קצרים של 5 דקות');
  await expect(page.getByTestId('headline')).toContainText('שליפת עובדות');
  await finding.getByRole('button', { name: 'תרגול ממוקד בזה' }).click();
  await expect(page.getByTestId('progress')).toHaveText('תרגיל 1 מתוך 10');
});

test('test session is not saved and does not count', async ({ page }) => {
  await page.getByRole('button', { name: 'סשן בדיקה (לא נשמר)' }).click();
  await expect(page.getByTestId('test-banner')).toBeVisible();
  await page.getByLabel(/לוח הכפל עד 12/).check();
  await page.getByLabel('10 תרגילים').check();
  await page.getByRole('button', { name: 'התחלה' }).click();
  await expect(page.getByTestId('test-banner')).toBeVisible();
  await answerCorrectly(page);
  await answerCorrectly(page);
  await page.getByRole('button', { name: 'סיום מוקדם' }).click();
  await expect(page.getByTestId('test-banner')).toBeVisible();
  await expect(page.getByTestId('summary-accuracy')).toHaveText('100%');
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await expect(page.getByTestId('total-attempts')).toHaveText('0 תרגילים נשמרו עד עכשיו');
});

test('reset history asks for confirmation and clears everything', async ({ page }) => {
  await startPractice(page, /ריבועים/);
  await answerCorrectly(page);
  await page.getByRole('button', { name: 'סיום מוקדם' }).click();
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await expect(page.getByTestId('total-attempts')).toHaveText('תרגיל אחד נשמר עד עכשיו');
  await page.getByRole('button', { name: 'ייצוא, ייבוא ואיפוס' }).click();
  await page.getByRole('button', { name: 'איפוס היסטוריה' }).click();
  await page.getByRole('button', { name: 'ביטול' }).click();
  await page.getByRole('button', { name: 'איפוס היסטוריה' }).click();
  await expect(page.getByTestId('reset-confirm')).toContainText('אי אפשר לבטל');
  await page.getByRole('button', { name: 'כן, למחוק הכול' }).click();
  await expect(page.getByTestId('data-message')).toHaveText('ההיסטוריה אופסה. אפשר להתחיל מחדש.');
  await page.getByRole('button', { name: 'חזרה' }).click();
  await expect(page.getByTestId('total-attempts')).toHaveText('0 תרגילים נשמרו עד עכשיו');
});

test('after a wrong try the answer can be shown; an empty check asks for an answer', async ({ page }) => {
  await startPractice(page, /ריבועים/);
  await page.getByRole('button', { name: 'בדיקה' }).click();
  await expect(page.getByTestId('feedback')).toHaveText('יש להקליד תשובה');
  await expect(page.getByTestId('reveal-button')).toHaveCount(0); // not before a real try
  const right = await solve(page);
  await answer(page, '1');
  await expect(page.getByTestId('feedback')).toHaveText('לא נכון, נסה שוב');
  await page.getByTestId('reveal-button').click();
  await expect(page.getByTestId('revealed-answer')).toHaveText(right);
  await expect(page.getByTestId('lesson')).toBeVisible();
  await page.getByRole('button', { name: 'לתרגיל הבא' }).click();
  await expect(page.getByTestId('progress')).toHaveText('תרגיל 2 מתוך 10');
});
