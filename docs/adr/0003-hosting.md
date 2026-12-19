# ADR-0003: Hosting the static app — public repo + GitHub Pages

- Status: **Accepted** (PM decision, 2026-12-19)
- Date: 2026-12-19

## Context

The app is a static PWA with no server-side data. Free GitHub Pages requires a public repository.

## Options considered

1. Cloudflare Pages connected to the private repo (free; needs a separate account).
2. Netlify / Vercel free tier (same trade-off).
3. **Make the repo public + GitHub Pages** — simplest, no extra accounts. ← chosen
4. GitHub Pro + Pages on a private repo (paid).

## Decision

Make the repository public and deploy `main` to GitHub Pages with GitHub Actions
(`.github/workflows/deploy.yml`, `BASE_PATH=/<repo>/`).

## Privacy and security safeguards (required while public)

1. **No personal details in the repo.** Docs describe the learner generically. Personal context lives
   only in private project notes, not in git.
2. **Learning data never leaves the device.** IndexedDB in the browser; export downloads a local file.
   No server, accounts, analytics, trackers, CDNs or third-party fonts.
3. **No secrets in the code.** CI runs gitleaks on every push/PR; GitHub secret scanning and push
   protection are enabled on the repo.
4. **Browser hardening.** Strict Content-Security-Policy (meta tag; Pages can't set headers):
   only `'self'` for scripts, styles and connections, `object-src 'none'`, `form-action 'none'`;
   `referrer` policy `no-referrer`.
5. **Commit identity.** Commits use noreply e-mail addresses.

## Consequences

- Anyone can read the code and planning docs; nothing in them identifies the learner.
- The site URL is public but serves only code; each visitor's data stays in their own browser.
- Any change that adds a network destination must update the CSP and this ADR.

## Accepted residual risk (PM decision, 2026-12-19)

The security officer found that early git history and GitHub's retained pull-request refs contain
the owner's first name and a personal e-mail address. Options were: a fresh repository, staying
private with GitHub Pro, asking GitHub Support to purge, or publishing as is. The PM chose to
**publish as is**, accepting that these details remain discoverable in old commits. All current
files and all new commits stay free of personal details.
