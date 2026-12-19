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
