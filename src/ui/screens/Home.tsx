import { useEffect, useState } from 'preact/hooks';
import type { HistoryStore } from '../../storage/store';
import { t } from '../strings';
import { APP_VERSION } from '../env';
import { backupDue, daysSinceBackup } from '../../app/backup';

interface Props {
  store: HistoryStore;
  onPractice: () => void;
  onTest: () => void;
  onDiagnostic: () => void;
  onWarmup: () => void;
  onSyllabus: () => void;
  onHistory: () => void;
  onData: () => void;
  onErrorLog: () => void;
  onExam: () => void;
}

export function Home({
  store,
  onPractice,
  onTest,
  onDiagnostic,
  onWarmup,
  onSyllabus,
  onHistory,
  onData,
  onErrorLog,
  onExam,
}: Props) {
  const [count, setCount] = useState<number | null>(null);
  const [lastBackup, setLastBackup] = useState<string | null | undefined>(undefined);
  const [timerStart, setTimerStart] = useState<string | null>(null);
  useEffect(() => {
    store.loadAll().then((d) => setCount(new Set(d.attempts.map((a) => a.itemKey)).size));
    store.getLastBackup().then(setLastBackup);
    store.getSetting('studyTimerStart').then(setTimerStart);
  }, [store]);
  const now = Date.now();
  const remind = count !== null && lastBackup !== undefined && backupDue(lastBackup, now, count);

  const entry = (label: string, hint: string, onClick: () => void, id: string) => (
    <button class="entry" onClick={onClick} aria-label={label} aria-describedby={`${id}-hint`}>
      <span class="entry-text">
        <span class="entry-title">{label}</span>
        <span class="entry-hint" id={`${id}-hint`}>
          {hint}
        </span>
      </span>
      <span class="entry-arrow" aria-hidden="true">
        ←
      </span>
    </button>
  );

  return (
    <main class="screen home">
      <header class="masthead">
        <h1>{t.appName}</h1>
        <span class="muted small">{t.tagline}</span>
      </header>
      {remind && (
        <p class="unlocked warn-box" data-testid="backup-reminder" role="status">
          {t.home.backupDue(daysSinceBackup(lastBackup ?? null, now))}{' '}
          <button class="link" onClick={onData}>
            {t.data.backup}
          </button>
        </p>
      )}
      {timerStart && (
        <p class="timer-chip" role="status" data-testid="home-timer">
          <span class="live-dot" aria-hidden="true" />{' '}
          <button class="link" onClick={onExam}>
            {t.home.timerRunning(Math.max(0, Math.round((now - Date.parse(timerStart)) / 60_000)))}
          </button>
        </p>
      )}
      <nav class="stack" aria-label={t.appName}>
        <button
          class="today"
          onClick={onPractice}
          aria-label={t.home.practice}
          aria-describedby="practice-hint"
        >
          <span class="today-label">{t.home.today}</span>
          <span class="today-title">
            <mark>{t.home.practice}</mark>
          </span>
          <span class="today-hint" id="practice-hint">
            {t.home.practiceHint}
          </span>
          <span class="today-go" aria-hidden="true">
            <span>{t.home.start}</span>
            <span>←</span>
          </span>
        </button>
        <div class="entries">
          {entry(t.home.warmup, t.home.warmupHint, onWarmup, 'warmup')}
          {entry(t.home.errorLog, t.home.errorLogHint, onErrorLog, 'errorlog')}
          {entry(t.home.syllabus, t.home.syllabusHint, onSyllabus, 'syllabus')}
          {entry(t.home.diagnostic, t.home.diagnosticHint, onDiagnostic, 'diagnostic')}
          {entry(t.home.history, t.home.historyHint, onHistory, 'history')}
        </div>
        <div class="quiet-actions">
          <button class="link" onClick={onExam} data-testid="exam-link">
            {t.home.exam}
          </button>
          <span class="muted" aria-hidden="true">
            ·
          </span>
          <button class="link" onClick={onData}>
            {t.home.data}
          </button>
          <span class="muted" aria-hidden="true">
            ·
          </span>
          <button class="link test-button" onClick={onTest} aria-describedby="test-hint">
            {t.home.test}
          </button>
        </div>
        <p class="hint center" id="test-hint">
          {t.home.testHint}
        </p>
      </nav>
      <footer class="muted small">
        {count !== null && <span data-testid="total-attempts">{t.home.totals(count)}</span>}
        <span>·</span>
        <span dir="ltr">v{APP_VERSION}</span>
      </footer>
    </main>
  );
}
