import { parseFor, type Item } from '../math/item';
import { rat, type Rational } from '../math/rational';

/**
 * Deterministic error classifiers (B-024). Given an item and a wrong integer answer, return the
 * likely kinds of error. Pure; no LLM. Tags are ordered from most to least specific.
 */
export type ErrorTag =
  | 'magnitude' // answer is off by an order of magnitude (digit count / ratio)
  | 'carry' // addition: a carry was dropped
  | 'borrow' // subtraction: a borrow was dropped or digits subtracted smaller-from-larger
  | 'partial_product' // 2d×1d: only part of the product was computed
  | 'fact_neighbor' // times-table / division / square fact confused with a neighbouring fact
  | 'square_as_double' // n² answered as 2n
  | 'wrong_operation' // a different operation was applied
  | 'transposition' // correct digits in the wrong order
  | 'slip' // off by 1–2: a small slip
  // D2 and inequalities (v0.4.0)
  | 'decimal_place' // percent/decimal off by ×10 or ×100
  | 'wrong_base' // percent change measured against the new value instead of the original
  | 'absolute_change' // gave the difference instead of the percentage
  | 'additive_percent' // successive percentages simply added
  | 'add_across' // a/b + c/d answered as (a+c)/(b+d)
  | 'part_vs_whole' // ratio: gave the other part, or mixed part and whole
  | 'no_flip' // inequality: did not flip the sign when dividing by a negative (or flipped needlessly)
  | 'sign_error' // sign slip on the boundary value
  | 'strictness' // < vs ≤
  // v0.4.6
  | 'quotient_not_remainder' // gave the quotient instead of the remainder
  | 'power_as_product' // bᵉ answered as b × e
  | 'order_of_ops' // worked left to right, ignoring × before −
  | 'discount_amount' // gave the discount itself instead of the price after it
  | 'no_reciprocal' // divided fractions without flipping the divisor (or multiplied instead)
  | 'compare_by_parts' // picked the fraction with the biggest numerator or denominator
  | 'chain_ratio' // chained two ratios without matching the shared term
  | 'inverse_proportion' // scaled the wrong way
  | 'other';

const digits = (n: number): number[] => String(Math.abs(n)).split('').map(Number);
const sameDigitsDifferentOrder = (a: number, b: number): boolean => {
  if (a === b || a < 10) return false;
  return [...digits(a)].sort().join() === [...digits(b)].sort().join();
};

function num(f: Item['features'], k: string): number {
  const v = f[k];
  return typeof v === 'number' ? v : NaN;
}

/** Digit-wise |a_i − b_i| (the classic "smaller from larger" subtraction bug). */
function smallerFromLarger(a: number, b: number): number {
  const da = digits(a).reverse();
  const db = digits(b).reverse();
  let out = 0;
  for (let i = 0; i < da.length; i++) out += Math.abs(da[i]! - (db[i] ?? 0)) * 10 ** i;
  return out;
}

export function classifyError(item: Item, answer: number): ErrorTag[] {
  const correct = Number(item.answer.num);
  if (answer === correct || item.answer.den !== 1n) return [];
  const f = item.features;
  const a = num(f, 'a');
  const b = num(f, 'b');
  const tags: ErrorTag[] = [];
  const op = item.generatorId.split('.')[0];

  switch (item.generatorId) {
    case 'add.2d1d':
    case 'add.2d2d': {
      if ([10, 100].some((p) => answer === correct - p) && num(f, 'carries') > 0) tags.push('carry');
      if ([a - b, a * b].includes(answer)) tags.push('wrong_operation');
      break;
    }
    case 'sub.2d': {
      if (answer === smallerFromLarger(a, b) || [10, 100].some((p) => answer === correct + p))
        tags.push('borrow');
      if (answer === a + b) tags.push('wrong_operation');
      break;
    }
    case 'mul.facts': {
      if ([a * (b - 1), a * (b + 1), (a - 1) * b, (a + 1) * b].includes(answer)) tags.push('fact_neighbor');
      if (answer === a + b) tags.push('wrong_operation');
      break;
    }
    case 'div.facts': {
      const divisor = num(f, 'divisor');
      const dividend = num(f, 'dividend');
      if (answer === correct - 1 || answer === correct + 1) tags.push('fact_neighbor');
      if ([dividend - divisor, dividend * divisor].includes(answer)) tags.push('wrong_operation');
      break;
    }
    case 'mul.2d1d': {
      const tens = Math.floor(a / 10) * 10;
      const ones = a % 10;
      if ([tens * b, ones * b, Math.floor(a / 10) * b + ones * b].includes(answer))
        tags.push('partial_product');
      // dropped the carry from the ones digit into the tens
      if (answer === correct - Math.floor((ones * b) / 10) * 10 && ones * b >= 10)
        tags.push('partial_product');
      if (answer === a + b) tags.push('wrong_operation');
      break;
    }
    case 'sqr.1to25': {
      const n = num(f, 'n');
      if (answer === 2 * n) tags.push('square_as_double');
      if ([n * (n - 1), n * (n + 1), (n - 1) ** 2, (n + 1) ** 2].includes(answer)) tags.push('fact_neighbor');
      break;
    }
    case 'div.rem': {
      if (answer === num(f, 'q')) tags.push('quotient_not_remainder');
      break;
    }
    case 'pow.small': {
      if (answer === num(f, 'base') * num(f, 'exp')) tags.push('power_as_product');
      else if ([num(f, 'exp') - 1, num(f, 'exp') + 1].some((e) => answer === num(f, 'base') ** e))
        tags.push('fact_neighbor');
      break;
    }
    case 'mul.2d2d': {
      const ones = b % 10;
      const tens = b - ones;
      if ([a * ones, a * tens, a * ones + Math.floor(tens / 10) * a].includes(answer))
        tags.push('partial_product');
      break;
    }
    default:
      void op;
  }

  if (answer > 0 && digits(answer).length !== digits(correct).length) tags.push('magnitude');
  else if (answer > 0 && (answer / correct >= 5 || correct / answer >= 5)) tags.push('magnitude');
  if (sameDigitsDifferentOrder(correct, answer)) tags.push('transposition');
  if (Math.abs(answer - correct) <= 2 && !tags.includes('fact_neighbor')) tags.push('slip');
  return tags.length ? [...new Set(tags)] : ['other'];
}

const eq = (a: Rational, b: Rational) => a.num === b.num && a.den === b.den;
const times = (a: Rational, k: Rational) => rat(a.num * k.num, a.den * k.den);
const isScaledBy10s = (answer: Rational, correct: Rational) =>
  [rat(10), rat(100), rat(1, 10), rat(1, 100)].some((k) => eq(answer, times(correct, k)));

/** Parses a boundary choice such as "x ≤ −3". */
function parseBound(s: string): { op: string; r: number } | null {
  const m = /^x ([<>\u2264\u2265]) (\u2212?\d+)$/.exec(s);
  return m ? { op: m[1]!, r: Number(m[2]!.replace('\u2212', '-')) } : null;
}

/**
 * Classifies any wrong answer, in the item's own format (number, fraction, decimal or a choice).
 * Arithmetic (D1) items go through `classifyError`; D2 and inequality items have their own patterns.
 */
export function classifyAnswer(item: Item, answer: Rational): ErrorTag[] {
  if (eq(answer, item.answer)) return [];
  const f = item.features;
  const tags: ErrorTag[] = [];
  switch (item.generatorId) {
    case 'pct.of': {
      if (isScaledBy10s(answer, item.answer)) tags.push('decimal_place');
      break;
    }
    case 'pct.change': {
      const from = num(f, 'from');
      const to = num(f, 'to');
      const diff = Math.abs(to - from);
      if (eq(answer, rat(diff * 100, to))) tags.push('wrong_base');
      if (eq(answer, rat(diff))) tags.push('absolute_change');
      if (isScaledBy10s(answer, item.answer)) tags.push('decimal_place');
      break;
    }
    case 'pct.successive': {
      if (Number(answer.num) === num(f, 'additiveIndex')) tags.push('additive_percent');
      break;
    }
    case 'frac.percent': {
      if (isScaledBy10s(answer, item.answer)) tags.push('decimal_place');
      break;
    }
    case 'frac.add': {
      const m = /^(\d+)\/(\d+) ([+\u2212]) (\d+)\/(\d+)$/.exec(item.prompt);
      if (m) {
        const [a, b, c, d] = [m[1], m[2], m[4], m[5]].map(Number) as [number, number, number, number];
        const across = m[3] === '+' ? rat(a + c, b + d) : rat(Math.abs(a - c), Math.abs(b - d) || 1);
        if (eq(answer, across)) tags.push('add_across');
        if (m[3] === '+' ? eq(answer, rat(a * d - c * b, b * d)) : eq(answer, rat(a * d + c * b, b * d)))
          tags.push('wrong_operation');
      }
      break;
    }
    case 'ratio.parts': {
      const a = num(f, 'a');
      const k = num(f, 'k');
      const total = num(f, 'total');
      // the other part, the whole, one "unit" of the ratio, or the ratio number itself
      if ([a * k, total, k, num(f, 'b')].some((x) => eq(answer, rat(x)))) tags.push('part_vs_whole');
      break;
    }
    case 'ineq.linear': {
      const chosen = parseBound(item.choices?.[Number(answer.num)] ?? '');
      const right = parseBound(item.choices?.[Number(item.answer.num)] ?? '');
      if (Number(answer.num) === num(f, 'noFlipIndex')) tags.push('no_flip');
      else if (chosen && right) {
        if (chosen.r === -right.r) tags.push('sign_error');
        if (chosen.r === right.r) tags.push('strictness');
      }
      break;
    }
    case 'ord.ops': {
      if (Number.isFinite(num(f, 'leftToRight')) && eq(answer, rat(num(f, 'leftToRight'))))
        tags.push('order_of_ops');
      if (eq(answer, rat(-item.answer.num, item.answer.den))) tags.push('sign_error');
      break;
    }
    case 'est.mag': {
      tags.push('magnitude');
      break;
    }
    case 'pct.word': {
      const kind = num(f, 'kind');
      if (kind === 0 && eq(answer, rat(num(f, 'p') * num(f, 'd'), 100))) tags.push('discount_amount');
      if (kind === 1 || kind === 2) {
        const d = num(f, 'd');
        const after = num(f, 'after');
        const applied = rat(after * (100 + (kind === 2 ? -d : d)), 100); // percent taken of the new value
        if (eq(answer, applied)) tags.push('wrong_base');
      }
      if (isScaledBy10s(answer, item.answer)) tags.push('decimal_place');
      break;
    }
    case 'pct.table': {
      if (f.share === false) {
        const from = num(f, 'from');
        const to = num(f, 'to');
        const diff = Math.abs(to - from);
        if (eq(answer, rat(diff * 100, to))) tags.push('wrong_base');
        if (eq(answer, rat(diff))) tags.push('absolute_change');
      } else if (eq(answer, rat(num(f, 'value')))) tags.push('absolute_change');
      break;
    }
    case 'frac.muldiv': {
      const m = /^(\d+)\/(\d+) ([×÷]) (\d+)\/(\d+)$/.exec(item.prompt);
      if (m) {
        const [p, q, r, s] = [m[1], m[2], m[4], m[5]].map(Number) as [number, number, number, number];
        if (m[3] === '÷' && (eq(answer, rat(p * r, q * s)) || eq(answer, rat(q * r, p * s))))
          tags.push('no_reciprocal');
        if (m[3] === '×' && eq(answer, rat(p * s, q * r))) tags.push('no_reciprocal');
      }
      break;
    }
    case 'frac.compare': {
      const k = Number(answer.num);
      if (k === num(f, 'maxNumIndex') || k === num(f, 'maxDenIndex')) tags.push('compare_by_parts');
      break;
    }
    case 'ratio.prop': {
      const kind = num(f, 'kind');
      if (kind === 0 && eq(answer, rat(num(f, 'b') * num(f, 'a'), num(f, 'c'))))
        tags.push('inverse_proportion');
      if (kind === 1 && isScaledBy10s(answer, item.answer)) tags.push('decimal_place');
      if (kind === 2) {
        const [p, q, r, s] = ['p', 'q', 'r', 's'].map((k2) => num(f, k2)) as [number, number, number, number];
        if ([rat(p, s), rat(p * s, q * r), rat(p + r, q + s)].some((x) => eq(answer, x)))
          tags.push('chain_ratio');
      }
      break;
    }
    default:
      if (answer.den === 1n && item.answer.den === 1n && !item.choices)
        return classifyError(item, Number(answer.num));
  }
  return tags.length ? [...new Set(tags)] : ['other'];
}

/** Classifies what the learner typed (as stored in the log). Unparseable input ⇒ no tags. */
export function classifyTyped(item: Item, typed: string): ErrorTag[] {
  const p = parseFor(item, typed);
  return p.ok ? classifyAnswer(item, p.value) : [];
}
