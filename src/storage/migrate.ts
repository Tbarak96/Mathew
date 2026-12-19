import { SCHEMA_VERSION, type AttemptEvent, type SessionEvent } from './events';

/**
 * Upgrade stored or imported events to the current schema. Pure; never mutates its input.
 * v1 → v2: each v1 attempt was the only try of its item.
 */
export function migrateAttempt(raw: Record<string, unknown>): Record<string, unknown> {
  if (raw.schemaVersion === 1) {
    return { ...raw, schemaVersion: SCHEMA_VERSION, itemKey: raw.id, tryIndex: 1 };
  }
  return raw;
}

export function migrateSession(raw: Record<string, unknown>): Record<string, unknown> {
  if (raw.schemaVersion === 1) return { ...raw, schemaVersion: SCHEMA_VERSION };
  return raw;
}

export const SUPPORTED_SCHEMA_VERSIONS: readonly number[] = [1, SCHEMA_VERSION];

export type { AttemptEvent, SessionEvent };
