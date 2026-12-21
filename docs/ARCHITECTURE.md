# Mathew — Architecture

Status: **v0.2 — approved 2026-12-19**. Decisions are recorded in [`docs/adr/`](adr/).

## 1. Overview

A client-only, offline-first **Progressive Web App** written in **TypeScript**. All engines are pure
functions over plain data; the UI and storage are thin shells around them. There is no backend in
the first releases (P10).

```
┌──────────────────────────────── UI (Preact, PWA) ────────────────────────────────┐
│  Practice screen · Session summary · History · Settings/Export                    │
└──────────────┬──────────────────────────────┬────────────────────────────────────┘
               │ commands                     │ queries
        ┌──────▼──────┐                ┌──────▼──────┐
        │  Session    │  (application layer: orchestrates one practice session)
        │  service    │
        └─┬───┬───┬───┘
          │   │   │
 ┌────────▼┐ ┌▼────────┐ ┌▼──────────┐ ┌────────────┐ ┌────────────┐
 │ Adaptive│ │Pedagogy │ │  Math     │ │ Analytics  │ │  Storage   │
 │ engine  │ │ engine  │ │  engine   │ │ (derived)  │ │ (event log)│
 └────┬────┘ └────┬────┘ └───────────┘ └─────┬──────┘ └─────┬──────┘
      │           │                          │              │
      └───────────┴──────► Knowledge map ◄───┘        IndexedDB / JSON / CSV
                           (skill DAG, data)
```

## 2. Modules and dependency rules

Implemented: math, curriculum, analytics, storage, app (session service), ui (v0.1); pedagogy
(classifiers + diagnosis, v0.2.0); adaptive (learner model + smart mix, v0.3.0). Boundaries are enforced by ESLint and by `src/architecture.test.ts`.

| Module          | Folder           | Responsibility                                                                                                                | May depend on               |
| --------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| Math engine     | `src/math`       | Exact numbers (`Rational`), seeded PRNG, item generators, answer parsing, deterministic checking                              | nothing                     |
| Knowledge map   | `src/curriculum` | Skill definitions, prerequisites (DAG), target times, mastery thresholds — mostly data                                        | nothing                     |
| Pedagogy engine | `src/pedagogy`   | Deterministic error classifiers, end-of-session diagnosis (cause → tip → targeted practice); strategies/worked examples later | math, curriculum, analytics |
| Adaptive engine | `src/adaptive`   | Learner model per skill, next-item policy, spaced-review scheduling                                                           | curriculum, analytics       |
| Analytics       | `src/analytics`  | Pure aggregations over the attempt log                                                                                        | curriculum (types only)     |
| Storage         | `src/storage`    | Append-only attempt log, schema versions/migrations, export/import                                                            | nothing (domain types only) |
| Session service | `src/app`        | Orchestrates a session; the only place that wires engines together                                                            | all of the above            |
| UI              | `src/ui`         | Screens and components                                                                                                        | app, analytics              |

Rules (enforced by an ESLint `no-restricted-imports` config and a CI test):

- Engines never import UI, storage, or each other except as listed.
- Engines are **pure and deterministic**: same input + same seed ⇒ same output. No `Date.now()` or
  `Math.random()` inside engines; time and randomness are injected.

## 3. Math engine

- `Rational` with `bigint` numerator/denominator, always normalized. All checking is exact.
- `Rng`: small seeded PRNG (e.g. mulberry32). An item is fully reproducible from
  `(generatorId, generatorVersion, seed, params)`.
- `Generator` interface:
  ```ts
  interface Generator<P> {
    id: string; // "add.2d2d"
    version: number; // bump on any behavioural change
    skillId: SkillId;
    generate(params: P, rng: Rng): Item; // prompt + exact answer + metadata
  }
  interface Item {
    prompt: string;
    answer: Answer;
    difficulty: number;
    features: Record<string, number | boolean>;
  }
  ```
- Answer formats (v0.4): `parseFor(item, input)` reads a letter A–E when the item has `choices`
  (the answer is the choice index), otherwise `parseNumber`: integer, decimal (up to 6 places) or
  fraction `a/b`; a trailing `%` is ignored. `formatAnswer` writes answers back as a letter or a
  terminating decimal / fraction (`toDisplay`); this is also how `correctAnswer` and `userAnswer`
  are stored from v0.4 (integers unchanged, so no schema bump; readers re-parse with `parseFor`). Items may carry a Hebrew `stem` (word problem text);
  `prompt` stays a short, language-neutral form used for logs and tests.
- Table items (v0.4.6): an item may carry `table` (header + rows of display strings), shown as a
  data table; `prompt` stays the compact machine-readable form.
- Opening diagnostic (v0.4.6): 5 items for each open skill that is not mastered (`diagnosticConfig`).
- Practice scopes (v0.4): smart practice draws from exam topics (D2+); arithmetic (D1) is a separate
  5-minute warm-up. `smartConfig(store, length, scope)` filters the smart mix by `domainOf(skillId)`.
- `check(item, parsed)` → `{ correct: boolean }`. Never fuzzy, never LLM.

## 4. Knowledge map

Skills are data (`src/curriculum/skills.ts`) validated at test time. The map describes mathematics, not
an exam: GMAT (and later academic goals) are _target profiles_ — a subset of skills plus thresholds —
layered on top, so the map outlives any single goal (PRD P12).

```ts
interface Skill {
  id: SkillId;
  name: string;
  domain: Domain;
  prerequisites: SkillId[];
  generators: string[]; // generator ids that produce items for this skill
  targetMedianMs: number; // fluency target time
  mastery: { accuracy: number; minAttempts: number };
  strategies?: StrategyId[]; // from v0.3
}
```

Tests assert: graph is acyclic, all references resolve, every skill has ≥ 1 generator.

## 5. Adaptive engine

Starts deliberately simple and transparent (ADR-0002); upgraded only when the data shows a need.
Implemented in `src/adaptive/model.ts` (v0.3.0); `src/app/progress.ts` wires it to storage and sessions.

- **Two separate measures per skill** (PM decision: never folded into one number), derived from the
  log over the last 20 items, never stored: **accuracy** = first-try accuracy; **pace** = median time of
  first-try correct answers ÷ the skill's target time (≤ 1 = on pace). No measures below 5 items
  (diagnose before adapting, PRD P11).
- **States**: `locked` (a prerequisite does not meet the unlock bar) → `unassessed` (open, < 5 items) →
  `learning` (below the bar) → `practicing` (accuracy ≥ 80% **and** pace ≤ 1) → `mastered` (the skill's
  own accuracy bar, e.g. 95%, on pace, at least its `minAttempts` items, and a retention check: the
  window spans ≥ 2 days and the last day's first-try accuracy is ≥ 80%) → `needs_refresh` (mastered,
  but not practised for longer than its interval: 7 → 14 → 28 days, expanding with each break already
  survived). `learnerModel(attempts, skills, now)` takes the time from the caller (`Clock` in the UI);
  without `now` nothing is stale.
  A skill can be locked and still show measures (e.g. from the diagnostic).
- **Unlocking**: a skill opens when every prerequisite has accuracy ≥ 80% and pace within target. It then
  mixes into smart practice before the current level is mastered, so topics progress in parallel.
- **Smart mix** (per session): 60% focus (learning + practicing, further from the bar ⇒ more often, weight 0.25 + accuracy gap + pace gap),
  25% next level (open but unassessed), 15% review (mastered and needs refresh; a skill that needs a refresh weighs 3×). Empty buckets hand their share to the rest.
- **Later options** (only with evidence): Leitner/FSRS spacing for review, difficulty steps within a
  skill, Elo/BKT. Thresholds are constants in one file and are tuned on benchmark evidence.

## 6. Pedagogy engine

- **Lessons** (`src/pedagogy/lessons.ts`, v0.3.2): one concise card per skill (idea, ≤ 4 steps, a worked
  example checked by a test, a long-term habit). Opened from the syllabus, and shown automatically when
  the session pauses for frustration control.
- **Frustration control** (`src/app/session.ts`): if 3 of a skill's last 4 items in a session miss on
  the first try, the session flags it once; the UI pauses with its lesson and offers to ease off, which
  moves that skill's share to its prerequisites (or to the other skills if it has none) for the rest of
  the session. Never in diagnostic mode.
- **Diagnosis evidence** (`src/pedagogy/diagnose.ts`, `explain.ts`, v0.4.1): every wrong item is
  explained with its own numbers (e.g. "63 is 7 × 9, the neighbouring fact"). A finding also records
  how many of its items the learner fixed alone on retry and how often the same cause appeared in the
  last 200 earlier items. The next step is chosen from that evidence: concept → lesson; facts → drill on
  exactly those facts; mostly self-corrected and not recurring → slow down (haste, not knowledge);
  recurring (≥ 3 earlier items) → lesson; accurate but slow → fluency rounds with median vs target.
  Details never contain the correct answer or a gap size that gives it away (property-tested).

- Strategy cards (markdown content + example) linked to skills.
- **Error classifiers**: deterministic functions `(item, userAnswer) → ErrorTag[]`, e.g.
  `off_by_power_of_10`, `digit_transposition`, `carry_error`, `borrow_error`, `sign_error`,
  `wrong_operation`, `off_by_one`, `timeout`.
- Remediation map: error tag → strategy card / targeted micro-drill.

## 7. Storage and data model

Event-sourced: the **attempt log is the single source of truth**; everything else is derived.

```ts
// One event per *try*. Schema v2 (v1 = one event per item; migrated on read/import).
interface AttemptEvent {
  schemaVersion: 2;
  id: string; // uuid
  sessionId: string;
  itemKey: string; // groups the tries of one presented item
  tryIndex: number; // 1-based
  ts: string; // ISO-8601
  mode: 'practice' | 'benchmark' | 'review' | 'diagnostic';
  skillId: string;
  generatorId: string;
  generatorVersion: number;
  seed: number;
  params: unknown;
  prompt: string;
  correctAnswer: string;
  userAnswer: string;
  correct: boolean;
  responseMs: number;
  hintsUsed: number;
  errorTags: string[];
  device: 'desktop' | 'mobile';
  appVersion: string;
}
interface SessionEvent {
  schemaVersion: 2;
  id: string;
  startedAt: string;
  endedAt?: string;
  mode: string;
  plannedMinutes?: number;
}
```

The **study journal** (v0.5.0, `src/storage/journal.ts`) is a second append-only log for study that
happens outside generated practice. A correction is a new event, never an edit.

```ts
type JournalEvent =
  | {
      kind: 'official';
      source: 'og' | 'practice-exam' | 'other';
      questionRef: string;
      topicId: string;
      timeSec: number | null;
      outcome: 'correct' | 'guessed' | 'wrong';
      errorType: ErrorType | null;
      note: string; /* ≤ 280 chars, the learner's own lesson; never question text */
    }
  | { kind: 'study'; date: string; minutes: number; activity: string; startedAt: string | null }
  | { kind: 'mock'; date: string; quantScore: number /* 60–90 */; correct: number | null };
// all carry schemaVersion: 1, id, ts, appVersion
```

- Retries of one official question share `source` + `questionRef`. Exam-context measures use the
  **first try** only (P9); later tries feed the redo list.
- Study hours = Mathew answering time (sum of `responseMs`, derived from the attempt log) + journal
  `study` minutes. Attempts made while the study timer ran are not counted twice.
- Backend: IndexedDB via the small `idb` wrapper. Writes happen per attempt (NF3). DB v2 adds a
  `meta` store (last backup time and small device settings: running study-timer start, weekly hours
  target; not events, not exported). DB v3 adds the `journal` store; other stores unchanged.
- Backup (ADR-0004): the JSON export saved to a place the learner picks (e.g. a Google Drive folder),
  plus a 7-day reminder. The app itself never sends data anywhere. Backup files are plain JSON
  (unencrypted); a full reset keeps only the last-backup timestamp, since the backup file itself still exists.
- Export: JSON (all events + file version + app version) and CSV (one row per attempt). Export file
  version 3 adds `journal`; files of version 1 and 2 still import (no journal).
- Import: JSON, idempotent by event id; migrations run on load.
- **Only exception to append-only:** a full reset that the learner starts from the data screen
  (in-app confirmation + backup prompt). Nothing else ever deletes or edits events.
- **Test sessions** use a throw-away in-memory store, so they never reach the log.

## 8. UI

- Preact + Vite; no global state library. Mobile-first layout, numeric keypad (`inputmode="numeric"`),
  Enter to submit on desktop.
- **Hebrew, RTL**: `<html lang="he" dir="rtl">`. Math expressions and numeric inputs are wrapped in
  `dir="ltr"` so `47 − 18 =` and negative numbers render correctly. Math runs inside Hebrew prose
  (stems, lessons, explanations) are found by `src/ui/mathText.ts` and rendered in `<bdi dir="ltr">`
  by `MathText`, because the bidi algorithm otherwise reorders e.g. a ratio `5:8` to `8:5`. UI strings live in one module
  (`src/ui/strings.ts`); no i18n framework until a second language is needed.
- PWA: manifest + service worker (via `vite-plugin-pwa`) for install and offline.
- Visual design: one stylesheet (`src/ui/styles.css`), "notebook" look. Headings and problems use a
  self-hosted serif (`src/ui/fonts/`, ADR-0005), precached for offline; body text uses the system font.

## 9. Tooling

| Concern             | Choice                                                  |
| ------------------- | ------------------------------------------------------- |
| Language            | TypeScript (strict)                                     |
| Build               | Vite                                                    |
| Unit/property tests | Vitest + fast-check                                     |
| E2E                 | Playwright (Chromium desktop + WebKit iPhone emulation) |
| Lint/format         | ESLint + Prettier                                       |
| CI                  | GitHub Actions: lint, typecheck, unit, e2e, build       |
| Hosting             | Static host with private-repo support (ADR-0003)        |
| Versioning          | SemVer, `CHANGELOG.md`, git tags `vX.Y.Z`               |

## 10. Security & privacy guardian

A cross-cutting function (not an engine) that protects the learner's privacy. Full details in
[SECURITY.md](SECURITY.md).

| Layer                  | What                                                                                                                                                                          | When                            |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Automated guard        | `src/security.test.ts` (no network APIs, external URLs, dynamic code, raw HTML; strict CSP; pinned runtime deps), `e2e/privacy.spec.ts` (zero third-party requests), gitleaks | Every commit, blocks CI         |
| Security-officer agent | `.claude/agents/security-officer.md` reviews each PR diff against the checklist, returns PASS/FAIL                                                                            | Before every PR is marked ready |
| Platform               | GitHub secret scanning + push protection, least-privilege Actions                                                                                                             | Always on                       |
| Escalation             | Findings that need a judgement call are raised to the PM in plain Hebrew with options, consequences and a recommendation; risky steps wait for the decision                   | As soon as found                |

## 11. Explicitly deferred

Backend/sync, accounts, LLM features, symbolic algebra (CAS), ML-based models, native iOS app.
Each needs an ADR with evidence before it is added.
