import { createMemoryStore, openIndexedDbStore, type HistoryStore } from '../storage/store';
import type { Device } from '../storage/events';
import type { Clock } from '../app/session';

declare const __APP_VERSION__: string;
export const APP_VERSION: string = __APP_VERSION__;

export const systemClock: Clock = { now: () => Date.now() };

export const detectDevice = (): Device =>
  window.matchMedia?.('(pointer: coarse)').matches ? 'mobile' : 'desktop';

export const newId = (): string => crypto.randomUUID();

export const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!;

export async function openStore(): Promise<HistoryStore> {
  try {
    // Ask the browser not to evict our data (helps on iOS); harmless if refused.
    void navigator.storage?.persist?.();
    return await openIndexedDbStore();
  } catch {
    return createMemoryStore();
  }
}

export function download(filename: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type SaveResult = 'saved' | 'shared' | 'downloaded' | 'cancelled';

interface WritableLike {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
}
type SavePicker = (opts: unknown) => Promise<{ createWritable(): Promise<WritableLike> }>;

/**
 * Saves a backup file where the learner chooses (ADR-0004): the share sheet on a phone ("Save to Files →
 * Google Drive"), the system save dialog on desktop Chrome/Edge (pick the Google Drive folder), or a
 * plain download elsewhere. Nothing is sent anywhere by the app itself.
 */
export async function saveBackupFile(name: string, content: string): Promise<SaveResult> {
  const blob = new Blob([content], { type: 'application/json' });
  try {
    const file = new File([blob], name, { type: 'application/json' });
    if (detectDevice() === 'mobile' && navigator.canShare?.({ files: [file] })) {
      // Files only: with a title or text, the iOS Google Drive target saves that text as "Text.txt"
      // instead of the backup file (seen in the field, v0.4.1).
      await navigator.share({ files: [file] });
      return 'shared';
    }
    const picker = (window as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker;
    if (picker) {
      const handle = await picker({
        suggestedName: name,
        types: [{ description: 'Mathew backup', accept: { 'application/json': ['.json'] } }],
      });
      const w = await handle.createWritable();
      await w.write(blob);
      await w.close();
      return 'saved';
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    // Any other failure (e.g. sharing not allowed): fall back to a download below.
  }
  download(name, content, 'application/json');
  return 'downloaded';
}

/** Whether the browser promised not to evict our data; null if it cannot tell. */
export async function storagePersisted(): Promise<boolean | null> {
  try {
    return (await navigator.storage?.persisted?.()) ?? null;
  } catch {
    return null;
  }
}

/** Local calendar day (YYYY-MM-DD) of an ISO time, in the device's time zone. */
export function localDay(iso: string | number = Date.now()): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
