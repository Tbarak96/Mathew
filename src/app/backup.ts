/** Days after which the app reminds the learner to save a backup (B-026, ADR-0004). */
export const BACKUP_REMINDER_DAYS = 7;

const DAY_MS = 86_400_000;

/** Whole days since the last backup, or null if there never was one. */
export function daysSinceBackup(lastBackup: string | null, nowMs: number): number | null {
  if (!lastBackup) return null;
  const t = Date.parse(lastBackup);
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((nowMs - t) / DAY_MS));
}

/** Remind when there is history worth keeping and no backup in the last BACKUP_REMINDER_DAYS days. */
export function backupDue(lastBackup: string | null, nowMs: number, items: number): boolean {
  if (items === 0) return false;
  const days = daysSinceBackup(lastBackup, nowMs);
  return days === null || days >= BACKUP_REMINDER_DAYS;
}

export const backupFileName = (nowIso: string) => `mathew-backup-${nowIso.slice(0, 10)}.json`;
