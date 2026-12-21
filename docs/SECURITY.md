# Mathew — Security & Privacy

The repository is public; the user is a private individual. Security here means mainly **privacy**:
nothing about the learner, and none of their learning data, may leave their device or enter git.

## Threat model (small, honest)

| Asset                                                   | Threat                         | Control                                                                                      |
| ------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------- |
| Learning history (attempts, times, errors)              | Sent to a server/third party   | No backend; CSP `connect-src 'self'`; security guard test bans network APIs                  |
| Learner's personal details                              | Committed to the public repo   | Generic docs; security-officer review; CLAUDE.md rule                                        |
| Secrets (tokens, keys)                                  | Committed by mistake           | None needed; gitleaks in CI; GitHub secret scanning + push protection                        |
| The app code served to the browser                      | Injected/malicious script      | CSP `script-src 'self'`, no inline scripts, no `eval`/`innerHTML`; 2 runtime deps only       |
| Exported/imported files                                 | Malformed or hostile JSON      | Strict validation on import; CSV cells escaped                                               |
| Backup/export files (history, study journal, own notes) | Committed or shared by mistake | Files stay with the learner; never commit them; notes are short lessons, never question text |
| Data loss                                               | Browser storage eviction       | `navigator.storage.persist()`; regular export (reminder in v0.2)                             |

Out of scope for now: shared devices (anyone with the browser profile can see the history), and
encryption at rest (the browser profile is the trust boundary).

## Security function in the architecture

Security is a cross-cutting **guardian** with three layers:

1. **Automated guards (every commit, CI-blocking)**
   - `src/security.test.ts` — bans network APIs, external URLs, `eval`/`new Function`, raw HTML,
     `localStorage`/cookies in app code; asserts the CSP is strict; pins the runtime dependency list.
   - `src/architecture.test.ts` + ESLint — module boundaries and determinism.
   - `e2e/privacy.spec.ts` — in a real browser: CSP present, zero third-party requests, no CSP violations.
   - gitleaks secret scan on full history.
2. **Security-officer agent (every PR)** — `.claude/agents/security-officer.md`. A Claude subagent
   that reviews the diff against the checklist below and returns PASS/FAIL. A PR is not ready while
   the verdict is FAIL.
3. **Platform settings** — GitHub secret scanning and push protection; Actions with least-privilege
   `permissions`.

## Review checklist

- [ ] No personal details in code, docs, tests, fixtures or commit messages
- [ ] No new network destination; CSP unchanged or relaxation justified in an ADR
- [ ] No secrets or `.env` files
- [ ] No `eval`, `new Function`, `innerHTML`, unescaped output
- [ ] Imports validated; exports escaped
- [ ] Attempt log stays append-only; schema change → version bump + migration test
- [ ] New runtime dependency → ADR; `npm audit --omit=dev` clean
- [ ] Workflows use least privilege; no `pull_request_target` on untrusted code

## Escalation to the PM

Some findings are not purely technical: they trade privacy, convenience, cost or effort. Those are
**decisions for the PM**, not for the agent. When a finding needs a decision, the agent (or Claude
working on the PR) must raise it to the PM immediately, in Hebrew, and in plain language:

1. **What happened** — one or two sentences, no jargon.
2. **Why it matters** — who could see or do what, realistically.
3. **Options** — 2–4 choices; for each, what happens, what it costs (time, money, convenience),
   and whether it can be undone.
4. **Recommendation** — one option, with the reason.

Until the PM decides, the risky step is not taken (e.g. the repo is not made public, the PR is not
marked ready). Fixes that are clearly safe and reversible are applied directly and reported after.
Decisions are recorded in `docs/adr/` or in the PR.

Severity guide: **high** = personal data or secrets exposed, or data can leave the device → stop and
escalate; **medium** = weakens a safeguard → fix or escalate before merge; **low** = hygiene → fix in
the normal flow.

## Reporting

Single-user project: report issues to the PM directly (not in a public issue).
