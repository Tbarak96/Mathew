# Mathew — Test Strategy

Principle: correctness of math and data is non-negotiable; UI is tested for the flows that matter.

## Pyramid

| Layer             | Tool                                                                                              | Runs          | Purpose                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------- |
| Unit              | Vitest                                                                                            | every commit  | Pure functions in every engine                          |
| Property-based    | Vitest + fast-check                                                                               | every commit  | Invariants over thousands of random inputs              |
| Data/contract     | Vitest                                                                                            | every commit  | Curriculum graph validity, schema/migration round-trips |
| Integration       | Vitest + fake-indexeddb                                                                           | every commit  | Session service + storage + analytics together          |
| E2E               | Playwright: Chromium desktop, Chromium phone viewport (390×844); real WebKit iPhone 14 in CI only | every PR      | Real user flows, offline, persistence                   |
| Manual acceptance | PM                                                                                                | every release | Demo on real iPhone + PC                                |

## Per component

| Component                     | Must-have tests                                                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `math/rational`               | Normalization; field laws (commutativity, associativity, distributivity) as properties; equality is exact; no float use                                                   |
| `math/rng`                    | Same seed ⇒ same sequence; distribution sanity (chi-square within bounds)                                                                                                 |
| `math/generators/*`           | AC1, AC2; parameter bounds; difficulty monotonic with params; golden snapshots per version (a behaviour change must bump `version`)                                       |
| `math/parse` + `check`        | AC3; round-trip `format(parse(x))`; never throws on arbitrary strings (fuzz)                                                                                              |
| `curriculum`                  | DAG acyclic; all ids resolve; every skill has a generator; targets positive                                                                                               |
| `pedagogy/classifiers` (v0.2) | Table-driven tests per error tag, including negative cases (correct answers yield no tags)                                                                                |
| `adaptive` (v0.2)             | Deterministic given log + seed; simulated learners (always right / always wrong / slow-but-right / forgets) converge to expected states; review intervals follow schedule |
| `analytics`                   | AC9; aggregates computed from fixtures match hand-calculated values                                                                                                       |
| `storage`                     | AC6, AC7; idempotent import; migrations from every previous schema version                                                                                                |
| `ui`                          | AC5, AC10, AC11, AC12 via Playwright; component tests only for non-trivial input handling                                                                                 |

## Known tool limits

- Offline (service worker) E2E runs on Chromium only: Playwright does not support service-worker
  networking on WebKit. Offline on a real iPhone is checked manually for AC10.

## Rules

- A bug fix starts with a failing test.
- Generator behaviour changes require a `version` bump and a new golden snapshot; old versions stay
  reproducible so historical attempts can be replayed.
- No test may depend on wall-clock time or `Math.random`.
- CI blocks merge on any failure; coverage floor 90% for `src/math`, `src/analytics`, `src/adaptive`, `src/storage`.
