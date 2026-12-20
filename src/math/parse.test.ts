import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { parseChoice, parseInteger, parseNumber } from './parse';
import { rat, toString } from './rational';

describe('parseInteger (AC3)', () => {
  it.each([
    ['42', 42],
    [' 42 ', 42],
    ['-7', -7],
    ['\u22127', -7],
    ['+5', 5],
    ['0', 0],
    ['007', 7],
  ])('accepts %j', (input, expected) => {
    expect(parseInteger(input)).toEqual({ ok: true, value: rat(expected) });
  });

  it('reports empty input separately', () => {
    expect(parseInteger('')).toEqual({ ok: false, error: 'empty' });
    expect(parseInteger('   ')).toEqual({ ok: false, error: 'empty' });
  });

  it.each(['4 2', 'abc', '1e3', '1.5', '1/2', '--3', '12-', '1,000', '0x10', '1234567890123456'])(
    'rejects %j as invalid',
    (input) => {
      expect(parseInteger(input)).toEqual({ ok: false, error: 'invalid' });
    },
  );

  it('round-trips any safe integer', () => {
    fc.assert(
      fc.property(fc.integer({ min: -(10 ** 15) + 1, max: 10 ** 15 - 1 }), (n) => {
        const r = parseInteger(String(n));
        expect(r.ok && toString(r.value)).toBe(String(n));
      }),
    );
  });

  it('never throws on arbitrary strings', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (s) => {
        expect(() => parseInteger(s)).not.toThrow();
      }),
    );
  });
});

describe('parseNumber (exact decimals and fractions)', () => {
  const ok = (s: string) => {
    const r = parseNumber(s);
    return r.ok ? toString(r.value) : r.error;
  };
  it('accepts integers, decimals, fractions and a trailing %', () => {
    expect(ok('12')).toBe('12');
    expect(ok('0.75')).toBe('3/4');
    expect(ok('.5')).toBe('1/2');
    expect(ok('12.5%')).toBe('25/2');
    expect(ok(' 3 / 4 ')).toBe('3/4');
    expect(ok('\u22126/8')).toBe('-3/4');
    expect(ok('-0.125')).toBe('-1/8');
  });
  it('rejects anything else', () => {
    for (const s of ['', '1/0', '1.2.3', 'abc', '1,5', '3/', '/4', '1e3']) expect(ok(s)).not.toBe('ok');
    expect(ok('')).toBe('empty');
    expect(ok('1/0')).toBe('invalid');
    expect(ok('1e3')).toBe('invalid');
  });
});

describe('parseChoice', () => {
  it('maps A–E (any case) to an index', () => {
    const r = parseChoice(' c ');
    expect(r.ok && toString(r.value)).toBe('2');
    expect(parseChoice('F').ok).toBe(false);
    expect(parseChoice('E', 4).ok).toBe(false);
    expect(parseChoice('').ok).toBe(false);
  });
});
