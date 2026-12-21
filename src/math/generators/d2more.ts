import { div, mul, rat } from '../rational';
import type { Generator, Item } from '../item';

type Body = Omit<Item, 'generatorId' | 'generatorVersion' | 'seed' | 'skillId'>;
import type { Rng } from '../rng';
import { MINUS, TIMES, DIVIDE } from './arithmetic';
import { pick, shuffle } from './d2';

/**
 * The rest of D2 (v0.4.5): percent word problems, percents in a table, fraction × and ÷, comparing
 * fractions, and proportion / scale / chained ratios. GMAT-friendly numbers, no calculator.
 */

const PRODUCTS = ['מעיל', 'אופניים', 'מחשב נייד', 'ספה', 'טלפון'] as const;

export const pctWord: Generator = {
  id: 'pct.word',
  version: 1,
  skillId: 'P.PCT.4',
  generate(rng): Body {
    const thing = pick(rng, PRODUCTS);
    const kind = rng.int(0, 3);
    if (kind === 0) {
      // price after a discount
      const d = pick(rng, [10, 15, 20, 25, 30, 40]);
      const p = rng.int(2, 30) * 20;
      return {
        prompt: `${p} ${MINUS}${d}% \u2192 ?`,
        stem: `${thing} עולה ${p} ₪ ומקבל הנחה של ${d}%. מה המחיר אחרי ההנחה?`,
        answer: rat(p * (100 - d), 100),
        features: { kind, p, d },
      };
    }
    if (kind === 1 || kind === 2) {
      // reverse percent: the original price from the price after a change
      const up = kind === 2;
      const d = pick(rng, up ? [10, 20, 25, 50] : [10, 20, 25, 40, 50]);
      const original = rng.int(2, 20) * 20;
      const after = (original * (100 + (up ? d : -d))) / 100;
      return {
        prompt: `? ${up ? '+' : MINUS}${d}% = ${after}`,
        stem: up
          ? `אחרי התייקרות של ${d}%, ${thing} עולה ${after} ₪. כמה עלה לפני ההתייקרות?`
          : `אחרי הנחה של ${d}%, ${thing} עולה ${after} ₪. מה היה המחיר המקורי?`,
        answer: rat(original),
        features: { kind, d, after, up },
      };
    }
    // X is what percent of Y (only pairs that give a whole X)
    let y: number;
    let pct: number;
    do {
      y = pick(rng, [20, 25, 40, 50, 80, 120, 160, 200, 250, 400]);
      pct = pick(rng, [5, 10, 15, 20, 25, 30, 40, 60, 75, 80, 120, 150]);
    } while ((y * pct) % 100 !== 0);
    const x = (y * pct) / 100;
    return {
      prompt: `${x} is ?% of ${y}`,
      stem: `${x} הם כמה אחוזים מתוך ${y}?`,
      answer: rat(pct),
      features: { kind, x, y },
    };
  },
};

const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל'] as const;
const REGIONS = ['צפון', 'מרכז', 'דרום', 'ירושלים'] as const;

/** Four percentages, multiples of 5, each at least 5, summing to 100. */
function shares(rng: Rng): number[] {
  const cuts = new Set<number>();
  while (cuts.size < 3) cuts.add(rng.int(1, 19) * 5);
  const c = [0, ...[...cuts].sort((x, y) => x - y), 100];
  return c.slice(1).map((v, i) => v - c[i]!);
}

export const pctTable: Generator = {
  id: 'pct.table',
  version: 1,
  skillId: 'P.PCT.5',
  generate(rng): Body {
    if (rng.next() < 0.5) {
      // share of the total
      const total = pick(rng, [200, 400, 500, 600, 800, 1000]);
      const ps = shares(rng);
      const values = ps.map((p) => (total * p) / 100);
      const i = rng.int(0, 3);
      return {
        prompt: `${values[i]} of ${values.join('+')} = ?%`,
        stem: `לפי הטבלה, איזה אחוז מכלל המכירות הגיע מאזור ${REGIONS[i]}?`,
        table: { header: ['אזור', 'מכירות'], rows: REGIONS.map((r, k) => [r, String(values[k])]) },
        answer: rat(ps[i]!),
        features: { share: true, i, value: values[i]!, total },
      };
    }
    // change between two months
    const change = pick(rng, [-50, -25, -20, -10, 10, 20, 25, 50]);
    const from = rng.int(2, 20) * 20;
    const to = (from * (100 + change)) / 100;
    const i = rng.int(0, 2);
    const values = MONTHS.map(() => rng.int(5, 25) * 10);
    values[i] = from;
    values[i + 1] = to;
    return {
      prompt: `${from} \u2192 ${to} (%)`,
      stem: `לפי הטבלה, בכמה אחוזים ${change > 0 ? 'עלו' : 'ירדו'} המכירות מ${MONTHS[i]} ל${MONTHS[i + 1]}?`,
      table: { header: ['חודש', 'מכירות'], rows: MONTHS.map((m, k) => [m, String(values[k])]) },
      answer: rat(Math.abs(change)),
      features: { share: false, from, to },
    };
  },
};

export const fracMulDiv: Generator = {
  id: 'frac.muldiv',
  version: 1,
  skillId: 'F.FRC.3',
  generate(rng) {
    const b = rng.int(2, 9);
    const d = rng.int(2, 9);
    const a = rng.int(1, b - 1);
    const c = rng.int(1, d - 1);
    const divide = rng.next() < 0.5;
    const x = rat(a, b);
    const y = rat(c, d);
    const sx = `${x.num}/${x.den}`;
    const sy = `${y.num}/${y.den}`;
    return {
      prompt: `${sx} ${divide ? DIVIDE : TIMES} ${sy}`,
      answer: divide ? div(x, y) : mul(x, y),
      features: { divide },
    };
  },
};

export const fracCompare: Generator = {
  id: 'frac.compare',
  version: 1,
  skillId: 'F.FRC.4',
  generate(rng) {
    const fr: [number, number][] = [];
    const values = new Set<string>();
    while (fr.length < 5) {
      const den = rng.int(3, 12);
      const num = rng.int(1, den - 1);
      const key = String(rat(num, den).num) + '/' + String(rat(num, den).den);
      if (values.has(key)) continue;
      values.add(key);
      fr.push([num, den]);
    }
    const order = shuffle(rng, fr);
    // exact comparison by cross-multiplication (no floats)
    const greater = (f: [number, number], g: [number, number]) => f[0] * g[1] > g[0] * f[1];
    const best = order.reduce((m, f, k) => (greater(f, order[m]!) ? k : m), 0);
    const maxNum = order.reduce((m, f, k) => (f[0] > order[m]![0] ? k : m), 0);
    const maxDen = order.reduce((m, f, k) => (f[1] > order[m]![1] ? k : m), 0);
    return {
      prompt: `max(${order.map(([n, dd]) => `${n}/${dd}`).join(', ')})`,
      stem: 'איזה מהשברים הוא הגדול ביותר?',
      choices: order.map(([n, dd]) => `${n}/${dd}`),
      answer: rat(best),
      features: { maxNumIndex: maxNum, maxDenIndex: maxDen },
    };
  },
};

export const ratioProp: Generator = {
  id: 'ratio.prop',
  version: 1,
  skillId: 'R.RAT.2',
  generate(rng): Body {
    const kind = rng.int(0, 2);
    if (kind === 0) {
      // direct proportion
      const a = rng.int(2, 9);
      const u = rng.int(2, 15);
      let c = rng.int(2, 20);
      if (c === a) c += 1;
      return {
        prompt: `${a} \u2192 ${a * u}, ${c} \u2192 ?`,
        stem: `${a} מחברות עולות ${a * u} ₪. כמה יעלו ${c} מחברות באותו מחיר?`,
        answer: rat(c * u),
        features: { kind, a, b: a * u, c },
      };
    }
    if (kind === 1) {
      // map scale
      const k = pick(rng, [500, 1000, 2000, 5000, 10000]);
      const x = rng.int(2, 12);
      return {
        prompt: `1:${k}, ${x} cm \u2192 ? m`,
        stem: `במפה בקנה מידה 1:${k}, המרחק בין שתי נקודות הוא ${x} ס״מ. כמה מטרים זה במציאות?`,
        answer: rat(x * k, 100),
        features: { kind, k, x },
      };
    }
    // chained ratios a:b and b:c → a:c
    const p = rng.int(1, 9);
    const q = rng.int(2, 9);
    const r = rng.int(2, 9);
    const s = rng.int(1, 9);
    return {
      prompt: `a:b=${p}:${q}, b:c=${r}:${s} \u2192 a/c`,
      stem: `a:b = ${p}:${q} ו-b:c = ${r}:${s}. מה היחס a:c? כתוב כשבר a/c (למשל 3/4).`,
      answer: rat(p * r, q * s),
      features: { kind, p, q, r, s },
    };
  },
};

export const D2_MORE_GENERATORS: readonly Generator[] = [
  pctWord,
  pctTable,
  fracMulDiv,
  fracCompare,
  ratioProp,
];
