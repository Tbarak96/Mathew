import { rat } from '../rational';
import type { Generator } from '../item';
import { MINUS, TIMES, DIVIDE } from './arithmetic';
import { choicesFrom, pick } from './d2';

/**
 * The rest of D1 (v0.4.5): 3-digit addition/subtraction, 2-digit × 2-digit, remainders, powers,
 * estimation and order of operations with negatives. No calculator, as in GMAT Quant.
 */

export const add3d: Generator = {
  id: 'add.3d',
  version: 1,
  skillId: 'A.ADD.3',
  generate(rng) {
    let a = rng.int(100, 999);
    let b = rng.int(100, 999);
    const minus = rng.next() < 0.5;
    if (minus && b > a) [a, b] = [b, a];
    if (minus && a === b) a += 1;
    return minus
      ? { prompt: `${a} ${MINUS} ${b}`, answer: rat(a - b), features: { a, b, minus } }
      : { prompt: `${a} + ${b}`, answer: rat(a + b), features: { a, b, minus } };
  },
};

export const mul2d2d: Generator = {
  id: 'mul.2d2d',
  version: 1,
  skillId: 'A.MUL.3',
  generate(rng) {
    let a = rng.int(12, 99);
    let b = rng.int(11, 99);
    if (a % 10 === 0) a += 1;
    if (b % 10 === 0) b += 3;
    return { prompt: `${a} ${TIMES} ${b}`, answer: rat(a * b), features: { a, b } };
  },
};

/** GMAT asks for remainders far more often than for long-division quotients. */
export const divRemainder: Generator = {
  id: 'div.rem',
  version: 1,
  skillId: 'A.DIV.2',
  generate(rng) {
    const d = rng.int(3, 12);
    const q = rng.int(11, 99);
    const r = rng.int(1, d - 1);
    const n = d * q + r;
    return {
      prompt: `${n} ${DIVIDE} ${d} \u2192 r`,
      stem: `מה השארית כשמחלקים ${n} ב-${d}?`,
      answer: rat(r),
      features: { n, d, q, r },
    };
  },
};

const SUP = '\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079';
export const superscript = (e: number) =>
  String(e)
    .split('')
    .map((c) => SUP[Number(c)])
    .join('');

/** Powers worth knowing by heart: 2 up to 2¹⁰, 3 up to 3⁵, 5 up to 5⁴, cubes up to 10³. */
export const powSmall: Generator = {
  id: 'pow.small',
  version: 1,
  skillId: 'A.POW.1',
  generate(rng) {
    const kind = rng.int(0, 3);
    const [base, exp] =
      kind === 0
        ? [2, rng.int(3, 10)]
        : kind === 1
          ? [3, rng.int(3, 5)]
          : kind === 2
            ? [5, rng.int(3, 4)]
            : [rng.int(2, 10), 3];
    return { prompt: `${base}${superscript(exp)}`, answer: rat(base ** exp), features: { base, exp } };
  },
};

/** 12345 → "12,345" (fixed format, independent of the device locale). */
export const fmt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const LADDER = [1, 2, 5];

/** Closest "round" number (1, 2 or 5 × a power of ten) within 25% of p; none if p is between rungs. */
function rung(p: number): number | null {
  for (let k = 1; k <= 1e9; k *= 10)
    for (const m of LADDER) {
      const v = m * k;
      if (4 * p <= 5 * v && 4 * v <= 5 * p) return v;
    }
  return null;
}

export const estMagnitude: Generator = {
  id: 'est.mag',
  version: 1,
  skillId: 'A.EST.1',
  generate(rng) {
    let a = 0;
    let b = 0;
    let target: number | null = null;
    while (target === null || target < 1000) {
      a = rng.int(101, 999);
      b = rng.int(11, 99);
      target = rung(a * b);
    }
    const { choices, answer } = choicesFrom(
      rng,
      fmt(target),
      [target / 10, target * 10, target / 100, target * 100, target * 1000].map(fmt),
    );
    return {
      prompt: `\u2248 ${a} ${TIMES} ${b}`,
      stem: 'איזה מספר הכי קרוב לתוצאה? (בלי לחשב במדויק)',
      answer,
      choices,
      features: { a, b, target },
    };
  },
};

/** Order of operations and negatives: the forms where sign and precedence slips happen. */
export const ordOps: Generator = {
  id: 'ord.ops',
  version: 1,
  skillId: 'A.ORD.1',
  generate(rng) {
    const a = rng.int(2, 9);
    const b = rng.int(2, 9);
    let c = rng.int(2, 9);
    if (c === b) c = b === 9 ? 8 : b + 1;
    const form = pick(rng, [0, 1, 2, 3, 4, 5]);
    const m = MINUS;
    const forms: [string, number, number | null][] = [
      // [prompt, answer, the left-to-right answer (precedence ignored) or null]
      [`${a} ${m} ${b} ${TIMES} ${c}`, a - b * c, (a - b) * c],
      [`(${a} ${m} ${b}) ${TIMES} ${c}`, (a - b) * c, null],
      [`${m}${a} ${TIMES} (${b} ${m} ${c})`, -a * (b - c), null],
      [`${a} ${m} (${m}${b}) ${TIMES} ${c}`, a + b * c, (a + b) * c],
      [`${a}\u00b2 ${m} ${b} ${TIMES} ${c}`, a * a - b * c, (a * a - b) * c],
      [`${m}${a} ${m} ${b} ${TIMES} (${m}${c})`, -a + b * c, (-a - b) * -c],
    ];
    const [prompt, value, leftToRight] = forms[form]!;
    return {
      prompt,
      answer: rat(value),
      features: { a, b, c, form, ...(leftToRight !== null && { leftToRight }) },
    };
  },
};

export const D1_MORE_GENERATORS: readonly Generator[] = [
  add3d,
  mul2d2d,
  divRemainder,
  powSmall,
  estMagnitude,
  ordOps,
];
