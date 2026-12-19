import { expect, test } from '@playwright/test';
import { answer, solve, startPractice } from './helpers';

test('privacy: CSP present, no third-party requests, no CSP violations', async ({ page, baseURL }) => {
  const origins = new Set<string>();
  const violations: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http')) origins.add(u.origin);
  });
  page.on('console', (m) => {
    if (/Content Security Policy/i.test(m.text())) violations.push(m.text());
  });
  await page.goto('/');
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
    'content',
    /connect-src 'self'/,
  );
  await startPractice(page, /לוח הכפל עד 12/);
  await answer(page, await solve(page));
  await page.getByRole('button', { name: 'סיום מוקדם' }).click();
  await page.getByRole('button', { name: 'למסך הבית' }).click();
  await page.getByRole('button', { name: 'היסטוריה' }).click();
  await expect(page.getByTestId('history-table')).toBeVisible();
  expect([...origins]).toEqual([new URL(baseURL!).origin]);
  expect(violations).toEqual([]);
});
