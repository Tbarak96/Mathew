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

The first implementation uses a score over the last 20 items (first-try accuracy, discounted by up to a
quarter for slowness) instead of EWMA: equivalent intent, easier to explain to the learner. Unlock at 70
and mastery at 90 are PM-chosen thresholds, kept as constants in `src/adaptive/model.ts`. Leitner review
boxes are deferred until review data exists.
