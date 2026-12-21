import { expect, test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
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

test('backup on a phone shares only the backup file, and that file restores the history', async ({
  page,
  browser,
}, info) => {
  test.skip(!info.project.name.includes('mobile') && !info.project.name.includes('iphone'), 'phone only');
  // Stand-in for the iOS share sheet: capture exactly what is handed to the share target.
  await page.addInitScript(() => {
    const w = window as unknown as { shared?: { keys: string[]; name: string; type: string; text: string } };
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', {
      value: async (data: ShareData) => {
        const f = data.files![0]!;
        w.shared = { keys: Object.keys(data), name: f.name, type: f.type, text: await f.text() };
      },
    });
  });
  await page.goto('/');
  await startPractice(page, /לוח הכפל עד 12/);
  await answerCorrectly(page);
  await page.getByRole('button', { name: 'סיום מוקדם' }).click();
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await page.getByRole('button', { name: 'ייצוא, ייבוא ואיפוס' }).click();
  await page.getByRole('button', { name: 'גיבוי עכשיו' }).click();
  await expect(page.getByTestId('last-backup')).toContainText('גיבוי אחרון:');

  const shared = await page.evaluate(
    () =>
      (window as unknown as { shared: { keys: string[]; name: string; type: string; text: string } }).shared,
  );
  // Only the file: a title or text makes some share targets (Google Drive on iOS) save that text instead.
  expect(shared.keys).toEqual(['files']);
  expect(shared.name).toMatch(/^mathew-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const backup = JSON.parse(shared.text);
  expect(backup.format).toBe('mathew-history');
  expect(backup.attempts.length).toBe(1);

  // Round trip: the shared file restores the history in a fresh browser profile.
  const path = info.outputPath('backup.json');
  writeFileSync(path, shared.text);
  const fresh = await browser.newContext();
  const p2 = await fresh.newPage();
  await p2.goto('/');
  await p2.getByRole('button', { name: 'ייצוא, ייבוא ואיפוס' }).click();
  await p2.getByTestId('import-input').setInputFiles(path);
  await expect(p2.getByTestId('data-message')).toContainText('יובאו 1 תרגילים');
  await p2.getByRole('button', { name: 'חזרה' }).click();
  await expect(p2.getByTestId('total-attempts')).toHaveText('תרגיל אחד נשמר עד עכשיו');
  await fresh.close();
});
