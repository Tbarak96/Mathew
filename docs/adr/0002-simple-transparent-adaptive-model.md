# ADR-0002: Start with a simple, transparent adaptive model on an event-sourced log

- Status: Proposed
- Date: 2026-12-19

## Context

We want personalization by accuracy, speed, error patterns and retention (P1), but we have no data yet.

## Decision

Keep the append-only attempt log as the only source of truth. Derive a per-skill learner model with
EWMA accuracy, EWMA speed ratio, and Leitner-style review boxes. Use a rule-based next-item policy.

## Alternatives considered

- **IRT / BKT / Elo**: better calibrated with lots of data; premature for one learner and new items.
- **FSRS for spacing**: strong for flashcards; reconsider once review data exists.

## Consequences

- Easy to explain and test with simulated learners.
- Because state is derived, we can swap the model later and recompute from history.

## Amendment (v0.3.0)

The first implementation measures each skill over its last 20 items instead of EWMA (same intent,
easier to explain). Accuracy and pace are kept as **two separate measures**: a combined score was tried
and rejected by the PM because one number hides whether the problem is accuracy or speed. The next
level opens at accuracy ≥ 80% **and** pace within target; thresholds are constants in
`src/adaptive/model.ts`, tuned as data accrues. Leitner review boxes are deferred until review data exists.
