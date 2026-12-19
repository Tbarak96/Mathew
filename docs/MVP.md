# Mathew — MVP (v0.1.0) Specification

Status: **Approved 2026-12-19 — in progress**. Scope: arithmetic practice with performance logging.

## 1. Purpose

Give the learner a daily arithmetic-fluency drill on PC and iPhone **from week 1**, and start collecting
clean, exportable performance data that later releases (adaptivity, analytics) will build on.

## 2. In scope

1. Skills: A.ADD.1, A.ADD.2, A.SUB.1, A.MUL.1, A.DIV.1, A.MUL.2, A.SQR.1 ([Curriculum](CURRICULUM.md)).
2. One generator per skill, seeded and versioned; integer answers only.
3. Practice session: choose one skill (or "mixed") and a length (10 / 20 / 40 items or 5 min).
4. Per item: show prompt, numeric input, submit, immediate correct/incorrect feedback. A wrong answer
   is not revealed; the learner retries (skip offered after 2 wrong tries). Every try is recorded with
   its response time. _(changed in v0.1.1 after PM feedback)_
5. Session summary: first-try accuracy, median time vs target, failed tries, accuracy + speed verdict
   per skill, slowest 3 items, items that needed more than one try.
6. History screen: per skill — attempts, accuracy, median time, last 10 sessions trend (table + simple sparkline).
7. Persistence of every attempt and session (IndexedDB).
8. Export JSON + CSV; import JSON.
9. PWA: installable on iPhone home screen, works offline.
10. **Diagnostic mode** (one-off): 5 items per skill, no feedback until the end, to set the baseline.

## 3. Out of scope for v0.1

Adaptive selection, skill unlocking, spaced review, error classification, strategies/hints,
fractions/decimals, sync, accounts, settings beyond session length.

## 4. User flows

1. Open app → Home: "Start practice", "Diagnostic", "History", "Export".
2. Start practice → pick skill + length → items → summary → back to Home.
3. History → per-skill table → tap a skill → session trend.
4. Export → download `mathew-history-YYYY-MM-DD.json` / `.csv`.

## 5. Acceptance criteria (measurable)

| ID   | Criterion                                                                                                                                              | Verified by                              |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| AC1  | For each MVP generator, 10,000 generated items with random seeds all satisfy the skill's parameter constraints and `check(item, item.answer) === true` | Property test                            |
| AC2  | Same `(generatorId, version, seed, params)` always yields an identical item                                                                            | Property test                            |
| AC3  | `parseAnswer` accepts `"42"`, `" 42 "`, `"-7"`, `"0"`; rejects `""`, `"4 2"`, `"abc"`, `"1e3"` with a parse error (not "wrong answer")                 | Unit tests                               |
| AC4  | No two consecutive items in a session are identical; within a 40-item session, ≤ 5% duplicates                                                         | Unit test                                |
| AC5  | Response time is measured from first render of the item to submit, ±50 ms                                                                              | Unit test with fake clock + E2E sanity   |
| AC6  | Each submitted attempt is persisted before the next item is shown; killing the page mid-session loses at most the unanswered item                      | E2E (reload mid-session)                 |
| AC7  | Export → wipe → import reproduces an identical event log (deep equality)                                                                               | Integration test                         |
| AC8  | CSV has one row per attempt with the documented columns and opens correctly in Excel/Sheets (UTF-8, header row)                                        | Unit test + manual                       |
| AC9  | Session summary numbers equal those computed independently from the stored events                                                                      | Unit test (analytics)                    |
| AC10 | Lighthouse PWA installable; app loads and runs a full session offline                                                                                  | E2E (offline mode) + manual iPhone check |
| AC11 | On a 390×844 viewport (iPhone), a full session is completable without zoom or horizontal scroll; tap targets ≥ 44 px                                   | E2E (WebKit)                             |
| AC12 | Feedback appears < 100 ms after submit on a mid-range phone                                                                                            | Manual + perf mark in E2E                |
| AC13 | Core modules (`math`, `analytics`, `storage` logic) ≥ 90% line coverage; CI green                                                                      | CI                                       |
| AC15 | UI text is Hebrew, layout RTL; expressions and inputs render LTR                                                                                       | E2E + manual                             |
| AC14 | **Demo**: the PM completes the diagnostic and 3 practice sessions on iPhone and PC, exports, and confirms data looks right                             | PM acceptance                            |

## 6. Definition of done (every release)

- All acceptance criteria green; CI green on `main`.
- `CHANGELOG.md` updated; version bumped and tagged.
- Docs updated where behaviour changed (PRD/Architecture/Curriculum).
- Short demo notes in the release PR (what changed, how to try it).

## 7. Estimate

~2 short development cycles (≈ 1–2 weeks calendar), including PM review.
