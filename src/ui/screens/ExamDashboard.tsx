import { useEffect, useState } from 'preact/hooks';
import type { HistoryStore } from '../../storage/store';
import type { AttemptEvent } from '../../storage/events';
import {
  JOURNAL_SCHEMA_VERSION,
  QUANT_MAX,
  QUANT_MIN,
  QUANT_QUESTIONS,
  STUDY_ACTIVITIES,
  type JournalEvent,
  type StudyActivity,
} from '../../storage/journal';
import {
  coverage,
  mockExams,
  PREDICTOR_MIN_MOCKS,
  PREDICTOR_MIN_OFFICIAL,
  predictorReadiness,
  timerMinutes,
  transferByTopic,
  weeklyHours,
  type WeekHours,
} from '../../analytics/exam';
import { SYLLABUS } from '../../curriculum/syllabus';
import { loadProgress } from '../../app/progress';
import { t } from '../strings';
import { APP_VERSION, localDay, newId } from '../env';
import { BackButton } from './BackButton';
import { formatDuration } from './ErrorLog';

export const DEFAULT_WEEKLY_TARGET_HOURS = 8;
/** Roughly the exam's pace: 21 questions in 45 minutes. */
const TARGET_SEC_PER_QUESTION = 120;

const topicName = (id: string): string =>
  SYLLABUS.flatMap((d) => d.topics).find((tp) => tp.id === id)?.name ?? id;
const hhmm = (min: number): string =>
  `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`;
const shortDate = (day: string): string => `${Number(day.slice(8, 10))}/${Number(day.slice(5, 7))}`;

interface Data {
  attempts: AttemptEvent[];
  journal: JournalEvent[];
  states: Record<string, string>;
}

export function ExamDashboard({ store, onBack }: { store: HistoryStore; onBack: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [target, setTarget] = useState<number>(DEFAULT_WEEKLY_TARGET_HOURS);
  const reload = async () => {
    const [all, progress, tgt] = await Promise.all([
      store.loadAll(),
      loadProgress(store),
      store.getSetting('weeklyTargetHours'),
    ]);
    const states = Object.fromEntries(Object.values(progress).map((p) => [p.skillId, p.state]));
    setData({ attempts: all.attempts, journal: all.journal, states });
    if (tgt && Number(tgt) > 0) setTarget(Number(tgt));
  };
  useEffect(() => void reload(), [store]);

  const append = async (e: JournalEvent) => {
    await store.appendJournal(e);
    await reload();
  };

  if (!data)
    return (
      <main class="screen">
        <h2>{t.exam.title}</h2>
        <BackButton onBack={onBack} />
      </main>
    );

  const today = localDay();
  const weeks = weeklyHours(data.attempts, data.journal, today, localDay);
  const cov = coverage(
    SYLLABUS.flatMap((d) => d.topics),
    data.states,
  );
  const transfer = transferByTopic(data.journal, localDay);
  const mocks = mockExams(data.journal);
  const readiness = predictorReadiness(data.journal);

  return (
    <main class="screen">
      <h2>{t.exam.title}</h2>
      <p class="muted">{t.exam.explain}</p>

      <section class="card" aria-labelledby="hours-title" data-testid="hours-card">
        <h3 id="hours-title">{t.exam.hours}</h3>
        <HoursChart weeks={weeks} target={target} />
        <p class="hint small">{t.exam.appHint}</p>
        <StudyTimer store={store} onLogged={append} />
        <ManualTime today={today} onAdd={append} />
        <label class="field inline">
          <span>{t.exam.target}</span>
          <input
            type="number"
            min={1}
            max={60}
            inputMode="numeric"
            value={target}
            data-testid="weekly-target"
            onChange={(e) => {
              const v = Math.round(Number((e.target as HTMLInputElement).value));
              if (v >= 1 && v <= 60) {
                setTarget(v);
                void store.setSetting('weeklyTargetHours', String(v));
              }
            }}
          />
        </label>
      </section>

      <section class="card" aria-labelledby="coverage-title" data-testid="coverage-card">
        <h3 id="coverage-title">{t.exam.coverage}</h3>
        <p class="stat">{t.exam.coverageMain(Math.round((100 * cov.mastered) / cov.total))}</p>
        <div class="coverage-bar" aria-hidden="true">
          <span class="seg-mastered" style={{ flexGrow: cov.mastered }} />
          <span class="seg-progress" style={{ flexGrow: cov.inProgress }} />
          <span class="seg-rest" style={{ flexGrow: cov.notStarted + cov.planned }} />
        </div>
        <p class="small">
          {t.exam.coverageParts(cov.mastered, cov.inProgress, cov.notStarted, cov.planned, cov.total)}
        </p>
      </section>

      <section class="card" aria-labelledby="transfer-title" data-testid="transfer-card">
        <h3 id="transfer-title">{t.exam.transfer}</h3>
        {transfer.length === 0 ? (
          <p class="muted">{t.exam.transferEmpty}</p>
        ) : (
          <div class="table-wrap">
            <table data-testid="transfer-table">
              <thead>
                <tr>
                  <th>{t.exam.topicCol}</th>
                  <th>{t.exam.nCol}</th>
                  <th>{t.exam.accCol}</th>
                  <th>{t.exam.timeCol}</th>
                </tr>
              </thead>
              <tbody>
                {transfer.map((r) => (
                  <tr key={r.topicId}>
                    <td>{topicName(r.topicId)}</td>
                    <td class="num">{r.n}</td>
                    <td class="num">
                      {t.percent(r.accuracy)}{' '}
                      <span class="muted small" dir="ltr">
                        ({t.percent(r.interval.low)}–{t.percent(r.interval.high)})
                      </span>
                    </td>
                    <td class="num">
                      <span
                        class={r.medianSec !== null && r.medianSec <= TARGET_SEC_PER_QUESTION ? 'ok' : ''}
                      >
                        {formatDuration(r.medianSec)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p class="hint small">{t.exam.transferHint}</p>
      </section>

      <section class="card" aria-labelledby="mocks-title" data-testid="mocks-card">
        <h3 id="mocks-title">{t.exam.mocks}</h3>
        {mocks.length === 0 ? (
          <p class="muted">{t.exam.mocksEmpty}</p>
        ) : (
          <ul class="plain-list">
            {mocks.map((m, i) => (
              <li key={m.id} class="num">
                {t.exam.mockRow(shortDate(m.date), m.quantScore, m.correct)}
                {i > 0 && (
                  <span class="muted small"> · {t.exam.change(m.quantScore - mocks[0]!.quantScore)}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        <MockForm today={today} onAdd={append} />
      </section>

      <section class="card" aria-labelledby="predictor-title" data-testid="predictor-card">
        <h3 id="predictor-title">{t.exam.predictor}</h3>
        <p>
          {readiness.ready
            ? t.exam.predictorReady
            : t.exam.predictorNotYet(
                readiness.mocks,
                PREDICTOR_MIN_MOCKS,
                readiness.official,
                PREDICTOR_MIN_OFFICIAL,
              )}
        </p>
      </section>
      <BackButton onBack={onBack} />
    </main>
  );
}

function HoursChart({ weeks, target }: { weeks: WeekHours[]; target: number }) {
  const targetMin = target * 60;
  const max = Math.max(targetMin, ...weeks.map((w) => w.appMinutes + w.loggedMinutes)) || 1;
  const pct = (m: number) => `${(100 * m) / max}%`;
  const now = weeks[weeks.length - 1]!;
  return (
    <>
      <p class="stat" data-testid="hours-this-week">
        {t.exam.thisWeek(hhmm(now.appMinutes + now.loggedMinutes), target)}
      </p>
      <div class="legend small" aria-hidden="true">
        <span>
          <i class="swatch seg-app" /> {t.exam.app}
        </span>
        <span>
          <i class="swatch seg-logged" /> {t.exam.logged}
        </span>
      </div>
      <ul class="hours-chart" aria-label={t.exam.hours}>
        {weeks.map((w) => {
          const total = w.appMinutes + w.loggedMinutes;
          const label = `${t.exam.weekOf(shortDate(w.weekStart))}: ${hhmm(total)} (${t.exam.app} ${hhmm(w.appMinutes)}, ${t.exam.logged} ${hhmm(w.loggedMinutes)})`;
          return (
            <li key={w.weekStart} title={label} aria-label={label}>
              <span class="week-label num">{shortDate(w.weekStart)}</span>
              <span class="bar-track">
                {w.appMinutes > 0 && <span class="seg-app" style={{ width: pct(w.appMinutes) }} />}
                {w.loggedMinutes > 0 && <span class="seg-logged" style={{ width: pct(w.loggedMinutes) }} />}
                <span class="target-line" style={{ insetInlineStart: pct(targetMin) }} />
              </span>
              <span class="num small week-total">{hhmm(total)}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function ActivitySelect({ value, onChange }: { value: StudyActivity; onChange: (a: StudyActivity) => void }) {
  return (
    <select value={value} onChange={(e) => onChange((e.target as HTMLSelectElement).value as StudyActivity)}>
      {STUDY_ACTIVITIES.map((a) => (
        <option key={a} value={a}>
          {t.exam.activities[a]}
        </option>
      ))}
    </select>
  );
}

const studyEvent = (date: string, minutes: number, activity: StudyActivity, startedAt: string | null) => ({
  schemaVersion: JOURNAL_SCHEMA_VERSION,
  kind: 'study' as const,
  id: newId(),
  ts: new Date().toISOString(),
  appVersion: APP_VERSION,
  date,
  minutes,
  activity,
  startedAt,
});

/** Start/stop timer for study outside Mathew. The start time survives a reload (device setting). */
function StudyTimer({
  store,
  onLogged,
}: {
  store: HistoryStore;
  onLogged: (e: JournalEvent) => Promise<void>;
}) {
  const [start, setStart] = useState<string | null | undefined>(undefined);
  const [now, setNow] = useState(Date.now());
  const [stopping, setStopping] = useState<{ minutes: string; activity: StudyActivity } | null>(null);
  useEffect(() => {
    store.getSetting('studyTimerStart').then(setStart);
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, [store]);

  if (start === undefined) return null;
  if (start === null)
    return (
      <button
        class="primary"
        data-testid="timer-start"
        onClick={async () => {
          const iso = new Date().toISOString();
          await store.setSetting('studyTimerStart', iso);
          setStart(iso);
        }}
      >
        {t.exam.startTimer}
      </button>
    );

  const elapsed = timerMinutes(Date.parse(start), now);
  const finish = async (save: boolean) => {
    if (save && stopping) {
      const m = Math.round(Number(stopping.minutes));
      if (!(m >= 1 && m <= 24 * 60)) return;
      await onLogged(studyEvent(localDay(start), m, stopping.activity, start));
    }
    await store.setSetting('studyTimerStart', null);
    setStart(null);
    setStopping(null);
  };

  return (
    <div class="timer" data-testid="timer-running" role="status">
      <p>
        <span class="live-dot" aria-hidden="true" /> {t.exam.timerRunning(elapsed)}
      </p>
      {!stopping ? (
        <button
          class="primary"
          data-testid="timer-stop"
          onClick={() =>
            setStopping({ minutes: String(timerMinutes(Date.parse(start), Date.now())), activity: 'og' })
          }
        >
          {t.exam.stopTimer}
        </button>
      ) : (
        <div class="row wrap">
          <label class="field inline">
            <span>{t.exam.minutes}</span>
            <input
              type="number"
              min={1}
              max={1440}
              value={stopping.minutes}
              data-testid="timer-minutes"
              onInput={(e) => setStopping({ ...stopping, minutes: (e.target as HTMLInputElement).value })}
            />
          </label>
          <label class="field inline">
            <span>{t.exam.timerActivity}</span>
            <ActivitySelect
              value={stopping.activity}
              onChange={(a) => setStopping({ ...stopping, activity: a })}
            />
          </label>
          <button class="primary" data-testid="timer-save" onClick={() => void finish(true)}>
            {t.errorLog.save}
          </button>
          <button class="link" onClick={() => void finish(false)}>
            {t.exam.discard}
          </button>
        </div>
      )}
    </div>
  );
}

function ManualTime({ today, onAdd }: { today: string; onAdd: (e: JournalEvent) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState('');
  const [date, setDate] = useState(today);
  const [activity, setActivity] = useState<StudyActivity>('og');
  const [msg, setMsg] = useState<string | null>(null);
  if (!open)
    return (
      <div>
        <button class="link" onClick={() => setOpen(true)} data-testid="manual-open">
          {t.exam.addTime}
        </button>
        {msg && <span role="status"> {msg}</span>}
      </div>
    );
  const m = Math.round(Number(minutes));
  const valid = m >= 1 && m <= 24 * 60 && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today;
  return (
    <form
      class="row wrap"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid) return;
        await onAdd(studyEvent(date, m, activity, null));
        setMsg(t.exam.timeAdded(m));
        setMinutes('');
        setOpen(false);
      }}
    >
      <label class="field inline">
        <span>{t.exam.minutes}</span>
        <input
          type="number"
          min={1}
          max={1440}
          value={minutes}
          data-testid="manual-minutes"
          onInput={(e) => setMinutes((e.target as HTMLInputElement).value)}
        />
      </label>
      <label class="field inline">
        <span>{t.exam.date}</span>
        <input
          type="date"
          max={today}
          value={date}
          onInput={(e) => setDate((e.target as HTMLInputElement).value)}
        />
      </label>
      <label class="field inline">
        <span>{t.exam.timerActivity}</span>
        <ActivitySelect value={activity} onChange={setActivity} />
      </label>
      <button type="submit" class="primary" disabled={!valid} data-testid="manual-save">
        {t.errorLog.save}
      </button>
      <button type="button" class="link" onClick={() => setOpen(false)}>
        {t.errorLog.cancel}
      </button>
    </form>
  );
}

function MockForm({ today, onAdd }: { today: string; onAdd: (e: JournalEvent) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState('');
  const [correct, setCorrect] = useState('');
  const [date, setDate] = useState(today);
  const [error, setError] = useState(false);
  if (!open)
    return (
      <button class="link" onClick={() => setOpen(true)} data-testid="mock-open">
        {t.exam.addMock}
      </button>
    );
  return (
    <form
      class="row wrap"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const q = Number(score);
        const c = correct.trim() === '' ? null : Number(correct);
        const ok =
          Number.isInteger(q) &&
          q >= QUANT_MIN &&
          q <= QUANT_MAX &&
          (c === null || (Number.isInteger(c) && c >= 0 && c <= QUANT_QUESTIONS)) &&
          /^\d{4}-\d{2}-\d{2}$/.test(date);
        if (!ok) return setError(true);
        await onAdd({
          schemaVersion: JOURNAL_SCHEMA_VERSION,
          kind: 'mock',
          id: newId(),
          ts: new Date().toISOString(),
          appVersion: APP_VERSION,
          date,
          quantScore: q,
          correct: c,
        });
        setOpen(false);
        setScore('');
        setCorrect('');
        setError(false);
      }}
    >
      <label class="field inline">
        <span>{t.exam.mockScore}</span>
        <input
          type="number"
          min={QUANT_MIN}
          max={QUANT_MAX}
          value={score}
          data-testid="mock-score"
          onInput={(e) => setScore((e.target as HTMLInputElement).value)}
        />
      </label>
      <label class="field inline">
        <span>{t.exam.mockCorrect}</span>
        <input
          type="number"
          min={0}
          max={QUANT_QUESTIONS}
          value={correct}
          onInput={(e) => setCorrect((e.target as HTMLInputElement).value)}
        />
      </label>
      <label class="field inline">
        <span>{t.exam.date}</span>
        <input
          type="date"
          max={today}
          value={date}
          onInput={(e) => setDate((e.target as HTMLInputElement).value)}
        />
      </label>
      <button type="submit" class="primary" data-testid="mock-save">
        {t.errorLog.save}
      </button>
      {error && (
        <p role="alert" class="bad small">
          {t.exam.mockInvalid}
        </p>
      )}
    </form>
  );
}
