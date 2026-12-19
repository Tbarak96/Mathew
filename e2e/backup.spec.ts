import { expect, test } from '@playwright/test';
import { answerCorrectly, startPractice } from './helpers';

test('backup: reminder appears with history, backup saves a valid file and clears the reminder', async ({
  page,
}) => {
  // Stand-in for the system save dialog: capture what would be written to the chosen folder.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined });
    const w = window as unknown as { savedBackup?: string; showSaveFilePicker: unknown };
    w.showSaveFilePicker = async () => ({
      createWritable: async () => ({
        write: async (b: Blob) => {
          w.savedBackup = await b.text();
        },
        close: async () => undefined,
      }),
    });
  });
  await page.goto('/');
  await expect(page.getByTestId('backup-reminder')).toHaveCount(0); // nothing to back up yet

  await startPractice(page, /לוח הכפל עד 12/);
  await answerCorrectly(page);
  await page.getByRole('button', { name: 'סיום מוקדם' }).click();
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await expect(page.getByTestId('backup-reminder')).toContainText('עוד לא שמרת גיבוי');

  await page.getByTestId('backup-reminder').getByRole('button', { name: 'גיבוי עכשיו' }).click();
  await expect(page.getByTestId('last-backup')).toHaveText('עוד לא נשמר גיבוי');
  await page.getByRole('button', { name: 'גיבוי עכשיו' }).click();
  await expect(page.getByText('הגיבוי נשמר.')).toBeVisible();
  await expect(page.getByTestId('last-backup')).toContainText('גיבוי אחרון:');

  const saved = await page.evaluate(() => (window as unknown as { savedBackup?: string }).savedBackup);
  const parsed = JSON.parse(saved!);
  expect(parsed.format).toBe('mathew-history');
  expect(parsed.attempts.length).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'חזרה' }).click();
  await expect(page.getByTestId('backup-reminder')).toHaveCount(0);
});
