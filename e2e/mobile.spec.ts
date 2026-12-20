import { expect, test } from '@playwright/test';
import { answer, respond, solve, startPractice } from './helpers';

test('AC11: no horizontal scroll and tap targets ≥ 44px on phone width', async ({ page }, info) => {
  test.skip(!info.project.name.includes('mobile') && !info.project.name.includes('iphone'), 'phone only');
  await page.goto('/');
  const noHScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(await noHScroll()).toBe(true);
  await page.getByRole('button', { name: 'תרגול', exact: true }).click();
  expect(await noHScroll()).toBe(true);
  for (const b of await page.getByRole('button').all()) {
    const box = (await b.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole('button', { name: 'התחלה' }).click();
  await expect(page.getByTestId('item')).toBeVisible();
  expect(await noHScroll()).toBe(true);
  await respond(page);
  expect(await noHScroll()).toBe(true);
});

test('AC10: works offline after first load', async ({ page, context, browserName }) => {
  // Playwright supports service-worker networking only in Chromium; on WebKit an offline reload
  // fails inside the test driver. Real-iPhone offline is part of the manual AC10 check.
  test.skip(browserName !== 'chromium', 'service-worker offline emulation is Chromium-only in Playwright');
  await page.goto('/');
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return reg.active?.state;
  });
  await page.reload(); // let the service worker control the page
  await context.setOffline(true);
  await page.reload();
  await startPractice(page, /לוח הכפל עד 12/);
  await answer(page, await solve(page));
  await expect(page.getByTestId('feedback')).toContainText('נכון');
  await context.setOffline(false);
});

test('AC12: feedback appears quickly after submit', async ({ page }) => {
  await page.goto('/');
  await startPractice(page, /לוח הכפל עד 12/);
  const value = await solve(page);
  const input = page.getByRole('textbox', { name: 'תשובה' });
  await input.fill(value);
  const ms = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const fb = document.querySelector('[data-testid="feedback"]')!;
        const t0 = performance.now();
        new MutationObserver(() => resolve(performance.now() - t0)).observe(fb, {
          childList: true,
          subtree: true,
        });
        (document.querySelector('form') as HTMLFormElement).requestSubmit();
      }),
  );
  expect(ms).toBeLessThan(100);
});
