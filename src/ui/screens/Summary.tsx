import { useEffect, useMemo, useState } from 'preact/hooks';
import type { PracticeSession } from '../../app/session';
import { unlockedBy } from '../../app/progress';
import type { HistoryStore } from '../../storage/store';
import type { AttemptEvent } from '../../storage/events';
import { summarizeSession, verdict } from '../../analytics/stats';
import { getSkill } from '../../curriculum/skills';
import { t } from '../strings';
import { diagnose } from '../../pedagogy/diagnose';
import { DiagnosisPanel } from './Diagnosis';
import { TestBanner } from './TestBanner';

interface Props {
  session: PracticeSession;
  /** The real store; used to tell which skills this session opened. */
  store?: HistoryStore;
  test?: boolean;
  onAgain?: () => void;
  onPractice?: (skillIds: string[]) => void;
  onLesson?: (skillId: string) => void;
  onHome: () => void;
}

export function Summary({ session, store, test = false, onAgain, onPractice, onLesson, onHome }: Props) {
  const s = summarizeSession(session.attempts);
  // Earlier sessions tell a one-off from a pattern (read-only, also in test sessions).
  const [history, setHistory] = useState<readonly AttemptEvent[]>([]);
  useEffect(() => {
    store
      ?.loadAll()
      .then((d) => setHistory(d.attempts))
      .catch(() => setHistory([]));
  }, [store]);
  const diagnosis = useMemo(() => diagnose(session.attempts, history), [session, history]);
  const [unlocked, setUnlocked] = useState<string[]>([]);
  useEffect(() => {
    if (store && !test)
      unlockedBy(store, session.attempts)
        .then(setUnlocked)
        .catch(() => setUnlocked([]));
  }, [store, test, session]);
  return (
    <main class="screen">
      <h2>{t.summary.title}</h2>
      {test && <TestBanner />}
      <div class="kpis">
        <div class="kpi">
          <div class="kpi-value" data-testid="summary-accuracy">
            {t.percent(s.accuracy)}
          </div>
          <div class="muted small">
            {t.summary.accuracy} ({s.firstTryCorrect}/{s.items})
          </div>
        </div>
        <div class="kpi">
          <div class="kpi-value">{t.seconds(s.medianCorrectMs)}</div>
          <div class="muted small">{t.summary.median}</div>
        </div>
        <div class="kpi">
          <div class="kpi-value" data-testid="summary-failed">
            {s.failedTries}
          </div>
          <div class="muted small">{t.summary.failedTries}</div>
        </div>
      </div>

      {unlocked.length > 0 && (
        <p class="unlocked" data-testid="unlocked" role="status">
          {t.summary.unlocked(unlocked.map((id) => getSkill(id).name).join(', '))}
        </p>
      )}

      {s.items > 0 && <DiagnosisPanel diagnosis={diagnosis} onPractice={onPractice} onLesson={onLesson} />}

      <div class="table-wrap">
        <table data-testid="summary-skills">
          <thead>
            <tr>
              <th>{t.history.skill}</th>
              <th>{t.history.accuracy}</th>
              <th>{t.history.medianVsTarget}</th>
              <th>{t.summary.verdict}</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(s.bySkill).map(([id, x]) => {
              const skill = getSkill(id);
              const v = verdict(x, {
                accuracy: skill.mastery.accuracy,
                targetMedianMs: skill.targetMedianMs,
              });
              return (
                <tr key={id}>
                  <td>{skill.name}</td>
                  <td class="num">{t.percent(x.accuracy)}</td>
                  <td class="num">
                    {t.seconds(x.medianCorrectMs)}
                    <span class="muted"> / {t.seconds(skill.targetMedianMs)}</span>
                  </td>
                  <td class={`verdict-${v}`}>{t.verdicts[v]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {s.items > 0 && (
        <section>
          <h3>{t.summary.slowest}</h3>
          <ul class="plain">
            {s.slowest.map((i) => (
              <li key={i.itemKey}>
                <span class="math" dir="ltr">
                  {i.prompt}
                </span>{' '}
                <span class="muted">· {t.seconds(i.firstTryMs)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3>{t.summary.struggled}</h3>
        {s.struggled.length === 0 ? (
          <p class="ok">{t.summary.noErrors}</p>
        ) : (
          <ul class="plain" data-testid="errors">
            {s.struggled.map((i) => (
              <li key={i.itemKey}>
                <span class="math" dir="ltr">
                  {i.prompt}
                </span>{' '}
                · {t.summary.yourAnswers}{' '}
                <span class="bad" dir="ltr">
                  {i.tries
                    .filter((x) => !x.correct)
                    .map((x) => x.userAnswer)
                    .join(', ')}
                </span>{' '}
                · {i.solved ? t.summary.solvedAfter(i.tries.length) : t.summary.skipped}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div class="row">
        {onAgain && (
          <button class="primary big" onClick={onAgain}>
            {t.summary.again}
          </button>
        )}
        <button class="big" onClick={onHome}>
          {t.summary.home}
        </button>
      </div>
    </main>
  );
}
