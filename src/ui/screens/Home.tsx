import { useEffect, useState } from 'preact/hooks';
import type { HistoryStore } from '../../storage/store';
import { t } from '../strings';
import { APP_VERSION } from '../env';
import { backupDue, daysSinceBackup } from '../../app/backup';
import { Icon, type IconName } from './Icon';

interface Props {
  store: HistoryStore;
  onPractice: () => void;
  onTest: () => void;
  onDiagnostic: () => void;
  onWarmup: () => void;
  onSyllabus: () => void;
  onHistory: () => void;
  onData: () => void;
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
}: Props) {
  const [count, setCount] = useState<number | null>(null);
  const [lastBackup, setLastBackup] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    store.loadAll().then((d) => setCount(new Set(d.attempts.map((a) => a.itemKey)).size));
    store.getLastBackup().then(setLastBackup);
  }, [store]);
  const now = Date.now();
  const remind = count !== null && lastBackup !== undefined && backupDue(lastBackup, now, count);

  const tile = (icon: IconName, label: string, hint: string, onClick: () => void, id: string) => (
    <button class="tile" onClick={onClick} aria-label={label} aria-describedby={`${id}-hint`}>
      <span class="tile-icon">
        <Icon name={icon} />
      </span>
      <span class="tile-text">
        <span class="tile-title">{label}</span>
        <span class="tile-hint" id={`${id}-hint`}>
          {hint}
        </span>
      </span>
    </button>
  );

  return (
    <main class="screen home">
      <header class="hero">
        <span class="brand-mark" aria-hidden="true">
          ∑
        </span>
        <div>
          <h1>{t.appName}</h1>
          <p class="muted">{t.tagline}</p>
        </div>
      </header>
      {remind && (
        <p class="unlocked warn-box" data-testid="backup-reminder" role="status">
          {t.home.backupDue(daysSinceBackup(lastBackup ?? null, now))}{' '}
          <button class="link" onClick={onData}>
            {t.data.backup}
          </button>
        </p>
      )}
      <nav class="stack" aria-label={t.appName}>
        <button
          class="cta"
          onClick={onPractice}
          aria-label={t.home.practice}
          aria-describedby="practice-hint"
        >
          <span class="cta-text">
            <span class="cta-title">{t.home.practice}</span>
            <span class="cta-hint" id="practice-hint">
              {t.home.practiceHint}
            </span>
          </span>
          <span class="cta-icon">
            <Icon name="play" />
          </span>
        </button>
        <div class="tiles">
          {tile('bolt', t.home.warmup, t.home.warmupHint, onWarmup, 'warmup')}
          {tile('target', t.home.diagnostic, t.home.diagnosticHint, onDiagnostic, 'diagnostic')}
          {tile('map', t.home.syllabus, t.home.syllabusHint, onSyllabus, 'syllabus')}
          {tile('chart', t.home.history, t.home.historyHint, onHistory, 'history')}
        </div>
        <div class="quiet-actions">
          <button class="quiet" onClick={onData}>
            <Icon name="data" />
            {t.home.data}
          </button>
          <button class="quiet test-button" onClick={onTest} aria-describedby="test-hint">
            <Icon name="flask" />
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
