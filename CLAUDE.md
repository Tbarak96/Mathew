# CLAUDE.md — Working agreement for AI agents on Mathew

Mathew is a personal, adaptive math training system (first goal: GMAT Focus Quant in 6 months).
The repository owner is the product manager and the only user. Read `docs/PRD.md` and `docs/ARCHITECTURE.md` before
changing behaviour.

## Non-negotiables

1. **Answers are checked by deterministic code** using exact arithmetic (`Rational`, `bigint`).
   Never use floats for checking. Never use an LLM to decide correctness.
2. **Module boundaries** (see Architecture §2): `math`, `curriculum`, `pedagogy`, `adaptive`,
   `analytics`, `storage` are pure and must not import `ui` or `app`. Only `src/app` wires engines.
3. **Engines are deterministic**: inject time and randomness (`Clock`, `Rng`). No `Date.now()` or
   `Math.random()` in `src/math|curriculum|pedagogy|adaptive|analytics`.
4. **The attempt log is the source of truth.** Learner state is derived. Never mutate or delete
   stored events; schema changes need a version bump and a migration with tests. The single
   exception is the learner's own full reset from the data screen.
5. **Generators are versioned.** Any change that alters output for a given seed bumps `version` and
   adds a golden snapshot; old versions remain reproducible.
6. **No feature without a need.** Every change must map to a PRD requirement (F#/NF#) or a backlog
   item. Don't add dependencies, backends, or abstractions "for later". Propose an ADR instead.
7. **Success is measured on unseen items** (fresh seeds / held-out params).

## Workflow

- Short cycles: spec → implement → test → demo → feedback → release.
- Work on a feature branch; open a PR; CI must be green.
- Bug fix = failing test first.
- Update docs in the same PR when behaviour, data model, curriculum, or decisions change:
  `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/CURRICULUM.md`, `docs/BACKLOG.md`, `docs/adr/`, `CHANGELOG.md`.
- Versioning: SemVer; tag releases `vX.Y.Z`; release PR includes demo notes.
- Challenge the PM when there is a simpler, more reliable, or more learning-effective alternative.

## Commands (once scaffolded in B-001)

```
npm ci            # install
npm run dev       # local dev server
npm run lint      # eslint + boundaries
npm run typecheck # tsc --noEmit
npm test          # vitest (unit + property + integration)
npm run e2e       # playwright
npm run build     # production build
```

## Conventions

- TypeScript strict; no `any` in engines.
- Tests live next to code as `*.test.ts`; E2E in `e2e/`.
- Skill ids: `DOMAIN.TOPIC.N` (e.g. `A.MUL.2`). Generator ids: `topic.variant` (e.g. `mul.2d1d`).
- Repo docs and code in English; conversation with the PM in Hebrew.

## Privacy (the repository is public)

- Never commit personal details about the learner (age, grades, health, schedule, contact info).
- Learning data stays in the browser; never add servers, analytics, trackers, or third-party scripts/fonts.
- Never commit secrets; CI runs a secret scan (gitleaks).
- Before opening a PR, run the `security-officer` subagent (`.claude/agents/security-officer.md`) and
  fix every FAIL finding. See `docs/SECURITY.md`.
- Keep the Content-Security-Policy strict (`connect-src 'self'`); any relaxation needs an ADR.
