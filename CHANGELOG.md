# Changelog

All notable changes to this project are documented here. Format based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [SemVer](https://semver.org/).

## [Unreleased]

## [0.1.0] — MVP (pending PM acceptance)

### Added

- Math engine: exact `Rational` (bigint), seeded RNG, integer answer parsing, deterministic checking.
- 7 versioned arithmetic generators with golden snapshots: add 2d+1d, add 2d+2d, subtract within 100,
  multiplication facts 2–12, division facts, 2d×1d, squares 2–25.
- Skill map for the 7 MVP skills with prerequisites, target times and mastery thresholds; graph validation.
- Append-only attempt and session log in IndexedDB; JSON export/import (idempotent) and CSV export.
- Practice sessions (10/20/40 items or 5 minutes, one skill or mixed), diagnostic (5 items per skill,
  no feedback), session summary, per-skill history with trend sparkline.
- Security & privacy guardian: automated guard tests, privacy E2E, gitleaks, strict CSP and a
  security-officer review agent (docs/SECURITY.md).
- Hebrew RTL interface with LTR math; installable, offline-capable PWA.
- CI: lint (incl. module boundaries), typecheck, unit/property tests with coverage floor, build, E2E
  (desktop + phone viewport; WebKit in CI).

## [0.0.1] — Planning

### Added

- Product discovery and planning docs: PRD, Architecture, Curriculum, MVP spec, Test strategy,
  Roadmap, Backlog, ADRs 0001–0003, CLAUDE.md.
