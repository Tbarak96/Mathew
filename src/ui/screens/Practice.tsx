import { useEffect, useRef, useState } from 'preact/hooks';
import type { PracticeSession } from '../../app/session';
import { CHOICE_LETTERS, type Item } from '../../math';
import { t } from '../strings';
import { TestBanner } from './TestBanner';
import { LessonCard } from './Lesson';
import { getLesson } from '../../pedagogy/lessons';
import { getSkill } from '../../curriculum/skills';
import { MathText } from './MathText';

type Feedback = null | 'correct' | 'wrong' | 'invalid' | 'empty';

const AUTO_ADVANCE_MS = 450;

/**
 * Skills whose answers are always whole, non-negative numbers get the phone's digit keypad. All
 * others need "−", "." or "/" (decided per skill, so the keypad never hints at the answer's sign).
 */
const NUMERIC_KEYPAD = new Set([
  'A.ADD.1',
  'A.ADD.2',
  'A.ADD.3',
  'A.SUB.1',
  'A.MUL.1',
  'A.MUL.2',
  'A.MUL.3',
  'A.DIV.1',
  'A.DIV.2',
  'A.SQR.1',
  'A.POW.1',
]);

export function Practice({
  session,
  test = false,
  onDone,
}: {
  session: PracticeSession;
  test?: boolean;
  onDone: () => void;
}) {
  const [item, setItem] = useState<Item | null>(() => session.next());
  const [value, setValue] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [failed, setFailed] = useState(0);
  const [busy, setBusy] = useState(false);
  /** Multiple choice: letters already tried and wrong on this item (disabled, never revealed). */
  const [ruledOut, setRuledOut] = useState<string[]>([]);
  const [, setTick] = useState(0);
  /** Frustration control: the skill to pause on, shown before the next item (B-043). */
  const [pause, setPause] = useState<string | null>(null);
  /** The answer shown after the learner asked for it (item already finished as not solved). */
  const [revealed, setRevealed] = useState<{ item: Item; answer: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const diagnostic = session.config.mode === 'diagnostic';

  useEffect(() => {
    if (!item) onDone();
  }, [item]);

  useEffect(() => () => clearTimeout(timer.current ?? undefined), []);

  // Re-render every second for the countdown in timed sessions.
  useEffect(() => {
    if (!session.config.durationMs) return;
    const id = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [session]);

  useEffect(() => inputRef.current?.focus(), [item, feedback]);

  const advance = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setFeedback(null);
    setFailed(0);
    setValue('');
    setRuledOut([]);
    const struggle = session.takeStruggle();
    if (struggle && !session.isFinished()) return setPause(struggle);
    setItem(session.next());
  };

  const resume = (easeOff: boolean) => {
    if (easeOff && pause) session.easeOff(pause);
    setPause(null);
    setItem(session.next());
  };

  const submit = async (input = value) => {
    if (busy || feedback === 'correct') return;
    setBusy(true);
    const r = await session.submit(input);
    setBusy(false);
    if (r.kind === 'invalid') return setFeedback(r.reason === 'empty' ? 'empty' : 'invalid');
    if (diagnostic) return advance();
    if (r.correct) {
      setFeedback('correct');
      timer.current = setTimeout(advance, AUTO_ADVANCE_MS);
    } else {
      // Do not reveal the answer: clear the field and let the learner try again.
      setFeedback('wrong');
      setFailed(r.tryIndex);
      setValue('');
      if (item?.choices) setRuledOut((xs) => [...xs, input]);
    }
  };

  const skip = () => {
    session.skip();
    advance();
  };

  const reveal = () => {
    if (timer.current) clearTimeout(timer.current);
    setRevealed(session.reveal());
  };

  const afterReveal = () => {
    setRevealed(null);
    advance();
  };

  if (revealed) {
    const r = revealed.item;
    const lesson = getLesson(r.skillId);
    const shown = r.choices ? `${revealed.answer}. ${r.choices[Number(r.answer.num)]}` : revealed.answer;
    return (
      <main class="screen practice">
        {test && <TestBanner />}
        <section class="card reveal" data-testid="reveal" role="status">
          {r.stem && (
            <p class="stem">
              <MathText text={r.stem} />
            </p>
          )}
          {(!r.stem || r.choices) && (
            <div class="prompt math small-prompt" dir="ltr">
              {r.prompt}
            </div>
          )}
          <p>
            {t.practice.theAnswer}{' '}
            <b class="math" dir="ltr" data-testid="revealed-answer">
              {shown}
            </b>
          </p>
          <p class="hint small">{t.practice.revealNote}</p>
        </section>
        {lesson && <LessonCard lesson={lesson} />}
        <button class="primary big" onClick={afterReveal}>
          {t.practice.next}
        </button>
      </main>
    );
  }

  if (pause) {
    const lesson = getLesson(pause);
    return (
      <main class="screen practice">
        {test && <TestBanner />}
        <section class="card pause" data-testid="pause" role="status">
          <h2>{t.pause.title}</h2>
          <p>{t.pause.why(getSkill(pause).name)}</p>
        </section>
        {lesson && <LessonCard lesson={lesson} />}
        {session.canEaseOff(pause) && (
          <>
            <button class="primary big" onClick={() => resume(true)}>
              {t.pause.easeOff}
            </button>
            <p class="hint small">{t.pause.easeOffHint}</p>
          </>
        )}
        <button class="big" onClick={() => resume(false)}>
          {t.pause.keepGoing}
        </button>
      </main>
    );
  }

  if (!item) return null;

  const total = session.totalItems;
  const position = session.completedItems + (feedback === 'correct' ? 0 : 1);
  const remaining = session.config.durationMs
    ? Math.max(0, Math.ceil((session.config.durationMs - session.elapsedMs) / 1000))
    : null;

  return (
    <main class="screen practice">
      <div class="row between muted">
        <span data-testid="progress">
          {total !== null
            ? t.practice.progress(Math.min(position, total), total)
            : t.practice.timeLeft(remaining ?? 0)}
        </span>
        <button class="link" onClick={onDone}>
          {t.practice.quit}
        </button>
      </div>
      {total !== null && (
        <progress
          class="session-progress"
          max={total}
          value={session.completedItems}
          aria-label={t.practice.progress(Math.min(position, total), total)}
        />
      )}
      {test && <TestBanner />}
      {diagnostic && <p class="hint">{t.practice.diagnosticNote}</p>}
      <form
        class="card"
        data-testid="item"
        data-prompt={item.prompt}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {item.stem && (
          <p class="stem" data-testid="stem">
            <MathText text={item.stem} />
          </p>
        )}
        {item.table && (
          <div class="table-wrap">
            <table class="data-table" data-testid="item-table">
              <thead>
                <tr>
                  {item.table.header.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {item.table.rows.map((r) => (
                  <tr key={r[0]}>
                    {r.map((c, k) => (
                      <td key={k} dir={k > 0 ? 'ltr' : undefined}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(!item.stem || item.choices) && (
          <div class={`prompt math${item.stem ? ' small-prompt' : ''}`} dir="ltr" data-testid="prompt">
            {item.prompt}
            {item.stem ? '' : ' ='}
          </div>
        )}
        {item.choices ? (
          <div class="choices" role="group" aria-label={t.practice.answerLabel}>
            {item.choices.map((c, i) => {
              const letter = CHOICE_LETTERS[i]!;
              return (
                <button
                  type="button"
                  key={letter}
                  class="choice"
                  data-testid={`choice-${letter}`}
                  disabled={busy || feedback === 'correct' || ruledOut.includes(letter)}
                  onClick={() => void submit(letter)}
                >
                  <span class="choice-letter" dir="ltr">
                    {letter}
                  </span>
                  <span dir="auto">{c}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <input
            ref={inputRef}
            class={`answer${feedback === 'correct' ? ' is-correct' : ''}${
              feedback === 'wrong' ? (failed % 2 ? ' is-wrong-a' : ' is-wrong-b') : ''
            }`}
            dir="ltr"
            type="text"
            inputMode={NUMERIC_KEYPAD.has(item.skillId) ? 'numeric' : 'text'}
            autoComplete="off"
            enterKeyHint="go"
            aria-label={t.practice.answerLabel}
            value={value}
            readOnly={feedback === 'correct'}
            onInput={(e) => {
              setValue((e.target as HTMLInputElement).value);
              if (feedback === 'invalid' || feedback === 'empty' || feedback === 'wrong') setFeedback(null);
            }}
          />
        )}
        <div class="feedback" role="status" data-testid="feedback">
          {feedback === 'invalid' && <span class="warn">{t.practice.invalid}</span>}
          {feedback === 'empty' && <span class="warn">{t.practice.empty}</span>}
          {feedback === 'correct' && <span class="ok">{t.practice.correct}</span>}
          {feedback === 'wrong' && (
            <span class="bad" key={failed}>
              {t.practice.tryAgain}
            </span>
          )}
        </div>
        {failed > 0 && !diagnostic && (
          <div class="muted small center" data-testid="failed-tries">
            {t.practice.failedTries(failed)}
          </div>
        )}
        {!item.choices && (
          <button class="primary big" type="submit" disabled={busy || feedback === 'correct'}>
            {t.practice.submit}
          </button>
        )}
        {session.canReveal() && feedback !== 'correct' && (
          <button type="button" class="big" onClick={reveal} data-testid="reveal-button">
            {t.practice.reveal}
          </button>
        )}
        {session.canSkip() && feedback !== 'correct' && (
          <button type="button" class="big" onClick={skip}>
            {t.practice.skip}
          </button>
        )}
      </form>
    </main>
  );
}
