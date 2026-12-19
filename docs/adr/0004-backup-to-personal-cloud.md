# ADR-0004: Back up learning history to the learner's own cloud drive

- Status: Proposed (direction chosen by the PM: own Google Drive, no backend; mechanism pending)
- Date: 2026-12-19

## Context

History lives only in the browser (IndexedDB). Clearing site data deletes it, and there is no way to
continue on another device except manual export/import. The PM wants a backup in their own Google Drive
for now, possibly upgraded to real sync later. Constraints: no backend (ADR-0001), strict CSP with
`connect-src 'self'` and no third-party scripts (SECURITY.md); any relaxation needs an ADR.

## Options

1. **File-based backup into a Drive-synced location (no Google integration).** One "Back up now" button
   writes the JSON export through the system save/share dialog (File System Access API on desktop,
   Web Share API on iPhone → "Save to Files → Google Drive"). Restore = import that file on any device.
   Plus an in-app reminder when the last backup is older than N days.
   - CSP and privacy unchanged; no OAuth client; works with any cloud (Drive, iCloud, OneDrive).
   - One or two taps per backup; not automatic.
2. **Direct Google Drive API (`drive.appdata` scope) from the browser.** Sign in with Google once, then
   automatic backup after each session and restore on another device.
   - Requires loading Google Identity Services (a third-party script) and allowing
     `accounts.google.com` / `www.googleapis.com` in the CSP; Google learns when the app is used.
   - Requires the PM to create a Google Cloud project and OAuth client ID (free, ~15 minutes), and to
     keep the consent screen in "testing" mode or pass Google verification.
   - Token handling in the browser becomes part of the security surface.

## Decision

Pending the PM's choice between options 1 and 2. Recommendation: option 1 now (keeps the privacy
envelope intact and solves data loss), option 2 only if manual backups prove to be real friction.

## Consequences

Either way the export format (schema-versioned JSON, migrate-on-import) is the backup format, so moving
from option 1 to option 2 later needs no data migration.
