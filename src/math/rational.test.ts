import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { add, div, equals, isInteger, mul, rat, sub, toDisplay, toString, type Rational } from './rational';

const big = fc.bigInt({ min: -(10n ** 12n), max: 10n ** 12n });
const nonZero = big.filter((x) => x !== 0n);
const rational: fc.Arbitrary<Rational> = fc.tuple(big, nonZero).map(([n, d]) => rat(n, d));

describe('rational', () => {
  it('normalizes', () => {
    expect(rat(6, 8)).toEqual({ num: 3n, den: 4n });
    expect(rat(3, -6)).toEqual({ num: -1n, den: 2n });
    expect(rat(0, -5)).toEqual({ num: 0n, den: 1n });
  });

  it('rejects zero denominator, unsafe numbers and division by zero', () => {
    expect(() => rat(1, 0)).toThrow(RangeError);
    expect(() => rat(0.5)).toThrow(RangeError);
    expect(() => div(rat(1), rat(0))).toThrow(RangeError);
  });

  it('is always normalized', () => {
    fc.assert(
      fc.property(rational, (r) => {
        expect(r.den > 0n).toBe(true);
        expect(equals(rat(r.num * 7n, r.den * 7n), r)).toBe(true);
      }),
    );
  });

  it('obeys field laws', () => {
    fc.assert(
      fc.property(rational, rational, rational, (a, b, c) => {
        expect(equals(add(a, b), add(b, a))).toBe(true);
        expect(equals(mul(a, b), mul(b, a))).toBe(true);
        expect(equals(add(add(a, b), c), add(a, add(b, c)))).toBe(true);
        expect(equals(mul(a, add(b, c)), add(mul(a, b), mul(a, c)))).toBe(true);
        expect(equals(sub(add(a, b), b), a)).toBe(true);
        if (b.num !== 0n) expect(equals(mul(div(a, b), b), a)).toBe(true);
      }),
    );
  });

  it('formats', () => {
    expect(toString(rat(-12))).toBe('-12');
    expect(toString(rat(2, 4))).toBe('1/2');
    expect(isInteger(rat(4, 2))).toBe(true);
    expect(isInteger(rat(1, 2))).toBe(false);
  });
});

describe('toDisplay', () => {
  it('writes terminating decimals as decimals and the rest as fractions', () => {
    expect(toDisplay(rat(25, 2))).toBe('12.5');
    expect(toDisplay(rat(3, 8))).toBe('0.375');
    expect(toDisplay(rat(-1, 8))).toBe('-0.125');
    expect(toDisplay(rat(2, 3))).toBe('2/3');
    expect(toDisplay(rat(7))).toBe('7');
    expect(toDisplay(rat(1, 2 ** 10))).toBe('1/1024');
  });
});
