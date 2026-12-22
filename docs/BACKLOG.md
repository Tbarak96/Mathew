# Mathew — Backlog

Every item cites the requirement (F#/NF#) or goal (G#) it serves (PRD R5). Status: `todo` / `doing` / `done`.
Sizes: S ≤ ½ day, M ≈ 1 day, L ≈ 2–3 days.

## v0.1 — MVP (ordered)

| ID    | Item                                                                                                | Serves  | Size | Acceptance                                                 | Status |
| ----- | --------------------------------------------------------------------------------------------------- | ------- | ---- | ---------------------------------------------------------- | ------ |
| B-001 | Project scaffold: Vite + TS strict + Preact, ESLint/Prettier, Vitest, Playwright, GitHub Actions CI | P8      | M    | CI green on empty app; lint, typecheck, unit, e2e jobs run | done   |
| B-002 | Module boundaries lint rule + architecture test                                                     | P2      | S    | Importing UI from `src/math` fails CI                      | done   |
| B-003 | `math/rng` seeded PRNG                                                                              | F1      | S    | TESTING: rng                                               | done   |
| B-004 | `math/rational` exact numbers (integer subset needed now, full type for later)                      | F2, P3  | M    | TESTING: rational                                          | done   |
| B-005 | `math/parse` + `check` (integers)                                                                   | F2      | S    | AC3                                                        | done   |
| B-006 | 7 generators for MVP skills, versioned, with golden snapshots                                       | F1      | M    | AC1, AC2                                                   | done   |
| B-007 | `curriculum/skills.ts` for MVP skills + graph validation tests                                      | P5      | S    | DAG tests                                                  | done   |
| B-008 | `storage`: event schema v1, IndexedDB repo, append per attempt                                      | F4, NF3 | M    | AC6                                                        | done   |
| B-009 | Export JSON/CSV, import JSON (idempotent)                                                           | F6      | M    | AC7, AC8                                                   | done   |
| B-010 | `analytics`: session summary + per-skill stats                                                      | F3, F5  | S    | AC9                                                        | done   |
| B-011 | Session service: item sequence, timing (injected clock), no immediate repeats                       | F3      | M    | AC4, AC5                                                   | done   |
| B-012 | UI: Home, Practice, Summary                                                                         | F3, F7  | L    | AC11, AC12                                                 | done   |
| B-013 | UI: History + Export screens                                                                        | F5, F6  | M    | —                                                          | done   |
| B-014 | Diagnostic mode                                                                                     | F3, G1  | S    | 5 items/skill, results stored with `mode: "diagnostic"`    | done   |
| B-015 | PWA manifest + service worker, offline                                                              | F7, NF2 | S    | AC10                                                       | done   |
| B-016 | Hosting + deploy from `main` (ADR-0003)                                                             | F7      | S    | URL works on iPhone, installable                           | done   |
| B-017 | Release v0.1.0: CHANGELOG, tag, demo notes                                                          | P8      | S    | AC14                                                       | todo   |

## v0.1.1 — PM feedback (done)

- B-018 Retry without revealing the answer; count failed tries; skip after 2 (F3) — done
- B-019 Accuracy + speed verdict per skill in summary and history (F5, P1) — done

## v0.2 — Adaptive core

- B-042 Syllabus progress view: domains → topics → skills, states, accuracy + pace, planned topics (F21) — done 0.3.0
- B-043 Frustration control (PM request): detect a struggle streak on one skill mid-session (e.g. 3 of the last 5 wrong), pause with a short explanation screen focused on building good long-term habits, then drop to an easier/prerequisite level or the skill's strategy; keep in-session success in a productive range (F9, P4) — done 0.3.2
- B-044 D2 content: percents, fractions, ratios with fraction/decimal answers and 5-option multiple choice (F13, F2) — done 0.4.0 (first 6 skills)
- B-045 Syllabus: collapse/expand domains and topics (F21) — done 0.3.2
- B-046 Floating back button that stays visible while scrolling, on long screens (P13) — done 0.3.2
- B-047 Learning screen per topic: short explanation, technique and worked example; optional before practice, and suggested automatically on repeated errors (pairs with B-043) (F12, P4) — done 0.3.2
- B-048 Data safety: show on the data screen whether the browser granted persistent storage (already requested via `navigator.storage.persist`), warn that clearing site data deletes history, and pull B-026 (backup reminder) forward (F17) — done 0.3.1
- B-049 Backup to the learner's own Google Drive (PM decision; mechanism per ADR-0004) (F6, F17) — done 0.3.1 (file-based)

| ID    | Item                                                                                                                                      | Serves  |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| B-020 | Learner model (windowed accuracy + pace, kept separate) derived from log — done 0.3.0; Leitner retention later                            | F8, P1  |
| B-021 | Skill states + unlocking by prerequisites — done 0.3.0                                                                                    | F8, P5  |
| B-022 | Next-item policy (weak / review / new mix) — done 0.3.0 (skill mix)                                                                       | F9      |
| B-023 | Benchmark mode with fixed blueprints and fresh seeds                                                                                      | F10, P9 |
| B-024 | Error classifiers for D1 (magnitude, carry/borrow, transposition, wrong operation, neighbouring times-table fact)                         | F11     | done |
| B-027 | End-of-session diagnosis: likely cause of errors (magnitude sense, technique, fact recall, speed) and what to learn next, in plain Hebrew | F11, P4 | done |
| B-028 | "Practice this" button: targeted drill generated from the diagnosis (feeds adaptation)                                                    | F9      | done |
| B-025 | Simulated-learner test harness                                                                                                            | F9      |
| B-026 | Export reminder every 7 days — done 0.3.1                                                                                                 | R2      |

## v0.2.0 — also delivered

- B-040 Test session (not saved, not evaluated) (F18) — done
- B-041 History reset with confirmation (F19) — done

## v0.3+ (candidates, refined before each cycle)

- B-030 Strategy cards + hints for D1 (F12)
- B-031 Fraction/decimal/percent generators and answer formats (F13) — done 0.4.0
- B-032 External practice log for official GMAT questions (F16) — see B-052
- B-033 Remaining D1 skills (A.ADD.3, A.MUL.3, A.DIV.2, A.EST.1, A.POW.1, A.ORD.1) — done 0.4.6
- B-034 Trend charts on History screen (F5)

## v0.4–v0.5 — exam topics first (PM-approved re-plan)

- B-050 Linear inequalities early, before other algebra (F14, F23) — done 0.4.0 (I.INEQ.1)
- B-051 Arithmetic as a 5-minute warm-up; smart practice covers exam topics only (F20, F23) — done 0.4.0
- B-052 Error log for official questions: source, question id, topic, time, correct, error type; no
  question text; new store with schema migration (F16, transfer metric) — done 0.5.0
- B-059 Study-hours tracking: automatic in-app time, study timer, manual entry, weekly target (F24, habit
  metric; PM request) — done 0.5.0
- B-060 Exam dashboard separate from learning (F25, P14; PM request) — done 0.5.0
- B-061 Calibrated score predictor: once ≥ 3 official practice exams and ≥ 100 logged official
  questions exist, fit a simple model (official-question accuracy by topic → Quant score) and show a
  range, never a point; validate on the next practice exam before trusting it (F25)
- B-062 "Show solution" after a wrong try: the answer plus the skill's lesson; the item counts as not
  solved (F3; PM decision) — done 0.5.2
- B-053 Timed sets: alert at 2:30 on an item, suggest guess-and-move at 3:00 (F15) — next
- B-054 D3 number properties (divisibility, primes, GCD/LCM, remainders, odd/even, exponents) with Data
  Sufficiency taught inside it (F14) — v0.5
- B-055 Word-problem layer per topic (Hebrew stems over each skill's maths) and table/graph reading
  inside percents (F14) — ongoing from v0.4
- B-057 Deeper, more precise diagnosis tailored to the session: per-item evidence, self-correction,
  recurrence across sessions, evidence-based next step (F11, P4; PM request) — done 0.4.1
- B-056 More D2: percent word problems, fraction × ÷ and comparison, proportion and scale (F13) — done 0.4.6
- B-058 Retention check and "needs refresh" state (G4, F8; PM request) — done 0.4.5
- B-058 Visual refresh (PM request): more professional, inviting look while keeping a readable
  system font; home screen with one primary action and explained tiles (P13, F7) — done 0.4.3;
  replaced by the PM-chosen "notebook" direction with a self-hosted serif (ADR-0005) — done 0.4.4

## Icebox (needs evidence + ADR)

Device sync · LLM explanations · Elo/BKT/FSRS · CAS · native iOS app · gamification.
