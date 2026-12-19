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
(classifiers + diagnosis, v0.2.0). The adaptive engine arrives in v0.2.x. Boundaries are enforced by ESLint and by `src/architecture.test.ts`.

| Module          | Folder           | Responsibility                                                                                                                | May depend on               |
| --------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| Math engine     | `src/math`       | Exact numbers (`Rational`), seeded PRNG, item generators, answer parsing, deterministic checking                              | nothing                     |
| Knowledge map   | `src/curriculum` | Skill definitions, prerequisites (DAG), target times, mastery thresholds — mostly data                                        | nothing                     |
| Pedagogy engine | `src/pedagogy`   | Deterministic error classifiers, end-of-session diagnosis (cause → tip → targeted practice); strategies/worked examples later | math, curriculum, analytics |
| Adaptive engine | `src/adaptive`   | Learner model per skill, next-item policy, spaced-review scheduling                                                           | curriculum (types only)     |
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
- `parseAnswer(input, expectedKind)` → `Rational | ParseError` (MVP: integers; later decimals,
  fractions, mixed numbers, multiple choice).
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

- **Learner model per skill** (recomputed from the event log, never stored as the source of truth):
  - accuracy: exponentially weighted moving average (EWMA, α≈0.2)
  - speed: EWMA of `responseMs / targetMedianMs` on correct answers
  - retention: Leitner-style box (1, 2, 4, 8, 16, 32 days) updated on each review
  - error profile: counts of error tags from the pedagogy classifier
- **States**: `locked → learning → practicing → mastered → due-for-review`.
  Unlocked when all prerequisites are at least `practicing`.
- **Policy (v0.2)**: per session, ~60% weakest unlocked skills, ~25% due reviews, ~15% new skill.
  Difficulty within a skill steps up after 3 fast correct answers, down after 2 errors.
- **Later options** (only with evidence): Elo/Glicko item-learner ratings, BKT, FSRS for spacing.

## 6. Pedagogy engine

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

- Backend: IndexedDB via the small `idb` wrapper. Writes happen per attempt (NF3).
- Export: JSON (all events + schema version + app version) and CSV (one row per attempt).
- Import: JSON, idempotent by event id; migrations run on load.
- **Only exception to append-only:** a full reset that the learner starts from the data screen
  (in-app confirmation + backup prompt). Nothing else ever deletes or edits events.
- **Test sessions** use a throw-away in-memory store, so they never reach the log.

## 8. UI

- Preact + Vite; no global state library. Mobile-first layout, numeric keypad (`inputmode="numeric"`),
  Enter to submit on desktop.
- **Hebrew, RTL**: `<html lang="he" dir="rtl">`. Math expressions and numeric inputs are wrapped in
  `dir="ltr"` so `47 − 18 =` and negative numbers render correctly. UI strings live in one module
  (`src/ui/strings.ts`); no i18n framework until a second language is needed.
- PWA: manifest + service worker (via `vite-plugin-pwa`) for install and offline.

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
