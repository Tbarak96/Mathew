# ADR-0003: Hosting the static app

- Status: **Open — PM decision needed**
- Date: 2026-12-19

## Context
The repository is private. Free GitHub Pages only serves public repositories (private needs a paid plan).
The app holds no data server-side; the hosted bundle contains code only.

## Options
1. **Cloudflare Pages (free)** connected to the private repo — recommended: free, fast, deploy previews per PR.
2. **Netlify or Vercel (free tier)** — equivalent; pick by preference.
3. **Make the repo public + GitHub Pages** — simplest, but code and docs become public.
4. **GitHub Pro + Pages** — paid.

## Decision
Pending. Default plan: option 1.
