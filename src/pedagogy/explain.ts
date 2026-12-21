import { formatAnswer, type Item } from '../math/item';
import type { Rational } from '../math/rational';
import type { ErrorTag } from './classify';

/**
 * Item-specific evidence for one error tag: the numbers that show *how* this answer went wrong
 * (e.g. "63 is 7 × 9, the neighbouring fact"). Pure and deterministic; the UI turns it into Hebrew.
 * Values are display strings (math in LTR notation). Missing keys mean "no specific detail".
 * A detail never contains the correct answer: an unsolved item must stay unsolved (PM rule).
 */
export type Detail = Record<string, string>;

const TIMES = '\u00d7';
const MINUS = '\u2212';
const n = (f: Item['features'], k: string) => (typeof f[k] === 'number' ? (f[k] as number) : NaN);
const signed = (x: number) => (x < 0 ? `${MINUS}${-x}` : `${x}`);

/** How the learner's answer reads on screen: a choice's own text, else a number. */
export function answerText(item: Item, answer: Rational): string {
  return item.choices ? (item.choices[Number(answer.num)] ?? '?') : formatAnswer(item, answer);
}

export function explainTag(item: Item, answer: Rational, tag: ErrorTag): Detail {
  const f = item.features;
  const given = Number(answer.num) / Number(answer.den);
  const correct = Number(item.answer.num) / Number(item.answer.den);
  const a = n(f, 'a');
  const b = n(f, 'b');
  switch (tag) {
    case 'fact_neighbor': {
      if (item.generatorId === 'mul.facts') {
        const pairs: [number, number][] = [
          [a, b - 1],
          [a, b + 1],
          [a - 1, b],
          [a + 1, b],
        ];
        const hit = pairs.find(([x, y]) => x * y === given);
        return hit ? { fact: `${hit[0]} ${TIMES} ${hit[1]} = ${given}` } : {};
      }
      if (item.generatorId === 'sqr.1to25') {
        const sq = n(f, 'n');
        const hit = [
          [sq - 1, sq - 1],
          [sq + 1, sq + 1],
          [sq, sq - 1],
          [sq, sq + 1],
        ].find(([x, y]) => x! * y! === given);
        return hit ? { fact: `${hit[0]} ${TIMES} ${hit[1]} = ${given}` } : {};
      }
      if (item.generatorId === 'div.facts') {
        const divisor = n(f, 'divisor');
        return { fact: `${given} ${TIMES} ${divisor} = ${given * divisor}` };
      }
      return {};
    }
    case 'square_as_double': {
      const sq = n(f, 'n');
      return { wrong: `2 ${TIMES} ${sq} = ${2 * sq}`, right: `${sq}\u00b2 = ${sq} ${TIMES} ${sq}` };
    }
    case 'carry':
    case 'borrow':
    case 'slip':
    case 'transposition':
      return {}; // the size of the gap would give the answer away
    case 'partial_product': {
      const tens = Math.floor(a / 10) * 10;
      const ones = a % 10;
      if (given === tens * b)
        return { part: `${tens} ${TIMES} ${b} = ${tens * b}`, missing: `${ones} ${TIMES} ${b}` };
      if (given === ones * b)
        return { part: `${ones} ${TIMES} ${b} = ${ones * b}`, missing: `${tens} ${TIMES} ${b}` };
      return { split: `${tens} ${TIMES} ${b} + ${ones} ${TIMES} ${b}` };
    }
    case 'wrong_operation': {
      const ops: [string, number][] =
        item.generatorId === 'div.facts'
          ? [
              ['\u2212', n(f, 'dividend') - n(f, 'divisor')],
              [TIMES, n(f, 'dividend') * n(f, 'divisor')],
            ]
          : [
              ['+', a + b],
              ['\u2212', a - b],
              [TIMES, a * b],
            ];
      const hit = ops.find(([, v]) => v === given);
      const [x, y] = item.generatorId === 'div.facts' ? [n(f, 'dividend'), n(f, 'divisor')] : [a, b];
      return hit ? { done: `${x} ${hit[0]} ${y} = ${given}` } : {};
    }
    case 'magnitude':
    case 'decimal_place': {
      // direction only: the exact factor would give the answer away
      return { direction: given > correct ? 'big' : 'small' };
    }
    case 'wrong_base':
      return { base: String(n(f, 'to')), right: String(n(f, 'from')) };
    case 'absolute_change': {
      const from = n(f, 'from');
      return { diff: String(Math.abs(n(f, 'to') - from)), from: String(from) };
    }
    case 'additive_percent': {
      const sum = a + b;
      return {
        sum: `${a}% ${b < 0 ? MINUS : '+'} ${Math.abs(b)}% = ${signed(sum)}%`,
      };
    }
    case 'add_across': {
      const m = /^(\d+)\/(\d+) ([+\u2212]) (\d+)\/(\d+)$/.exec(item.prompt);
      if (!m) return {};
      const [p, q, r, s] = [m[1], m[2], m[4], m[5]].map(Number) as [number, number, number, number];
      return {
        common: `${p}/${q} = ${p * s}/${q * s}, ${r}/${s} = ${r * q}/${q * s}`,
      };
    }
    case 'part_vs_whole': {
      const k = n(f, 'k');
      const total = n(f, 'total');
      const which =
        given === total ? 'whole' : given === n(f, 'a') * k ? 'other' : given === k ? 'unit' : 'ratio';
      return {
        which,
        parts: String(n(f, 'a') + n(f, 'b')),
      };
    }
    case 'no_flip':
    case 'sign_error':
    case 'strictness':
      return { chosen: answerText(item, answer), coef: signed(n(f, 'coef')) };
    case 'power_as_product':
      return { base: String(n(f, 'base')), exp: String(n(f, 'exp')) };
    case 'compare_by_parts':
      return {
        why: Number(answer.num) === n(f, 'maxNumIndex') ? 'num' : 'den',
      };
    default:
      return {};
  }
}
