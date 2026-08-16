# Changelog

All notable changes to Ambient Signal Core are documented here.

Versions in `core/version.json` are independent:

- `coreVersion` — this public package/release
- `dictionaryVersion` — selection-relevant dictionary contents
- `algorithmVersion` — PCM → hash → index mapping behavior

## 1.0.1 — 2026-08-16

- Fix `release:check` version-drift detection so it compares the git working tree with `HEAD` instead of a newline-trimmed `git show` (false Algorithm 1.0.0 bump failure).

## 1.0.0 — 2026-08-16

Initial public release.

- Dictionary 1.0.0: Ambient Signal English-US Dictionary, selected from Candidate #2 (SCOWL size 60).
- Algorithm 1.0.0: SHA-256 of canonical PCM bytes with deterministic rejection sampling.
- Public reference implementation, test vectors, validation, and release checks.
