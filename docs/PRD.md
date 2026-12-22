# Mathew — Product Requirements Document

|                         |                                                                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status                  | **v0.2 — approved by PM 2026-12-19**                                                                                                                       |
| Owner / PM / first user | Repository owner ("the PM")                                                                                                                                |
| Last updated            | 2026-12-19                                                                                                                                                 |
| Related                 | [Architecture](ARCHITECTURE.md) · [Curriculum](CURRICULUM.md) · [Roadmap](ROADMAP.md) · [Backlog](BACKLOG.md) · [MVP spec](MVP.md) · [Testing](TESTING.md) |

## 1. Problem

The PM wants a long-term, personal math training system that grows with them from basic mental
arithmetic up to academic-level mathematics. The first concrete goal is to improve quantitative
ability and prepare for the **GMAT (Focus Edition) Quantitative Reasoning** section within
**6 months**, at **6 study hours per week** (~150 hours total).

Generic prep products are not personalized to _this_ learner's error patterns, speed profile and
forgetting curve, and they do not keep a portable, long-lived learning history that can follow
the learner beyond the GMAT.

## 2. Vision

A training system that always knows, per skill, how accurate, how fast and how durable the
learner's knowledge is, chooses the next most useful exercise, teaches the technique behind it,
and proves progress on problems the learner has never seen.

## 3. Goals and non-goals

### Goals (first 6 months)

1. **G1 — GMAT Quant readiness.** Reach the target Quant score (to be set in discovery, see §9) on an
   official GMAT practice exam.
2. **G2 — Fluency.** Fast, reliable no-calculator arithmetic and number sense (GMAT Quant has no calculator).
3. **G3 — Technique.** Learn and apply named solution strategies (estimation, back-solving,
   picking numbers, ratio tables, etc.), not just speed.
4. **G4 — Durable knowledge.** Retain mastered skills over weeks via spaced review.
5. **G5 — Owned data.** A complete, exportable history of every attempt.

### Non-goals (for now)

- Verbal Reasoning (studied from the Official Guide, outside Mathew) and Data Insights' non-quant parts.
  Mathew's GMAT scope is **Quant + the quantitative side of Data Insights** (confirmed by the PM).
- Multi-user accounts, social features, gamification beyond simple streaks/progress.
- LLM-generated questions or LLM-only answer checking.
- Reproducing copyrighted GMAT questions. Official materials are used by the learner directly; the system
  logs results on them (see F9) but does not store their content.
- Academic math beyond GMAT (planned after v1.0, see Roadmap).

## 4. User

Single user: the PM. Adult learner returning to math after a long break, starting from the
foundations, with strong motivation toward analytical fields. Product-minded;
studies mainly on a PC, sometimes on an iPhone (assumption A3).

Implications: foundations (D1–D2) need more time early than for a typical GMAT taker; confidence and
visible progress matter; strategies must be explicit, not assumed.

## 5. Principles (binding)

| #   | Principle                                                     | How it shows up                                                                                            |
| --- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| P1  | Personalization by accuracy, speed, error patterns, retention | Learner model per skill tracks all four ([Architecture §5](ARCHITECTURE.md#5-adaptive-engine))             |
| P2  | Separation of engines                                         | Math, Pedagogy, Adaptive, Knowledge map, Analytics, UI are separate modules with enforced dependency rules |
| P3  | Deterministic verification                                    | Every answer is checked by code using exact arithmetic; no LLM in the checking path                        |
| P4  | Technique over raw speed                                      | Each skill links to strategies, hints and worked examples; errors map to remediation                       |
| P5  | Skills + dependencies                                         | Curriculum is a DAG of skills with prerequisites and mastery criteria                                      |
| P6  | Persistent, exportable history                                | Append-only attempt log; JSON and CSV export/import                                                        |
| P7  | PC + iPhone                                                   | Responsive PWA, installable, works offline                                                                 |
| P8  | Engineering hygiene                                           | SemVer, CI tests, ADRs, CHANGELOG, docs updated with every material change                                 |
| P9  | Success = unseen problems                                     | Benchmarks use fresh items never shown in practice                                                         |
| P10 | No unneeded complexity                                        | No backend, no accounts, no ML until data justifies it                                                     |
| P11 | Diagnose before adapting                                      | Adaptive decisions for a skill start only after a diagnostic baseline exists for it                        |
| P12 | Knowledge map independent of any exam                         | Skills describe math, not GMAT; an exam is a target profile (subset + thresholds) over the map             |
| P13 | Mature, minimalist design                                     | Calm adult UI: no gamification clutter, one primary action per screen, numbers over decoration             |
| P14 | Learning apart from exam context (PM decision)                | Learning screens show learning feedback only; hours, coverage and score context live in the exam dashboard |

## 6. Functional requirements

Priority: **M** = MVP (v0.1), **N** = next releases, **L** = later.

| ID  | Requirement                                                                                                                                                                                                                                                                                             | Priority                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| F1  | Generate arithmetic exercises from parameterized, seeded generators                                                                                                                                                                                                                                     | M                                                 |
| F2  | Accept numeric answers (integers, decimals, fractions) and 5-option multiple choice (A–E) and verify deterministically                                                                                                                                                                                  | M                                                 |
| F3  | Timed practice session: per-try response time, immediate feedback **without revealing the answer**, retry until correct (skip after 2 wrong tries; after a wrong try the learner may ask to see the answer and the lesson, and the item counts as not solved), session summary                          | M                                                 |
| F4  | Persist every attempt locally in an append-only log                                                                                                                                                                                                                                                     | M                                                 |
| F5  | History view: accuracy and median time per skill, per session, over time                                                                                                                                                                                                                                | M                                                 |
| F6  | Export full history to JSON (lossless) and CSV (analysis); import JSON; one-tap backup to the learner's own cloud folder with a 7-day reminder (v0.3.1)                                                                                                                                                 | M                                                 |
| F7  | Installable, offline-capable, usable one-handed on iPhone                                                                                                                                                                                                                                               | M                                                 |
| F8  | Skill graph with prerequisites; mastery state per skill                                                                                                                                                                                                                                                 | N (v0.3.0: states + unlocking)                    |
| F9  | Adaptive item selection (weakest-useful skill, difficulty, spaced review)                                                                                                                                                                                                                               | N (v0.3.0: skill mix; difficulty + spacing later) |
| F10 | Benchmark mode: fixed-blueprint tests with fresh items, no feedback until end                                                                                                                                                                                                                           | N (v0.2)                                          |
| F11 | Deterministic error classification (e.g. off-by-10, carry error, sign error)                                                                                                                                                                                                                            | N (v0.2)                                          |
| F12 | Strategy cards, hints and worked examples per skill                                                                                                                                                                                                                                                     | N (v0.3.2: lesson card per skill; hints later)    |
| F13 | Fractions, decimals, percents, ratios, estimation                                                                                                                                                                                                                                                       | N (v0.3)                                          |
| F14 | Number properties, algebra, word problems, statistics, counting/probability                                                                                                                                                                                                                             | N (v0.4–v0.6)                                     |
| F15 | GMAT-style multiple-choice problem sets with pacing (21 items / 45 min)                                                                                                                                                                                                                                 | N (v0.6)                                          |
| F16 | External practice log ("error log"): record results from official GMAT materials (source, question id, topic, time, correct / guessed / wrong, the learner's error reason, a short lesson) without question text; unsolved questions return on a redo list                                              | N (v0.5.0)                                        |
| F17 | Cross-device sync                                                                                                                                                                                                                                                                                       | L — only if export/import proves painful (see Q6) |
| F18 | Test session: practise or check the app without saving or affecting evaluation                                                                                                                                                                                                                          | M (v0.2.0)                                        |
| F19 | Learner can reset all local history (with confirmation and backup prompt)                                                                                                                                                                                                                               | M (v0.2.0)                                        |
| F20 | Two session types: a short daily drill (15–20 min, fluency + spaced review) and a longer structured study session (topic learning, strategies, worked problems, error-log review)                                                                                                                       | N (drill v0.2, study session v0.3)                |
| F21 | Syllabus view: domains → topics → skills with state, accuracy and pace per skill (shown separately); next-level skills open at accuracy ≥ 80% and pace within target and mix into smart practice; planned topics shown                                                                                  | N (v0.3.0)                                        |
| F22 | Frustration control: when 3 of the last 4 items of a skill in a session miss on the first try, pause with a short lesson and offer to continue on the easier prerequisite level                                                                                                                         | N (v0.3.2)                                        |
| F24 | Study hours: in-app answering time counted automatically, plus outside study via a start/stop timer or manual entry; hours per week against an editable weekly target                                                                                                                                   | N (v0.5.0)                                        |
| F25 | Exam dashboard, separate from the learning screens and opened only on demand: study hours, syllabus coverage, official-question accuracy (first tries, with an 80% range) and time by topic, practice-exam scores, and a score predictor that shows no number until enough data exists to calibrate one | N (v0.5.0)                                        |
| F23 | Practice time follows the exam: smart practice covers exam topics; mental arithmetic is a short (5-min) warm-up; inequalities start early (with D2)                                                                                                                                                     | N (v0.4)                                          |

## 7. Non-functional requirements

| ID  | Requirement                   | Target                                                                       |
| --- | ----------------------------- | ---------------------------------------------------------------------------- |
| NF1 | Feedback latency after submit | < 100 ms on iPhone                                                           |
| NF2 | Offline                       | All practice works with no network after first load                          |
| NF3 | Data durability               | No attempt lost on refresh/close; export round-trips losslessly              |
| NF4 | Correctness                   | 0 known verification bugs; property-based tests on math engine               |
| NF5 | Accessibility                 | Large tap targets (≥ 44 px), numeric keypad on mobile, readable at 200% zoom |
| NF6 | Privacy                       | Data stays on device; no analytics/telemetry sent anywhere                   |
| NF7 | Maintainability               | Core engines are pure TypeScript with ≥ 90% line coverage                    |

## 8. Success metrics

Measured on **unseen** items only (P9). Exact thresholds are tuned after the baseline (week 1).

| Level      | Metric                                                       | How measured                                                   | Initial target                                |
| ---------- | ------------------------------------------------------------ | -------------------------------------------------------------- | --------------------------------------------- |
| North star | GMAT Quant section score                                     | Official GMAT practice exam (mba.com) at week 0, ~10, ~18, ~24 | Q80+, stretch Q85 (Q2)                        |
| Fluency    | Benchmark accuracy and median time per skill                 | Benchmark mode, fresh seeds, every 2 weeks                     | ≥ 95% accuracy and median ≤ skill target time |
| Retention  | Accuracy on mastered skills not practiced for ≥ 14 days      | Spaced review items                                            | ≥ 90%                                         |
| Transfer   | Accuracy and avg time on official GMAT PS questions by topic | External practice log (F16)                                    | Rising trend; ≤ 2:10 avg per question         |
| Habit      | Logged study time                                            | Session log                                                    | ≥ 5 of 6 planned hours/week, 80% of weeks     |
| Product    | Verification correctness                                     | Automated tests + bug reports                                  | 0 open correctness bugs                       |

## 9. Discovery: answers and open questions

| #   | Question                      | Answer / working assumption                                                                                                                                                            |
| --- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Baseline                      | **Answered** (summarized in §4). No GMAT practice exam yet → take the free official exam in week 1, plus the in-app diagnostic                                                         |
| Q2  | Target Quant score, exam date | **Answered**: as high as possible → operational target Q80+, stretch Q85. First real exam after ~10–12 weeks as reference, retakes later                                               |
| Q3  | Data Insights in scope?       | **Answered**: The learner sits the full exam. Mathew covers Quant + the quant side of Data Insights (from v0.7); Verbal is studied from the Official Guide, outside Mathew (confirmed) |
| Q4  | Official materials            | **Answered**: registered for the Official Guide                                                                                                                                        |
| Q5  | Split of the 6 hours          | **Answered**: flexible, desktop first → design desktop-first, mobile must still work                                                                                                   |
| Q6  | Sync in MVP?                  | **Answered**: not needed; start on desktop, export/import between devices                                                                                                              |
| Q7  | Language                      | **Answered**: Hebrew UI with full RTL support; English terms where needed; professional docs and code in English                                                                       |
| Q8  | LLM for explanations later?   | **Answered**: OK in principle; options and trade-offs to be explained to the PM (non-developer) in plain language before any decision                                                  |

## 10. Constraints

- Time budget: 6 h/week of learning; development time is separate.
- Single developer workflow (Claude + the PM as reviewer), short release cycles.
- Repo is private on GitHub: free GitHub Pages is not available for private repos, so hosting uses a free static host (see [ADR-0003](adr/0003-hosting.md)).
- iPhone: PWA storage can be evicted by iOS if the app is unused for a long time → regular export is required until sync exists (see risk R2).

## 11. Assumptions

- A1: GMAT Focus Quant = 21 problem-solving questions in 45 min, arithmetic + algebra, no geometry, no calculator; Data Insights = 20 questions in 45 min with an on-screen calculator. To re-verify on mba.com before v0.6.
- A2: Arithmetic fluency is necessary but not sufficient for GMAT gains; most score gains come from number sense, algebra, word problems and strategy. The curriculum weights time accordingly.
- A3: The learner studies on both devices, desktop first; most mobile sessions are 5–15 minutes.
- A4: Procedurally generated items are effectively infinite, so "unseen" is guaranteed by fresh seeds; benchmarks additionally use parameter ranges held out from practice where feasible.

## 12. Risks

| #   | Risk                                        | Mitigation                                                                |
| --- | ------------------------------------------- | ------------------------------------------------------------------------- |
| R1  | Building the system eats into learning time | Learning starts week 1 on official materials; the system grows alongside  |
| R2  | iOS evicts local data                       | Export reminder every 7 days; sync if it becomes a problem                |
| R3  | Speed drills don't transfer to GMAT         | Track transfer metric (F16) from week 3; rebalance curriculum by evidence |
| R4  | Adaptive model is wrong for this learner    | Event-sourced log lets us recompute the model with a new algorithm        |
| R5  | Scope creep                                 | Every backlog item must cite a goal (G#) or requirement (F#)              |
