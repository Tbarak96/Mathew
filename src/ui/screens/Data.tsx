import { useEffect, useState } from 'preact/hooks';
import type { HistoryStore } from '../../storage/store';
import { parseExportJson, toCsv, toExportJson } from '../../storage/exporter';
import { t } from '../strings';
import { BackButton } from './BackButton';
import { APP_VERSION, download, saveBackupFile, storagePersisted } from '../env';
import { backupFileName } from '../../app/backup';

export function DataScreen({ store, onBack }: { store: HistoryStore; onBack: () => void }) {
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const today = () => new Date().toISOString().slice(0, 10);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    store.getLastBackup().then(setLastBackup);
    storagePersisted().then(setPersisted);
  }, [store]);

  const backup = async () => {
    try {
      const now = new Date().toISOString();
      const result = await saveBackupFile(
        backupFileName(now),
        toExportJson(await store.loadAll(), APP_VERSION, now),
      );
      if (result === 'cancelled') return setMessage(t.data.backupCancelled);
      await store.setLastBackup(now);
      setLastBackup(now);
      setMessage(result === 'downloaded' ? t.data.backupDownloaded : t.data.backupDone);
    } catch {
      setMessage(t.data.backupError);
    }
  };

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
    setMessage(t.data.imported(r.attempts, r.sessions, r.journal));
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
      <section class="card">
        <button class="primary big" onClick={backup}>
          {t.data.backup}
        </button>
        <p class="hint small">{t.data.backupHint}</p>
        <p class="small" data-testid="last-backup">
          {t.data.lastBackup(lastBackup && new Date(lastBackup).toLocaleDateString('he-IL'))}
        </p>
        {persisted !== null && (
          <p class={`small ${persisted ? 'muted' : 'warn'}`} data-testid="persisted">
            {t.data.persisted(persisted)}
          </p>
        )}
      </section>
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
      <BackButton onBack={onBack} />
    </main>
  );
}
