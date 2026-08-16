# Changelog

All notable changes to Ambient Signal Core are documented here.

Versions in `core/version.json` are independent:

- `coreVersion` — this public package/release
- `dictionaryVersion` — selection-relevant dictionary contents
- `algorithmVersion` — PCM → hash → index mapping behavior

## 1.0.3 — 2026-08-16

- Dictionary 1.2.0: presentation-only `displaySensitivity` metadata on 220 existing entries (`vulgar`, `explicit`, `slur`). Selection entry count (93,111), IDs, values, order, and `entriesSha256` unchanged. Algorithm 1.0.0 unchanged.
- Retains Dictionary 1.1.0 `vulgar` category for backward compatibility; masking consumers should use `displaySensitivity`.
- Adds `npm run docs:sync` / `npm run docs:check` for generated release documentation blocks.
- Audit report: `audit/dictionary-1.2.0/display-sensitivity-report.md`

## 1.0.2 — 2026-08-16

- Dictionary 1.1.0: curated contemporary US-English vulgar supplement (`core/dictionary/supplements/vulgar-v1.txt`), new `vulgar` category metadata on 102 entries (87 retagged, 15 new words). Algorithm 1.0.0 unchanged.
- Audit report: `audit/dictionary-1.1.0/build-report.md`

## 1.0.1 — 2026-08-16

- Fix `release:check` version-drift detection so it compares the git working tree with `HEAD` instead of a newline-trimmed `git show` (false Algorithm 1.0.0 bump failure).

## 1.0.0 — 2026-08-16

Initial public release.

- Dictionary 1.0.0: Ambient Signal English-US Dictionary, selected from Candidate #2 (SCOWL size 60).
- Algorithm 1.0.0: SHA-256 of canonical PCM bytes with deterministic rejection sampling.
- Public reference implementation, test vectors, validation, and release checks.
