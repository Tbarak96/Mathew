import type { Item } from '../math/item';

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
    default:
      void op;
  }

  if (answer > 0 && digits(answer).length !== digits(correct).length) tags.push('magnitude');
  else if (answer > 0 && (answer / correct >= 5 || correct / answer >= 5)) tags.push('magnitude');
  if (sameDigitsDifferentOrder(correct, answer)) tags.push('transposition');
  if (Math.abs(answer - correct) <= 2 && !tags.includes('fact_neighbor')) tags.push('slip');
  return tags.length ? [...new Set(tags)] : ['other'];
}
