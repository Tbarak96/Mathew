import { useEffect, useState } from 'preact/hooks';
import type { HistoryStore } from '../../storage/store';
import { t } from '../strings';
import { APP_VERSION } from '../env';

interface Props {
  store: HistoryStore;
  onPractice: () => void;
  onTest: () => void;
  onDiagnostic: () => void;
  onSyllabus: () => void;
  onHistory: () => void;
  onData: () => void;
}

export function Home({ store, onPractice, onTest, onDiagnostic, onSyllabus, onHistory, onData }: Props) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    store.loadAll().then((d) => setCount(new Set(d.attempts.map((a) => a.itemKey)).size));
  }, [store]);

  return (
    <main class="screen home">
      <header>
        <h1>{t.appName}</h1>
        <p class="muted">{t.tagline}</p>
      </header>
      <nav class="stack">
        <button class="primary big" onClick={onPractice}>
          {t.home.practice}
        </button>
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
