# Changelog

All notable changes to this project are documented here. Format based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [SemVer](https://semver.org/).

## [Unreleased]

## [0.5.2] — Show the solution after a wrong try

### Added

- After a wrong try in practice a "show solution" button appears. It shows the answer and the skill's
  lesson; the item is recorded as not solved (its wrong tries count as before) and items of the same
  skill keep coming. Never offered in a diagnostic.

## [0.5.1] — Math inside Hebrew text keeps its order

### Fixed

- A ratio inside a Hebrew sentence was shown reversed by the browser's bidirectional text rules
  (`5:8` appeared as `8:5`); chains like `a:b = 2:3`, map scales like `1:5000` and some expressions in
  lessons and explanations were garbled the same way. Math runs inside Hebrew text (question stems,
  lessons, diagnosis explanations, tips and next steps) are now isolated left-to-right.
- Pressing "check" with an empty answer showed the number-format hint; it now says to type an answer.

## [0.5.0] — Error log, study hours and exam dashboard

### Added

- Error log for official questions (Official Guide, official practice exams): source, question
  reference, topic, time, correct / guessed / wrong, the reason in your own words from a short list, and
  an optional lesson. No question text is stored. Questions that went wrong or were guessed stay on a
  "go back to these" list until a later try is correct; a pattern list counts the reasons.
- Study hours: time answering in Mathew is counted automatically; study elsewhere is counted with a
  start/stop study timer (it survives closing the app and shows on the home screen while it runs) or
  entered by hand. Time in Mathew while the timer runs is not counted twice.
- Exam dashboard, opened from a quiet link on the home screen and kept apart from the learning screens:
  hours per week for 8 weeks against a weekly target (default 8, editable), syllabus coverage,
  accuracy and time on official questions by topic (first tries only, with an 80% range), practice-exam
  scores, and a score predictor that honestly shows no number until there is enough data to calibrate one.
- Export files are now version 3 and include the journal; older files still import. Full reset also
  clears the journal.

## [0.4.6] — First two chapters complete

### Added

- Chapter 1 (arithmetic and number sense) is complete: 3-digit addition and subtraction, 2-digit × 2-digit,
  remainders, powers of 2, 3 and 5 and cubes, estimation (closest choice), order of operations with
  negatives.
- Chapter 2 (fractions, percents, ratios) is complete: percent word problems (including the original
  price before a discount), percents in a table, multiplying and dividing fractions, comparing
  fractions, proportion, map scale and chained ratios.
- Every new skill has a lesson and error diagnosis (e.g. quotient instead of remainder, left-to-right
  instead of × first, dividing fractions without flipping, comparing fractions by their parts).

### Changed

- The opening diagnostic covers only open skills that are not mastered yet, so it stays short as the
  syllabus grows.
- Phone keypad: digits only where answers are always whole and positive; otherwise the full keyboard
  (for −, . and /).

## [0.4.5] — Retention check and "needs refresh"

### Added

- "Mastered" now needs a retention check: success again at least two days later, not only a streak
  in one sitting. Until then the syllabus says the check is pending.
- New state "needs refresh" (דרוש רענון) for a mastered skill that has not been practised for a while:
  after 7 days, then 14, then 28 as memory strengthens. Smart practice reviews these skills first.
- The syllabus summary counts skills that need a refresh.

## [0.4.4] — Notebook design

### Changed

- New visual direction chosen by the PM from three mock-ups: a calm "notebook" look. Warm paper
  background, white rounded sheets, black pill buttons, one teal accent and a highlighter yellow.
- Headings, problems and big numbers use the Hebrew serif Frank Ruhl Libre, self-hosted (ADR-0005);
  body text stays on the system font for readability.
- Home: a masthead, a "today's training" card with one clear start button, and a ruled list of the other
  activities with one-line explanations.
- Practice: the problem sits on graph paper; the answer field and feedback use the same serif.
- New app icon.

## [0.4.3] — Visual refresh

### Changed

- A more polished, inviting look: indigo-blue brand colour, soft gradient on the main action, roomier
  cards with softer borders, and a new app icon.
- Home screen: a brand header, one large "Practice" card, and tiles with an icon and a one-line
  explanation for warm-up, diagnostic, syllabus and history. Data and test session sit below as quiet
  buttons.
- Easier reading: base text size up from 16 to 17 px with more line spacing. Still the system font
  (no downloaded fonts), so Hebrew renders natively on iPhone and Windows.
- Thicker session progress bar, stronger problem card, and clearer table headers.

## [0.4.2] — Fix: iPhone backup to Google Drive saved only the file name

### Fixed

- On iPhone, "Backup now" handed the share sheet the backup file plus its name as a title. The Google
  Drive app saved the title as a text file ("Text.txt" with one line) instead of the backup. The share
  now carries only the file. Earlier backups made this way are empty; your history itself was never
  affected (it stays in the browser), so make a new backup.

## [0.4.1] — Deeper error diagnosis

### Changed

- The end-of-session diagnosis explains every wrong item with its own numbers ("you answered 63: that
  is 7 × 9, the neighbouring fact"; "you divided by the new value instead of the original").
- Each finding says how many of those errors you fixed alone on retry, and whether the same kind of
  error came up in earlier sessions (a pattern, not a one-off).
- The next step follows from that evidence: a lesson for a missing idea, short drills on the exact facts
  that slipped, "slow down and check" when you fix most errors yourself, timed rounds when accurate but
  slow (with your median vs the target). A lesson button opens the matching lesson.
- Errors that match no known pattern are listed instead of only counted.
- Explanations never reveal the correct answer.

## [0.4.0] — Percents, fractions, ratios and inequalities

### Added

- Seven new skills with lessons: percent of a number, percent change, successive percents, fraction ↔
  percent, adding and subtracting fractions, ratio parts of a whole, and linear inequalities.
- Answers can be decimals or fractions (`3/4`, `0.75`, `12.5`); a trailing `%` is ignored.
- Five-option multiple choice (A–E). A wrong choice is greyed out; the right answer is never shown.
- Word problems in Hebrew for percents and ratios.
- Error diagnosis for the new topics (wrong base, adding percents, adding across fractions, part vs
  whole, sign not flipped, strict vs non-strict) with a concrete tip for each.
- Home: a 5-minute arithmetic warm-up.

### Changed

- Smart practice now covers exam topics; mental arithmetic moved to the warm-up.
- Stored answers: non-integers are logged as decimals or fractions, multiple choice as a letter A–E
  (integer answers are stored as before; no schema change).
- The opening diagnostic covers all 14 skills (70 items).
- Roadmap re-planned: D2 and inequalities now, then number properties with Data Sufficiency; word
  problems and tables woven into each topic.

## [0.3.3] — Interface polish

### Changed

- Calmer, more professional look with subtle micro-interactions: screens settle in, buttons respond to
  hover and press, cards have a soft lift, the selected choice is highlighted.
- Practice: thin progress bar, the answer field turns green on a correct answer and gives a short shake
  on a wrong one, feedback pops in.
- Syllabus: animated disclosure arrows that point in the reading direction.
- All motion is switched off when the system "reduce motion" setting is on.

## [0.3.2] — Learning screens and frustration control

### Added

- Lesson card for every skill: the idea, a few steps, a worked example and a long-term habit. Open it
  from the syllabus ("how to learn this") and go straight to practice.
- Frustration control: after 3 first-try misses in the last 4 items of a skill, the session pauses with
  that skill's lesson and offers to continue on the easier prerequisite level.
- Syllabus domains and topics collapse and expand; upcoming domains start collapsed.
- Floating back button on long screens (syllabus, lesson, history, data).

## [0.3.1] — Backup to your own Google Drive

### Added

- "Back up now" on the data screen: saves the full history file where you choose (desktop: pick the
  Google Drive folder in the save dialog; iPhone: share sheet → Save to Files → Google Drive). Restore on
  any device with "Import JSON". ADR-0004.
- Home-screen reminder when there is history and no backup in the last 7 days.
- Data screen shows the last backup date, whether the browser granted persistent storage, and warns that
  clearing site data deletes history.

### Changed

- IndexedDB v2: new `meta` store for the last backup time; stored events untouched.

## [0.3.0] — Syllabus progress and smart practice

### Added

- Syllabus screen: domains → topics → skills, with state (locked, not assessed, learning, practising,
  mastered), accuracy and pace vs target shown separately, what unlocks each locked skill, and upcoming topics.
- Adaptive engine (`src/adaptive`): per-skill accuracy and pace over the last 20 items; the next level
  opens at accuracy ≥ 80% and pace within target.
- Smart practice (default): 60% current skills (further from the bar more often), 25% newly opened next
  level, 15% review.
- Session summary announces newly opened skills.

### Docs

- Scope confirmed: Quant + Data Insights quant; Verbal outside Mathew.
- New principles P11 (diagnose before adapting), P12 (exam-independent knowledge map), P13 (mature, minimalist design); F20 two session types.

## [0.2.0] — Error diagnosis, targeted practice, test sessions

### Added

- Pedagogy engine: deterministic error classifiers (fact neighbour, n² as 2n, carry, borrow, partial
  product, transposition, magnitude, wrong operation, slip). Tags are stored on each wrong try.
- End-of-session diagnosis in plain Hebrew: likely cause (fact recall, technique, magnitude sense,
  operation, slips, speed), examples, a concrete tip, and a "targeted practice" button.
- Test session: runs in memory only, clearly marked, never saved or evaluated.
- History reset on the data screen, with an in-app confirmation and a backup prompt.

## [0.1.1] — PM feedback from first use

### Changed

- A wrong answer no longer reveals the correct one: the field clears and the learner tries again.
  After 2 wrong tries a "skip" button appears (still without revealing the answer).
- Every try is stored as its own event (schema v2: `itemKey`, `tryIndex`); v1 data is migrated on
  read and on import, never rewritten.
- Accuracy is now first-try accuracy; speed is the median of first-try correct answers; failed tries
  and unsolved items are counted.
- Session summary and history show a combined accuracy + speed verdict per skill
  (fluent / accurate but slow / fast but inaccurate / needs work).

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
