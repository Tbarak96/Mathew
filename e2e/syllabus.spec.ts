import { expect, test } from '@playwright/test';
import { answer, answerCorrectly, solve, startPractice } from './helpers';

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
  await expect(page.getByTestId('domain-D2')).toContainText('צפוי בגרסה v0.3');
  await expect(page.getByTestId('domain-D2')).toContainText('בקרוב');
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

test('smart practice for a new learner draws only from the open skills', async ({ page }) => {
  await page.getByRole('button', { name: 'תרגול', exact: true }).click();
  await expect(page.getByLabel(/תרגול חכם/)).toBeChecked();
  await page.getByLabel('10 תרגילים').check();
  await page.getByRole('button', { name: 'התחלה' }).click();
  await finish(page, 10, () => expect(page.getByTestId('prompt')).toHaveText(/^\d+ [+\u00d7] \d+/));
});
