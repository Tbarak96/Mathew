import { useEffect, useRef, useState } from 'preact/hooks';
import type { PracticeSession } from '../../app/session';
import type { Item } from '../../math';
import { t } from '../strings';

type Feedback = null | { correct: boolean; correctAnswer: string } | { invalid: true };

const AUTO_ADVANCE_MS = 450;

export function Practice({ session, onDone }: { session: PracticeSession; onDone: () => void }) {
  const [item, setItem] = useState<Item | null>(() => session.next());
  const [value, setValue] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState(false);
  const [, setTick] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const diagnostic = session.config.mode === 'diagnostic';

  useEffect(() => {
    if (!item) onDone();
  }, [item]);

  // Re-render every second for the countdown in timed sessions.
  useEffect(() => {
    if (!session.config.durationMs) return;
    const id = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [session]);

  useEffect(() => inputRef.current?.focus(), [item, feedback]);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(timer.current ?? undefined), []);

  const advance = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setFeedback(null);
    setValue('');
    setItem(session.next());
  };

  const submit = async () => {
    if (busy) return;
    if (feedback && 'correct' in feedback) return advance();
    setBusy(true);
    const r = await session.submit(value);
    setBusy(false);
    if (r.kind === 'invalid') return setFeedback({ invalid: true });
    if (diagnostic) return advance();
    setFeedback({ correct: r.correct, correctAnswer: r.correctAnswer });
    if (r.correct) timer.current = setTimeout(advance, AUTO_ADVANCE_MS);
  };

  if (!item) return null;

  const total = session.totalItems;
  const done = session.attempts.length + (feedback && 'correct' in feedback ? 0 : 1);
  const remaining = session.config.durationMs
    ? Math.max(0, Math.ceil((session.config.durationMs - session.elapsedMs) / 1000))
    : null;
  const answered = feedback !== null && 'correct' in feedback;

  return (
    <main class="screen practice">
      <div class="row between muted">
        <span data-testid="progress">
          {total !== null
            ? t.practice.progress(Math.min(done, total), total)
            : t.practice.timeLeft(remaining ?? 0)}
        </span>
        <button class="link" onClick={onDone}>
          {t.practice.quit}
        </button>
      </div>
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
          readOnly={answered}
          onInput={(e) => {
            setValue((e.target as HTMLInputElement).value);
            if (feedback && 'invalid' in feedback) setFeedback(null);
          }}
        />
        <div class="feedback" role="status" data-testid="feedback">
          {feedback && 'invalid' in feedback && <span class="warn">{t.practice.invalid}</span>}
          {feedback && 'correct' in feedback && feedback.correct && (
            <span class="ok">{t.practice.correct}</span>
          )}
          {feedback && 'correct' in feedback && !feedback.correct && (
            <span class="bad">{t.practice.wrong(feedback.correctAnswer)}</span>
          )}
        </div>
        <button class="primary big" type="submit" disabled={busy}>
          {answered ? t.practice.next : t.practice.submit}
        </button>
      </form>
    </main>
  );
}
