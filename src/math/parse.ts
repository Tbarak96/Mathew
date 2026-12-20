import { rat, type Rational } from './rational';

export type ParseResult = { ok: true; value: Rational } | { ok: false; error: 'empty' | 'invalid' };

const INTEGER = /^[+\-\u2212]?\d{1,15}$/;
const DECIMAL = /^([+\-\u2212]?)(\d{0,12})\.(\d{1,6})$/;
const FRACTION = /^([+\-\u2212]?)(\d{1,12})\s*\/\s*(\d{1,12})$/;

/** Parse a user-typed integer. Whitespace around the number is ignored; anything else is invalid. */
export function parseInteger(input: string): ParseResult {
  const s = input.trim();
  if (s === '') return { ok: false, error: 'empty' };
  if (!INTEGER.test(s)) return { ok: false, error: 'invalid' };
  const negative = s[0] === '-' || s[0] === '\u2212';
  const digits = s.replace(/^[+\-\u2212]/, '');
  const value = BigInt(digits);
  return { ok: true, value: rat(negative ? -value : value) };
}

/**
 * Parse an exact number: integer, decimal (0.75, .5, 12.5) or fraction (3/4, −6/8). A trailing % is
 * ignored (the question says when the answer is a percentage). Never goes through floats.
 */
export function parseNumber(input: string): ParseResult {
  const s = input.trim().replace(/\s*%$/, '');
  if (s === '') return { ok: false, error: 'empty' };
  if (INTEGER.test(s)) return parseInteger(s);
  const sign = (x: string) => (x === '-' || x === '\u2212' ? -1n : 1n);
  const d = DECIMAL.exec(s);
  if (d) {
    const whole = BigInt(d[2] || '0');
    const frac = d[3]!;
    const scale = 10n ** BigInt(frac.length);
    return { ok: true, value: rat(sign(d[1]!) * (whole * scale + BigInt(frac)), scale) };
  }
  const f = FRACTION.exec(s);
  if (f) {
    const den = BigInt(f[3]!);
    if (den === 0n) return { ok: false, error: 'invalid' };
    return { ok: true, value: rat(sign(f[1]!) * BigInt(f[2]!), den) };
  }
  return { ok: false, error: 'invalid' };
}

export const CHOICE_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

/** Parse a multiple-choice answer: a letter A–E (any case). The value is the choice index. */
export function parseChoice(input: string, count = 5): ParseResult {
  const s = input.trim().toUpperCase();
  if (s === '') return { ok: false, error: 'empty' };
  const i = CHOICE_LETTERS.indexOf(s as (typeof CHOICE_LETTERS)[number]);
  if (i < 0 || i >= count) return { ok: false, error: 'invalid' };
  return { ok: true, value: rat(i) };
}
