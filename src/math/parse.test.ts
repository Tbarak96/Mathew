import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { parseInteger } from './parse';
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
