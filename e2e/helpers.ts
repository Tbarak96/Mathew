import { expect, type Page } from '@playwright/test';

/** Compute the answer of the prompt on screen (test oracle, independent of app code). */
export async function solve(page: Page): Promise<string> {
  const text = (await page.getByTestId('prompt').textContent())!.replace('=', '').trim();
  const sq = text.match(/^(\d+)\u00b2$/);
  if (sq) return String(Number(sq[1]) ** 2);
  const m = text.match(/^(\d+) ([+\u2212\u00d7\u00f7]) (\d+)$/)!;
  const a = Number(m[1]);
  const b = Number(m[3]);
  return String({ '+': a + b, '\u2212': a - b, '\u00d7': a * b, '\u00f7': a / b }[m[2] as '+']);
}

export async function answer(page: Page, value: string) {
  const input = page.getByRole('textbox', { name: 'תשובה' });
  await input.fill(value);
  await input.press('Enter');
}

export async function startPractice(page: Page, skillLabel: RegExp | string, lengthLabel = '10 תרגילים') {
  await page.getByRole('button', { name: 'תרגול', exact: true }).click();
  await page.getByLabel(skillLabel).check();
  await page.getByLabel(lengthLabel).check();
  await page.getByRole('button', { name: 'התחלה' }).click();
  await expect(page.getByTestId('prompt')).toBeVisible();
}

/** Answer the current item correctly and wait until the next item (or summary) is shown. */
export async function answerCorrectly(page: Page) {
  await answer(page, await solve(page));
  await expect(page.getByTestId('feedback')).toHaveText('נכון!');
  await expect(page.getByTestId('feedback')).toBeEmpty();
}
