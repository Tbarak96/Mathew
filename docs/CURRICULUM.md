# Mathew — Curriculum (Skill Map)

Status: **Draft v0.1**. The curriculum is a directed acyclic graph of skills. The source of truth
will be `src/curriculum/skills.ts`; this document explains the structure and intent.

Time budget: ~150 h over 26 weeks. Rough allocation by GMAT weight and assumption A2. Given the learner's
baseline (PRD §4), foundations are front-loaded; shares are rebalanced after the diagnostic and mock #1:

| Domain                                   | Share of study time | Releases  |
| ---------------------------------------- | ------------------- | --------- |
| D1 Arithmetic fluency & number sense     | 5-min warm-up       | v0.1–v0.3 |
| D2 Fractions, decimals, percents, ratios | 25% (weeks 1–8)     | v0.4      |
| D3 Number properties                     | 15%                 | v0.5      |
| D4 Algebra (inequalities start in v0.4)  | 20%                 | v0.6      |
| D5 Word problems                         | 20%                 | v0.5–v0.6 |
| D6 Statistics, counting, probability     | 10%                 | v0.6      |
| D7 Data Insights quant (if Q3 = yes)     | 5% + mocks          | v0.7      |

## D1 — Arithmetic fluency & number sense (complete in v0.4.6)

| ID      | Skill                                            | Prerequisites    | Target median | Mastery  |
| ------- | ------------------------------------------------ | ---------------- | ------------- | -------- |
| A.ADD.1 | Add 2-digit + 1-digit                            | —                | 2.5 s         | 95% / 30 |
| A.ADD.2 | Add 2-digit + 2-digit                            | A.ADD.1          | 4 s           | 95% / 30 |
| A.SUB.1 | Subtract within 100 (2-digit − 1/2-digit)        | A.ADD.1          | 4 s           | 95% / 30 |
| A.MUL.1 | Multiplication facts 2–12                        | —                | 2.5 s         | 97% / 50 |
| A.DIV.1 | Division facts (inverse of A.MUL.1)              | A.MUL.1          | 3 s           | 97% / 40 |
| A.MUL.2 | 2-digit × 1-digit                                | A.MUL.1, A.ADD.2 | 6 s           | 95% / 30 |
| A.SQR.1 | Squares 1–25                                     | A.MUL.1          | 3 s           | 95% / 30 |
| A.ADD.3 | Add/subtract 3-digit numbers                     | A.ADD.2, A.SUB.1 | 8 s           | 95% / 30 |
| A.MUL.3 | 2-digit × 2-digit                                | A.MUL.2          | 15 s          | 90% / 30 |
| A.DIV.2 | Remainder of a division (GMAT asks remainders)   | A.DIV.1          | 12 s          | 90% / 30 |
| A.EST.1 | Estimation & order of magnitude (closest choice) | A.MUL.2          | 8 s           | 90% / 20 |
| A.POW.1 | Powers of 2, 3, 5; cubes 1–10                    | A.SQR.1          | 3 s           | 95% / 30 |
| A.ORD.1 | Order of operations, negatives                   | A.MUL.1, A.SUB.1 | 15 s          | 90% / 30 |

Strategies (v0.3): make-ten, compensation (e.g. 47+38 = 50+35), left-to-right addition, ×5 = ×10÷2,
×25 = ×100÷4, ×11 pattern, difference of squares (47×53 = 50²−3²), near-squares.

## D2 — Fractions, decimals, percents, ratios

Equivalent fractions & simplification · fraction ops · fraction↔decimal↔percent benchmarks
(1/8 = 12.5% …) · percent change and successive percents · ratios and proportions · mixed numbers.

Built in v0.4 (answers: integer, decimal, fraction `a/b`, or a letter A–E for multiple choice):

| ID      | Skill                                  | Prerequisites | Target median | Mastery  | Format          |
| ------- | -------------------------------------- | ------------- | ------------- | -------- | --------------- |
| P.PCT.1 | Percent of a number                    | —             | 15 s          | 90% / 30 | typed           |
| P.PCT.2 | Percent change (base = original value) | P.PCT.1       | 30 s          | 90% / 30 | typed           |
| P.PCT.3 | Successive percents (multiply factors) | P.PCT.2       | 60 s          | 90% / 20 | multiple choice |
| F.FRC.1 | Fraction ↔ percent benchmarks          | —             | 15 s          | 90% / 30 | typed           |
| F.FRC.2 | Add and subtract fractions             | F.FRC.1       | 40 s          | 90% / 30 | typed           |
| R.RAT.1 | Ratio: part of a whole                 | —             | 45 s          | 90% / 20 | typed (word)    |
| P.PCT.4 | Percent word problems (incl. reverse)  | P.PCT.2       | 45 s          | 90% / 20 | typed (word)    |
| P.PCT.5 | Percents in a table (share, change)    | P.PCT.1       | 60 s          | 90% / 20 | typed (table)   |
| F.FRC.3 | Multiply and divide fractions          | F.FRC.1       | 30 s          | 90% / 30 | typed           |
| F.FRC.4 | Compare fractions (greatest of five)   | F.FRC.1       | 45 s          | 90% / 20 | multiple choice |
| R.RAT.2 | Proportion, map scale, chained ratios  | R.RAT.1       | 60 s          | 90% / 20 | typed (word)    |

Distractors and error tags come from known misconceptions: wrong base, absolute instead of relative
change, adding successive percents, adding across numerators and denominators, part vs whole, decimal
point slips.

## D3 — Number properties

Divisibility rules · primes & prime factorization · GCD/LCM · remainders · odd/even ·
positive/negative · exponents & roots · units digits · consecutive integers.

## D4 — Algebra

Built early (v0.4), because inequalities underpin later algebra: **I.INEQ.1** linear inequalities
(no prerequisites, 45 s, 90% / 20, multiple choice; distractors: sign not flipped when dividing by a
negative, sign slip, strict vs non-strict).

Linear equations · systems of 2 equations · inequalities & absolute value · quadratics
(factoring, special products) · functions & notation · exponential expressions · sequences.

## D5 — Word problems

Rates/speed · work · mixtures · interest · profit/cost · overlapping sets · age/value problems ·
translating text to equations. Strategies: picking numbers, back-solving from answers, ratio tables,
unit analysis.

## D6 — Statistics, counting, probability

Mean/median/mode/range · weighted average · standard deviation (conceptual) · permutations &
combinations · basic probability (and/or, complements).

## D7 — Data Insights (quant parts)

Data Sufficiency logic · table analysis · graphics interpretation · two-part analysis. Scope per Q3.

## Beyond GMAT (after v1.0)

Pre-calculus → single-variable calculus → linear algebra → probability & statistics →
discrete math / proofs. Will require a symbolic engine (CAS) decision (ADR).

## Mastery and review rules

- Each skill has two separate measures over its last 20 items: first-try accuracy and pace (median
  correct time vs the target time) (Architecture §5).
- A skill **unlocks** when every prerequisite has accuracy ≥ 80% and pace within target; it then mixes
  into smart practice.
- A skill is **mastered** when it meets its own accuracy bar (column "Mastery") on pace, with at least
  the "Mastery" item count, **and** passes a retention check: the 20-item window spans at least 2 days
  and first-try accuracy on the last practice day is ≥ 80% (delayed retrieval, not a same-day streak).
  Until then it stays "practicing" with a note that the retention check is pending.
- A mastered skill not practised for longer than its refresh interval becomes **needs refresh**
  ("דרוש רענון"). Intervals expand with each break the learner has already come back from correctly:
  7 → 14 → 28 days (spaced repetition; review gaps of 1–4 weeks suit a retention horizon of months).
  Needs-refresh skills keep their prerequisites met and get 3× the review weight in smart practice.
- The learner-facing syllabus (domains → topics → skills, planned topics included) lives in
  `src/curriculum/syllabus.ts` and must place every skill in exactly one topic (tested).
- Target times are initial guesses; they are recalibrated after the week-1 diagnostic.
