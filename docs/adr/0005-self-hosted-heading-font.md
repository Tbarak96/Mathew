# ADR-0005: Self-host one heading font (Frank Ruhl Libre)

- Status: Accepted (PM chose the "notebook" visual direction)
- Date: 2026-12-21

## Context

The PM found the v0.4.3 look generic and chose, from three mock-ups, a "notebook" direction inspired by
calm learning products: warm paper, white rounded sheets, a serif for headings and problems. System fonts
have no good Hebrew serif on every platform (Windows and iOS render very differently), so the direction
needs a web font. The privacy rules forbid third-party fonts and CDNs, and the CSP has `font-src 'self'`.

## Options

1. **Self-host Frank Ruhl Libre** (SIL Open Font License) as four `woff2` files (Hebrew + Latin subsets,
   weights 500 and 700, about 48 KB together), loaded with `unicode-range` and `font-display: swap`,
   precached by the service worker.
2. **Google Fonts or another CDN.** Rejected: a third-party request on every visit, needs a CSP change.
3. **System fonts only.** Keeps zero bytes, but cannot deliver the chosen look consistently.

## Decision

Option 1. Only headings, problems and big numbers use the serif; body text stays on the system font for
readability. The files live in `src/ui/fonts/` with the OFL licence text. No npm dependency is added; the
CSP is unchanged.

## Consequences

- About 48 KB more on the first visit, then cached offline.
- Updating the font means replacing the files by hand.
