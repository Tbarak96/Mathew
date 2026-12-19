# Mathew

A personalized, adaptive math training system — from mental arithmetic to academic math.
First milestone: GMAT Focus Quant readiness in 6 months at 6 h/week.

**Live app:** https://tbarak96.github.io/Mathew/ (installable on desktop and iPhone)

**Status:** v0.1.0 MVP — arithmetic practice with performance logging (Hebrew UI).

## Run locally

Requires Node 22.

```
npm ci
npm run dev        # http://localhost:5173
npm test           # unit + property tests
npm run e2e        # end-to-end tests (Playwright)
npm run build      # production build in dist/
```

## Documentation

- [PRD](docs/PRD.md) — goals, requirements, metrics, open questions
- [Architecture](docs/ARCHITECTURE.md) — modules, data model, tooling
- [Curriculum](docs/CURRICULUM.md) — skill map and dependencies
- [MVP spec](docs/MVP.md) — v0.1 scope and acceptance criteria
- [Testing](docs/TESTING.md) — test strategy per component
- [Roadmap](docs/ROADMAP.md) · [Backlog](docs/BACKLOG.md) · [Decisions](docs/adr/)
- [Security & privacy](docs/SECURITY.md)
- [CLAUDE.md](CLAUDE.md) — rules for AI contributors
- [Changelog](CHANGELOG.md)
