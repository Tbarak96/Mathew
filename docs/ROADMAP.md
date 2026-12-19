# Mathew — Roadmap

Status: **Draft v0.1**. Each release is a short cycle: spec → build → test → demo → feedback → release.
Weeks are counted from the start of training and adjusted after each release.
Learning does **not** wait for the system: official GMAT materials are used from week 1.

Sequencing (PM decision): next-level content starts now rather than after arithmetic is mastered;
arithmetic fluency keeps improving in parallel through the daily drill. Within each topic, next-level
items mix in once the current level reaches accuracy ≥ 80% and pace within target.

| Release      | Weeks      | Theme                                       | Key outcomes                                                                                                                                                     | Exit gate                                                        |
| ------------ | ---------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **v0.1** MVP | 1–2        | Arithmetic practice + logging               | 7 skills, sessions, history, export/import, PWA, diagnostic                                                                                                      | MVP acceptance criteria; the PM uses it daily for a week         |
| **v0.2**     | 3–4        | Diagnosis + feedback                        | Error classification, diagnosis, targeted practice, test sessions, reset (0.2.0 shipped)                                                                         | Benchmarks run on fresh items; simulated-learner tests pass      |
| **v0.3**     | 5–7        | Progress map + D2                           | Syllabus progress view, accuracy + pace measures, unlocking, smart mix (0.3.0); fractions/decimals/percents/ratios with fraction/decimal answers; benchmark mode | Transfer metric being tracked; strategy usage visible in data    |
| **v0.4**     | 8–10       | Number properties (D3) + basic algebra (D4) | Generators + classifiers for D3 and linear equations; multiple-choice answer format                                                                              | **Mock #2** (official practice exam) → go/no-go for real exam #1 |
| **v0.5**     | 11–14      | Word problems (D5)                          | Templated GMAT-style problems with distractors built from common errors; strategy cards                                                                          | Weakest-topic report drives plan                                 |
| **v0.6**     | 15–18      | Statistics/counting (D6) + exam mode        | 21-question / 45-min timed sets, pacing analytics, rest of algebra                                                                                               | **Mock #3**                                                      |
| **v0.7**     | 19–21      | Data Insights quant (D7)                    | DS logic trainer, table-reading drills (if Q3 = yes)                                                                                                             | DI baseline measured                                             |
| **v1.0**     | 22–26      | Exam readiness                              | Final review plan from data, weak-spot sprints, polishing                                                                                                        | **Mock #4**; target score                                        |
| v1.x+        | after GMAT | Academic track                              | Pre-calculus → calculus → linear algebra → probability; CAS decision (ADR)                                                                                       | —                                                                |

## Exam plan

- **Real exam #1** after roughly 10–12 weeks of study, as a reference point; retakes later to improve.
- Recommendation: book it, but sit it only if an official practice exam ~2 weeks before shows clear
  progress over the week-1 baseline (attempts are limited: 5 per 12 months, 8 lifetime).
- Topics not yet covered by Mathew by exam #1 (algebra, word problems, stats) are studied from the
  Official Guide in parallel.

Cross-cutting, decided by evidence rather than calendar:

- **Sync** between devices (F17) — only if export/import friction is real (Q6).
- **LLM explanations** (never checking) — not before v0.5, needs ADR (Q8).
- **Model upgrade** (Elo/BKT/FSRS) — only if v0.2 heuristics mispredict benchmark results.

## Product emphases (apply to every release)

- **Diagnose first** (P11): every new domain starts with a short diagnostic; adaptive selection for a skill
  only kicks in once it has a baseline.
- **Exam-independent knowledge map** (P12): GMAT is one target profile over the skills; the same map
  continues into the academic track after v1.0.
- **Two session types** (F20): daily drill (15–20 min) and structured study session (longer, desk).
- **Mature, minimalist design** (P13).

## Suggested weekly study shape (6 h)

- 3 × 75 min structured study sessions (desk): 15 min fluency drill (Mathew) → 45 min topic study /
  official problems → 15 min error-log review.
- 4–5 × 15–20 min daily drills (Mathew, fluency + adaptive review; mobile or desk).
- Every 2 weeks: one benchmark (in place of a drill).
