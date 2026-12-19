import { rat } from '../rational';
import type { Generator } from '../item';

export const MINUS = '\u2212';
export const TIMES = '\u00d7';
export const DIVIDE = '\u00f7';

const countCarries = (a: number, b: number): number => {
  let carries = 0;
  let carry = 0;
  while (a > 0 || b > 0) {
    const s = (a % 10) + (b % 10) + carry;
    carry = s >= 10 ? 1 : 0;
    carries += carry;
    a = Math.floor(a / 10);
    b = Math.floor(b / 10);
  }
  return carries;
};

const countBorrows = (a: number, b: number): number => {
  let borrows = 0;
  let borrow = 0;
  while (a > 0 || b > 0) {
    const d = (a % 10) - borrow - (b % 10);
    borrow = d < 0 ? 1 : 0;
    borrows += borrow;
    a = Math.floor(a / 10);
    b = Math.floor(b / 10);
  }
  return borrows;
};

export const add2d1d: Generator = {
  id: 'add.2d1d',
  version: 1,
  skillId: 'A.ADD.1',
  generate(rng) {
    const a = rng.int(10, 99);
    const b = rng.int(2, 9);
    return { prompt: `${a} + ${b}`, answer: rat(a + b), features: { a, b, carries: countCarries(a, b) } };
  },
};

export const add2d2d: Generator = {
  id: 'add.2d2d',
  version: 1,
  skillId: 'A.ADD.2',
  generate(rng) {
    const a = rng.int(10, 99);
    const b = rng.int(10, 99);
    return { prompt: `${a} + ${b}`, answer: rat(a + b), features: { a, b, carries: countCarries(a, b) } };
  },
};

export const sub2d: Generator = {
  id: 'sub.2d',
  version: 1,
  skillId: 'A.SUB.1',
  generate(rng) {
    const a = rng.int(20, 99);
    const b = rng.next() < 0.4 ? rng.int(2, 9) : rng.int(10, a - 1);
    return {
      prompt: `${a} ${MINUS} ${b}`,
      answer: rat(a - b),
      features: { a, b, borrows: countBorrows(a, b) },
    };
  },
};

export const mulFacts: Generator = {
  id: 'mul.facts',
  version: 1,
  skillId: 'A.MUL.1',
  generate(rng) {
    const a = rng.int(2, 12);
    const b = rng.int(2, 12);
    return { prompt: `${a} ${TIMES} ${b}`, answer: rat(a * b), features: { a, b } };
  },
};

export const divFacts: Generator = {
  id: 'div.facts',
  version: 1,
  skillId: 'A.DIV.1',
  generate(rng) {
    const divisor = rng.int(2, 12);
    const quotient = rng.int(2, 12);
    const dividend = divisor * quotient;
    return {
      prompt: `${dividend} ${DIVIDE} ${divisor}`,
      answer: rat(quotient),
      features: { dividend, divisor },
    };
  },
};

export const mul2d1d: Generator = {
  id: 'mul.2d1d',
  version: 1,
  skillId: 'A.MUL.2',
  generate(rng) {
    let a = rng.int(11, 99);
    if (a % 10 === 0) a += 1; // multiples of 10 are trivial
    const b = rng.int(3, 9);
    return { prompt: `${a} ${TIMES} ${b}`, answer: rat(a * b), features: { a, b } };
  },
};

export const squares: Generator = {
  id: 'sqr.1to25',
  version: 1,
  skillId: 'A.SQR.1',
  generate(rng) {
    const n = rng.int(2, 25);
    return { prompt: `${n}\u00b2`, answer: rat(n * n), features: { n } };
  },
};

export const MVP_GENERATORS: readonly Generator[] = [
  add2d1d,
  add2d2d,
  sub2d,
  mulFacts,
  divFacts,
  mul2d1d,
  squares,
];
