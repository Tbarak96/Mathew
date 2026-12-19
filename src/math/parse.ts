import { rat, type Rational } from './rational';

export type ParseResult = { ok: true; value: Rational } | { ok: false; error: 'empty' | 'invalid' };

const INTEGER = /^[+\-\u2212]?\d{1,15}$/;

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
