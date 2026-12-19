import { useEffect, useRef, useState } from 'preact/hooks';
import type { PracticeSession } from '../../app/session';
import type { Item } from '../../math';
import { t } from '../strings';
import { TestBanner } from './TestBanner';

type Feedback = null | 'correct' | 'wrong' | 'invalid';

const AUTO_ADVANCE_MS = 450;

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
  const [, setTick] = useState(0);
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
    setItem(session.next());
  };

  const submit = async () => {
    if (busy || feedback === 'correct') return;
    setBusy(true);
    const r = await session.submit(value);
    setBusy(false);
    if (r.kind === 'invalid') return setFeedback('invalid');
    if (diagnostic) return advance();
    if (r.correct) {
      setFeedback('correct');
      timer.current = setTimeout(advance, AUTO_ADVANCE_MS);
    } else {
      // Do not reveal the answer: clear the field and let the learner try again.
      setFeedback('wrong');
      setFailed(r.tryIndex);
      setValue('');
    }
  };

  const skip = () => {
    session.skip();
    advance();
  };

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
      {test && <TestBanner />}
      {diagnostic && <p class="hint">{t.practice.diagnosticNote}</p>}
      <form
        class="card"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div class="prompt math" dir="ltr" data-testid="prompt">
          {item.prompt} =
        </div>
        <input
          ref={inputRef}
          class="answer"
          dir="ltr"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="go"
          aria-label={t.practice.answerLabel}
          value={value}
          readOnly={feedback === 'correct'}
          onInput={(e) => {
            setValue((e.target as HTMLInputElement).value);
            if (feedback === 'invalid' || feedback === 'wrong') setFeedback(null);
          }}
        />
        <div class="feedback" role="status" data-testid="feedback">
          {feedback === 'invalid' && <span class="warn">{t.practice.invalid}</span>}
          {feedback === 'correct' && <span class="ok">{t.practice.correct}</span>}
          {feedback === 'wrong' && <span class="bad">{t.practice.tryAgain}</span>}
        </div>
        {failed > 0 && !diagnostic && (
          <div class="muted small center" data-testid="failed-tries">
            {t.practice.failedTries(failed)}
          </div>
        )}
        <button class="primary big" type="submit" disabled={busy || feedback === 'correct'}>
          {t.practice.submit}
        </button>
        {session.canSkip() && feedback !== 'correct' && (
          <button type="button" class="big" onClick={skip}>
            {t.practice.skip}
          </button>
        )}
      </form>
    </main>
  );
}
