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

const MINUS = '\u2212';
const num = (x: string) => Number(x.replace(MINUS, '-'));
/** Display of a terminating decimal (the generators only use such percents). */
const dec = (x: number) => String(Math.round(x * 1e6) / 1e6);

/**
 * Test oracle for the v0.4 topics (percents, fractions, ratios, inequalities), written from the
 * prompt alone and independent of app code. Returns the typed answer, or the text of the right choice.
 */
/** Tiny evaluator for order-of-operations prompts: ( ) ² × and binary/unary −, + (test oracle). */
function evaluate(expr: string): number {
  const toks = expr.replace(/\s+/g, '').match(/\d+|[()+\u2212\u00d7\u00b2]/g)!;
  let i = 0;
  const atom = (): number => {
    const t = toks[i++]!;
    let v: number;
    if (t === '\u2212') v = -atom();
    else if (t === '(') {
      v = sum();
      i++;
    } else v = Number(t);
    while (toks[i] === '\u00b2') {
      i++;
      v = v * v;
    }
    return v;
  };
  const product = (): number => {
    let v = atom();
    while (toks[i] === '\u00d7') {
      i++;
      v *= atom();
    }
    return v;
  };
  const sum = (): number => {
    let v = product();
    while (toks[i] === '+' || toks[i] === '\u2212') v = toks[i++] === '+' ? v + product() : v - product();
    return v;
  };
  return sum();
}

export function solveTopic(prompt: string): { typed: string } | { choice: string } | { closestTo: number } {
  let m = prompt.match(/^(\d+)% of (\d+)$/);
  if (m) return { typed: `${num(m[1]!) * num(m[2]!)}/100` };
  m = prompt.match(/^(\d+) \u2192 (\d+) \(%\)$/);
  if (m) return { typed: `${Math.abs(num(m[2]!) - num(m[1]!)) * 100}/${m[1]}` };
  m = prompt.match(/^\+(\d+)% then ([+\u2212])(\d+)%$/);
  if (m) {
    const a = num(m[1]!);
    const b = m[2] === '+' ? num(m[3]!) : -num(m[3]!);
    const net = a + b + (a * b) / 100;
    return { choice: net === 0 ? 'ללא שינוי' : `${net > 0 ? 'עלייה' : 'ירידה'} של ${dec(Math.abs(net))}%` };
  }
  m = prompt.match(/^(\d+)\/(\d+) = \?%$/);
  if (m) return { typed: `${num(m[1]!) * 100}/${m[2]}` };
  m = prompt.match(/^([\d.]+)% = \?\/\?$/);
  if (m) return { typed: `${Math.round(num(m[1]!) * 1e6)}/${1e8}` };
  m = prompt.match(/^(\d+)\/(\d+) ([+\u2212]) (\d+)\/(\d+)$/);
  if (m) {
    const [a, b, c, d] = [m[1], m[2], m[4], m[5]].map((x) => num(x!)) as [number, number, number, number];
    return { typed: `${m[3] === '+' ? a * d + c * b : a * d - c * b}/${b * d}` };
  }
  m = prompt.match(/^(\d+):(\d+), (\d+) \u2192 \?$/);
  if (m) return { typed: `${(num(m[2]!) * num(m[3]!)) / (num(m[1]!) + num(m[2]!))}` };
  m = prompt.match(/^(\u2212?\d*)x(?: ([+\u2212]) (\d+))? ([<>\u2264\u2265]) (\u2212?\d+)$/);
  if (m) {
    const coef = m[1] === '' ? 1 : m[1] === MINUS ? -1 : num(m[1]!);
    const b = m[2] ? (m[2] === '+' ? num(m[3]!) : -num(m[3]!)) : 0;
    const root = (num(m[5]!) - b) / coef;
    const flip: Record<string, string> = { '<': '>', '>': '<', '\u2264': '\u2265', '\u2265': '\u2264' };
    const op = coef < 0 ? flip[m[4]!]! : m[4]!;
    return { choice: `x ${op} ${root < 0 ? MINUS + -root : root}` };
  }
  // v0.4.6: the rest of D1 and D2
  m = prompt.match(/^(\d+) \u00f7 (\d+) \u2192 r$/);
  if (m) return { typed: String(num(m[1]!) % num(m[2]!)) };
  const SUP = '\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079';
  m = prompt.match(/^(\d+)([\u2070\u00b9\u00b2\u00b3\u2074-\u2079]+)$/);
  if (m) {
    const exp = Number([...m[2]!].map((c) => SUP.indexOf(c)).join(''));
    return { typed: String(num(m[1]!) ** exp) };
  }
  m = prompt.match(/^\u2248 (\d+) \u00d7 (\d+)$/);
  if (m) return { closestTo: num(m[1]!) * num(m[2]!) };
  m = prompt.match(/^(\d+) \u2212(\d+)% \u2192 \?$/);
  if (m) return { typed: `${num(m[1]!) * (100 - num(m[2]!))}/100` };
  m = prompt.match(/^\? ([+\u2212])(\d+)% = (\d+)$/);
  if (m) return { typed: `${num(m[3]!) * 100}/${100 + (m[1] === '+' ? 1 : -1) * num(m[2]!)}` };
  m = prompt.match(/^(\d+) is \?% of (\d+)$/);
  if (m) return { typed: `${num(m[1]!) * 100}/${m[2]}` };
  m = prompt.match(/^(\d+) of ([\d+]+) = \?%$/);
  if (m) return { typed: `${num(m[1]!) * 100}/${m[2]!.split('+').reduce((x, y) => x + Number(y), 0)}` };
  m = prompt.match(/^(\d+)\/(\d+) ([\u00d7\u00f7]) (\d+)\/(\d+)$/);
  if (m) {
    const [a, b, c, d] = [m[1], m[2], m[4], m[5]].map((x) => num(x!)) as [number, number, number, number];
    return { typed: m[3] === '\u00d7' ? `${a * c}/${b * d}` : `${a * d}/${b * c}` };
  }
  m = prompt.match(/^max\((.*)\)$/);
  if (m) {
    const fr = m[1]!.split(', ').map((x) => x.split('/').map(Number) as [number, number]);
    const best = fr.reduce((p, f) => (f[0] * p[1] > p[0] * f[1] ? f : p));
    return { choice: `${best[0]}/${best[1]}` };
  }
  m = prompt.match(/^(\d+) \u2192 (\d+), (\d+) \u2192 \?$/);
  if (m) return { typed: `${num(m[2]!) * num(m[3]!)}/${m[1]}` };
  m = prompt.match(/^1:(\d+), (\d+) cm \u2192 \? m$/);
  if (m) return { typed: `${num(m[1]!) * num(m[2]!)}/100` };
  m = prompt.match(/^a:b=(\d+):(\d+), b:c=(\d+):(\d+) \u2192 a\/c$/);
  if (m) return { typed: `${num(m[1]!) * num(m[3]!)}/${num(m[2]!) * num(m[4]!)}` };
  if (/^[\d\s()+\u2212\u00d7\u00b2]+$/.test(prompt)) return { typed: String(evaluate(prompt)) };
  throw new Error(`no oracle for prompt: ${prompt}`);
}

/** Answer whatever item is on screen correctly: arithmetic, typed topic answer, or multiple choice. */
export async function respond(page: Page) {
  const prompt = (await page.getByTestId('item').getAttribute('data-prompt'))!;
  if (/^\d+(\u00b2| [+\u2212\u00d7\u00f7] \d+)$/.test(prompt)) return answer(page, await solve(page));
  const r = solveTopic(prompt);
  if ('typed' in r) return answer(page, r.typed);
  if ('closestTo' in r) {
    const texts = await page.locator('.choice span[dir="auto"]').allTextContents();
    const far = (t: string) => Math.abs(Math.log(Number(t.replace(/,/g, '')) / r.closestTo));
    const best = texts.reduce((p, t) => (far(t) < far(p) ? t : p));
    return page
      .locator('.choice')
      .filter({ has: page.getByText(best, { exact: true }) })
      .click();
  }
  await page
    .locator('.choice')
    .filter({ has: page.getByText(r.choice, { exact: true }) })
    .click();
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
  await expect(page.getByTestId('item')).toBeVisible();
}

/** Answer the current item correctly and wait until the next item (or summary) is shown. */
export async function answerCorrectly(page: Page) {
  await answer(page, await solve(page));
  await expect(page.getByTestId('feedback')).toHaveText('נכון!');
  await expect(page.getByTestId('feedback')).toBeEmpty();
}
