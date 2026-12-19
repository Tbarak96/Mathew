import { useState } from 'preact/hooks';
import type { HistoryStore } from '../../storage/store';
import { parseExportJson, toCsv, toExportJson } from '../../storage/exporter';
import { t } from '../strings';
import { APP_VERSION, download } from '../env';

export function DataScreen({ store, onBack }: { store: HistoryStore; onBack: () => void }) {
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const today = () => new Date().toISOString().slice(0, 10);

  const exportJson = async () => {
    const data = await store.loadAll();
    download(
      `mathew-history-${today()}.json`,
      toExportJson(data, APP_VERSION, new Date().toISOString()),
      'application/json',
    );
  };
  const exportCsv = async () => {
    const data = await store.loadAll();
    download(`mathew-history-${today()}.csv`, toCsv(data.attempts), 'text/csv;charset=utf-8');
  };
  const importJson = async (file: File) => {
    const parsed = parseExportJson(await file.text());
    if (!parsed.ok) return setMessage(t.data.importError(parsed.error));
    const r = await store.importData(parsed.data);
    setMessage(t.data.imported(r.attempts, r.sessions));
  };

  const reset = async () => {
    try {
      await store.clear();
      setMessage(t.data.resetDone);
    } catch {
      setMessage(t.data.resetError);
    }
    setConfirming(false);
  };

  return (
    <main class="screen">
      <h2>{t.data.title}</h2>
      <p class="muted">{t.data.explain}</p>
      <div class="stack">
        <button class="big" onClick={exportJson}>
          {t.data.exportJson}
        </button>
        <button class="big" onClick={exportCsv}>
          {t.data.exportCsv}
        </button>
        <label class="button big">
          {t.data.importJson}
          <input
            type="file"
            accept="application/json,.json"
            hidden
            data-testid="import-input"
            onChange={(e) => {
              const f = (e.target as HTMLInputElement).files?.[0];
              if (f) void importJson(f);
            }}
          />
        </label>
      </div>
      {!confirming ? (
        <button class="big" onClick={() => setConfirming(true)}>
          {t.data.reset}
        </button>
      ) : (
        <div class="confirm" role="alertdialog" aria-label={t.data.reset} data-testid="reset-confirm">
          <p>{t.data.resetWarn}</p>
          <button class="big" onClick={exportJson}>
            {t.data.exportJson}
          </button>
          <div class="row">
            <button class="big danger" onClick={reset}>
              {t.data.resetConfirm}
            </button>
            <button class="big" onClick={() => setConfirming(false)}>
              {t.data.cancel}
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="status" data-testid="data-message">
          {message}
        </p>
      )}
      <button onClick={onBack}>{t.back}</button>
    </main>
  );
}
