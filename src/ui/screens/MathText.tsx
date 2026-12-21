import { splitMath } from '../mathText';

/** Hebrew text whose math runs are isolated left-to-right, so "5:8" never shows as "8:5". */
export function MathText({ text }: { text: string }) {
  return (
    <>
      {splitMath(text).map((s, i) =>
        s.math ? (
          <bdi dir="ltr" key={i}>
            {s.text}
          </bdi>
        ) : (
          s.text
        ),
      )}
    </>
  );
}
