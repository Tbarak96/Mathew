/**
 * Hebrew text with math inside: the browser's bidi algorithm reorders runs like "5:8", "a:b = 2:3" or
 * "7 × 9 = 63" inside right-to-left text (5:8 shows as 8:5). We split such runs out so the UI can
 * isolate them left-to-right (<bdi dir="ltr">). Pure numbers and words are left alone.
 */
const TERM =
  '(?:(?<![\\u0590-\\u05ff])[\\u2212-])?[A-Za-z0-9(][A-Za-z0-9.,:/%()\\u00b2\\u00b3\\u2070-\\u2079]*';
const OP = '\\s*[=+\\u2212\\u00d7\\u00f7<>\\u2264\\u2265\\u2248\\u2192]\\s*';
const RUN = new RegExp(`${TERM}(?:${OP}${TERM})*`, 'g');
/** A run needs a ratio colon, an operator or a fraction slash to be worth isolating. */
const IS_MATH = /[:=+\u2212\u00d7\u00f7<>\u2264\u2265\u2248\u2192/]|\d[\u00b2\u00b3\u2070-\u2079]/;

export interface Segment {
  text: string;
  math: boolean;
}

/** Longer texts are left as they are: our texts are short, and the bracket trimming is quadratic. */
export const MAX_MATH_TEXT = 1000;

export function splitMath(text: string): Segment[] {
  if (text.length > MAX_MATH_TEXT) return [{ text, math: false }];
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(RUN)) {
    let run = m[0];
    let start = m.index!;
    // A sentence's own punctuation and unmatched brackets stay outside the math run.
    const opens = () => (run.match(/\(/g) ?? []).length - (run.match(/\)/g) ?? []).length;
    for (;;) {
      if (/[.,:]$/.test(run) || (run.endsWith(')') && opens() < 0)) run = run.slice(0, -1);
      else if (run.startsWith('(') && opens() > 0) {
        run = run.slice(1);
        start++;
      } else break;
    }
    if (!IS_MATH.test(run)) continue;
    if (start > last) out.push({ text: text.slice(last, start), math: false });
    out.push({ text: run, math: true });
    last = start + run.length;
  }
  if (last < text.length) out.push({ text: text.slice(last), math: false });
  return out;
}
