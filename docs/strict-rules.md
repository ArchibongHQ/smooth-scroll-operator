# Strict Rules — `sso shoot --strict` / `sso verify --strict`

Decided per REVIEW N8 / decision D5. The rule lives in code in
`scripts/shoot.mjs` (`isLargeText()` + the THIN handling after the contrast
findings); this file is the human-readable copy.

## Contrast thresholds (unchanged from the earlier version)

- `< 3:1` = FAIL.
- `3:1–4.5:1` = THIN.
- All clear at `4.5:1` at their worst frame = pass.
- Only cues at opacity ≥ 0.85 are graded; each line is graded at its worst
  frame across the run. (Known earlier limitations, carried over: cues are
  keyed by text so two cues sharing a string collapse into one row; lines
  under 0.85 opacity are never graded; acts with no `[data-sc-cue]` are not
  graded at all.)

## The THIN rule (N8 — the decision this file records)

**THIN (3–4.5:1) is a WARNING except on body-size text, where it FAILS.**

- **Large display type** may stay THIN: a THIN row on large text is printed
  as a warning and does NOT fail `--strict`.
- **Body-size text** must clear 4.5:1: a THIN row on body-size text IS a
  strict failure (exit 1 under `--strict`, listed in `report.json` as a
  `strictFailures` entry).

## What counts as large text

WCAG large-text definition, applied per line from its computed style
(`shoot.mjs` records `fs` = computed font-size in px and `fw` = computed
font-weight per contrast row):

- font-size **≥ 24px**, OR
- font-size **≥ 18.66px AND font-weight ≥ 700** (bold).

Anything smaller is body-size. A contrast row with no recorded font-size is
treated as body-size (fails), never silently assumed large.

## Other `--strict` failures

Under `--strict`, any of these also fails the run (exit 1):

- dead scroll, frozen clip, cue never peaks (< 0.8), leg never reaches full
  opacity (< 0.99) / leg stuck on poster, contrast FAIL (< 3:1),
- console errors, failed requests.

Without `--strict`, findings are printed and written to `report.json` but do
NOT change the exit code. `report.json` always records `strict` (bool) and
`strictFailures` (array) so a strict run is auditable after the fact.
