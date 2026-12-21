import { add, rat, sub, toDisplay, type Rational } from '../rational';
import type { Generator } from '../item';
import type { Rng } from '../rng';
import { MINUS } from './arithmetic';

/**
 * D2 (fractions, decimals, percents, ratios) and early inequalities (v0.4.0). Every generator keeps the
 * numbers "GMAT-friendly": exact, no calculator needed. Word problems carry a Hebrew `stem`.
 */

export const pick = <T>(rng: Rng, xs: readonly T[]): T => xs[rng.int(0, xs.length - 1)]!;

/** Shuffle (Fisher–Yates) with the item's rng, so the order is reproducible. */
export function shuffle<T>(rng: Rng, xs: T[]): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  }
  return xs;
}

/** Builds 5 distinct choices from the correct one and candidate distractors (first ones preferred). */
export function choicesFrom(
  rng: Rng,
  correct: string,
  distractors: string[],
): { choices: string[]; answer: Rational } {
  const set = [correct];
  for (const d of distractors) if (!set.includes(d) && set.length < 5) set.push(d);
  if (set.length < 5) throw new Error('not enough distinct distractors');
  const choices = shuffle(rng, set);
  return { choices, answer: rat(choices.indexOf(correct)) };
}

export const pctOf: Generator = {
  id: 'pct.of',
  version: 1,
  skillId: 'P.PCT.1',
  generate(rng) {
    const p = pick(rng, [5, 10, 15, 20, 25, 30, 40, 45, 60, 75, 80, 120, 150]);
    const base = 20 * rng.int(1, 20);
    return {
      prompt: `${p}% of ${base}`,
      stem: `כמה זה ${p}% מ-${base}?`,
      answer: rat(p * base, 100),
      features: { p, base },
    };
  },
};

export const pctChange: Generator = {
  id: 'pct.change',
  version: 1,
  skillId: 'P.PCT.2',
  generate(rng) {
    const p = pick(rng, [10, 20, 25, 40, 50, 60, 75]);
    const up = p > 50 ? true : rng.next() < 0.5; // decreases above 50% are rare on the exam
    const from = 20 * rng.int(1, 20);
    const to = (from * (100 + (up ? p : -p))) / 100;
    return {
      prompt: `${from} → ${to} (%)`,
      stem: `מחיר ${up ? 'עלה' : 'ירד'} מ-${from} ל-${to}. בכמה אחוזים הוא ${up ? 'עלה' : 'ירד'}?`,
      answer: rat(p),
      features: { from, to, p, up },
    };
  },
};

const changeLabel = (r: Rational): string =>
  r.num === 0n
    ? 'ללא שינוי'
    : r.num > 0n
      ? `עלייה של ${toDisplay(r)}%`
      : `ירידה של ${toDisplay(rat(-r.num, r.den))}%`;

export const pctSuccessive: Generator = {
  id: 'pct.successive',
  version: 1,
  skillId: 'P.PCT.3',
  generate(rng) {
    const a = pick(rng, [10, 20, 25, 50]);
    const b = pick(rng, [10, 20, 25, 50]);
    const secondUp = rng.next() < 0.3;
    const sb = secondUp ? b : -b;
    // (1 + a/100)(1 + sb/100) − 1, in percent: a + sb + a·sb/100
    const net = add(rat(a + sb), rat(a * sb, 100));
    const additive = rat(a + sb);
    const { choices, answer } = choicesFrom(rng, changeLabel(net), [
      changeLabel(additive), // adding percentages: the classic trap
      changeLabel(rat(-net.num, net.den)),
      changeLabel(rat(a * sb, 100)),
      changeLabel(sub(net, rat(5))),
      changeLabel(add(net, rat(5))),
      changeLabel(add(net, rat(10))),
      changeLabel(sub(net, rat(10))),
      changeLabel(add(net, rat(15))),
    ]);
    return {
      prompt: `+${a}% then ${secondUp ? '+' : MINUS}${b}%`,
      stem: `מחיר עלה ב-${a}% ואחר כך ${secondUp ? 'עלה' : 'ירד'} ב-${b}%. מה השינוי הכולל לעומת המחיר המקורי?`,
      answer,
      choices,
      features: { a, b: sb, additiveIndex: choices.indexOf(changeLabel(additive)) },
    };
  },
};

export const fracPercent: Generator = {
  id: 'frac.percent',
  version: 1,
  skillId: 'F.FRC.1',
  generate(rng) {
    const den = pick(rng, [2, 4, 5, 8, 10, 20, 25]);
    let n = rng.int(1, den - 1);
    while (rat(n, den).den !== BigInt(den) && den > 2) n = rng.int(1, den - 1); // keep it in lowest terms
    const percent = rat(n * 100, den);
    if (rng.next() < 0.5)
      return {
        prompt: `${n}/${den} = ?%`,
        stem: `כמה אחוזים הם ${n}/${den}?`,
        answer: percent,
        features: { n, den, toPercent: true },
      };
    return {
      prompt: `${toDisplay(percent)}% = ?/?`,
      stem: `כתוב את ${toDisplay(percent)}% כשבר (למשל 3/4).`,
      answer: rat(n, den),
      features: { n, den, toPercent: false },
    };
  },
};

export const fracAdd: Generator = {
  id: 'frac.add',
  version: 1,
  skillId: 'F.FRC.2',
  generate(rng) {
    const b = rng.int(2, 9);
    let d = rng.int(2, 9);
    if (d === b) d = d === 9 ? 8 : d + 1;
    const a = rng.int(1, b - 1);
    const c = rng.int(1, d - 1);
    const x = rat(a, b);
    const y = rat(c, d);
    const minus = rng.next() < 0.4 && x.num * y.den !== y.num * x.den;
    const [p, q] = minus && x.num * y.den < y.num * x.den ? [y, x] : [x, y]; // keep the result positive
    const sp = `${p.num}/${p.den}`;
    const sq = `${q.num}/${q.den}`;
    return {
      prompt: `${sp} ${minus ? MINUS : '+'} ${sq}`,
      answer: minus ? sub(p, q) : add(p, q),
      features: { minus },
    };
  },
};

const PAIRS = [
  ['בנים', 'בנות'],
  ['תפוחים', 'תפוזים'],
  ['כדורים כחולים', 'כדורים אדומים'],
  ['ספרי עיון', 'ספרי קריאה'],
] as const;

export const ratioParts: Generator = {
  id: 'ratio.parts',
  version: 1,
  skillId: 'R.RAT.1',
  generate(rng) {
    let a = rng.int(1, 9);
    let b = rng.int(1, 9);
    while (a === b || rat(a, b).den !== BigInt(b)) {
      a = rng.int(1, 9);
      b = rng.int(1, 9);
    }
    const k = rng.int(2, 12);
    const total = (a + b) * k;
    const [x, y] = pick(rng, PAIRS);
    return {
      prompt: `${a}:${b}, ${total} → ?`,
      stem: `היחס בין ${x} ל${y} הוא ${a}:${b}. יש ${total} בסך הכול. כמה ${y} יש?`,
      answer: rat(b * k),
      features: { a, b, k, total },
    };
  },
};

const OPS = ['<', '>', '\u2264', '\u2265'] as const;
type Op = (typeof OPS)[number];
const flip: Record<Op, Op> = { '<': '>', '>': '<', '\u2264': '\u2265', '\u2265': '\u2264' };
const strictSwap: Record<Op, Op> = { '<': '\u2264', '>': '\u2265', '\u2264': '<', '\u2265': '>' };
const signed = (n: number) => (n < 0 ? `${MINUS}${-n}` : `${n}`);

export const ineqLinear: Generator = {
  id: 'ineq.linear',
  version: 1,
  skillId: 'I.INEQ.1',
  generate(rng) {
    const coef = rng.int(2, 6) * (rng.next() < 0.5 ? -1 : 1);
    let root = rng.int(-9, 9);
    if (root === 0) root = 3;
    const b = rng.int(-10, 10);
    const c = coef * root + b;
    const op = pick(rng, OPS);
    const solved = coef < 0 ? flip[op] : op;
    const lhs = `${coef === -1 ? MINUS : coef === 1 ? '' : signed(coef)}x${
      b === 0 ? '' : b > 0 ? ` + ${b}` : ` ${MINUS} ${-b}`
    }`;
    const show = (o: Op, r: number) => `x ${o} ${signed(r)}`;
    const correct = show(solved, root);
    const { choices, answer } = choicesFrom(rng, correct, [
      show(flip[solved], root), // forgot to flip when dividing by a negative (or flipped needlessly)
      show(solved, -root), // sign slip
      show(strictSwap[solved], root), // < vs ≤
      show(flip[solved], -root),
      show(strictSwap[flip[solved]], root),
      show(strictSwap[solved], -root),
    ]);
    return {
      prompt: `${lhs} ${op} ${signed(c)}`,
      stem: 'פתור את אי-השוויון:',
      answer,
      choices,
      features: { coef, root, negative: coef < 0, noFlipIndex: choices.indexOf(show(flip[solved], root)) },
    };
  },
};

export const D2_GENERATORS: readonly Generator[] = [
  pctOf,
  pctChange,
  pctSuccessive,
  fracPercent,
  fracAdd,
  ratioParts,
  ineqLinear,
];
