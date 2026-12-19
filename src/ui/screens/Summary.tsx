import type { PracticeSession } from '../../app/session';
import { summarizeSession } from '../../analytics/stats';
import { getSkill } from '../../curriculum/skills';
import { t } from '../strings';

interface Props {
  session: PracticeSession;
  onAgain?: () => void;
  onHome: () => void;
}

export function Summary({ session, onAgain, onHome }: Props) {
  const s = summarizeSession(session.attempts);
  return (
    <main class="screen">
      <h2>{t.summary.title}</h2>
      <div class="kpis">
        <div class="kpi">
          <div class="kpi-value" data-testid="summary-accuracy">
            {t.percent(s.accuracy)}
          </div>
          <div class="muted small">
            {t.summary.accuracy} ({s.correct}/{s.attempts})
          </div>
        </div>
        <div class="kpi">
          <div class="kpi-value">{t.seconds(s.medianCorrectMs)}</div>
          <div class="muted small">{t.summary.median}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>{t.history.skill}</th>
            <th>{t.summary.accuracy}</th>
            <th>{t.history.median}</th>
            <th>{t.summary.target}</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(s.bySkill).map(([id, x]) => {
            const skill = getSkill(id);
            const met = x.medianCorrectMs !== null && x.medianCorrectMs <= skill.targetMedianMs;
            return (
              <tr key={id}>
                <td>{skill.name}</td>
                <td>{t.percent(x.accuracy)}</td>
                <td class={met ? 'ok' : ''}>{t.seconds(x.medianCorrectMs)}</td>
                <td class="muted">{t.seconds(skill.targetMedianMs)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {s.attempts > 0 && (
        <section>
          <h3>{t.summary.slowest}</h3>
          <ul class="plain">
            {s.slowest.map((a) => (
              <li key={a.id}>
                <span class="math" dir="ltr">
                  {a.prompt} = {a.correctAnswer}
                </span>{' '}
                <span class="muted">· {t.seconds(a.responseMs)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3>{t.summary.errors}</h3>
        {s.errors.length === 0 ? (
          <p class="ok">{t.summary.noErrors}</p>
        ) : (
          <ul class="plain" data-testid="errors">
            {s.errors.map((a) => (
              <li key={a.id}>
                <span class="math" dir="ltr">
                  {a.prompt}
                </span>{' '}
                · {t.summary.yourAnswer}{' '}
                <span class="bad" dir="ltr">
                  {a.userAnswer}
                </span>{' '}
                · {t.summary.correctAnswer}{' '}
                <span class="ok" dir="ltr">
                  {a.correctAnswer}
                </span>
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
