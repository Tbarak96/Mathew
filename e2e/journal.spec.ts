import { expect, test } from '@playwright/test';

test('error log: log a wrong official question, it goes on the redo list, a correct retry clears it', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'יומן טעויות' }).click();
  await expect(page.getByRole('heading', { name: 'יומן טעויות' })).toBeVisible();

  // A wrong answer needs a reason.
  await page.getByTestId('log-ref').fill('PS 142');
  await page.getByTestId('log-topic').selectOption('D2.PCT');
  await page.getByTestId('log-time').fill('3:10');
  await page.getByText('שגוי', { exact: true }).click();
  await page.getByTestId('log-save').click();
  await expect(page.getByTestId('log-message')).toHaveText('חסרים מזהה שאלה, נושא או סיבה לטעות.');
  await page.getByTestId('log-error-concept').check();
  await page.getByTestId('log-save').click();
  await expect(page.getByTestId('log-message')).toHaveText('נשמר.');

  const redo = page.getByTestId('redo-list');
  await expect(redo).toContainText('PS 142');
  await expect(redo).toContainText('3:10');
  await expect(page.getByTestId('patterns')).toContainText('לא ידעתי את החומר');

  // Retry: prefilled, logged correct → leaves the redo list.
  await redo.getByRole('button', { name: 'פתרתי שוב' }).click();
  await expect(page.getByTestId('log-ref')).toHaveValue('PS 142');
  await page.getByTestId('log-time').fill('1:50');
  await page.getByText('נכון', { exact: true }).click();
  await page.getByTestId('log-save').click();
  await expect(page.getByTestId('redo-list')).toHaveCount(0);
  await expect(page.getByText('אין שאלות פתוחות')).toBeVisible();

  // The exam dashboard measures the first try only (unseen), not the retry.
  await page.getByRole('button', { name: 'חזרה' }).click();
  await page.getByTestId('exam-link').click();
  const row = page.getByTestId('transfer-table').getByRole('row', { name: /אחוזים/ });
  await expect(row).toContainText('0%');
  await expect(row).toContainText('3:10');

  // The log survives a reload (stored in the browser).
  await page.reload();
  await page.getByRole('button', { name: 'יומן טעויות' }).click();
  await page.getByText('כל השאלות שנרשמו').click();
  await expect(page.getByText('PS 142')).toBeVisible();
});

test('exam dashboard: separate from learning, study timer and manual time count toward the week', async ({
  page,
}) => {
  await page.goto('/');
  // The learning home shows no exam numbers; the dashboard is a quiet link.
  await expect(page.getByText('לוח מבחן')).toBeVisible();
  await expect(page.getByText('שעות לימוד')).toHaveCount(0);
  await page.getByTestId('exam-link').click();
  await expect(page.getByTestId('hours-this-week')).toContainText('0:00');
  await expect(page.getByTestId('coverage-card')).toContainText('נשלט');
  await expect(page.getByTestId('predictor-card')).toContainText('לא מוצג מספר');

  // Timer: start, visible on the home screen, stop and save with edited minutes.
  await page.getByTestId('timer-start').click();
  await expect(page.getByTestId('timer-running')).toBeVisible();
  await page.getByRole('button', { name: 'חזרה' }).click();
  await expect(page.getByTestId('home-timer')).toBeVisible();
  await page.getByTestId('home-timer').getByRole('button').click();
  await page.getByTestId('timer-stop').click();
  await page.getByTestId('timer-minutes').fill('50');
  await page.getByTestId('timer-save').click();
  await expect(page.getByTestId('hours-this-week')).toContainText('0:50');

  // Manual time.
  await page.getByTestId('manual-open').click();
  await page.getByTestId('manual-minutes').fill('40');
  await page.getByTestId('manual-save').click();
  await expect(page.getByTestId('hours-this-week')).toContainText('1:30');

  // Weekly target is kept.
  await page.getByTestId('weekly-target').fill('10');
  await page.getByTestId('weekly-target').blur();
  await expect(page.getByTestId('hours-this-week')).toContainText('מתוך 10');

  // Practice exam with out-of-range score is refused.
  await page.getByTestId('mock-open').click();
  await page.getByTestId('mock-score').fill('95');
  await page.getByTestId('mock-save').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByTestId('mock-score').fill('68');
  await page.getByTestId('mock-save').click();
  await expect(page.getByTestId('mocks-card')).toContainText('ציון 68');

  await page.reload();
  await expect(page.getByTestId('home-timer')).toHaveCount(0);
  await page.getByTestId('exam-link').click();
  await expect(page.getByTestId('hours-this-week')).toContainText('1:30 מתוך 10');
});
