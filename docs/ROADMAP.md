# Mathew — Roadmap

Status: **Draft v0.1**. Each release is a short cycle: spec → build → test → demo → feedback → release.
Weeks are counted from the start of training and adjusted after each release.
Learning does **not** wait for the system: official GMAT materials are used from week 1.

Sequencing (PM decision): exam topics come first, built on solid foundations: D2
percents/fractions/ratios plus inequalities now, then D3 number properties with Data Sufficiency. Word
problems and tables/graphs are woven into each topic rather than kept for a separate release. Mental
arithmetic stays as a 5-minute warm-up. Within each topic, next-level items mix in once the current level
reaches accuracy ≥ 80% and pace within target.

| Release      | Weeks      | Theme                                     | Key outcomes                                                                                                                                                                                                                                    | Exit gate                                                        |
| ------------ | ---------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **v0.1** MVP | 1–2        | Arithmetic practice + logging             | 7 skills, sessions, history, export/import, PWA, diagnostic                                                                                                                                                                                     | MVP acceptance criteria; the PM uses it daily for a week         |
| **v0.2**     | 3–4        | Diagnosis + feedback                      | Error classification, diagnosis, targeted practice, test sessions, reset (0.2.0 shipped)                                                                                                                                                        | Benchmarks run on fresh items; simulated-learner tests pass      |
| **v0.3**     | 5–7        | Progress map                              | Syllabus progress view, accuracy + pace measures, unlocking, smart mix, lessons, frustration control, backup (0.3.x shipped)                                                                                                                    | The PM uses it daily                                             |
| **v0.4**     | 6–8        | D2 + inequalities                         | Percents, fractions, ratios and linear inequalities; fraction/decimal answers and 5-option multiple choice; arithmetic shrinks to a 5-min warm-up (0.4.0); error log for official questions; timed sets (alert at 2:30, guess and move at 3:00) | Official-question accuracy on D2 rising                          |
| **v0.5**     | 9–11       | Number properties (D3) + Data Sufficiency | D3 generators and classifiers; DS logic taught inside D3; word-problem layer per topic                                                                                                                                                          | **Mock #2** (official practice exam) → go/no-go for real exam #1 |
| **v0.6**     | 12–16      | Algebra (D4)                              | Linear equations, systems, absolute value, quadratics, functions; word problems woven in                                                                                                                                                        | Weakest-topic report drives plan                                 |
| **v0.7**     | 17–21      | Statistics/counting (D6) + exam mode      | 21-question / 45-min sets, pacing analytics, rest of DI quant (two-part, graphs)                                                                                                                                                                | **Mock #3**                                                      |
| **v1.0**     | 22–26      | Exam readiness                            | Final review plan from data, weak-spot sprints, polishing                                                                                                                                                                                       | **Mock #4**; target score                                        |
| v1.x+        | after GMAT | Academic track                            | Pre-calculus → calculus → linear algebra → probability; CAS decision (ADR)                                                                                                                                                                      | —                                                                |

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
