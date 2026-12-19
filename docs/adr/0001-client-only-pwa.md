# ADR-0001: Client-only TypeScript PWA, no backend

- Status: Proposed
- Date: 2026-12-19

## Context

Single user, needs PC + iPhone, offline use, exportable history, and minimal complexity (P10).

## Decision

Build a static Progressive Web App in TypeScript (Vite + Preact). Store data in IndexedDB on each
device. Provide JSON/CSV export and JSON import. No server, no accounts.

## Alternatives considered

- **Native iOS + desktop app**: best iPhone integration, but two codebases and App Store overhead.
- **Web app + backend (e.g. Supabase/Firebase)**: gives sync, but adds auth, hosting cost, a privacy
  surface and ops work before we know sync is needed.
- **Python (e.g. Streamlit)**: fast to prototype, poor on iPhone and offline.

## Consequences

- No automatic sync between PC and iPhone; mitigated by export/import and revisited by evidence (F17).
- iOS may evict PWA storage after long inactivity; mitigated by export reminders (R2).
- Pure TS engines can later move behind an API unchanged if a backend is ever added.
