import { describe, expect, it } from 'vitest';
import { backupDue, backupFileName, daysSinceBackup } from './backup';

const now = Date.parse('2027-01-10T12:00:00.000Z');

describe('backup reminder', () => {
  it('counts whole days since the last backup', () => {
    expect(daysSinceBackup(null, now)).toBeNull();
    expect(daysSinceBackup('garbage', now)).toBeNull();
    expect(daysSinceBackup('2027-01-10T01:00:00.000Z', now)).toBe(0);
    expect(daysSinceBackup('2027-01-03T12:00:00.000Z', now)).toBe(7);
    expect(daysSinceBackup('2027-01-11T12:00:00.000Z', now)).toBe(0); // clock skew
  });

  it('reminds only when there is history and no recent backup', () => {
    expect(backupDue(null, now, 0)).toBe(false);
    expect(backupDue(null, now, 1)).toBe(true);
    expect(backupDue('2027-01-04T12:00:00.000Z', now, 50)).toBe(false);
    expect(backupDue('2027-01-03T12:00:00.000Z', now, 50)).toBe(true);
  });

  it('names the file by date', () => {
    expect(backupFileName('2027-01-10T12:00:00.000Z')).toBe('mathew-backup-2027-01-10.json');
  });
});
