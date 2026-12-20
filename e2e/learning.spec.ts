import { expect, test } from '@playwright/test';
import { answer, answerCorrectly, solve, startPractice } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mathew' })).toBeVisible();
});

test('syllabus topics collapse and expand; back button stays reachable while scrolling', async ({ page }) => {
  await page.getByRole('button', { name: 'סילבוס והתקדמות' }).click();
  const row = page.getByTestId('skill-A.MUL.1');
  await expect(row).toBeVisible();
  await page.getByRole('heading', { name: 'כפל וחילוק' }).click(); // collapse the topic
  await expect(row).toBeHidden();
  await page.getByRole('heading', { name: 'כפל וחילוק' }).click(); // expand again
  await expect(row).toBeVisible();
  // Planned domains start closed. (Assert the state, not visibility: WebKit's visibility check reports
  // content of open <details> nested inside a closed one as visible.)
  await expect(page.getByTestId('domain-D3')).not.toHaveAttribute('open', /.*/);
  await expect(page.getByTestId('domain-D1')).toHaveAttribute('open', /.*/);
  await expect(page.getByTestId('domain-D2')).toHaveAttribute('open', /.*/);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.getByRole('button', { name: 'חזרה' })).toBeInViewport();
  await page.getByRole('button', { name: 'חזרה' }).click();
  await expect(page.getByRole('heading', { name: 'Mathew' })).toBeVisible();
});

test('a lesson can be opened from the syllabus and leads into practice', async ({ page }) => {
  await page.getByRole('button', { name: 'סילבוס והתקדמות' }).click();
  await page.getByTestId('skill-A.MUL.2').getByRole('button', { name: 'איך לומדים את זה' }).click();
  await expect(page.getByTestId('lesson')).toContainText('47 × 6 = 40 × 6 + 7 × 6');
  await expect(page.getByTestId('lesson')).toContainText('הרגל לטווח ארוך');
  await page.getByRole('button', { name: 'לתרגל את זה' }).click();
  await expect(page.getByTestId('prompt')).toHaveText(/^\d{2} × \d =/);
});

test('repeated misses pause the session with a short lesson and can ease off to the basics', async ({
  page,
}) => {
  await startPractice(page, /כפל דו-ספרתי בחד-ספרתי/, '20 תרגילים');
  for (let i = 0; i < 3; i++) {
    const right = await solve(page);
    await answer(page, '1');
    await expect(page.getByTestId('feedback')).toHaveText('לא נכון, נסה שוב');
    await answer(page, right);
    if (i < 2) {
      await expect(page.getByTestId('feedback')).toHaveText('נכון!');
      await expect(page.getByTestId('feedback')).toBeEmpty();
    }
  }
  await expect(page.getByTestId('pause')).toContainText('רגע, עצירה קצרה');
  await expect(page.getByTestId('lesson')).toContainText('להעריך');
  await page.getByRole('button', { name: 'להמשיך ברמה קלה יותר' }).click();
  for (let i = 0; i < 5; i++) {
    // Only the prerequisites now: times-table facts (≤ 12) or two-digit addition.
    await expect(page.getByTestId('prompt')).toHaveText(/^(\d{1,2} × \d{1,2}|\d{2} \+ \d{2}) =/);
    const prompt = (await page.getByTestId('prompt').textContent())!;
    const m = prompt.match(/^(\d+) × (\d+)/);
    if (m) expect(Number(m[1])).toBeLessThanOrEqual(12);
    await answerCorrectly(page);
  }
});
