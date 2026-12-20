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

  return (
    <main class="screen home">
      <header>
        <h1>{t.appName}</h1>
        <p class="muted">{t.tagline}</p>
      </header>
      {remind && (
        <p class="unlocked warn-box" data-testid="backup-reminder" role="status">
          {t.home.backupDue(daysSinceBackup(lastBackup ?? null, now))}{' '}
          <button class="link" onClick={onData}>
            {t.data.backup}
          </button>
        </p>
      )}
      <nav class="stack">
        <button class="primary big" onClick={onPractice}>
          {t.home.practice}
        </button>
        <button class="big" onClick={onWarmup}>
          {t.home.warmup}
        </button>
        <p class="hint">{t.home.warmupHint}</p>
        <button class="big" onClick={onDiagnostic}>
          {t.home.diagnostic}
        </button>
        <p class="hint">{t.home.diagnosticHint}</p>
        <button class="big" onClick={onSyllabus}>
          {t.home.syllabus}
        </button>
        <button class="big" onClick={onHistory}>
          {t.home.history}
        </button>
        <button class="big" onClick={onData}>
          {t.home.data}
        </button>
        <button class="big test-button" onClick={onTest}>
          {t.home.test}
        </button>
        <p class="hint">{t.home.testHint}</p>
      </nav>
      <footer class="muted small">
        {count !== null && <span data-testid="total-attempts">{t.home.totals(count)}</span>}
        <span>·</span>
        <span dir="ltr">v{APP_VERSION}</span>
      </footer>
    </main>
  );
}
